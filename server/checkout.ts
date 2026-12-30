/**
 * Payment logic, independent of where it runs: the Vercel functions in /api and the local preview both
 * call these. The secret key is only ever read here, on the server.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { MAX_LINES, cartTotal, currencyFor, describeLine, formatMoney, parseLine, shippingFor, toCents, welcomeDiscount, WELCOME_DISCOUNT_PERCENT, type CartLine, type Currency } from '../src/pricing';
import { parseCustomer, type Customer } from './customer';
import { isWelcomeEligible, type Subscribe, type WelcomeEligible } from './subscribers';

export type { Customer } from './customer';

export type Mode = 'mock' | 'sandbox' | 'production' | 'off';

export interface Env {
  readonly appId?: string | undefined;
  readonly secret?: string | undefined;
  readonly cashfreeEnv?: string | undefined;
  /** Must be switched on before real money: set once paid orders are recorded somewhere. */
  readonly ordersEnabled?: boolean | undefined;
  /** Simulated payments. Only the local preview sets this. */
  readonly allowMock: boolean;
  readonly siteUrl: string;
  /** While set, an order for one piece from this email is charged ₹1, to try a real payment. Remove it afterwards. */
  readonly oneRupeeTestEmail?: string | undefined;
}


export interface OrderRecord {
  readonly orderId: string;
  readonly createdAt: string;
  readonly amount: number;
  readonly currency: Currency;
  readonly customer: Customer;
  readonly lines: readonly CartLine[];
  readonly summary: readonly string[];
  /** Taken off the pieces, when the welcome discount was given. */
  readonly discount?: number;
  status: string;
}

export interface Deps {
  readonly fetch: typeof fetch;
  readonly newId: () => string;
  readonly store: {
    readonly save: (record: OrderRecord) => Promise<void>;
    readonly get: (orderId: string) => Promise<OrderRecord | null>;
    /** Absent where no subscriber list can be kept, and then nobody gets the discount. */
    readonly subscribe?: Subscribe;
    readonly welcomeEligible?: WelcomeEligible;
  };
}

export interface ApiResult {
  readonly status: number;
  readonly body: unknown;
}

const API_VERSION = '2025-01-01';
const BASE_URL = { sandbox: 'https://sandbox.cashfree.com/pg', production: 'https://api.cashfree.com/pg' } as const;

export function modeFor(env: Env): Mode {
  if (!env.appId || !env.secret) return env.allowMock ? 'mock' : 'off';
  if (env.cashfreeEnv !== 'production') return 'sandbox';
  return env.ordersEnabled ? 'production' : 'off';
}

const usesTestPrices = (mode: Mode): boolean => mode === 'mock' || mode === 'sandbox';

export function getConfig(env: Env): ApiResult {
  const mode = modeFor(env);
  return { status: 200, body: { mode, testPrices: usesTestPrices(mode) } };
}

const fail = (status: number, error: string): ApiResult => ({ status, body: { error } });

const cashfreeHeaders = (env: Env): Record<string, string> => ({
  'content-type': 'application/json',
  accept: 'application/json',
  'x-api-version': API_VERSION,
  'x-client-id': env.appId ?? '',
  'x-client-secret': env.secret ?? '',
});

export async function createOrder(input: unknown, env: Env, deps: Deps): Promise<ApiResult> {
  const mode = modeFor(env);
  if (mode === 'off') return fail(503, 'Online payment is not set up yet.');

  const body = (typeof input === 'object' && input !== null ? input : {}) as { lines?: unknown; customer?: unknown };
  if (!Array.isArray(body.lines) || body.lines.length === 0) return fail(400, 'Your cart is empty.');
  if (body.lines.length > MAX_LINES) return fail(400, 'That is too many items for one order.');
  const lines: CartLine[] = [];
  for (const value of body.lines) {
    const line = parseLine(value);
    if (!line) return fail(400, 'Something in your cart is no longer available. Please remove it and add it again.');
    lines.push(line);
  }
  const customer = parseCustomer(body.customer);
  if (typeof customer === 'string') return fail(400, customer);

  const currency = currencyFor(customer.country);
  const items = cartTotal(lines, currency, usesTestPrices(mode));
  if (items === null) return fail(503, 'Prices are not announced yet.');
  const shipping = shippingFor(customer.country, usesTestPrices(mode));
  if (shipping === null) return fail(503, 'Shipping to that country is not announced yet.');
  // one piece only, so a whole cart can never be had for a rupee
  const testCharge =
    currency === 'INR' &&
    lines.length === 1 &&
    lines[0]?.quantity === 1 &&
    env.oneRupeeTestEmail !== undefined &&
    env.oneRupeeTestEmail.trim().toLowerCase() === customer.email.toLowerCase();
  const eligible = !testCharge && (await isWelcomeEligible(customer.email.toLowerCase(), deps.store.welcomeEligible));
  const discount = eligible ? welcomeDiscount(items) : 0;
  const amount = testCharge ? 1 : toCents(items - discount + shipping);

  const id = deps.newId();
  const orderId = `MT-${id}`;
  const record: OrderRecord = {
    orderId,
    createdAt: new Date().toISOString(),
    amount,
    currency,
    customer,
    lines,
    summary: [
      ...lines.map((line) => `${line.quantity} x ${describeLine(line)}`),
      ...(discount > 0 ? [`Welcome discount (${WELCOME_DISCOUNT_PERCENT}%): -${formatMoney(discount, currency)}`] : []),
      ...(shipping > 0 ? [`Shipping: ${formatMoney(shipping, currency)}`] : []),
      ...(testCharge ? ['Test order, charged ₹1'] : []),
    ],
    ...(discount > 0 ? { discount } : {}),
    status: 'ACTIVE',
  };

  if (mode === 'mock') {
    await deps.store.save(record);
    return { status: 200, body: { mode, orderId, paymentSessionId: null } };
  }

  const response = await deps.fetch(`${BASE_URL[mode]}/orders`, {
    method: 'POST',
    headers: cashfreeHeaders(env),
    body: JSON.stringify({
      order_id: orderId,
      order_amount: amount,
      order_currency: currency,
      customer_details: {
        customer_id: `c${id}`,
        customer_name: customer.name,
        customer_email: customer.email,
        customer_phone: customer.phone,
      },
      order_meta: { return_url: `${env.siteUrl}/order?order_id=${orderId}` },
      order_note: record.summary.join('; ').slice(0, 200),
      // the delivery address travels with the payment, so the shop's payment notice can show where to send the order
      order_tags: { delivery_address: `${customer.address}, ${customer.city}, ${customer.state} ${customer.postcode}, ${customer.country}`.slice(0, 255) },
    }),
  });
  const data = (await response.json().catch(() => ({}))) as { payment_session_id?: unknown; message?: unknown };
  if (!response.ok || typeof data.payment_session_id !== 'string') {
    console.error(`Cashfree refused order ${orderId}: ${response.status} ${String(data.message ?? '')}`);
    return fail(502, 'The payment service could not start the order. Please try again shortly.');
  }
  await deps.store.save(record);
  return { status: 200, body: { mode, orderId, paymentSessionId: data.payment_session_id } };
}

export async function orderStatus(orderId: string, env: Env, deps: Deps): Promise<ApiResult> {
  if (!/^[A-Za-z0-9_-]{3,45}$/.test(orderId)) return fail(400, 'That order number is not valid.');
  const mode = modeFor(env);
  if (mode === 'off') return fail(503, 'Online payment is not set up yet.');
  if (mode === 'mock') {
    const record = await deps.store.get(orderId);
    return record ? { status: 200, body: { orderId, status: record.status, mode } } : fail(404, 'Order not found.');
  }
  const response = await deps.fetch(`${BASE_URL[mode]}/orders/${orderId}`, { headers: cashfreeHeaders(env) });
  const data = (await response.json().catch(() => ({}))) as { order_status?: unknown };
  if (!response.ok || typeof data.order_status !== 'string') return fail(502, 'We could not check the payment yet.');
  return { status: 200, body: { orderId, status: data.order_status, mode } };
}

/** Cashfree signs the timestamp followed by the raw body with the secret key (HMAC SHA-256, base64). */
export function verifyWebhook(rawBody: string, timestamp: string, signature: string, secret: string): boolean {
  const expected = Buffer.from(createHmac('sha256', secret).update(`${timestamp}${rawBody}`).digest('base64'));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
