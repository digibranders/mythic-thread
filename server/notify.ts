/**
 * Tells the shop owner when a payment has gone through. Sent from the owner's Zoho Mail mailbox, over its
 * SMTP server. Without a mailbox configured, nothing is sent and the function says so.
 */
import { createTransport } from 'nodemailer';
import { formatMoney, type Currency } from '../src/pricing';
import { WHATSAPP_NUMBER } from '../src/contact';

/** Shiprocket's public tracking page. A buyer enters their order number there to see the parcel's progress. */
export const SHIPMENT_TRACKING_URL = 'https://shiprocket.in/shipment-tracking';

export interface OwnerNotice {
  readonly orderId: string;
  readonly amount: number;
  readonly currency: Currency;
  readonly customerName: string;
  readonly customerEmail: string;
  readonly customerPhone: string;
  readonly deliveryAddress: string;
  readonly summary: string;
}

export interface Mailer {
  readonly send: (message: { readonly to: string; readonly subject: string; readonly text: string }) => Promise<void>;
}

/** The plain-text email the owner receives. Every line is something needed to pack and dispatch the order. */
export function ownerMessage(notice: OwnerNotice, to: string): { to: string; subject: string; text: string } {
  const lines = [
    `Order ${notice.orderId} has been paid.`,
    '',
    `Amount paid: ${formatMoney(notice.amount, notice.currency)}`,
    '',
    'Items:',
    notice.summary || 'See the payment record for the items.',
    '',
    'Customer:',
    notice.customerName,
    notice.customerEmail,
    notice.customerPhone,
    '',
    'Deliver to:',
    notice.deliveryAddress || 'The address was not included. Check the payment record.',
  ];
  return { to, subject: `Paid order ${notice.orderId}`, text: lines.join('\n') };
}

/** The receipt the buyer receives after paying: what they bought, what they paid, and where it is going. */
export function buyerMessage(notice: OwnerNotice, to: string): { to: string; subject: string; text: string } {
  const lines = [
    'Thank you for your order.',
    '',
    `Order number: ${notice.orderId}`,
    `Amount paid: ${formatMoney(notice.amount, notice.currency)}`,
    '',
    'Items:',
    notice.summary || 'The items are listed in your order record.',
    '',
    'Delivering to:',
    notice.deliveryAddress || 'The address was not included. Reply to this email and we will confirm it.',
    '',
    `Track your order: ${SHIPMENT_TRACKING_URL}`,
    `Enter ${notice.orderId} on that page. Tracking appears once your parcel is booked.`,
    '',
    `Questions about this order? Reply to this email, or message us on WhatsApp at +${WHATSAPP_NUMBER}.`,
    '',
    'Mythic Thread',
  ];
  return { to, subject: `Your Mythic Thread order ${notice.orderId}`, text: lines.join('\n') };
}

/** Emails the buyer their receipt, if they gave a valid email address and a mailbox is set up. */
export async function notifyBuyer(notice: OwnerNotice, mailer: Mailer | undefined): Promise<'sent' | 'off'> {
  if (!mailer || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(notice.customerEmail)) return 'off';
  await mailer.send(buyerMessage(notice, notice.customerEmail));
  return 'sent';
}

/** Sends the owner's email if there is both an owner address and a mailbox. Returns whether it sent. */
export async function notifyOwner(notice: OwnerNotice, owner: string | undefined, mailer: Mailer | undefined): Promise<'sent' | 'off'> {
  if (!owner || !mailer) return 'off';
  await mailer.send(ownerMessage(notice, owner));
  return 'sent';
}

/** A mailbox on Zoho Mail. The password is an app password from the Zoho account, never the login password. */
export function zohoMailer(user: string, password: string): Mailer {
  const transport = createTransport({ host: 'smtp.zoho.com', port: 465, secure: true, auth: { user, pass: password } });
  return {
    send: async (message) => {
      await transport.sendMail({ from: user, ...message });
    },
  };
}
