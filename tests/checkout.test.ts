import { createHmac } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { cartTotal, currencyFor, parseLine, unitPrice } from '../src/pricing';
import { createOrder, getConfig, modeFor, orderStatus, verifyWebhook, type Deps, type Env, type OrderRecord } from '../server/checkout';

const line = { product: 'tee', fit: 'regular', size: 'M', colour: 'white', sketch: 'kitten', quantity: 2 };
const customer = {
  name: 'Asha Rao',
  email: 'asha@example.com',
  phone: '9876543210',
  address: '12 Lake Road',
  city: 'Kolkata',
  state: 'West Bengal',
  postcode: '700001',
  country: 'IN',
};
const local: Env = { allowMock: true, siteUrl: 'http://localhost:5176' };
const sandbox: Env = { ...local, appId: 'id', secret: 'secret' };

function deps(fetcher: typeof fetch = vi.fn()): Deps & { saved: OrderRecord[] } {
  const saved: OrderRecord[] = [];
  return {
    saved,
    fetch: fetcher,
    newId: () => 'abc123',
    store: {
      save: async (record) => void saved.push(record),
      get: async (id) => saved.find((o) => o.orderId === id) ?? null,
    },
  };
}

describe('pricing', () => {
  it('has no price until one is set, unless test prices are on', () => {
    // the crop top has no dollar price yet, so only a test mode can sell it abroad
    expect(unitPrice('tee', 'crop', 'M', 'USD', false)).toBeNull();
    expect(unitPrice('tee', 'crop', 'M', 'USD', true)).toBe(20);
    expect(unitPrice('tee', 'crop', 'M', 'INR', false)).toBe(2300);
    expect(unitPrice('tee', 'regular', 'M', 'INR', false)).toBe(2750);
    expect(unitPrice('tee', 'kids', '36-48m', 'INR', false)).toBe(2450);
    expect(unitPrice('tee', 'kids', '5-6y', 'INR', false)).toBe(2650);
    expect(unitPrice('hoodie', 'hoodie', 'M', 'INR', false)).toBe(4850);
  });

  it('charges rupees in India and dollars elsewhere', () => {
    expect(currencyFor('IN')).toBe('INR');
    expect(currencyFor('GB')).toBe('USD');
  });

  it('totals the quantity of every line', () => {
    const parsed = parseLine(line);
    expect(parsed).not.toBeNull();
    expect(cartTotal([parsed!], 'INR', true)).toBe(5500);
  });

  it('rejects things that are not for sale', () => {
    expect(parseLine({ ...line, size: '9XL' })).toBeNull();
    expect(parseLine({ ...line, fit: 'cape' })).toBeNull();
    expect(parseLine({ ...line, colour: 'neon' })).toBeNull();
    expect(parseLine({ ...line, sketch: 'ganesha' })).toBeNull();
    expect(parseLine({ ...line, quantity: 0 })).toBeNull();
    expect(parseLine({ ...line, quantity: 1.5 })).toBeNull();
    expect(parseLine({ ...line, quantity: 11 })).toBeNull();
  });
});

describe('payment mode', () => {
  it('simulates payments only where that is allowed', () => {
    expect(modeFor(local)).toBe('mock');
    expect(modeFor({ ...local, allowMock: false })).toBe('off');
  });

  it('will not take real money until order recording is switched on', () => {
    expect(modeFor({ ...sandbox, cashfreeEnv: 'production' })).toBe('off');
    expect(modeFor({ ...sandbox, cashfreeEnv: 'production', ordersEnabled: true })).toBe('production');
    expect(modeFor(sandbox)).toBe('sandbox');
    expect(getConfig(sandbox).body).toEqual({ mode: 'sandbox', testPrices: true });
  });
});

describe('creating an order', () => {
  it('records a simulated order with a total worked out on the server', async () => {
    const d = deps();
    const result = await createOrder({ lines: [{ ...line, price: 1 }], customer }, local, d);
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({ mode: 'mock', orderId: 'MT-abc123' });
    expect(d.saved[0]).toMatchObject({ amount: 5500, currency: 'INR', status: 'ACTIVE' });
  });

  it('sends Cashfree the order and hands back the session id', async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ payment_session_id: 'session_x' }), { status: 200 }));
    const result = await createOrder({ lines: [line], customer }, sandbox, deps(fetcher as unknown as typeof fetch));
    expect(result.body).toMatchObject({ mode: 'sandbox', paymentSessionId: 'session_x' });
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://sandbox.cashfree.com/pg/orders');
    expect(init.headers).toMatchObject({ 'x-client-id': 'id', 'x-client-secret': 'secret', 'x-api-version': '2025-01-01' });
    expect(JSON.parse(String(init.body))).toMatchObject({
      order_id: 'MT-abc123',
      order_amount: 5500,
      order_currency: 'INR',
      customer_details: { customer_id: 'cabc123', customer_phone: '9876543210' },
      order_meta: { return_url: 'http://localhost:5176/order?order_id=MT-abc123' },
    });
  });

  it('says what is wrong with the details', async () => {
    const bad = await createOrder({ lines: [line], customer: { ...customer, phone: '123' } }, local, deps());
    expect(bad.status).toBe(400);
    expect(bad.body).toMatchObject({ error: expect.stringContaining('phone') });
    const empty = await createOrder({ lines: [], customer }, local, deps());
    expect(empty.status).toBe(400);
  });

  it('refuses when payments are off, and hides the gateway error from the shopper', async () => {
    expect((await createOrder({ lines: [line], customer }, { ...local, allowMock: false }, deps())).status).toBe(503);
    const fetcher = vi.fn(async () => new Response('{"message":"authentication Failed"}', { status: 401 }));
    const failed = await createOrder({ lines: [line], customer }, sandbox, deps(fetcher as unknown as typeof fetch));
    expect(failed.status).toBe(502);
    expect(JSON.stringify(failed.body)).not.toContain('authentication');
  });
});

describe('order status and webhooks', () => {
  it('asks Cashfree for the status', async () => {
    const fetcher = vi.fn(async () => new Response('{"order_status":"PAID"}', { status: 200 }));
    const result = await orderStatus('MT-abc123', sandbox, deps(fetcher as unknown as typeof fetch));
    expect(result.body).toEqual({ orderId: 'MT-abc123', status: 'PAID', mode: 'sandbox' });
  });

  it('rejects an order id with odd characters', async () => {
    expect((await orderStatus('../x', sandbox, deps())).status).toBe(400);
  });

  it('accepts only a correctly signed webhook', () => {
    const body = '{"type":"PAYMENT_SUCCESS_WEBHOOK"}';
    const signature = createHmac('sha256', 'secret').update(`1700${body}`).digest('base64');
    expect(verifyWebhook(body, '1700', signature, 'secret')).toBe(true);
    expect(verifyWebhook(body + ' ', '1700', signature, 'secret')).toBe(false);
    expect(verifyWebhook(body, '1700', 'nope', 'secret')).toBe(false);
  });
});
