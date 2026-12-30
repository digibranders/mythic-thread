import { mailerFrom } from '@/server/notify';
import { handlePaymentWebhook } from '@/server/payment-webhook';
import { orderStoreFor } from '@/server/runtime';
import { createShiprocketClient, fulfilPaidOrder, internationalSettingsFrom } from '@/server/shiprocket';

export const dynamic = 'force-dynamic';

/**
 * Cashfree's payment messages. A payment that went through emails the shop owner, who ships Indian orders by hand;
 * international orders are created in Shiprocket when SHIPROCKET_INTERNATIONAL is on, and otherwise flagged for a
 * person. Anything else is acknowledged and ignored. If the owner email cannot be sent, the error is returned so Cashfree sends the message again.
 */
export async function POST(request: Request): Promise<Response> {
  const raw = await request.text();
  const store = orderStoreFor(request);
  // the order record says where the order is going; without one (no order store yet) there is nothing to route
  const fulfil = async (orderId: string): Promise<void> => {
    const record = await store.get(orderId);
    if (!record) {
      console.warn(`No order record for ${orderId}, so it was not routed for shipping`);
      return;
    }
    const settings = internationalSettingsFrom(process.env);
    const result = await fulfilPaidOrder(
      record,
      settings && { client: createShiprocketClient(settings), testPrices: process.env['CASHFREE_ENV'] !== 'production' },
    );
    if (result.status === 'created') console.log(`Order ${orderId} created in Shiprocket as ${result.orderId}`);
    if (result.status === 'needs-attention') console.error(`Order ${orderId} needs a person to ship it: ${result.reason}`);
  };
  // a payment message is acted on once: only an order that exists and is already paid counts as a repeat, so a payment
  // for an order the store does not know (made before the database) still reaches the owner
  const claim = async (orderId: string): Promise<boolean> => {
    if (!store.markPaid) return true;
    if (await store.markPaid(orderId)) return true;
    return (await store.get(orderId)) === null;
  };
  const release = async (orderId: string): Promise<void> => {
    await store.releasePaid?.(orderId);
  };
  const result = await handlePaymentWebhook(
    raw,
    request.headers.get('x-webhook-timestamp') ?? '',
    request.headers.get('x-webhook-signature') ?? '',
    process.env['CASHFREE_SECRET_KEY'] ?? '',
    process.env['OWNER_EMAIL'],
    mailerFrom(process.env),
    fulfil,
    claim,
    release,
    (orderId) => store.get(orderId),
  );
  return new Response(result.body, { status: result.status });
}
