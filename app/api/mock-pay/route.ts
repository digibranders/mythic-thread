import { modeFor } from '@/server/checkout';
import { respond, runtimeEnv } from '@/server/runtime';
import { settleLocalOrder } from '@/server/local-store';

export const dynamic = 'force-dynamic';

/**
 * Stands in for the bank page on this machine while there are no Cashfree keys. Only the local mock mode
 * answers; everywhere else the route is not there.
 */
export async function POST(request: Request): Promise<Response> {
  const env = runtimeEnv(request);
  if (modeFor(env) !== 'mock') return respond({ status: 404, body: { error: 'Not found.' } });

  const body = (await request.json().catch(() => null)) as { orderId?: unknown; paid?: unknown } | null;
  if (typeof body?.orderId !== 'string') return respond({ status: 404, body: { error: 'Order not found.' } });
  const settled = await settleLocalOrder(body.orderId, body.paid === true);
  if (!settled) return respond({ status: 404, body: { error: 'Order not found.' } });
  return respond({ status: 200, body: { status: body.paid === true ? 'PAID' : 'FAILED' } });
}
