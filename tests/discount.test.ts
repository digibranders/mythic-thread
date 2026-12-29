import { describe, expect, it, vi } from 'vitest';
import { createOrder, type Deps, type Env, type OrderRecord } from '../server/checkout';
import { checkDiscount, subscribe } from '../server/subscribers';
import { formatMoney, welcomeDiscount } from '../src/pricing';

const local: Env = { allowMock: true, siteUrl: 'http://localhost:5176' };
const line = { product: 'tee', fit: 'regular', size: 'M', colour: 'white', sketch: 'kitten', quantity: 2 };
const customer = {
  name: 'Asha Rao',
  email: 'Asha@Example.com',
  phone: '9876543210',
  address: '12 Lake Road',
  city: 'Kolkata',
  state: 'West Bengal',
  postcode: '700001',
  country: 'IN',
};

function deps(eligible?: (email: string) => Promise<boolean>): Deps & { saved: OrderRecord[] } {
  const saved: OrderRecord[] = [];
  return {
    saved,
    fetch: vi.fn(),
    newId: () => 'abc123',
    store: {
      save: async (record) => void saved.push(record),
      get: async () => null,
      ...(eligible ? { welcomeEligible: eligible } : {}),
    },
  };
}

describe('the welcome discount', () => {
  it('is a tenth of the pieces, to the paisa or cent', () => {
    expect(welcomeDiscount(5500)).toBe(550);
    expect(welcomeDiscount(29)).toBe(2.9);
    expect(formatMoney(2.9, 'USD')).toBe('$2.90');
    expect(formatMoney(5500, 'INR')).toBe('₹5,500');
  });

  it('comes off an order placed with a subscribed email address, and is written on the order', async () => {
    const d = deps(async (email) => email === 'asha@example.com');
    await createOrder({ lines: [line], customer }, local, d);
    expect(d.saved[0]?.amount).toBe(4950);
    expect(d.saved[0]?.summary).toContain('Welcome discount (10%): -₹550');
  });

  it('is not taken off the shipping fee', async () => {
    const d = deps(async () => true);
    await createOrder({ lines: [line], customer: { ...customer, country: 'US', phone: '+12125550123' } }, local, d);
    // two $29 tees less 10%, plus the $25 test shipping fee
    expect(d.saved[0]?.amount).toBe(77.2);
  });

  it('is not given to an address that is not eligible', async () => {
    const d = deps(async () => false);
    await createOrder({ lines: [line], customer }, local, d);
    expect(d.saved[0]?.amount).toBe(5500);
  });

  it('does not stop the order when the subscriber list cannot be read', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const d = deps(async () => {
      throw new Error('relation "subscribers" does not exist');
    });
    const result = await createOrder({ lines: [line], customer }, local, d);
    expect(result.status).toBe(200);
    expect(d.saved[0]?.amount).toBe(5500);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});

describe('signing up for the discount', () => {
  it('keeps the address in lower case', async () => {
    const add = vi.fn(async () => undefined);
    const result = await subscribe({ email: '  Asha@Example.com ' }, add);
    expect(result).toEqual({ status: 200, body: { subscribed: true } });
    expect(add).toHaveBeenCalledWith('asha@example.com');
  });

  it('refuses something that is not an email address', async () => {
    const add = vi.fn(async () => undefined);
    expect((await subscribe({ email: 'asha' }, add)).status).toBe(400);
    expect((await subscribe(null, add)).status).toBe(400);
    expect(add).not.toHaveBeenCalled();
  });

  it('says so when the address cannot be kept', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect((await subscribe({ email: 'a@b.co' }, undefined)).status).toBe(503);
    const failing = async (): Promise<void> => {
      throw new Error('down');
    };
    expect((await subscribe({ email: 'a@b.co' }, failing)).status).toBe(503);
    error.mockRestore();
  });

  it('tells the checkout what comes off for an address', async () => {
    const eligible = async (email: string): Promise<boolean> => email === 'asha@example.com';
    expect((await checkDiscount({ email: 'ASHA@example.com' }, eligible)).body).toEqual({ percent: 10 });
    expect((await checkDiscount({ email: 'other@example.com' }, eligible)).body).toEqual({ percent: 0 });
    expect((await checkDiscount({ email: 'nonsense' }, eligible)).body).toEqual({ percent: 0 });
    expect((await checkDiscount({ email: 'asha@example.com' }, undefined)).body).toEqual({ percent: 0 });
  });
});
