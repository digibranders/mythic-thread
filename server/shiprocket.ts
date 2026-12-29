/**
 * Hands a paid order to Shiprocket, which prints the label and tracks the parcel. Only international orders are
 * sent automatically, and only when switched on; the shop ships Indian orders by hand. Orders are built from the
 * stored order record, never from the payment message, so the items and the address come from what the shopper
 * actually placed.
 */
import { unitPrice, type CartLine, type Currency, toCents } from '../src/pricing';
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

/**
 * Eight digit customs codes, the shortest Shiprocket accepts abroad: knitted cotton T-shirts (61091000) and knitted
 * cotton sweatshirts and pullovers (61102000). They assume cotton garments.
 */
const HSN_CODE: Readonly<Record<CartLine['product'], string>> = { tee: '61091000', hoodie: '61102000' };

/** The countries checkout offers outside India, as Shiprocket names them, with their dialling codes. */
const DESTINATIONS: Readonly<Record<string, { readonly name: string; readonly dialCode: string }>> = {
  US: { name: 'United States', dialCode: '1' },
  GB: { name: 'United Kingdom', dialCode: '44' },
  CA: { name: 'Canada', dialCode: '1' },
  AU: { name: 'Australia', dialCode: '61' },
  AE: { name: 'United Arab Emirates', dialCode: '971' },
  SG: { name: 'Singapore', dialCode: '65' },
  DE: { name: 'Germany', dialCode: '49' },
  FR: { name: 'France', dialCode: '33' },
  NL: { name: 'Netherlands', dialCode: '31' },
  BD: { name: 'Bangladesh', dialCode: '880' },
  NZ: { name: 'New Zealand', dialCode: '64' },
};

/**
 * How each parcel is declared to customs: a commercial sale (purpose_of_shipment 2, reasonOfExport 3), priced FOB.
 * The optional tax status (igstPaymentStatus) and export incentive fields are left out, as they depend on the
 * shop's own GST registration.
 */
const EXPORT_DECLARATION = {
  order_type: 1,
  is_order_revamp: 1,
  is_document: 0,
  delivery_challan: false,
  purpose_of_shipment: 2,
  reasonOfExport: 3,
  Terms_Of_Invoice: 'FOB',
  is_insurance_opt: false,
} as const;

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

/** The order as Shiprocket's international adhoc endpoint takes it. */
export type InternationalOrder = Omit<AdhocOrder, 'shipping_is_billing' | 'order_items'> &
  typeof EXPORT_DECLARATION & {
    readonly isd_code: string;
    readonly shipping_is_billing: 1;
    readonly shipping_customer_name: string;
    readonly shipping_last_name: string;
    readonly shipping_address: string;
    readonly shipping_city: string;
    readonly shipping_pincode: string;
    readonly shipping_state: string;
    readonly shipping_country: string;
    readonly shipping_email: string;
    readonly shipping_phone: string;
    readonly order_items: ReadonlyArray<AdhocOrder['order_items'][number] & { readonly hsn: string }>;
    readonly shipping_charges: number;
    readonly currency: 'USD';
  };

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
  createInternationalOrder(order: InternationalOrder): Promise<ShipmentRef>;
}

/** What routing needs to send an international order; testPrices matches the checkout that took the payment. */
export interface InternationalShipping {
  readonly client: ShiprocketClient;
  readonly testPrices: boolean;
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

/** International orders are created only when switched on, so a deploy alone never adds orders to the account. */
export function internationalSettingsFrom(env: Readonly<Record<string, string | undefined>>): ShiprocketSettings | null {
  return env['SHIPROCKET_INTERNATIONAL'] === 'on' ? settingsFrom(env) : null;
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

function splitName(name: string): readonly [string, string] {
  const [first = name, ...rest] = name.trim().split(/\s+/);
  return [first, rest.join(' ')];
}

function itemFor(line: CartLine, currency: Currency, testPrices: boolean): AdhocOrder['order_items'][number] {
  const price = unitPrice(line.product, line.fit, line.size, currency, testPrices);
  if (price === null) throw new ShippingDetailsError('An item in the order has no price.');
  return {
    name: `${line.product === 'tee' ? 'T-shirt' : 'Hoodie'}, ${line.size}, ${line.colour}, ${line.sketch}`,
    sku: `${line.product}-${line.fit}-${line.size}-${line.colour}`.toLowerCase(),
    units: line.quantity,
    selling_price: price,
  };
}

function parcelFor(lines: readonly CartLine[]): Pick<AdhocOrder, 'length' | 'breadth' | 'height' | 'weight'> {
  const weight = lines.reduce((sum, line) => sum + ITEM_PARCEL[line.product].weight * line.quantity, 0);
  const height = lines.reduce((sum, line) => sum + ITEM_PARCEL[line.product].height * line.quantity, 0);
  return { length: BOX_LENGTH, breadth: BOX_BREADTH, height: Math.max(1, height), weight: Math.round(weight * 1000) / 1000 };
}

/** Builds the Shiprocket order for a paid order from India. Throws ShippingDetailsError if it cannot be sent as it is. */
export function adhocOrderFor(order: OrderRecord, pickupLocation: string, testPrices: boolean): AdhocOrder {
  const { customer, lines } = order;
  if (!/^\d{6}$/.test(customer.postcode)) throw new ShippingDetailsError('The postcode is not a six digit Indian pincode.');

  const [firstName, lastName] = splitName(customer.name);
  const items = lines.map((line) => itemFor(line, 'INR', testPrices));

  return {
    order_id: order.orderId,
    order_date: indianDateTime(order.createdAt),
    pickup_location: pickupLocation,
    billing_customer_name: firstName,
    billing_last_name: lastName,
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
    ...parcelFor(lines),
  };
}

/** Builds the Shiprocket order for a paid order from abroad. Throws ShippingDetailsError if it cannot be sent as it is. */
export function internationalOrderFor(order: OrderRecord, pickupLocation: string, testPrices: boolean): InternationalOrder {
  const { customer, lines } = order;
  const destination = DESTINATIONS[customer.country];
  if (!destination) throw new ShippingDetailsError('The shop does not ship to this country through Shiprocket.');
  const prefix = `+${destination.dialCode}`;
  if (!customer.phone.startsWith(prefix)) {
    throw new ShippingDetailsError('The phone number does not start with the dialling code of the delivery country.');
  }
  const phone = customer.phone.slice(prefix.length);

  const [firstName, lastName] = splitName(customer.name);
  const listed = lines.map((line) => ({ ...itemFor(line, 'USD', testPrices), hsn: HSN_CODE[line.product] }));
  const totalOf = (of: typeof listed): number => toCents(of.reduce((sum, item) => sum + item.selling_price * item.units, 0));
  // customs must see what was really paid, so a discount is shared out over the pieces
  const listTotal = totalOf(listed);
  const kept = order.discount && listTotal > 0 ? 1 - order.discount / listTotal : 1;
  const items = listed.map((item) => ({ ...item, selling_price: toCents(item.selling_price * kept) }));
  const itemsTotal = totalOf(items);
  const shippingCharges = toCents(order.amount - itemsTotal);
  if (shippingCharges < 0) throw new ShippingDetailsError('The amount paid is less than the items now cost, so check the order.');

  return {
    ...EXPORT_DECLARATION,
    order_id: order.orderId,
    order_date: indianDateTime(order.createdAt),
    pickup_location: pickupLocation,
    isd_code: prefix,
    billing_customer_name: firstName,
    billing_last_name: lastName,
    billing_address: customer.address,
    billing_city: customer.city,
    billing_pincode: customer.postcode,
    billing_state: customer.state,
    billing_country: destination.name,
    billing_email: customer.email,
    billing_phone: phone,
    shipping_is_billing: 1,
    shipping_customer_name: firstName,
    shipping_last_name: lastName,
    shipping_address: customer.address,
    shipping_city: customer.city,
    shipping_pincode: customer.postcode,
    shipping_state: customer.state,
    shipping_country: destination.name,
    shipping_email: customer.email,
    shipping_phone: phone,
    order_items: items,
    payment_method: 'Prepaid',
    currency: 'USD',
    sub_total: itemsTotal,
    shipping_charges: shippingCharges,
    ...parcelFor(lines),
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

  const send = (path: string, body: AdhocOrder | InternationalOrder, bearer: string): Promise<Response> =>
    fetchFn(`${settings.apiUrl}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json', authorization: `Bearer ${bearer}` },
      body: JSON.stringify(body),
    });

  const create = async (path: string, order: AdhocOrder | InternationalOrder): Promise<ShipmentRef> => {
    let response = await send(path, order, await currentToken());
    if (response.status === 401) response = await send(path, order, await login());
    const data = (await response.json().catch(() => ({}))) as { order_id?: unknown; shipment_id?: unknown; message?: unknown };
    if (!response.ok) {
      throw new ShiprocketError(response.status, typeof data.message === 'string' ? data.message : 'Shiprocket refused the order.');
    }
    if (typeof data.order_id !== 'number' || typeof data.shipment_id !== 'number') {
      throw new ShiprocketError(response.status, 'Shiprocket answered without an order number.');
    }
    return { orderId: data.order_id, shipmentId: data.shipment_id };
  };

  return {
    pickupLocation: settings.pickupLocation,
    createOrder: (order) => create('/orders/create/adhoc', order),
    createInternationalOrder: (order) => create('/international/orders/create/adhoc', order),
  };
}

/**
 * Decides what happens to a paid order after the owner has been emailed. Indian orders are shipped by the shop,
 * which acts on the owner email. International orders are created in Shiprocket when that is switched on;
 * otherwise, or when Shiprocket cannot take one, they are flagged for a person.
 */
export async function fulfilPaidOrder(order: OrderRecord, international: InternationalShipping | null = null): Promise<FulfilResult> {
  if (order.customer.country === 'IN') return { status: 'skipped', reason: 'Indian orders are shipped by the shop; the owner is emailed.' };
  if (!international) {
    return { status: 'needs-attention', reason: 'International orders are not switched on for Shiprocket, so this order needs a person to ship it.' };
  }
  const { client, testPrices } = international;
  try {
    const ref = await client.createInternationalOrder(internationalOrderFor(order, client.pickupLocation, testPrices));
    return { status: 'created', ...ref };
  } catch (error) {
    if (error instanceof ShippingDetailsError || error instanceof ShiprocketError) return { status: 'needs-attention', reason: error.message };
    throw error;
  }
}
