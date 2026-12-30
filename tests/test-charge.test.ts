import { describe, expect, it, vi } from 'vitest';
import { createOrder, type Deps, type Env, type OrderRecord } from '../server/checkout';

const line = { product: 'tee', fit: 'crop', size: 'M', colour: 'white', sketch: 'kitten', quantity: 1 };
const customer = {
  name: 'Asha Rao',
  email: 'Tester@Example.com',
  phone: '9876543210',
  address: '12 Lake Road',
  city: 'Kolkata',
  state: 'West Bengal',
  postcode: '700001',
  country: 'IN',
};
const live: Env = {
  appId: 'id',
  secret: 'secret',
  cashfreeEnv: 'production',
  ordersEnabled: true,
  allowMock: false,
  siteUrl: 'https://example.com',
  oneRupeeTestEmail: 'tester@example.com',
};

async function place(env: Env, input: unknown): Promise<{ charged: number; record: OrderRecord | undefined }> {
  const saved: OrderRecord[] = [];
  const fetchFn = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ payment_session_id: 's' }), { status: 200 }));
  const deps: Deps = {
    fetch: fetchFn,
    newId: () => 'abc123',
    store: { save: async (record) => void saved.push(record), get: async () => null, welcomeEligible: async () => true },
  };
  await createOrder(input, env, deps);
  const sent = JSON.parse(String(fetchFn.mock.calls[0]?.[1]?.body)) as { order_amount: number };
  return { charged: sent.order_amount, record: saved.at(-1) };
}

describe('the one rupee test charge', () => {
  it('charges one rupee for a single piece ordered with the test email, and records that it was a test', async () => {
    const { charged, record } = await place(live, { lines: [line], customer });
    expect(charged).toBe(1);
    expect(record?.amount).toBe(1);
    expect(record?.discount).toBeUndefined();
    expect(record?.summary.at(-1)).toBe('Test order, charged ₹1');
  });

  it('charges the real price to everyone else', async () => {
    const { charged } = await place(live, { lines: [line], customer: { ...customer, email: 'asha@example.com' } });
    expect(charged).toBe(2070);
  });

  it('charges the real price when no test email is set', async () => {
    const { charged } = await place({ ...live, oneRupeeTestEmail: undefined }, { lines: [line], customer });
    expect(charged).toBe(2070);
  });

  it('charges the real price for more than one piece, so a whole cart cannot be had for one rupee', async () => {
    expect((await place(live, { lines: [{ ...line, quantity: 2 }], customer })).charged).toBe(4140);
    expect((await place(live, { lines: [line, line], customer })).charged).toBe(4140);
  });
});
