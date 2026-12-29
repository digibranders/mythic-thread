/**
 * Orders and discount sign-ups made from this machine, kept in .data (git-ignored). Only local requests reach these files.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { Deps, OrderRecord } from './checkout';

const FILE = join(process.cwd(), '.data', 'orders.json');
const SUBSCRIBERS_FILE = join(process.cwd(), '.data', 'subscribers.json');

async function load(): Promise<OrderRecord[]> {
  try {
    return JSON.parse(await readFile(FILE, 'utf8')) as OrderRecord[];
  } catch {
    return [];
  }
}

async function write(orders: OrderRecord[]): Promise<void> {
  await mkdir(dirname(FILE), { recursive: true });
  await writeFile(FILE, JSON.stringify(orders, null, 2));
}

async function loadSubscribers(): Promise<string[]> {
  try {
    return JSON.parse(await readFile(SUBSCRIBERS_FILE, 'utf8')) as string[];
  } catch {
    return [];
  }
}

export const localStore: Deps['store'] = {
  save: async (record) => write([...(await load()), record]),
  get: async (orderId) => (await load()).find((o) => o.orderId === orderId) ?? null,
  subscribe: async (email) => {
    const known = await loadSubscribers();
    if (known.includes(email)) return;
    await mkdir(dirname(SUBSCRIBERS_FILE), { recursive: true });
    await writeFile(SUBSCRIBERS_FILE, JSON.stringify([...known, email], null, 2));
  },
  welcomeEligible: async (email) =>
    (await loadSubscribers()).includes(email) && !(await load()).some((o) => o.status === 'PAID' && o.customer.email.toLowerCase() === email),
};

/** Stands in for the bank page: marks a local order paid or failed. Returns false when there is no such order. */
export async function settleLocalOrder(orderId: string, paid: boolean): Promise<boolean> {
  const orders = await load();
  const order = orders.find((o) => o.orderId === orderId);
  if (!order) return false;
  order.status = paid ? 'PAID' : 'FAILED';
  await write(orders);
  return true;
}
