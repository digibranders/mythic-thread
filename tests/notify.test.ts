import { createHmac } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { handlePaymentWebhook } from '../server/payment-webhook';
import { brevoMailer, buyerMessage, mailerFrom, notifyBuyer, notifyOwner, ownerMessage, resendMailer, type Mailer, type OwnerNotice } from '../server/notify';

const notice: OwnerNotice = {
  orderId: 'MT-abc123',
  amount: 1798,
  currency: 'INR',
  customerName: 'Asha Rao',
  customerEmail: 'asha@example.com',
  customerPhone: '9876543210',
  deliveryAddress: '12 Lake Road, Kolkata, West Bengal 700001, IN',
  summary: '2 x T-shirt, Regular fit, size M, white, "Kitten, looking up" sketch',
};
const secret = 'test-secret';

function signed(body: string, timestamp: string, key: string): string {
  return createHmac('sha256', key).update(`${timestamp}${body}`).digest('base64');
}

function paymentMessage(type: string): string {
  return JSON.stringify({
    type,
    data: {
      order: { order_id: 'MT-abc123', order_amount: 1798, order_currency: 'INR', order_note: '2 x T-shirt; Regular fit', order_tags: { delivery_address: notice.deliveryAddress } },
      customer_details: { customer_name: 'Asha Rao', customer_email: 'asha@example.com', customer_phone: '9876543210' },
    },
  });
}

describe('owner notification', () => {
  it('lists the order, the amount paid, the items and the delivery address', () => {
    const message = ownerMessage(notice, 'shop@example.com');
    expect(message.to).toBe('shop@example.com');
    expect(message.subject).toBe('Paid order MT-abc123');
    expect(message.text).toContain('Amount paid: ₹1,798');
    expect(message.text).toContain('12 Lake Road, Kolkata');
    expect(message.text).toContain('Regular fit');
  });

  it('sends nothing when no owner address or mailbox is set up', async () => {
    const mailer: Mailer = { send: vi.fn<Mailer['send']>(async () => undefined) };
    expect(await notifyOwner(notice, undefined, mailer)).toBe('off');
    expect(await notifyOwner(notice, 'shop@example.com', undefined)).toBe('off');
    expect(mailer.send).not.toHaveBeenCalled();
  });

  it('emails the owner and the buyer a receipt when a payment goes through', async () => {
    const send = vi.fn<Mailer['send']>(async () => undefined);
    const body = paymentMessage('PAYMENT_SUCCESS_WEBHOOK');
    const result = await handlePaymentWebhook(body, '1700000000', signed(body, '1700000000', secret), secret, 'shop@example.com', { send });
    expect(result).toEqual({ status: 200, body: 'ok' });
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[0]?.[0]).toMatchObject({ to: 'shop@example.com', subject: 'Paid order MT-abc123' });
    expect(send.mock.calls[1]?.[0]).toMatchObject({ to: 'asha@example.com', subject: 'Your Mythic Thread order MT-abc123' });
  });

  it('still records the payment when the buyer receipt cannot be sent', async () => {
    const send = vi.fn<Mailer['send']>(async (message) => {
      if (message.to === 'asha@example.com') throw new Error('mailbox refused');
    });
    const body = paymentMessage('PAYMENT_SUCCESS_WEBHOOK');
    const result = await handlePaymentWebhook(body, '1700000000', signed(body, '1700000000', secret), secret, 'shop@example.com', { send });
    expect(result).toEqual({ status: 200, body: 'ok' });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('answers a test message with no valid signature, and does nothing with it', async () => {
    const send = vi.fn<Mailer['send']>(async () => undefined);
    const claim = vi.fn(async () => true);
    const fulfil = vi.fn(async () => undefined);
    const body = JSON.stringify({ type: 'WEBHOOK', data: { test_object: { test_key: 'test_value' } } });
    const result = await handlePaymentWebhook(body, '', '', secret, 'shop@example.com', { send }, fulfil, claim);
    expect(result).toEqual({ status: 200, body: 'ignored' });
    expect(send).not.toHaveBeenCalled();
    expect(claim).not.toHaveBeenCalled();
    expect(fulfil).not.toHaveBeenCalled();
  });

  it('refuses an unsigned message that is not readable', async () => {
    const result = await handlePaymentWebhook('not json', '', '', secret, 'shop@example.com', undefined);
    expect(result.status).toBe(401);
  });

  it('refuses a message whose signature does not match', async () => {
    const send = vi.fn<Mailer['send']>(async () => undefined);
    const body = paymentMessage('PAYMENT_SUCCESS_WEBHOOK');
    const result = await handlePaymentWebhook(body, '1700000000', signed(body, '1700000000', 'wrong-key'), secret, 'shop@example.com', { send });
    expect(result.status).toBe(401);
    expect(send).not.toHaveBeenCalled();
  });

  it('ignores other kinds of message without emailing anyone', async () => {
    const send = vi.fn<Mailer['send']>(async () => undefined);
    const body = paymentMessage('PAYMENT_FAILED_WEBHOOK');
    const result = await handlePaymentWebhook(body, '1700000000', signed(body, '1700000000', secret), secret, 'shop@example.com', { send });
    expect(result).toEqual({ status: 200, body: 'ignored' });
    expect(send).not.toHaveBeenCalled();
  });

  it('writes the buyer a receipt with the order number, amount and delivery address', () => {
    const message = buyerMessage(notice, notice.customerEmail);
    expect(message.to).toBe('asha@example.com');
    expect(message.subject).toBe('Your Mythic Thread order MT-abc123');
    expect(message.text).toContain('Order number: MT-abc123');
    expect(message.text).toContain('Amount paid: ₹1,798');
    expect(message.text).toContain(notice.deliveryAddress);
    expect(message.text).toContain('+918478000180');
    expect(message.text).not.toContain('Track your order');
    expect(message.text).not.toContain('shiprocket');
  });

  it('sends the receipt to the buyer, and skips it when the email is missing or no mailbox is set up', async () => {
    const send = vi.fn<Mailer['send']>(async () => undefined);
    expect(await notifyBuyer(notice, { send })).toBe('sent');
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ to: 'asha@example.com' }));
    expect(await notifyBuyer({ ...notice, customerEmail: '' }, { send })).toBe('off');
    expect(await notifyBuyer(notice, undefined)).toBe('off');
    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe('the Resend mailer', () => {
  it('posts the message to Resend with the key as a bearer token and the configured sender', async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify({ id: 'abc' }), { status: 200 }));
    const mailer = resendMailer('re_test_key', 'Mythic Thread <orders@example.com>', fetchFn as unknown as typeof fetch);
    await mailer.send({ to: 'asha@example.com', subject: 'Hello', text: 'Body' });
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect((init.headers as Record<string, string>)['authorization']).toBe('Bearer re_test_key');
    expect(JSON.parse(String(init.body))).toEqual({ from: 'Mythic Thread <orders@example.com>', to: 'asha@example.com', subject: 'Hello', text: 'Body' });
  });

  it('throws with Resend\'s reason when it refuses, so the payment message is retried', async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify({ message: 'The domain is not verified.' }), { status: 403 }));
    const mailer = resendMailer('re_test_key', 'orders@example.com', fetchFn as unknown as typeof fetch);
    await expect(mailer.send({ to: 'a@b.co', subject: 's', text: 't' })).rejects.toThrow('The domain is not verified.');
  });
});

describe('the Brevo mailer', () => {
  const message = { to: 'buyer@example.com', subject: 'Your order', text: 'Sketch "Kitten" & <friends>\nThank you.' };

  it('posts the message to Brevo with its key, the sender name and address, and both kinds of body', async () => {
    const fetchFn = vi.fn(async () => new Response('{"messageId":"m1"}', { status: 201 }));
    await brevoMailer('brevo-key', 'Mythic Thread <orders@example.com>', fetchFn as unknown as typeof fetch).send(message);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect((init.headers as Record<string, string>)['api-key']).toBe('brevo-key');
    expect(JSON.parse(String(init.body))).toEqual({
      sender: { name: 'Mythic Thread', email: 'orders@example.com' },
      to: [{ email: 'buyer@example.com' }],
      subject: 'Your order',
      textContent: message.text,
      htmlContent: '<p style="white-space:pre-wrap">Sketch &quot;Kitten&quot; &amp; &lt;friends&gt;\nThank you.</p>',
    });
  });

  it('takes a bare address as the sender', async () => {
    const fetchFn = vi.fn(async () => new Response('{}', { status: 201 }));
    await brevoMailer('k', 'orders@example.com', fetchFn as unknown as typeof fetch).send(message);
    const [, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body)).sender).toEqual({ email: 'orders@example.com' });
  });

  it("throws with Brevo's reason when it refuses", async () => {
    const fetchFn = vi.fn(async () => new Response('{"code":"unauthorized","message":"Key not found"}', { status: 401 }));
    await expect(brevoMailer('k', 'orders@example.com', fetchFn as unknown as typeof fetch).send(message)).rejects.toThrow('Key not found');
  });
});

describe('choosing how to send email', () => {
  it('uses Brevo over Resend when both are set', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 201 }));
    await mailerFrom({ BREVO_API_KEY: 'b', BREVO_FROM: 'orders@example.com', RESEND_API_KEY: 'r' })?.send({ to: 'a@b.co', subject: 's', text: 't' });
    expect(fetchSpy.mock.calls[0]?.[0]).toBe('https://api.brevo.com/v3/smtp/email');
    fetchSpy.mockRestore();
  });

  it('does not use Brevo without a sender address, as it has no test sender', () => {
    expect(mailerFrom({ BREVO_API_KEY: 'b' })).toBeUndefined();
  });
});
