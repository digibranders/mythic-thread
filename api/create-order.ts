import { createOrder } from '../server/checkout.js';
import { respond, vercelDeps, vercelEnv } from '../server/vercel.js';

export async function POST(request: Request): Promise<Response> {
  const input: unknown = await request.json().catch(() => null);
  return respond(await createOrder(input, vercelEnv(request), vercelDeps));
}
