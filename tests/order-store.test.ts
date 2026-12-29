import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { OrderRecord } from '../server/checkout';
import { createOrderStore } from '../server/order-store';

/** The local test database. Tests that need it are skipped when it is not set up, and never use the production database. */
function testDatabaseUrl(): string | undefined {
  if (process.env['TEST_DATABASE_URL']) return process.env['TEST_DATABASE_URL'];
  try {
    const line = readFileSync(join(process.cwd(), '.env.local'), 'utf8')
      .split('\n')
      .find((l) => l.startsWith('TEST_DATABASE_URL='));
    return line?.slice('TEST_DATABASE_URL='.length);
  } catch {
    return undefined;
  }
}

const url = testDatabaseUrl();

function record(overrides: Partial<OrderRecord> = {}): OrderRecord {
  return {
    orderId: 'MT-store-0001',
    createdAt: '2026-12-19T10:30:00.000Z',
    amount: 2750.5,
    currency: 'INR',
    customer: {
      name: 'Asha Rao',
      email: 'asha@example.com',
      phone: '9876543210',
      address: '12 Lake Road',
      city: 'Kolkata',
      state: 'West Bengal',
      postcode: '700001',
      country: 'IN',
    },
    lines: [{ product: 'tee', fit: 'regular', size: 'M', colour: 'white', sketch: 'kitten', quantity: 2 }],
    summary: ['2 x T-shirt, Regular fit, size M, white, "Kitten, looking up" sketch', 'Shipping: $25'],
    status: 'ACTIVE',
    ...overrides,
  };
}

describe.skipIf(!url)('the order store', () => {
  const pool = new Pool({ connectionString: url ?? '' });
  const store = createOrderStore(pool);

  beforeAll(async () => {
    const dir = join(process.cwd(), 'db', 'migrations');
    await pool.query('DROP TABLE IF EXISTS payment_events, orders, subscribers CASCADE');
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
      await pool.query(readFileSync(join(dir, file), 'utf8'));
    }
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE payment_events, orders, subscribers CASCADE');
  });

  afterAll(async () => {
    await pool.end();
  });

  it('gives back the order it was given, with the structured customer and the country', async () => {
    await store.save(record());
    expect(await store.get('MT-store-0001')).toEqual(record());
  });

  it('gives back nothing for an order it does not have', async () => {
    expect(await store.get('MT-missing')).toBeNull();
  });

  it('keeps the amount to the cent', async () => {
    await store.save(record({ amount: 83.25, currency: 'USD' }));
    expect((await store.get('MT-store-0001'))?.amount).toBe(83.25);
  });

  it('marks an order paid once, so a repeated payment message is recognised', async () => {
    await store.save(record());
    expect(await store.markPaid('MT-store-0001')).toBe(true);
    expect(await store.markPaid('MT-store-0001')).toBe(false);
    expect((await store.get('MT-store-0001'))?.status).toBe('PAID');
  });

  it('can give a paid mark back, so a message that could not be acted on is taken again', async () => {
    await store.save(record());
    await store.markPaid('MT-store-0001');
    await store.releasePaid('MT-store-0001');
    expect((await store.get('MT-store-0001'))?.status).toBe('ACTIVE');
    expect(await store.markPaid('MT-store-0001')).toBe(true);
  });

  it('offers the welcome discount to a subscribed address until its first paid order', async () => {
    expect(await store.welcomeEligible('asha@example.com')).toBe(false);
    await store.subscribe('asha@example.com');
    await store.subscribe('asha@example.com');
    expect(await store.welcomeEligible('asha@example.com')).toBe(true);
    await store.save(record({ customer: { ...record().customer, email: 'Asha@Example.com' } }));
    expect(await store.welcomeEligible('asha@example.com')).toBe(true);
    await store.markPaid('MT-store-0001');
    expect(await store.welcomeEligible('asha@example.com')).toBe(false);
  });

  it('does not mark an order that does not exist', async () => {
    expect(await store.markPaid('MT-missing')).toBe(false);
  });
});
