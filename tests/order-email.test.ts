import { createHmac } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type { OrderRecord } from '../server/checkout';
import { brevoMailer, buyerMessage, ownerMessage, type Mailer, type OwnerNotice } from '../server/notify';
import { handlePaymentWebhook } from '../server/payment-webhook';

const notice: OwnerNotice = {
  orderId: 'MT-abc123',
  amount: 2070,
  currency: 'INR',
  customerName: 'Asha Rao',
  customerEmail: 'asha@example.com',
  customerPhone: '9876543210',
  deliveryAddress: '12 Marine Drive, Mumbai, Maharashtra 400001, IN',
  summary: '1 x T-shirt, Crop top, size M, black, "Old tree" sketch\nWelcome discount (10%): -₹230',
  discount: 230,
};

const record: OrderRecord = {
  orderId: 'MT-abc123',
  createdAt: '2026-12-30T10:00:00.000Z',
  amount: 2070,
  currency: 'INR',
  customer: {
    name: 'Asha Rao',
    email: 'asha@example.com',
    phone: '9876543210',
    address: '12 Marine Drive',
    city: 'Mumbai',
    state: 'Maharashtra',
    postcode: '400001',
    country: 'IN',
  },
  lines: [],
  summary: notice.summary.split('\n'),
  discount: 230,
  status: 'PAID',
};

/** A payment message as Cashfree really sends it: without the order note. */
const body = JSON.stringify({
  type: 'PAYMENT_SUCCESS_WEBHOOK',
  data: {
    order: { order_id: 'MT-abc123', order_amount: 2070, order_currency: 'INR' },
    customer_details: { customer_name: 'Asha Rao', customer_email: 'asha@example.com', customer_phone: '9876543210' },
  },
});
const signature = createHmac('sha256', 'secret').update(`1${body}`).digest('base64');

const deliver = async (lookup: (orderId: string) => Promise<OrderRecord | null>): Promise<Parameters<Mailer['send']>[0][]> => {
  const send = vi.fn<Mailer['send']>(async () => undefined);
  await handlePaymentWebhook(body, '1', signature, 'secret', 'shop@example.com', { send }, undefined, undefined, undefined, lookup);
  return send.mock.calls.map(([message]) => message);
};

describe('the order in the email', () => {
  it('takes the items and address from the saved order, since the payment message has neither', async () => {
    const sent = await deliver(async () => record);
    expect(sent).toHaveLength(2);
    for (const message of sent) {
      expect(message.text).toContain('Old tree');
      expect(message.text).toContain('12 Marine Drive, Mumbai');
    }
  });

  it('still sends when the saved order cannot be read', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const sent = await deliver(async () => {
      throw new Error('database down');
    });
    expect(sent).toHaveLength(2);
    error.mockRestore();
  });
});

describe('the designed email', () => {
  it('shows the buyer the item, the saving, the total and the country by name', () => {
    const { html = '' } = buyerMessage(notice, notice.customerEmail);
    for (const part of ['Thank you, Asha', 'T-shirt, Crop top', 'Size M, black, &quot;Old tree&quot; sketch', 'Quantity 1', '₹2,300', '-₹230', '₹2,070', 'India', 'wa.me/918478000180']) {
      expect(html).toContain(part);
    }
    expect(html).not.toMatch(/[\u2013\u2014]/);
  });

  it('gives the owner the customer email and phone', () => {
    const { html = '' } = ownerMessage(notice, 'shop@example.com');
    expect(html).toContain('asha@example.com');
    expect(html).toContain('9876543210');
    expect(html).toContain('T-shirt, Crop top');
  });

  it('never puts what a shopper typed into the page as markup', () => {
    const { html = '' } = buyerMessage({ ...notice, customerName: '<img src=x>', deliveryAddress: '<b>home</b>, IN' }, 'asha@example.com');
    expect(html).not.toContain('<img src=x>');
    expect(html).not.toContain('<b>home</b>');
  });

  it('is what Brevo is asked to send, with the plain text beside it', async () => {
    const fetchFn = vi.fn<typeof fetch>(async () => new Response('{}', { status: 201 }));
    const message = buyerMessage(notice, notice.customerEmail);
    await brevoMailer('key', 'orders@example.com', fetchFn).send(message);
    const sent = JSON.parse(String(fetchFn.mock.calls[0]?.[1]?.body)) as { htmlContent: string; textContent: string };
    expect(sent.htmlContent).toBe(message.html);
    expect(sent.textContent).toBe(message.text);
  });
});
