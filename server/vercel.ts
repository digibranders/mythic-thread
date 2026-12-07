/** What the Vercel functions share. No simulated payments here, ever. */
import { randomBytes } from 'node:crypto';
import type { ApiResult, Deps, Env } from './checkout.js';

export function vercelEnv(request: Request): Env {
  return {
    appId: process.env['CASHFREE_APP_ID'],
    secret: process.env['CASHFREE_SECRET_KEY'],
    cashfreeEnv: process.env['CASHFREE_ENV'],
    ordersEnabled: process.env['ORDERS_ENABLED'] === 'true',
    allowMock: false,
    siteUrl: process.env['SITE_URL'] ?? new URL(request.url).origin,
  };
}

export const vercelDeps: Deps = {
  fetch: (input, init) => fetch(input, init),
  newId: () => randomBytes(8).toString('hex'),
  // There is no order database yet (see ORDERS_ENABLED). Personal details stay out of the logs.
  store: {
    save: async (record) => console.log(`Order ${record.orderId} created: ${record.amount} ${record.currency}`),
    get: async () => null,
  },
};

export const respond = (result: ApiResult): Response => Response.json(result.body, { status: result.status });
