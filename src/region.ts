import type { Currency } from './pricing';

const INDIAN_ZONES = new Set(['Asia/Kolkata', 'Asia/Calcutta']);

/**
 * The currency for a visitor, from the browser's language (for example en-IN or en-US) and its time zone.
 * Rupees if either says India, because a visitor in India often has an English (US) language setting.
 * Dollars everywhere else.
 */
export function currencyForVisitor(language: string, zone: string): Currency {
  let region: string | undefined;
  try {
    region = new Intl.Locale(language).region;
  } catch {
    region = undefined;
  }
  return region === 'IN' || INDIAN_ZONES.has(zone) ? 'INR' : 'USD';
}

/** The currency this visitor's browser points to. */
export function visitorCurrency(): Currency {
  return currencyForVisitor(navigator.language, Intl.DateTimeFormat().resolvedOptions().timeZone);
}
