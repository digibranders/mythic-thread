/**
 * Everything about the pieces that the maker may want to change lives here: prices, colours, size charts.
 *
 * PRICES are not set yet. Fill `inr` and `usd` with whole numbers and they appear in the menu and in
 * "Wear it". While they are null the site says the price is still to be announced.
 *
 * SIZE CHARTS are copied from the maker's chart images (all measurements in inches).
 * COLOURS are a first palette from the brand colours and still to be confirmed.
 */

// a type only: pricing.ts imports this module, so this import must not run at runtime
import type { Currency } from './pricing';
export type Product = 'tee' | 'hoodie';

export interface Price {
  readonly inr: number | null;
  readonly usd: number | null;
}

export interface Fit {
  readonly id: string;
  readonly name: string;
  readonly sizes: readonly string[];
  /** The size chosen to begin with. */
  readonly usual: string;
  /** Unisex fits are sold to men and women alike, so the product shows the unisex tag. */
  readonly unisex?: boolean;
  /** One row per measurement, one value per size, in the order of `sizes`. */
  readonly rows: ReadonlyArray<readonly [string, readonly number[]]>;
}

export interface Piece {
  readonly name: string;
  readonly plural: string;
  readonly price: Price;
  readonly fits: readonly Fit[];
}

export interface Colour {
  readonly id: string;
  readonly name: string;
  /** Fabric colour. White leaves the photograph as it is. */
  readonly hex: string;
  /** Ink that stays readable on this fabric. */
  readonly ink: 'dark' | 'cream';
}

const ADULT = ['S', 'M', 'L', 'XL', 'XXL'] as const;

export const PIECES: Readonly<Record<Product, Piece>> = {
  tee: {
    name: 'T-shirt',
    plural: 'T-shirts',
    price: { inr: null, usd: null },
    fits: [
      {
        id: 'regular',
        name: 'Regular fit',
        unisex: true,
        sizes: ADULT,
        usual: 'M',
        rows: [
          ['Chest', [38, 40, 42, 44, 46]],
          ['Length', [26, 27, 28, 29, 30]],
          ['Sleeve length', [7.5, 8, 8, 8.5, 9]],
        ],
      },
      {
        id: 'oversized',
        name: 'Oversize fit',
        unisex: true,
        sizes: ADULT,
        usual: 'M',
        rows: [
          ['Chest', [41, 43, 45, 47, 49]],
          ['Length', [27, 28, 29, 30, 31]],
          ['Sleeve length', [8.5, 9.5, 10.5, 11.5, 12.5]],
        ],
      },
      {
        id: 'crop',
        name: 'Crop top',
        sizes: ['XS', 'S', 'M', 'L', 'XL', '2XL'],
        usual: 'M',
        rows: [
          ['Length', [15.5, 16.5, 17.5, 18.5, 19.5, 20.5]],
          ['Chest', [32, 34, 36, 38, 40, 42]],
          ['Shoulder', [14.5, 15.5, 16.5, 17.5, 18.5, 19.5]],
          ['Sleeve open', [5, 5.5, 5.5, 6, 6.5, 7]],
          ['Sleeve length', [5, 5, 5.5, 6, 6.5, 7]],
        ],
      },
      {
        id: 'kids',
        name: 'Kids',
        unisex: true,
        sizes: ['0-12m', '12-23m', '24-35m', '36-48m', '5-6y', '7-8y', '9-10y', '11-12y', '13-14y'],
        usual: '5-6y',
        rows: [
          ['Length', [12.5, 14, 15.5, 17, 18.5, 20, 21.5, 23, 24.5]],
          ['Chest', [20, 22, 24, 26, 28, 30, 32, 34, 36]],
          ['Shoulder', [9, 10, 11, 12, 13, 14, 15, 16, 17]],
          ['Sleeve open', [4, 4, 4.5, 4.5, 5, 5.5, 6, 6, 6.5]],
          ['Sleeve length', [5, 5.5, 6, 6, 6.5, 6.5, 7, 7, 7.5]],
        ],
      },
    ],
  },
  hoodie: {
    name: 'Hoodie',
    plural: 'Hoodies',
    price: { inr: null, usd: null },
    fits: [
      {
        id: 'hoodie',
        name: 'Hoodie',
        unisex: true,
        sizes: ['S', 'M', 'L', 'XL', '2XL', '3XL'],
        usual: 'M',
        rows: [
          ['Chest', [40, 42, 44, 46, 48, 50]],
          ['Fleece length', [23.5, 24.5, 25.5, 26.5, 27.5, 28.5]],
          ['Derby length', [2.5, 2.5, 2.5, 2.5, 2.5, 2.5]],
          ['Total length', [26, 27, 28, 29, 30, 31]],
          ['Shoulder', [17, 18, 19, 20, 21, 22]],
          ['Sleeve length, fleece', [21.5, 22.5, 23.5, 24.5, 25.5, 26.5]],
          ['Sleeve length, derby', [2.5, 2.5, 2.5, 2.5, 2.5, 2.5]],
          ['Sleeve opening', [3.5, 4, 4, 4.5, 4.5, 5]],
          ['Pocket width at bottom', [12, 12.5, 13, 13.5, 14, 14.5]],
          ['Pocket height', [7, 7.5, 8, 8.5, 9, 9.5]],
          ['Hood height', [13, 14, 15, 16, 17, 18]],
          ['Hood width', [10, 10.5, 11, 11.5, 12, 12.5]],
          ['Cuff open', [2.5, 3, 3, 3.5, 3.5, 4]],
        ],
      },
    ],
  },
};

export const COLOURS: readonly Colour[] = [
  { id: 'white', name: 'White', hex: '#ffffff', ink: 'dark' },
  { id: 'ivory', name: 'Ivory', hex: '#f1e6cf', ink: 'dark' },
  { id: 'mustard', name: 'Mustard', hex: '#d4a359', ink: 'dark' },
  { id: 'terracotta', name: 'Terracotta', hex: '#c84b31', ink: 'dark' },
  // a soft lavender; the hex is an approximation until the colour chart is confirmed
  { id: 'lavender', name: 'Lavender', hex: '#b9a8d8', ink: 'dark' },
];

/** The price in one currency: rupees for India, dollars elsewhere. Until a price is set the site says so. */
export function formatPriceFor(price: Price, currency: Currency): string {
  if (currency === 'INR') return price.inr === null ? 'Price to be announced' : `₹${price.inr.toLocaleString('en-IN')}`;
  return price.usd === null ? 'Price to be announced' : `$${price.usd.toLocaleString('en-US')}`;
}
