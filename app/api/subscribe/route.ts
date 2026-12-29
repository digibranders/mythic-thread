import { respond, orderStoreFor } from '@/server/runtime';
import { subscribe } from '@/server/subscribers';

export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<Response> {
  const input: unknown = await request.json().catch(() => null);
  return respond(await subscribe(input, orderStoreFor(request).subscribe));
}
