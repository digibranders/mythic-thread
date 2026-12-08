/**
 * Tells the shop owner when a payment has gone through. Sent from the owner's Zoho Mail mailbox, over its
 * SMTP server. Without a mailbox configured, nothing is sent and the function says so.
 */
import { createTransport } from 'nodemailer';
import { formatMoney, type Currency } from '../src/pricing.js';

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
