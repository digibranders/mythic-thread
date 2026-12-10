import { describe, expect, it } from 'vitest';
import { currencyForVisitor } from '../src/region.js';

describe('the currency a visitor sees', () => {
  it('shows rupees to a visitor whose browser says India', () => {
    expect(currencyForVisitor('en-IN', 'America/New_York')).toBe('INR');
  });

  it('shows rupees to a visitor in India whose browser is set to US English', () => {
    expect(currencyForVisitor('en-US', 'Asia/Kolkata')).toBe('INR');
    expect(currencyForVisitor('en', 'Asia/Calcutta')).toBe('INR');
  });

  it('shows dollars elsewhere', () => {
    expect(currencyForVisitor('en-US', 'America/New_York')).toBe('USD');
    expect(currencyForVisitor('en-GB', 'Europe/London')).toBe('USD');
  });

  it('falls back to the time zone when the language is missing or invalid', () => {
    expect(currencyForVisitor('', 'Asia/Kolkata')).toBe('INR');
    expect(currencyForVisitor('', 'Europe/London')).toBe('USD');
  });
});
