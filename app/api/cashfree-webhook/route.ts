import { modeFor } from '@/server/checkout';
import { zohoMailer } from '@/server/notify';
import { handlePaymentWebhook } from '@/server/payment-webhook';
import { runtimeDeps, runtimeEnv } from '@/server/runtime';
import { createShiprocketClient, fulfilPaidOrder, settingsFrom } from '@/server/shiprocket';

export const dynamic = 'force-dynamic';

const shiprocketSettings = settingsFrom(process.env);
const shiprocket = shiprocketSettings ? createShiprocketClient(shiprocketSettings) : null;

/**
 * Cashfree's payment messages. A payment that went through sends the shop an email, and the order goes to
 * Shiprocket when it is set up; anything else is acknowledged and ignored. If the email cannot be sent, the
 * error is returned so Cashfree sends the message again.
 */
export async function POST(request: Request): Promise<Response> {
  const raw = await request.text();
  const user = process.env['ZOHO_SMTP_USER'];
  const password = process.env['ZOHO_SMTP_PASSWORD'];
  const env = runtimeEnv(request);
  const { store } = runtimeDeps(request);
  // the order record is the source for the shipment; without one (no order store yet) nothing is sent
  const fulfil = async (orderId: string): Promise<void> => {
    const record = await store.get(orderId);
    if (!record) {
      console.warn(`No order record for ${orderId}, so no shipment was created`);
      return;
    }
    const result = await fulfilPaidOrder(record, shiprocket, modeFor(env) !== 'production');
    if (result.status === 'needs-attention') console.error(`Order ${orderId} needs a person to ship it: ${result.reason}`);
    if (result.status === 'created') console.log(`Order ${orderId} sent to Shiprocket as shipment ${result.shipmentId}`);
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
