/**
 * Tells the shop owner when a payment has gone through, and sends the buyer a receipt. Sent through Brevo,
 * Resend or a Zoho Mail mailbox, whichever is configured. Without one, nothing is sent and the function says so.
 */
import { createTransport } from 'nodemailer';
import { formatMoney, type Currency } from '../src/pricing';
import { WHATSAPP_NUMBER } from '../src/contact';
import { buyerHtml, ownerHtml } from './order-email';

export interface OwnerNotice {
  readonly orderId: string;
  readonly amount: number;
  readonly currency: Currency;
  readonly customerName: string;
  readonly customerEmail: string;
  readonly customerPhone: string;
  readonly deliveryAddress: string;
  readonly summary: string;
  /** The welcome discount taken off, when there was one. */
  readonly discount?: number;
}

export interface Email {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
  /** The designed version. The plain text stands in wherever it cannot be shown. */
  readonly html?: string;
}

export interface Mailer {
  readonly send: (message: Email) => Promise<void>;
}

/** The email the owner receives. Every line is something needed to pack and dispatch the order. */
export function ownerMessage(notice: OwnerNotice, to: string): Email {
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
  return { to, subject: `Paid order ${notice.orderId}`, text: lines.join('\n'), html: ownerHtml(notice) };
}

/** The receipt the buyer receives after paying: what they bought, what they paid, and where it is going. */
export function buyerMessage(notice: OwnerNotice, to: string): Email {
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
    `Questions about this order? Reply to this email, or message us on WhatsApp at +${WHATSAPP_NUMBER}.`,
    '',
    'Mythic Thread',
  ];
  return { to, subject: `Your Mythic Thread order ${notice.orderId}`, text: lines.join('\n'), html: buyerHtml(notice) };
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

/** Sends through Resend's API. The sender must be an address on a domain verified in Resend (its test address works for testing). */
export function resendMailer(apiKey: string, from: string, fetchFn: typeof fetch = (input, init) => fetch(input, init)): Mailer {
  return {
    send: async (message) => {
      const response = await fetchFn('https://api.resend.com/emails', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ from, to: message.to, subject: message.subject, text: message.text, html: message.html }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { message?: unknown };
        throw new Error(typeof data.message === 'string' ? data.message : `Resend refused the email (HTTP ${response.status}).`);
      }
    },
  };
}

const escapeHtml = (value: string): string => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** "Name <address>", or a bare address, as the object Brevo takes. */
function brevoSender(from: string): { name?: string; email: string } {
  const named = /^\s*(.+?)\s*<([^<>]+)>\s*$/.exec(from);
  const [, name, email] = named ?? [];
  return name && email ? { name, email } : { email: from.trim() };
}

/** Sends through Brevo's API. The sender must be an address, or on a domain, verified in Brevo. */
export function brevoMailer(apiKey: string, from: string, fetchFn: typeof fetch = (input, init) => fetch(input, init)): Mailer {
  return {
    send: async (message) => {
      const response = await fetchFn('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json', 'api-key': apiKey },
        body: JSON.stringify({
          sender: brevoSender(from),
          to: [{ email: message.to }],
          subject: message.subject,
          textContent: message.text,
          htmlContent: message.html ?? `<p style="white-space:pre-wrap">${escapeHtml(message.text)}</p>`,
        }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { message?: unknown };
        throw new Error(typeof data.message === 'string' ? data.message : `Brevo refused the email (HTTP ${response.status}).`);
      }
    },
  };
}

/** The mailbox to use: Brevo when its key and sender are set, else Resend, else Zoho, else none. */
export function mailerFrom(env: Readonly<Record<string, string | undefined>>): Mailer | undefined {
  const brevoKey = env['BREVO_API_KEY'];
  const brevoFrom = env['BREVO_FROM'];
  if (brevoKey && brevoFrom) return brevoMailer(brevoKey, brevoFrom);
  if (brevoKey) console.warn('BREVO_API_KEY is set without BREVO_FROM, so Brevo is not used.');
  const resendKey = env['RESEND_API_KEY'];
  if (resendKey) return resendMailer(resendKey, env['RESEND_FROM'] || 'Mythic Thread <onboarding@resend.dev>');
  const user = env['ZOHO_SMTP_USER'];
  const password = env['ZOHO_SMTP_PASSWORD'];
  return user && password ? zohoMailer(user, password) : undefined;
}
