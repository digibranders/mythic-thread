import { handlePaymentWebhook } from '@/server/payment-webhook';
import { zohoMailer } from '@/server/notify';

export const dynamic = 'force-dynamic';

/**
 * Cashfree's payment messages. A payment that went through sends the shop an email; anything else is
 * acknowledged and ignored. If the email cannot be sent, the error is returned so Cashfree sends the message again.
 */
export async function POST(request: Request): Promise<Response> {
  const raw = await request.text();
  const user = process.env['ZOHO_SMTP_USER'];
  const password = process.env['ZOHO_SMTP_PASSWORD'];
  const result = await handlePaymentWebhook(
    raw,
    request.headers.get('x-webhook-timestamp') ?? '',
    request.headers.get('x-webhook-signature') ?? '',
    process.env['CASHFREE_SECRET_KEY'] ?? '',
    process.env['OWNER_EMAIL'],
    user && password ? zohoMailer(user, password) : undefined,
  );
  return new Response(result.body, { status: result.status });
}
