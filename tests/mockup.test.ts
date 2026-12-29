import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { photoFor } from '../src/mockup';
import { PIECES } from '../src/products';

describe('the preview photo for a fit', () => {
  it('gives every T-shirt fit its own photo and dye mask, so the cut can be seen', () => {
    const looks = PIECES.tee.fits.map((fit) => photoFor('tee', fit.id));
    expect(new Set(looks.map((look) => look.src)).size).toBe(PIECES.tee.fits.length);
    for (const look of looks) {
      expect(existsSync(join(process.cwd(), 'public', look.src))).toBe(true);
      expect(existsSync(join(process.cwd(), 'public', look.mask))).toBe(true);
    }
  });

  it('falls back to the regular T-shirt when no fit is named, and has one hoodie', () => {
    expect(photoFor('tee').src).toBe('/stock/tee.webp');
    expect(photoFor('hoodie', 'hoodie').src).toBe('/stock/hoodie.webp');
  });
});
