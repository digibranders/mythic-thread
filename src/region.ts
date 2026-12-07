import type { Currency } from './pricing';

/**
 * The currency a visitor is shown prices in: rupees for India, dollars everywhere else. The region comes
 * from the browser's language setting (for example en-IN), and failing that from its time zone.
 */
export function visitorCurrency(): Currency {
  const region = new Intl.Locale(navigator.language).region;
  if (region !== undefined) return region === 'IN' ? 'INR' : 'USD';
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return zone === 'Asia/Kolkata' || zone === 'Asia/Calcutta' ? 'INR' : 'USD';
}
