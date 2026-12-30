/**
 * Cashfree's "payment succeeded" message. A payment message counts only with a valid signature.
 * Cashfree retries a message it did not get a 200 for, so every other outcome is answered with a 200.
 */
import { verifyWebhook, type OrderRecord } from './checkout';
import { notifyBuyer, notifyOwner, type Mailer, type OwnerNotice } from './notify';
import { isCurrency } from '../src/pricing';

export interface WebhookResult {
  readonly status: number;
  readonly body: string;
}

const text = (value: unknown): string => (typeof value === 'string' ? value : '');

export async function handlePaymentWebhook(
  raw: string,
  timestamp: string,
  signature: string,
  secret: string,
  owner: string | undefined,
  mailer: Mailer | undefined,
  fulfil?: (orderId: string) => Promise<void>,
  /** True the first time an order's payment message is seen. A repeat (Cashfree resends until it gets a 200) is acknowledged and not acted on. */
  claim?: (orderId: string) => Promise<boolean>,
  /** Undoes a claim when the owner could not be told, so the message Cashfree sends again is not taken for a repeat. */
  release?: (orderId: string) => Promise<void>,
  /** The saved order. Cashfree's message does not carry the items, so the emails take them from here. */
  lookup?: (orderId: string) => Promise<OrderRecord | null>,
): Promise<WebhookResult> {
  const genuine = secret !== '' && verifyWebhook(raw, timestamp, signature, secret);
  let event: Record<string, unknown>;
  try {
    event = (JSON.parse(raw) ?? {}) as Record<string, unknown>;
  } catch {
    return genuine ? { status: 400, body: 'Not JSON' } : { status: 401, body: 'Bad signature' };
  }
  // only a payment message is acted on, so only it has to be signed: Cashfree's "test this address" call is answered
  if (!genuine && event['type'] === 'PAYMENT_SUCCESS_WEBHOOK') return { status: 401, body: 'Bad signature' };
  if (event['type'] !== 'PAYMENT_SUCCESS_WEBHOOK') return { status: 200, body: 'ignored' };

  const data = (event['data'] ?? {}) as Record<string, unknown>;
  const order = (data['order'] ?? {}) as Record<string, unknown>;
  const details = (data['customer_details'] ?? {}) as Record<string, unknown>;
  const tags = (order['order_tags'] ?? {}) as Record<string, unknown>;
  const currency = order['order_currency'];
  const amount = Number(order['order_amount']);
  if (!text(order['order_id']) || !Number.isFinite(amount) || !isCurrency(currency)) return { status: 200, body: 'ignored' };

  if (claim && !(await claim(text(order['order_id'])))) return { status: 200, body: 'duplicate' };

  // an email with fewer details is better than none, so a failed read is logged and the message's own fields are used
  let record: OrderRecord | null = null;
  try {
    record = (await lookup?.(text(order['order_id']))) ?? null;
  } catch (err) {
    console.error(`Order ${text(order['order_id'])} could not be read for its email`, err);
  }
  const saved = record?.customer;

  const notice: OwnerNotice = {
    orderId: text(order['order_id']),
    amount,
    currency,
    customerName: text(details['customer_name']) || (saved?.name ?? ''),
    customerEmail: text(details['customer_email']) || (saved?.email ?? ''),
    customerPhone: text(details['customer_phone']) || (saved?.phone ?? ''),
    deliveryAddress: saved ? `${saved.address}, ${saved.city}, ${saved.state} ${saved.postcode}, ${saved.country}` : text(tags['delivery_address']),
    summary: record?.summary.join('\n') || text(order['order_note']).split('; ').join('\n'),
    ...(record?.discount ? { discount: record.discount } : {}),
  };
  try {
    await notifyOwner(notice, owner, mailer);
  } catch (err) {
    await release?.(notice.orderId);
    throw err;
  }
  // the receipt is a courtesy: if it fails, the order is still recorded and the owner has been told, so Cashfree is not asked to resend
  try {
    await notifyBuyer(notice, mailer);
  } catch (err) {
    console.error(`Receipt not sent for order ${notice.orderId}`, err);
  }
  // the shipment is also a separate step: a failure is logged for the shop to send by hand, and the payment is still answered with a 200
  try {
    await fulfil?.(notice.orderId);
  } catch (err) {
    console.error(`Shipment not created for order ${notice.orderId}`, err);
  }
  return { status: 200, body: 'ok' };
}
