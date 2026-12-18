/**
 * Orders made from this machine, kept in .data/orders.json (git-ignored). Only local requests reach this file.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { Deps, OrderRecord } from './checkout';

const FILE = join(process.cwd(), '.data', 'orders.json');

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

export const localStore: Deps['store'] = {
  save: async (record) => write([...(await load()), record]),
  get: async (orderId) => (await load()).find((o) => o.orderId === orderId) ?? null,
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
