import { getConfig } from '@/server/checkout';
import { respond, runtimeEnv } from '@/server/runtime';

export const dynamic = 'force-dynamic';

export function GET(request: Request): Response {
  return respond(getConfig(runtimeEnv(request)));
}
