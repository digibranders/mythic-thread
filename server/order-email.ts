/**
 * The designed form of the order emails. Mail programs ignore most modern CSS, so the layout is tables with inline
 * styles. Everything a shopper typed is escaped before it is placed in the page.
 */
import { formatMoney } from '../src/pricing';
import { WHATSAPP_NUMBER } from '../src/contact';
import type { OwnerNotice } from './notify';

const SITE = 'https://mythicthreadshop.com';
const SANS = "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;";
const SERIF = "font-family:Georgia,'Times New Roman',serif;";
const INK = '#222222';
const SOFT = '#55504a';
const FAINT = '#6b6560';
const SAVING = '#2e6b3e';

const escapeHtml = (value: string): string => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** "12 Lake Road, Kolkata 700001, IN" as lines to read, with the country written out. */
function addressLines(address: string): string[] {
  const parts = address.split(', ').filter((part) => part !== '');
  const code = parts.at(-1) ?? '';
  if (!/^[A-Z]{2}$/.test(code)) return parts;
  const country = new Intl.DisplayNames(['en'], { type: 'region' }).of(code) ?? code;
  return [...parts.slice(0, -1), country];
}

const label = (text: string): string =>
  `<p style="margin:0 0 8px;${SANS}font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:${FAINT};">${text}</p>`;

const section = (content: string): string =>
  `<tr><td style="padding:0 28px;"><div style="border-top:1px solid #e6dfd4;font-size:0;line-height:0;">&nbsp;</div></td></tr><tr><td style="padding:22px 28px;">${content}</td></tr>`;

const amountRow = (name: string, value: string, style: string): string =>
  `<tr><td style="${SANS}font-size:14px;${style}">${escapeHtml(name)}</td><td align="right" style="${SANS}font-size:14px;${style}">${escapeHtml(value)}</td></tr>`;

/** The pieces and the sums, read from the order's summary lines: "2 x <piece>, size M, ..." and "Shipping: ...". */
function orderTable(notice: OwnerNotice): string {
  const items: string[] = [];
  const adjustments: { name: string; value: string }[] = [];
  for (const line of notice.summary.split('\n').filter((text) => text !== '')) {
    const item = /^(\d+) x (.+)$/.exec(line);
    const sum = /^(.+?): (.+)$/.exec(line);
    if (item) {
      const [, quantity = '', text = ''] = item;
      const at = text.indexOf(', size ');
      const title = at < 0 ? text : text.slice(0, at);
      const detail = at < 0 ? '' : `Size ${text.slice(at + ', size '.length)}`;
      items.push(
        `<p style="margin:0 0 14px;${SERIF}font-size:17px;color:${INK};">${escapeHtml(title)}<br><span style="${SANS}font-size:13px;line-height:1.6;color:${SOFT};">${detail ? `${escapeHtml(detail)}<br>` : ''}Quantity ${quantity}</span></p>`,
      );
    } else if (sum) {
      const [, name = '', value = ''] = sum;
      adjustments.push({ name, value });
    }
  }
  const shipping = Number(adjustments.find(({ name }) => name === 'Shipping')?.value.replace(/[^\d.]/g, '') ?? 0);
  const rows = adjustments.length
    ? [
        amountRow('Subtotal', formatMoney(notice.amount + (notice.discount ?? 0) - shipping, notice.currency), `color:${INK};`),
        ...adjustments.map(({ name, value }) => amountRow(name, value, `padding-top:4px;color:${value.startsWith('-') ? SAVING : INK};`)),
      ]
    : [];
  rows.push(amountRow('Total paid', formatMoney(notice.amount, notice.currency), `padding-top:12px;font-weight:700;color:${INK};`));
  const pieces = items.join('') || `<p style="margin:0 0 14px;${SANS}font-size:14px;color:${SOFT};">The items are listed in the order record.</p>`;
  return `${pieces}<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows.join('')}</table>`;
}

function page(heading: string, intro: string, orderId: string, sections: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f3eee6;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3eee6;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#FAF8F5;border:1px solid #e6dfd4;border-top:4px solid #C84B31;border-radius:12px;text-align:left;">
<tr><td align="center" style="padding:28px 28px 20px;">
<img src="${SITE}/brand/logo.png" width="64" height="64" alt="Mythic Thread" style="display:block;border-radius:32px;">
<h1 style="margin:18px 0 6px;${SERIF}font-size:26px;font-weight:400;color:${INK};">${escapeHtml(heading)}</h1>
<p style="margin:0;${SANS}font-size:14px;line-height:1.5;color:${SOFT};">${escapeHtml(intro)}</p>
<p style="margin:14px 0 0;${SANS}font-size:12px;color:${FAINT};">Order ${escapeHtml(orderId)}</p>
</td></tr>${sections}
</table>
<p style="margin:16px 0 0;${SANS}font-size:12px;color:${FAINT};">Mythic Thread, Kolkata &middot; <a href="${SITE}" style="color:${FAINT};">mythicthreadshop.com</a></p>
</td></tr></table></body></html>`;
}

const paragraph = (lines: readonly string[]): string =>
  `<p style="margin:0;${SANS}font-size:14px;line-height:1.6;color:${INK};">${lines.map(escapeHtml).join('<br>')}</p>`;

export function buyerHtml(notice: OwnerNotice): string {
  const firstName = notice.customerName.trim().split(/\s+/)[0] ?? '';
  const address = notice.deliveryAddress
    ? [notice.customerName, ...addressLines(notice.deliveryAddress)]
    : ['The address was not included. Reply to this email and we will confirm it.'];
  const contact = `<div style="text-align:center;"><a href="https://wa.me/${WHATSAPP_NUMBER}" style="display:inline-block;padding:12px 26px;border-radius:24px;background:#C84B31;color:#FAF8F5;${SANS}font-size:14px;text-decoration:none;">Message us on WhatsApp</a>
<p style="margin:14px 0 0;${SANS}font-size:13px;color:${FAINT};">Or just reply to this email.</p></div>`;
  return page(
    firstName ? `Thank you, ${firstName}` : 'Thank you',
    'Your order is paid. We will pack it and send it to you.',
    notice.orderId,
    section(`${label('Your order')}${orderTable(notice)}`) + section(`${label('Delivering to')}${paragraph(address)}`) + section(contact),
  );
}

export function ownerHtml(notice: OwnerNotice): string {
  const address = notice.deliveryAddress ? addressLines(notice.deliveryAddress) : ['The address was not included. Check the payment record.'];
  return page(
    'New paid order',
    'Pack and dispatch this order.',
    notice.orderId,
    section(`${label('Items')}${orderTable(notice)}`) +
      section(`${label('Customer')}${paragraph([notice.customerName, notice.customerEmail, notice.customerPhone])}`) +
      section(`${label('Deliver to')}${paragraph(address)}`),
  );
}
