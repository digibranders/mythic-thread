import { zohoMailer } from '@/server/notify';
import { handlePaymentWebhook } from '@/server/payment-webhook';
import { runtimeDeps } from '@/server/runtime';
import { fulfilPaidOrder } from '@/server/shiprocket';

export const dynamic = 'force-dynamic';

/**
 * Cashfree's payment messages. A payment that went through emails the shop owner, who ships Indian orders by hand;
 * international orders are flagged for a person until Shiprocket shipping is built. Anything else is acknowledged
 * and ignored. If the owner email cannot be sent, the error is returned so Cashfree sends the message again.
 */
export async function POST(request: Request): Promise<Response> {
  const raw = await request.text();
  const user = process.env['ZOHO_SMTP_USER'];
  const password = process.env['ZOHO_SMTP_PASSWORD'];
  const { store } = runtimeDeps(request);
  // the order record says where the order is going; without one (no order store yet) there is nothing to route
  const fulfil = async (orderId: string): Promise<void> => {
    const record = await store.get(orderId);
    if (!record) {
      console.warn(`No order record for ${orderId}, so it was not routed for shipping`);
      return;
    }
    const result = await fulfilPaidOrder(record);
    if (result.status === 'needs-attention') console.error(`Order ${orderId} needs a person to ship it: ${result.reason}`);
  };
  const result = await handlePaymentWebhook(
    raw,
    request.headers.get('x-webhook-timestamp') ?? '',
    request.headers.get('x-webhook-signature') ?? '',
    process.env['CASHFREE_SECRET_KEY'] ?? '',
    process.env['OWNER_EMAIL'],
    user && password ? zohoMailer(user, password) : undefined,
    fulfil,
  );
  return new Response(result.body, { status: result.status });
}
