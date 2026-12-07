/** Where shoppers land after paying. The status shown always comes from the server, never from the address. */
import './style.css';
import { writeCart } from './cart';
import { commitPending } from './saved-details';
import { whatsappUrl } from './contact';

const title = document.getElementById('orderTitle');
const text = document.getElementById('orderText');
const number = document.getElementById('orderNumber');
const actions = document.getElementById('orderActions');
const orderId = new URLSearchParams(window.location.search).get('order_id') ?? '';

function show(heading: string, message: string): void {
  if (title) title.textContent = heading;
  if (text) text.textContent = message;
}

function action(label: string, primary: boolean, onClick: () => void): void {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = primary ? 'btn btn--ink' : 'btn btn--ghost';
  b.textContent = label;
  b.addEventListener('click', onClick);
  actions?.append(b);
}

async function simulate(paid: boolean): Promise<void> {
  await fetch('/api/mock-pay', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ orderId, paid }),
  });
  await check();
}

async function check(): Promise<void> {
  actions?.replaceChildren();
  try {
    const response = await fetch(`/api/order-status?order_id=${encodeURIComponent(orderId)}`);
    const data = (await response.json()) as { status?: string; mode?: string; error?: string };
    if (!response.ok || !data.status) {
      show('We could not find that order', data.error ?? 'Please check the link, or message us on WhatsApp.');
      return;
    }
    if (number) number.textContent = `Order number ${orderId}`;
    if (data.status === 'PAID') {
      writeCart([]);
      commitPending();
      show('Payment received, thank you', 'Your order is in. Keep the order number for any exchange or question.');
    } else if (data.mode === 'mock' && data.status === 'ACTIVE') {
      show('Test payment', 'There are no Cashfree keys on this machine, so choose how the payment should end.');
      action('Simulate successful payment', true, () => void simulate(true));
      action('Simulate failed payment', false, () => void simulate(false));
    } else if (data.status === 'ACTIVE') {
      show('Payment not completed', 'Nothing has been confirmed yet. If money left your account, check again in a minute.');
      action('Check again', true, () => void check());
    } else {
      show('Payment did not go through', 'No order was placed. Your cart is still saved, so you can try again.');
    }
  } catch (err) {
    console.error(err);
    show('We could not check the payment', 'Please check your connection and try again.');
    action('Check again', true, () => void check());
  }
}

const help = document.createElement('a');
help.href = whatsappUrl(`Hi Mythic Thread, I have a question about order ${orderId}.`);
help.target = '_blank';
help.rel = 'noopener noreferrer';
help.className = 'wear__policy';
help.textContent = 'Message us about this order';
actions?.after(help);

void check();
