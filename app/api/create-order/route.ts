import { createOrder } from '@/server/checkout';
import { respond, runtimeDeps, runtimeEnv } from '@/server/runtime';

export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<Response> {
  const input: unknown = await request.json().catch(() => null);
  return respond(await createOrder(input, runtimeEnv(request), runtimeDeps(request)));
}
