/**
 * Orders kept in Postgres (Neon in production). The columns are in db/migrations. Personal details live here for
 * fulfilment only: nothing in this file logs a customer's name, email, phone or address.
 */
import { Pool } from 'pg';
import type { CartLine, Currency } from '../src/pricing';
import type { Customer, Deps, OrderRecord } from './checkout';

export type OrderStore = Deps['store'] & {
  /** Marks an order paid. True only the first time, so a payment message Cashfree sends again is recognised. */
  readonly markPaid: (orderId: string) => Promise<boolean>;
};

interface OrderRow {
  readonly order_id: string;
  readonly status: string;
  readonly amount: string;
  readonly currency: Currency;
  readonly items: CartLine[];
  readonly item_summary: string;
  readonly customer: Customer;
  readonly created_at: Date;
}

const deliveryAddress = (c: Customer): string => `${c.address}, ${c.city}, ${c.state} ${c.postcode}, ${c.country}`;

export function createOrderStore(pool: Pool): OrderStore {
  return {
    async save(record) {
      const { customer } = record;
      await pool.query(
        `INSERT INTO orders
           (order_id, status, amount, currency, items, item_summary, customer_name, customer_email, customer_phone, delivery_address, customer, created_at)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10, $11::jsonb, $12)`,
        [
          record.orderId,
          record.status,
          record.amount,
          record.currency,
          JSON.stringify(record.lines),
          record.summary.join('\n'),
          customer.name,
          customer.email,
          customer.phone,
          deliveryAddress(customer),
          JSON.stringify(customer),
          record.createdAt,
        ],
      );
    },

    async get(orderId) {
      const { rows } = await pool.query<OrderRow>(
        `SELECT order_id, status, amount, currency, items, item_summary, customer, created_at FROM orders WHERE order_id = $1`,
        [orderId],
      );
      const row = rows[0];
      if (!row) return null;
      const order: OrderRecord = {
        orderId: row.order_id,
        createdAt: row.created_at.toISOString(),
        amount: Number(row.amount),
        currency: row.currency,
        customer: row.customer,
        lines: row.items,
        summary: row.item_summary === '' ? [] : row.item_summary.split('\n'),
        status: row.status,
      };
      return order;
    },

    async markPaid(orderId) {
      const result = await pool.query(
        `UPDATE orders SET status = 'PAID', paid_at = now(), updated_at = now() WHERE order_id = $1 AND status <> 'PAID'`,
        [orderId],
      );
      return result.rowCount === 1;
    },
  };
}

let shared: Pool | undefined;

/** One connection pool per server process, from DATABASE_URL. Null when no database is set up. */
export function sharedOrderStore(env: Readonly<Record<string, string | undefined>>): OrderStore | null {
  const url = env['DATABASE_URL'];
  if (!url) return null;
  shared ??= new Pool({ connectionString: url, max: 3 });
  return createOrderStore(shared);
}
