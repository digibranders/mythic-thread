import { describe, expect, it } from 'vitest';
import { flagFor } from '../src/flag';

describe('country flags', () => {
  it('turns a two letter country code into its flag', () => {
    expect(flagFor('IN')).toBe('🇮🇳');
    expect(flagFor('US')).toBe('🇺🇸');
    expect(flagFor('NZ')).toBe('🇳🇿');
  });

  it('gives no flag for anything that is not a country code', () => {
    expect(flagFor('')).toBe('');
    expect(flagFor('in')).toBe('');
    expect(flagFor('IND')).toBe('');
  });
});
