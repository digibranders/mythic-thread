import { describe, expect, it } from 'vitest';
import { fitPrice, formatStartingPrice } from '../src/products.js';

describe('prices by fit and size', () => {
  it('prices each fit as announced in rupees', () => {
    expect(fitPrice('tee', 'regular', 'M').inr).toBe(2750);
    expect(fitPrice('tee', 'oversized', 'L').inr).toBe(3150);
    expect(fitPrice('hoodie', 'hoodie', 'XL').inr).toBe(4850);
  });

  it('prices the kids sizes by age: 0 to 4 years, then 5 to 14 years', () => {
    expect(fitPrice('tee', 'kids', '12-23m').inr).toBe(2450);
    expect(fitPrice('tee', 'kids', '36-48m').inr).toBe(2450);
    expect(fitPrice('tee', 'kids', '5-6y').inr).toBe(2650);
    expect(fitPrice('tee', 'kids', '13-14y').inr).toBe(2650);
  });

  it('leaves the crop top unpriced until a price is given', () => {
    expect(fitPrice('tee', 'crop', 'M').inr).toBeNull();
  });

  it('shows the lowest price as "From" when a piece has several prices', () => {
    expect(formatStartingPrice('tee', 'INR')).toBe('From ₹2,450');
    expect(formatStartingPrice('hoodie', 'INR')).toBe('₹4,850');
    expect(formatStartingPrice('tee', 'USD')).toBe('From $25');
    expect(formatStartingPrice('hoodie', 'USD')).toBe('$50');
  });

  it('prices in dollars at the converted amounts, with the crop top unpriced', () => {
    expect(fitPrice('tee', 'regular', 'M').usd).toBe(29);
    expect(fitPrice('tee', 'oversized', 'L').usd).toBe(33);
    expect(fitPrice('hoodie', 'hoodie', 'XL').usd).toBe(50);
    expect(fitPrice('tee', 'kids', '5-6y').usd).toBe(27);
    expect(fitPrice('tee', 'kids', '36-48m').usd).toBe(25);
    expect(fitPrice('tee', 'crop', 'M').usd).toBeNull();
  });
});
