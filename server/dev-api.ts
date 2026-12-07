/**
 * The /api routes for localhost, so the whole checkout can be tried without deploying. Orders are kept
 * in .data/orders.json (git-ignored). Without Cashfree keys, payments are simulated.
 */
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { dirname, join } from 'node:path';
import type { Plugin } from 'vite';
import { createOrder, getConfig, modeFor, orderStatus, type ApiResult, type Deps, type Env, type OrderRecord } from './checkout.js';

const MAX_BODY = 50_000;

function readBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk: Buffer) => {
      raw += chunk.toString();
      if (raw.length > MAX_BODY) req.destroy();
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve(null);
      }
    });
    req.on('error', () => resolve(null));
  });
}

export function devApi(settings: Record<string, string>): Plugin {
  const file = join(process.cwd(), '.data', 'orders.json');
  const load = async (): Promise<OrderRecord[]> => {
    try {
      return JSON.parse(await readFile(file, 'utf8')) as OrderRecord[];
    } catch {
      return [];
    }
  };
  const write = async (orders: OrderRecord[]): Promise<void> => {
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify(orders, null, 2));
  };
  const deps: Deps = {
    fetch: (input, init) => fetch(input, init),
    newId: () => randomBytes(8).toString('hex'),
    store: {
      save: async (record) => write([...(await load()), record]),
      get: async (id) => (await load()).find((o) => o.orderId === id) ?? null,
    },
  };

  const envFor = (req: IncomingMessage): Env => ({
    appId: settings['CASHFREE_APP_ID'],
    secret: settings['CASHFREE_SECRET_KEY'],
    cashfreeEnv: settings['CASHFREE_ENV'],
    // real money is never taken from a local machine
    ordersEnabled: false,
    allowMock: true,
    siteUrl: `http://${req.headers.host ?? 'localhost'}`,
  });

  const route = async (req: IncomingMessage): Promise<ApiResult> => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const env = envFor(req);
    if (req.method === 'GET' && url.pathname === '/config') return getConfig(env);
    if (req.method === 'GET' && url.pathname === '/order-status') {
      return orderStatus(url.searchParams.get('order_id') ?? '', env, deps);
    }
    if (req.method === 'POST' && url.pathname === '/create-order') return createOrder(await readBody(req), env, deps);
    // stands in for the bank page while there are no keys
    if (req.method === 'POST' && url.pathname === '/mock-pay' && modeFor(env) === 'mock') {
      const body = (await readBody(req)) as { orderId?: unknown; paid?: unknown } | null;
      const orders = await load();
      const order = orders.find((o) => o.orderId === body?.orderId);
      if (!order) return { status: 404, body: { error: 'Order not found.' } };
      order.status = body?.paid === true ? 'PAID' : 'FAILED';
      await write(orders);
      return { status: 200, body: { status: order.status } };
    }
    return { status: 404, body: { error: 'Not found.' } };
  };

  const handle = (req: IncomingMessage, res: ServerResponse): void => {
    route(req)
      .catch((err: unknown): ApiResult => {
        console.error(err);
        return { status: 500, body: { error: 'Something went wrong.' } };
      })
      .then((result) => {
        res.statusCode = result.status;
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify(result.body));
      })
      .catch((err: unknown) => console.error(err));
  };

  return {
    name: 'mythic-dev-api',
    configureServer: (server) => void server.middlewares.use('/api', handle),
    configurePreviewServer: (server) => void server.middlewares.use('/api', handle),
  };
}
