/**
 * Hands a paid order to Shiprocket, which prints the label and tracks the parcel. Only orders for India go
 * through here; anything else is sent by hand. Orders are built from the stored order record, never from the
 * payment message, so the items and the address come from what the shopper actually placed.
 */
import { unitPrice, type CartLine } from '../src/pricing';
import type { OrderRecord } from './checkout';

/** Shiprocket's live API. SHIPROCKET_API_URL points the code at the sandbox instead. */
const LIVE_API_URL = 'https://apiv2.shiprocket.in/v1/external';

/** Shiprocket's documented token lifetime has been stated two ways, so the token is kept for the shorter one. */
const TOKEN_LIFETIME_MS = 12 * 60 * 60 * 1000;

/** Parcel figures per item, in kilograms and centimetres. Confirm them against the garments before going live. */
const ITEM_PARCEL: Readonly<Record<CartLine['product'], { readonly weight: number; readonly height: number }>> = {
  tee: { weight: 0.2, height: 3 },
  hoodie: { weight: 0.5, height: 8 },
};
const BOX_LENGTH = 35;
const BOX_BREADTH = 30;

export interface ShiprocketSettings {
  readonly email: string;
  readonly password: string;
  /** The name of the pickup address set up in the Shiprocket panel. */
  readonly pickupLocation: string;
  /** The API address, ending in /v1/external. */
  readonly apiUrl: string;
}

/** The order as Shiprocket's adhoc order endpoint takes it. */
export interface AdhocOrder {
  readonly order_id: string;
  readonly order_date: string;
  readonly pickup_location: string;
  readonly billing_customer_name: string;
  readonly billing_last_name: string;
  readonly billing_address: string;
  readonly billing_city: string;
  readonly billing_pincode: string;
  readonly billing_state: string;
  readonly billing_country: string;
  readonly billing_email: string;
  readonly billing_phone: string;
  readonly shipping_is_billing: true;
  readonly order_items: ReadonlyArray<{
    readonly name: string;
    readonly sku: string;
    readonly units: number;
    readonly selling_price: number;
  }>;
  readonly payment_method: 'Prepaid';
  readonly sub_total: number;
  readonly length: number;
  readonly breadth: number;
  readonly height: number;
  readonly weight: number;
}

export interface ShipmentRef {
  readonly orderId: number;
  readonly shipmentId: number;
}

export type FulfilResult =
  | { readonly status: 'off' }
  | { readonly status: 'skipped'; readonly reason: string }
  | { readonly status: 'needs-attention'; readonly reason: string }
  | ({ readonly status: 'created' } & ShipmentRef);

/** The order cannot be sent automatically: the address or the prices are not usable. */
export class ShippingDetailsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ShippingDetailsError';
  }
}

/** Shiprocket refused a request, or answered with something unexpected. */
export class ShiprocketError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ShiprocketError';
  }
}

export interface ShiprocketClient {
  readonly pickupLocation: string;
  createOrder(order: AdhocOrder): Promise<ShipmentRef>;
}

/** Shiprocket is configured only when its login, password and pickup address are all set. */
export function settingsFrom(env: Readonly<Record<string, string | undefined>>): ShiprocketSettings | null {
  const email = env['SHIPROCKET_EMAIL'];
  const password = env['SHIPROCKET_PASSWORD'];
  const pickupLocation = env['SHIPROCKET_PICKUP_LOCATION'];
  const apiUrl = env['SHIPROCKET_API_URL'] || LIVE_API_URL;
  if (!email || !password || !pickupLocation) return null;
  return { email, password, pickupLocation, apiUrl };
}

/** The indian date and time, as Shiprocket writes it: "2026-12-19 02:00". */
function indianDateTime(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(iso));
  const part = (type: Intl.DateTimeFormatPartTypes): string => parts.find((p) => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')} ${part('hour')}:${part('minute')}`;
}

/** Indian mobile numbers, with or without the +91 country code, as the ten digits Shiprocket expects. */
function indianMobile(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const local = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  if (!/^[6-9]\d{9}$/.test(local)) throw new ShippingDetailsError('The phone number is not a ten digit Indian mobile number.');
  return local;
}

/** Builds the Shiprocket order for a paid order from India. Throws ShippingDetailsError if it cannot be sent as it is. */
export function adhocOrderFor(order: OrderRecord, pickupLocation: string, testPrices: boolean): AdhocOrder {
  const { customer, lines } = order;
  if (!/^\d{6}$/.test(customer.postcode)) throw new ShippingDetailsError('The postcode is not a six digit Indian pincode.');

  const [firstName = customer.name, ...rest] = customer.name.trim().split(/\s+/);
  const items = lines.map((line) => {
    const price = unitPrice(line.product, line.fit, line.size, 'INR', testPrices);
    if (price === null) throw new ShippingDetailsError('An item in the order has no price.');
    return {
      name: `${line.product === 'tee' ? 'T-shirt' : 'Hoodie'}, ${line.size}, ${line.colour}, ${line.sketch}`,
      sku: `${line.product}-${line.fit}-${line.size}-${line.colour}`.toLowerCase(),
      units: line.quantity,
      selling_price: price,
    };
  });
  const weight = lines.reduce((sum, line) => sum + ITEM_PARCEL[line.product].weight * line.quantity, 0);
  const height = lines.reduce((sum, line) => sum + ITEM_PARCEL[line.product].height * line.quantity, 0);

  return {
    order_id: order.orderId,
    order_date: indianDateTime(order.createdAt),
    pickup_location: pickupLocation,
    billing_customer_name: firstName,
    billing_last_name: rest.join(' '),
    billing_address: customer.address,
    billing_city: customer.city,
    billing_pincode: customer.postcode,
    billing_state: customer.state,
    billing_country: 'India',
    billing_email: customer.email,
    billing_phone: indianMobile(customer.phone),
    shipping_is_billing: true,
    order_items: items,
    payment_method: 'Prepaid',
    sub_total: order.amount,
    length: BOX_LENGTH,
    breadth: BOX_BREADTH,
    height: Math.max(1, height),
    weight: Math.round(weight * 1000) / 1000,
  };
}

/** Talks to Shiprocket's API. The token is kept for a while, and fetched again if Shiprocket stops accepting it. */
export function createShiprocketClient(
  settings: ShiprocketSettings,
  fetchFn: typeof fetch = (input, init) => fetch(input, init),
  now: () => number = () => Date.now(),
): ShiprocketClient {
  let token: { readonly value: string; readonly expiresAt: number } | null = null;

  const login = async (): Promise<string> => {
    const response = await fetchFn(`${settings.apiUrl}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ email: settings.email, password: settings.password }),
    });
    const data = (await response.json().catch(() => ({}))) as { token?: unknown; message?: unknown };
    if (!response.ok || typeof data.token !== 'string') {
      throw new ShiprocketError(response.status, typeof data.message === 'string' ? data.message : 'Shiprocket would not log in.');
    }
    token = { value: data.token, expiresAt: now() + TOKEN_LIFETIME_MS };
    return data.token;
  };

  const currentToken = async (): Promise<string> => (token && token.expiresAt > now() ? token.value : login());

  const send = (path: string, body: AdhocOrder, bearer: string): Promise<Response> =>
    fetchFn(`${settings.apiUrl}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json', authorization: `Bearer ${bearer}` },
      body: JSON.stringify(body),
    });

  return {
    pickupLocation: settings.pickupLocation,
    async createOrder(order) {
      let response = await send('/orders/create/adhoc', order, await currentToken());
      if (response.status === 401) response = await send('/orders/create/adhoc', order, await login());
      const data = (await response.json().catch(() => ({}))) as { order_id?: unknown; shipment_id?: unknown; message?: unknown };
      if (!response.ok) {
        throw new ShiprocketError(response.status, typeof data.message === 'string' ? data.message : 'Shiprocket refused the order.');
      }
      if (typeof data.order_id !== 'number' || typeof data.shipment_id !== 'number') {
        throw new ShiprocketError(response.status, 'Shiprocket answered without an order number.');
      }
      return { orderId: data.order_id, shipmentId: data.shipment_id };
    },
  };
}

/**
 * Sends a paid order to Shiprocket if it is an Indian order and Shiprocket is set up. Never throws for an order
 * that cannot be sent automatically: it says why, so the shop can send it by hand.
 */
export async function fulfilPaidOrder(order: OrderRecord, client: ShiprocketClient | null, testPrices: boolean): Promise<FulfilResult> {
  if (order.customer.country !== 'IN') return { status: 'skipped', reason: 'Shipments outside India are sent by hand.' };
  if (client === null) return { status: 'off' };
  let adhoc: AdhocOrder;
  try {
    adhoc = adhocOrderFor(order, client.pickupLocation, testPrices);
  } catch (err) {
    if (err instanceof ShippingDetailsError) return { status: 'needs-attention', reason: err.message };
    throw err;
  }
  const shipment = await client.createOrder(adhoc);
  return { status: 'created', ...shipment };
}
