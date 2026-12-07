import { orderStatus } from '../server/checkout.js';
import { respond, vercelDeps, vercelEnv } from '../server/vercel.js';

export async function GET(request: Request): Promise<Response> {
  const orderId = new URL(request.url).searchParams.get('order_id') ?? '';
  return respond(await orderStatus(orderId, vercelEnv(request), vercelDeps));
}
