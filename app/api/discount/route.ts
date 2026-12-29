import { respond, orderStoreFor } from '@/server/runtime';
import { checkDiscount } from '@/server/subscribers';

export const dynamic = 'force-dynamic';

// the address is sent in the body, so it never appears in a URL or an access log
export async function POST(request: Request): Promise<Response> {
  const input: unknown = await request.json().catch(() => null);
  return respond(await checkDiscount(input, orderStoreFor(request).welcomeEligible));
}
