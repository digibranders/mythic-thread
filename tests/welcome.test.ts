import { describe, expect, it } from 'vitest';
import { shouldOffer } from '../src/welcome';

const DAY = 24 * 60 * 60 * 1000;
const now = Date.UTC(2026, 11, 29);

describe('when the welcome offer is shown', () => {
  it('shows to a first-time visitor', () => {
    expect(shouldOffer(null, now)).toBe(true);
  });

  it('waits a week after it was last shown', () => {
    expect(shouldOffer(String(now - 6 * DAY), now)).toBe(false);
    expect(shouldOffer(String(now - 7 * DAY), now)).toBe(true);
  });

  it('never shows again to someone who signed up', () => {
    expect(shouldOffer('joined', now)).toBe(false);
  });

  it('shows again if what was kept cannot be read', () => {
    expect(shouldOffer('nonsense', now)).toBe(true);
  });
});
