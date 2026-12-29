import { describe, expect, it, vi } from 'vitest';
import type { OrderRecord } from '../server/checkout';
import {
  ShippingDetailsError,
  ShiprocketError,
  createShiprocketClient,
  fulfilPaidOrder,
  internationalOrderFor,
  internationalSettingsFrom,
  type ShiprocketClient,
} from '../server/shiprocket';
import { unitPrice } from '../src/pricing';

const items = unitPrice('tee', 'regular', 'M', 'USD', true)! * 2 + unitPrice('hoodie', 'regular', 'M', 'USD', true)!;

function usOrder(customer: Partial<OrderRecord['customer']> = {}, overrides: Partial<OrderRecord> = {}): OrderRecord {
  return {
    orderId: 'MT-us1',
    createdAt: '2026-12-18T20:30:00.000Z',
    amount: items + 25,
    currency: 'USD',
    customer: {
      name: 'Sam Lee Carter',
      email: 'sam@example.com',
      phone: '+12125550123',
      address: '5 Main Street',
      city: 'Dallas',
      state: 'Texas',
      postcode: '75001',
      country: 'US',
      ...customer,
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

describe('building an international Shiprocket order', () => {
  it('declares what was really paid for the pieces when a discount was given', () => {
    const paid = Math.round(items * 0.9 * 100) / 100 + 25;
    const sent = internationalOrderFor(usOrder({}, { amount: paid, discount: items - Math.round(items * 0.9 * 100) / 100 }), 'home', true);
    expect(sent.shipping_charges).toBeCloseTo(25, 1);
    expect(sent.sub_total + sent.shipping_charges).toBeCloseTo(paid, 2);
    expect(sent.order_items.reduce((sum, item) => sum + item.selling_price * item.units, 0)).toBeCloseTo(sent.sub_total, 2);
  });

  it('sends the delivery address abroad, with the country named and the dialling code split from the phone', () => {
    expect(internationalOrderFor(usOrder(), 'home', true)).toMatchObject({
      order_id: 'MT-us1',
      order_date: '2026-12-19 02:00',
      pickup_location: 'home',
      isd_code: '+1',
      billing_customer_name: 'Sam',
      billing_last_name: 'Lee Carter',
      billing_country: 'United States',
      billing_phone: '2125550123',
      shipping_is_billing: 1,
      shipping_country: 'United States',
      shipping_city: 'Dallas',
      shipping_state: 'Texas',
      shipping_pincode: '75001',
      shipping_phone: '2125550123',
      shipping_email: 'sam@example.com',
      payment_method: 'Prepaid',
      currency: 'USD',
    });
  });

  it('splits what was paid into the items and the shipping charge', () => {
    const order = internationalOrderFor(usOrder(), 'home', true);
    expect(order.sub_total).toBe(items);
    expect(order.shipping_charges).toBe(25);
  });

  it('gives each garment the eight digit customs code Shiprocket requires abroad', () => {
    const order = internationalOrderFor(usOrder(), 'home', true);
    expect(order.order_items.map((item) => item.hsn)).toEqual(['61091000', '61102000']);
  });

  it('declares the parcel to customs as a commercial sale, never a gift or a sample', () => {
    const order = internationalOrderFor(usOrder(), 'home', true);
    expect(order).toMatchObject({ purpose_of_shipment: 2, reasonOfExport: 3, Terms_Of_Invoice: 'FOB' });
  });

  it('claims no tax status or export incentive that the shop has not confirmed', () => {
    const order = internationalOrderFor(usOrder(), 'home', true);
    for (const field of ['igstPaymentStatus', 'mies', 'commodity']) expect(order).not.toHaveProperty(field);
  });

  it('keeps a postcode with letters, as used in Britain', () => {
    const order = internationalOrderFor(usOrder({ country: 'GB', phone: '+447911123456', postcode: 'SW1A 1AA' }), 'home', true);
    expect(order).toMatchObject({ isd_code: '+44', billing_phone: '7911123456', shipping_pincode: 'SW1A 1AA', shipping_country: 'United Kingdom' });
  });

  it('refuses a country the shop does not list', () => {
    expect(() => internationalOrderFor(usOrder({ country: 'BR' }), 'home', true)).toThrow(ShippingDetailsError);
  });

  it('refuses a phone number whose dialling code is not the one for the country', () => {
    expect(() => internationalOrderFor(usOrder({ phone: '+447911123456' }), 'home', true)).toThrow(ShippingDetailsError);
  });

  it('refuses an order that paid less than its items cost now', () => {
    expect(() => internationalOrderFor(usOrder({}, { amount: items - 1 }), 'home', true)).toThrow(ShippingDetailsError);
  });
});

describe('switching international orders on', () => {
  const env = { SHIPROCKET_EMAIL: 'a@b.co', SHIPROCKET_PASSWORD: 'p', SHIPROCKET_PICKUP_LOCATION: 'home' };

  it('stays off with the login alone, so deploying creates no orders', () => {
    expect(internationalSettingsFrom(env)).toBeNull();
  });

  it('is on only when SHIPROCKET_INTERNATIONAL says so', () => {
    expect(internationalSettingsFrom({ ...env, SHIPROCKET_INTERNATIONAL: 'on' })?.pickupLocation).toBe('home');
    expect(internationalSettingsFrom({ SHIPROCKET_INTERNATIONAL: 'on' })).toBeNull();
  });
});

describe('the international endpoint', () => {
  it('posts to the international adhoc address', async () => {
    const responses = [new Response(JSON.stringify({ token: 't' })), new Response(JSON.stringify({ order_id: 7, shipment_id: 8 }))];
    const fn = vi.fn(async () => responses.shift()!);
    const client = createShiprocketClient(
      { email: 'a@b.co', password: 'p', pickupLocation: 'home', apiUrl: 'https://ship.test/v1/external' },
      fn as unknown as typeof fetch,
    );
    await expect(client.createInternationalOrder(internationalOrderFor(usOrder(), 'home', true))).resolves.toEqual({ orderId: 7, shipmentId: 8 });
    expect(fn).toHaveBeenLastCalledWith('https://ship.test/v1/external/international/orders/create/adhoc', expect.anything());
  });
});

describe('routing a paid international order', () => {
  const client = (createInternationalOrder: ShiprocketClient['createInternationalOrder']): ShiprocketClient => ({
    pickupLocation: 'home',
    createOrder: async () => {
      throw new Error('the domestic endpoint must not be used');
    },
    createInternationalOrder,
  });

  it('creates it in Shiprocket', async () => {
    const create = vi.fn(async () => ({ orderId: 7, shipmentId: 8 }));
    await expect(fulfilPaidOrder(usOrder(), { client: client(create), testPrices: true })).resolves.toEqual({ status: 'created', orderId: 7, shipmentId: 8 });
  });

  it('flags it for a person, with the reason, when Shiprocket refuses it', async () => {
    const create = vi.fn(async () => {
      throw new ShiprocketError(422, 'KYC is not complete.');
    });
    await expect(fulfilPaidOrder(usOrder(), { client: client(create), testPrices: true })).resolves.toEqual({
      status: 'needs-attention',
      reason: 'KYC is not complete.',
    });
  });

  it('never sends an Indian order, even when international orders are on', async () => {
    const create = vi.fn(async () => ({ orderId: 1, shipmentId: 2 }));
    const result = await fulfilPaidOrder(usOrder({ country: 'IN' }), { client: client(create), testPrices: true });
    expect(result.status).toBe('skipped');
    expect(create).not.toHaveBeenCalled();
  });
});
