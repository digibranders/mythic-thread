import { getConfig } from '../server/checkout.js';
import { respond, vercelEnv } from '../server/vercel.js';

export function GET(request: Request): Response {
  return respond(getConfig(vercelEnv(request)));
}
