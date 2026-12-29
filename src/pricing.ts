/** What can be bought and what it costs. Used by the page and by the server, so both agree. */
import { PICKER } from './art';
import { COLOURS, PIECES, fitPrice, type Product } from './products';

export type Currency = 'INR' | 'USD';

export interface CartLine {
  readonly product: Product;
  readonly fit: string;
  readonly size: string;
  readonly colour: string;
  readonly sketch: string;
  readonly quantity: number;
}

export const MAX_QUANTITY = 10;
export const MAX_LINES = 20;

/** Stand-in prices for local and sandbox testing only. They are never used for real payments. */
export const TEST_PRICES: Readonly<Record<Product, { readonly inr: number; readonly usd: number }>> = {
  tee: { inr: 999, usd: 20 },
  hoodie: { inr: 1999, usd: 35 },
};

/** Stand-in international shipping fee, in dollars, for local and sandbox testing only. It is never used for real payments. */
export const TEST_SHIPPING_USD = 25;

/** The real international shipping fee in dollars, by country code. Empty until the shop sets its fees, so no international order can be taken for real yet. */
const SHIPPING_USD: Readonly<Record<string, number>> = {};

/** Delivery in India is free. Elsewhere the fee is set per country, with the stand-in fee only in test modes; null means there is no fee yet. */
export function shippingFor(country: string, testPrices: boolean): number | null {
  if (country === "IN") return 0;
  return SHIPPING_USD[country] ?? (testPrices ? TEST_SHIPPING_USD : null);
}

/** Off the pieces, not the shipping, on the first order of an address that signed up for it. */
export const WELCOME_DISCOUNT_PERCENT = 10;

/** Money to the paisa or cent. */
export function toCents(amount: number): number {
  return Math.round(amount * 100) / 100;
}

export function welcomeDiscount(itemsTotal: number): number {
  return toCents((itemsTotal * WELCOME_DISCOUNT_PERCENT) / 100);
}

export function currencyFor(country: string): Currency {
  return country === 'IN' ? 'INR' : 'USD';
}

/** The price of one item: set by its fit and size, with stand-in prices only in test modes. */
export function unitPrice(product: Product, fitId: string, size: string, currency: Currency, testPrices: boolean): number | null {
  const key = currency === 'INR' ? 'inr' : 'usd';
  return fitPrice(product, fitId, size)[key] ?? (testPrices ? TEST_PRICES[product][key] : null);
}

/** Check an untrusted value is a piece we actually sell. Extra fields, such as a price, are dropped. */
export function parseLine(value: unknown): CartLine | null {
  if (typeof value !== 'object' || value === null) return null;
  const { product, fit, size, colour, sketch, quantity } = value as Record<string, unknown>;
  if (product !== 'tee' && product !== 'hoodie') return null;
  const chosenFit = PIECES[product].fits.find((f) => f.id === fit);
  if (!chosenFit || typeof size !== 'string' || !chosenFit.sizes.includes(size)) return null;
  if (!COLOURS.some((c) => c.id === colour) || !PICKER.some((a) => a.id === sketch)) return null;
  if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) return null;
  return { product, fit: chosenFit.id, size, colour: colour as string, sketch: sketch as string, quantity };
}

/** The total, or null if anything in the cart has no price yet. */
export function cartTotal(lines: readonly CartLine[], currency: Currency, testPrices: boolean): number | null {
  let total = 0;
  for (const line of lines) {
    const price = unitPrice(line.product, line.fit, line.size, currency, testPrices);
    if (price === null) return null;
    total += price * line.quantity;
  }
  return total;
}

export function isCurrency(value: unknown): value is Currency {
  return value === 'INR' || value === 'USD';
}

export function formatMoney(amount: number, currency: Currency): string {
  // whole amounts show no decimals; anything else shows both
  const digits = Number.isInteger(amount) ? undefined : { minimumFractionDigits: 2, maximumFractionDigits: 2 };
  return currency === 'INR' ? `₹${amount.toLocaleString('en-IN', digits)}` : `$${amount.toLocaleString('en-US', digits)}`;
}

/** "Hoodie, size L, charcoal, Kitten sketch", for the cart and the order record. */
export function describeLine(line: CartLine): string {
  const piece = PIECES[line.product];
  const fit = piece.fits.length > 1 ? `${piece.fits.find((f) => f.id === line.fit)?.name ?? line.fit}, ` : '';
  const colour = COLOURS.find((c) => c.id === line.colour)?.name ?? line.colour;
  const sketch = PICKER.find((a) => a.id === line.sketch)?.title ?? line.sketch;
  return `${piece.name}, ${fit}size ${line.size}, ${colour.toLowerCase()}, "${sketch}" sketch`;
}
