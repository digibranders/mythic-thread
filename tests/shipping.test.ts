import { describe, expect, it, vi } from 'vitest';
import { TEST_SHIPPING_USD, cartTotal, parseLine, shippingFor } from '../src/pricing';
import { createOrder, type Deps, type Env, type OrderRecord } from '../server/checkout';

const line = { product: 'tee', fit: 'regular', size: 'M', colour: 'white', sketch: 'kitten', quantity: 2 };
const indian = { name: 'Asha Rao', email: 'asha@example.com', phone: '9876543210', address: '12 Lake Road', city: 'Kolkata', state: 'West Bengal', postcode: '700001', country: 'IN' };
const american = { name: 'Sam Carter', email: 'sam@example.com', phone: '+12125550123', address: '5 Main Street', city: 'New York', state: 'NY', postcode: '10001', country: 'US' };
const local: Env = { allowMock: true, siteUrl: 'http://localhost:3100' };

function deps(): Deps & { saved: OrderRecord[] } {
  const saved: OrderRecord[] = [];
  return {
    saved,
    fetch: vi.fn() as unknown as typeof fetch,
    newId: () => 'abc123',
    store: { save: async (record) => void saved.push(record), get: async (id) => saved.find((o) => o.orderId === id) ?? null },
  };
}

describe('the shipping fee', () => {
  it('is nothing in India, where delivery is free', () => {
    expect(shippingFor('IN', true)).toBe(0);
    expect(shippingFor('IN', false)).toBe(0);
  });

  it('is a stand-in fee abroad in test modes only', () => {
    expect(shippingFor('US', true)).toBe(TEST_SHIPPING_USD);
    expect(shippingFor('US', false)).toBeNull();
  });
});

describe('an international order', () => {
  it('adds the shipping fee to what is charged, and lists it for the owner', async () => {
    const d = deps();
    const result = await createOrder({ lines: [line], customer: american }, local, d);
    expect(result.status).toBe(200);
    const items = cartTotal([parseLine(line)!], 'USD', true)!;
    expect(d.saved[0]?.amount).toBe(items + TEST_SHIPPING_USD);
    expect(d.saved[0]?.currency).toBe('USD');
    expect(d.saved[0]?.summary.some((s) => s.startsWith('Shipping: '))).toBe(true);
  });

  it('charges an Indian order for the items alone', async () => {
    const d = deps();
    await createOrder({ lines: [line], customer: indian }, local, d);
    expect(d.saved[0]?.amount).toBe(cartTotal([parseLine(line)!], 'INR', true));
    expect(d.saved[0]?.summary.some((s) => s.startsWith('Shipping: '))).toBe(false);
  });
});
