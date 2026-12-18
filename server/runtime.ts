/**
 * What the route handlers in app/api share. Simulated payments and the local order file are only ever used for
 * requests to this machine, and never on Vercel. The secret key is only read here, on the server.
 */
import { randomBytes } from 'node:crypto';
import type { ApiResult, Deps, Env } from './checkout';
import { localStore } from './local-store';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** True for a request made to this machine. */
export function isLocalRequest(request: Request): boolean {
  return !process.env['VERCEL'] && LOCAL_HOSTS.has(new URL(request.url).hostname);
}

export function runtimeEnv(request: Request): Env {
  const local = isLocalRequest(request);
  return {
    appId: process.env['CASHFREE_APP_ID'],
    secret: process.env['CASHFREE_SECRET_KEY'],
    cashfreeEnv: process.env['CASHFREE_ENV'],
    // real money is never taken from a local machine
    ordersEnabled: !local && process.env['ORDERS_ENABLED'] === 'true',
    allowMock: local,
    siteUrl: process.env['SITE_URL'] ?? new URL(request.url).origin,
  };
}

/** Local requests keep orders in the git-ignored file; deployed requests only log them (there is no order database yet). */
export function runtimeDeps(request: Request): Deps {
  return {
    fetch: (input, init) => fetch(input, init),
    newId: () => randomBytes(8).toString('hex'),
    store: isLocalRequest(request)
      ? localStore
      : {
          // Personal details stay out of the logs.
          save: async (record) => console.log(`Order ${record.orderId} created: ${record.amount} ${record.currency}`),
          get: async () => null,
        },
  };
}

export const respond = (result: ApiResult): Response => Response.json(result.body, { status: result.status });
