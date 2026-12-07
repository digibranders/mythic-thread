import { verifyWebhook } from '../server/checkout.js';

export async function POST(request: Request): Promise<Response> {
  const raw = await request.text();
  const secret = process.env['CASHFREE_SECRET_KEY'] ?? '';
  const timestamp = request.headers.get('x-webhook-timestamp') ?? '';
  const signature = request.headers.get('x-webhook-signature') ?? '';
  if (!secret || !verifyWebhook(raw, timestamp, signature, secret)) return new Response('Bad signature', { status: 401 });
  console.log('Verified Cashfree webhook received');
  return new Response('ok');
}
