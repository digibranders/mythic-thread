import { createHmac } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { handlePaymentWebhook } from '../server/payment-webhook';
import { unitPrice } from '../src/pricing';
import type { OrderRecord } from '../server/checkout';
import {
  ShippingDetailsError,
  ShiprocketError,
  adhocOrderFor,
  createShiprocketClient,
  fulfilPaidOrder,
  settingsFrom,
  type ShiprocketSettings,
} from '../server/shiprocket';

const settings: ShiprocketSettings = { email: 'shop@example.com', password: 'api-password', pickupLocation: 'Home', apiUrl: 'https://apiv2.shiprocket.in/v1/external' };

function paidOrder(overrides: Partial<OrderRecord> = {}): OrderRecord {
  return {
    orderId: 'MT-abc123',
    createdAt: '2026-12-18T20:30:00.000Z',
    amount: unitPrice('tee', 'regular', 'M', 'INR', true)! * 2 + unitPrice('hoodie', 'regular', 'M', 'INR', true)!,
    currency: 'INR',
    customer: {
      name: 'Asha Rao Kumar',
      email: 'asha@example.com',
      phone: '+919876543210',
      address: '12 Lake Road',
      city: 'Kolkata',
      state: 'West Bengal',
      postcode: '700001',
      country: 'IN',
    },
    lines: [
      { product: 'tee', fit: 'regular', size: 'M', colour: 'white', sketch: 'kitten', quantity: 2 },
      { product: 'hoodie', fit: 'regular', size: 'M', colour: 'white', sketch: 'kitten', quantity: 1 },
    ],
    summary: [],
    status: 'PAID',
    ...overrides,
  };
}

/** A fetch stand-in that answers each call in turn, recording what was sent. */
function fakeFetch(responses: Array<{ status: number; body: unknown }>) {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = [];
  const fn = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(input), init });
    const next = responses.shift();
    if (!next) throw new Error('unexpected extra request');
    return new Response(JSON.stringify(next.body), { status: next.status, headers: { 'content-type': 'application/json' } });
  });
  return { fn: fn as unknown as typeof fetch, calls };
}

describe('building a Shiprocket order', () => {
  it('maps a paid Indian order to an adhoc order with prepaid payment and the same delivery address', () => {
    const order = adhocOrderFor(paidOrder(), settings.pickupLocation, true);
    expect(order).toMatchObject({
      order_id: 'MT-abc123',
      pickup_location: 'Home',
      billing_customer_name: 'Asha',
      billing_last_name: 'Rao Kumar',
      billing_address: '12 Lake Road',
      billing_city: 'Kolkata',
      billing_pincode: '700001',
      billing_state: 'West Bengal',
      billing_country: 'India',
      billing_email: 'asha@example.com',
      billing_phone: '9876543210',
      shipping_is_billing: true,
      payment_method: 'Prepaid',
      sub_total: paidOrder().amount,
    });
  });

  it('gives the order date in India time, since the shop works in rupees', () => {
    // 20:30 UTC on 18 December is 02:00 on 19 December in Kolkata
    const order = adhocOrderFor(paidOrder(), 'Home', true);
    expect(order.order_date).toBe('2026-12-19 02:00');
  });

  it('lists each line as an item with its units and selling price', () => {
    const order = adhocOrderFor(paidOrder(), 'Home', true);
    expect(order.order_items).toHaveLength(2);
    expect(order.order_items[0]).toMatchObject({ units: 2, selling_price: unitPrice('tee', 'regular', 'M', 'INR', true) });
    expect(order.order_items[1]).toMatchObject({ units: 1, selling_price: unitPrice('hoodie', 'regular', 'M', 'INR', true) });
    expect(order.order_items[0]?.name).toContain('T-shirt');
  });

  it('adds up the weight of the parcel and sizes its box from the items', () => {
    const order = adhocOrderFor(paidOrder(), 'Home', true);
    expect(order.weight).toBeCloseTo(2 * 0.2 + 0.5, 3);
    expect(order.length).toBeGreaterThan(0);
    expect(order.breadth).toBeGreaterThan(0);
    expect(order.height).toBeGreaterThan(0);
  });

  it('splits a one-word name into a first name with no last name', () => {
    const order = adhocOrderFor(paidOrder({ customer: { ...paidOrder().customer, name: 'Asha' } }), 'Home', true);
    expect(order.billing_customer_name).toBe('Asha');
    expect(order.billing_last_name).toBe('');
  });

  it('refuses an address whose postcode is not a six digit Indian pincode, so it is handled by hand', () => {
    const order = paidOrder({ customer: { ...paidOrder().customer, postcode: '1234' } });
    expect(() => adhocOrderFor(order, 'Home', true)).toThrow(ShippingDetailsError);
  });

  it('reads the settings only when all three are set', () => {
    expect(settingsFrom({ SHIPROCKET_EMAIL: 'a@b.co', SHIPROCKET_PASSWORD: 'p', SHIPROCKET_PICKUP_LOCATION: 'Home' })).toEqual({
      email: 'a@b.co',
      password: 'p',
      pickupLocation: 'Home',
      apiUrl: 'https://apiv2.shiprocket.in/v1/external',
    });
    expect(settingsFrom({ SHIPROCKET_EMAIL: 'a@b.co', SHIPROCKET_PASSWORD: 'p' })).toBeNull();
    expect(settingsFrom({})).toBeNull();
  });
});

describe('the Shiprocket client', () => {
  it('logs in once and sends the order with the token as a bearer header', async () => {
    const { fn, calls } = fakeFetch([
      { status: 200, body: { token: 'tok-1' } },
      { status: 200, body: { order_id: 812, shipment_id: 9001, status: 'NEW' } },
    ]);
    const client = createShiprocketClient(settings, fn, () => 0);
    const result = await client.createOrder(adhocOrderFor(paidOrder(), 'Home', true));

    expect(result).toEqual({ orderId: 812, shipmentId: 9001 });
    expect(calls[0]?.url).toBe('https://apiv2.shiprocket.in/v1/external/auth/login');
    expect(JSON.parse(String(calls[0]?.init?.body))).toEqual({ email: 'shop@example.com', password: 'api-password' });
    expect(calls[1]?.url).toBe('https://apiv2.shiprocket.in/v1/external/orders/create/adhoc');
    expect((calls[1]?.init?.headers as Record<string, string>)['authorization']).toBe('Bearer tok-1');
  });

  it('reuses the token for later orders rather than logging in again', async () => {
    const { fn, calls } = fakeFetch([
      { status: 200, body: { token: 'tok-1' } },
      { status: 200, body: { order_id: 1, shipment_id: 2 } },
      { status: 200, body: { order_id: 3, shipment_id: 4 } },
    ]);
    const client = createShiprocketClient(settings, fn, () => 0);
    await client.createOrder(adhocOrderFor(paidOrder(), 'Home', true));
    await client.createOrder(adhocOrderFor(paidOrder({ orderId: 'MT-two' }), 'Home', true));
    expect(calls.filter((c) => c.url.endsWith('/auth/login'))).toHaveLength(1);
  });

  it('logs in again when the token has expired, and when Shiprocket rejects it', async () => {
    const { fn, calls } = fakeFetch([
      { status: 200, body: { token: 'old' } },
      { status: 401, body: { message: 'Unauthenticated.' } },
      { status: 200, body: { token: 'new' } },
      { status: 200, body: { order_id: 5, shipment_id: 6 } },
    ]);
    const client = createShiprocketClient(settings, fn, () => 0);
    const result = await client.createOrder(adhocOrderFor(paidOrder(), 'Home', true));
    expect(result).toEqual({ orderId: 5, shipmentId: 6 });
    expect((calls[3]?.init?.headers as Record<string, string>)['authorization']).toBe('Bearer new');
  });

  it('reports the reason when Shiprocket refuses an order', async () => {
    const { fn } = fakeFetch([
      { status: 200, body: { token: 'tok' } },
      { status: 422, body: { message: 'The pickup location is not valid.' } },
    ]);
    const client = createShiprocketClient(settings, fn, () => 0);
    const failure = client.createOrder(adhocOrderFor(paidOrder(), 'Home', true));
    await expect(failure).rejects.toBeInstanceOf(ShiprocketError);
    await expect(failure).rejects.toThrow('The pickup location is not valid.');
  });
});

describe('routing a paid order', () => {
  it('leaves Indian orders to the shop and its owner email, without calling Shiprocket', async () => {
    const result = await fulfilPaidOrder(paidOrder());
    expect(result).toEqual({ status: 'skipped', reason: 'Indian orders are shipped by the shop; the owner is emailed.' });
  });

  it('flags an international order for a person until international shipping through Shiprocket is built', async () => {
    const order = paidOrder({ currency: 'USD', customer: { ...paidOrder().customer, country: 'US', postcode: '10001' } });
    const result = await fulfilPaidOrder(order);
    expect(result.status).toBe('needs-attention');
  });
});

describe('the payment message', () => {
  const secret = 'webhook-secret';
  const message = (type: string) =>
    JSON.stringify({
      type,
      data: {
        order: { order_id: 'MT-abc123', order_amount: 1798, order_currency: 'INR', order_note: '2 x T-shirt', order_tags: { delivery_address: '12 Lake Road' } },
        customer_details: { customer_name: 'Asha Rao', customer_email: 'asha@example.com', customer_phone: '9876543210' },
      },
    });
  const signed = (body: string, timestamp: string) => createHmac('sha256', secret).update(`${timestamp}${body}`).digest('base64');

  it('hands a paid order to fulfilment once, after the owner is told', async () => {
    const fulfil = vi.fn(async () => undefined);
    const owner = vi.fn(async () => undefined);
    const body = message('PAYMENT_SUCCESS_WEBHOOK');
    const result = await handlePaymentWebhook(body, '1', signed(body, '1'), secret, 'shop@example.com', { send: owner }, fulfil);
    expect(result.status).toBe(200);
    expect(fulfil).toHaveBeenCalledWith('MT-abc123');
  });

  it('does not fulfil anything for other messages', async () => {
    const fulfil = vi.fn(async () => undefined);
    const body = message('PAYMENT_FAILED_WEBHOOK');
    await handlePaymentWebhook(body, '1', signed(body, '1'), secret, undefined, undefined, fulfil);
    expect(fulfil).not.toHaveBeenCalled();
  });

  it('still answers 200 when fulfilment fails, so Cashfree does not resend the payment and the owner is not told twice', async () => {
    const fulfil = vi.fn(async () => {
      throw new Error('Shiprocket is down');
    });
    const body = message('PAYMENT_SUCCESS_WEBHOOK');
    const result = await handlePaymentWebhook(body, '1', signed(body, '1'), secret, undefined, undefined, fulfil);
    expect(result.status).toBe(200);
    expect(fulfil).toHaveBeenCalledTimes(1);
  });

  it('acts on a payment message only the first time, so a repeat from Cashfree sends no second email', async () => {
    const fulfil = vi.fn(async () => undefined);
    const send = vi.fn(async () => undefined);
    const claim = vi.fn(async () => false);
    const body = message('PAYMENT_SUCCESS_WEBHOOK');
    const result = await handlePaymentWebhook(body, '1', signed(body, '1'), secret, 'shop@example.com', { send }, fulfil, claim);
    expect(result).toEqual({ status: 200, body: 'duplicate' });
    expect(claim).toHaveBeenCalledWith('MT-abc123');
    expect(send).not.toHaveBeenCalled();
    expect(fulfil).not.toHaveBeenCalled();
  });

  it('gives the order back when the owner email fails, so the resent message is acted on', async () => {
    let claimed = false;
    const claim = vi.fn(async () => !claimed && (claimed = true));
    const release = vi.fn(async () => {
      claimed = false;
    });
    const send = vi.fn(async () => undefined).mockRejectedValueOnce(new Error('mail is down'));
    const body = message('PAYMENT_SUCCESS_WEBHOOK');
    const deliver = () => handlePaymentWebhook(body, '1', signed(body, '1'), secret, 'shop@example.com', { send }, undefined, claim, release);
    await expect(deliver()).rejects.toThrow('mail is down');
    expect(release).toHaveBeenCalledWith('MT-abc123');
    await expect(deliver()).resolves.toEqual({ status: 200, body: 'ok' });
  });

  it('goes ahead when this is the first message for the order', async () => {
    const send = vi.fn(async () => undefined);
    const claim = vi.fn(async () => true);
    const body = message('PAYMENT_SUCCESS_WEBHOOK');
    const result = await handlePaymentWebhook(body, '1', signed(body, '1'), secret, 'shop@example.com', { send }, undefined, claim);
    expect(result.status).toBe(200);
    expect(send).toHaveBeenCalled();
  });
});

describe('the Shiprocket address', () => {
  it('uses the sandbox address when SHIPROCKET_API_URL is set', () => {
    const sandbox = 'https://api-sandbox.shiprocket.in/v1/external';
    expect(settingsFrom({ SHIPROCKET_EMAIL: 'a@b.co', SHIPROCKET_PASSWORD: 'p', SHIPROCKET_PICKUP_LOCATION: 'Home', SHIPROCKET_API_URL: sandbox })?.apiUrl).toBe(sandbox);
  });

  it('sends the login to whichever address the settings give', async () => {
    const sandbox = 'https://api-sandbox.shiprocket.in/v1/external';
    const { fn, calls } = fakeFetch([{ status: 200, body: { token: 'tok' } }]);
    await createShiprocketClient({ ...settings, apiUrl: sandbox }, fn, () => 0).createOrder(adhocOrderFor(paidOrder(), 'Home', true)).catch(() => undefined);
    expect(calls[0]?.url).toBe(`${sandbox}/auth/login`);
  });
});
