import { orderStatus } from '@/server/checkout';
import { respond, runtimeDeps, runtimeEnv } from '@/server/runtime';

export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<Response> {
  const orderId = new URL(request.url).searchParams.get('order_id') ?? '';
  return respond(await orderStatus(orderId, runtimeEnv(request), runtimeDeps(request)));
}
