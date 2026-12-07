/**
 * Payment logic, independent of where it runs: the Vercel functions in /api and the local preview both
 * call these. The secret key is only ever read here, on the server.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { MAX_LINES, cartTotal, currencyFor, describeLine, parseLine, type CartLine, type Currency } from '../src/pricing.js';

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
}

export interface Customer {
  readonly name: string;
  readonly email: string;
  readonly phone: string;
  readonly address: string;
  readonly city: string;
  readonly state: string;
  readonly postcode: string;
  readonly country: string;
}

export interface OrderRecord {
  readonly orderId: string;
  readonly createdAt: string;
  readonly amount: number;
  readonly currency: Currency;
  readonly customer: Customer;
  readonly lines: readonly CartLine[];
  readonly summary: readonly string[];
  status: string;
}

export interface Deps {
  readonly fetch: typeof fetch;
  readonly newId: () => string;
  readonly store: {
    readonly save: (record: OrderRecord) => Promise<void>;
    readonly get: (orderId: string) => Promise<OrderRecord | null>;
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

/** Returns the cleaned customer, or a message saying which detail needs fixing. */
function parseCustomer(value: unknown): Customer | string {
  const raw = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  const text = (key: string): string => (typeof raw[key] === 'string' ? (raw[key] as string).trim() : '');
  const customer: Customer = {
    name: text('name'),
    email: text('email'),
    phone: text('phone').replace(/[\s()-]/g, ''),
    address: text('address'),
    city: text('city'),
    state: text('state'),
    postcode: text('postcode'),
    country: text('country').toUpperCase(),
  };
  if (customer.name.length < 3 || customer.name.length > 100) return 'Please enter your full name.';
  if (customer.email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) return 'Please enter a valid email address.';
  if (!/^[A-Z]{2}$/.test(customer.country)) return 'Please choose a country.';
  const phoneOk = customer.country === 'IN' ? /^(\+91)?[6-9]\d{9}$/.test(customer.phone) : /^\+\d{8,15}$/.test(customer.phone);
  if (!phoneOk) {
    return customer.country === 'IN'
      ? 'Please enter a 10 digit Indian mobile phone number.'
      : 'Please enter your phone number with its country code, starting with +.';
  }
  if (customer.address.length < 5 || customer.address.length > 200) return 'Please enter your street address.';
  if (customer.city.length < 2 || customer.city.length > 80) return 'Please enter your city.';
  if (customer.state.length < 2 || customer.state.length > 80) return 'Please enter your state or region.';
  if (!/^[A-Za-z0-9 -]{3,12}$/.test(customer.postcode)) return 'Please enter a valid postcode.';
  return customer;
}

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
  const amount = cartTotal(lines, currency, usesTestPrices(mode));
  if (amount === null) return fail(503, 'Prices are not announced yet.');

  const id = deps.newId();
  const orderId = `MT-${id}`;
  const record: OrderRecord = {
    orderId,
    createdAt: new Date().toISOString(),
    amount,
    currency,
    customer,
    lines,
    summary: lines.map((line) => `${line.quantity} x ${describeLine(line)}`),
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
      order_meta: { return_url: `${env.siteUrl}/order.html?order_id=${orderId}` },
      order_note: record.summary.join('; ').slice(0, 200),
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
