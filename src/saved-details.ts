/**
 * Delivery details a shopper chooses to keep on this device.
 *
 * Nothing is kept until a payment is confirmed. At checkout the details are only staged for the
 * session; the order page moves them into the saved copy once the server reports the order as paid.
 * Card details never reach this code: the payment provider takes them, and only the delivery
 * fields below are stored. Shoppers can forget them at any time.
 */

export const DETAIL_FIELDS = ['country', 'name', 'email', 'phone', 'address', 'city', 'state', 'postcode'] as const;
export type DetailField = (typeof DETAIL_FIELDS)[number];
export type Details = Record<DetailField, string>;

const SAVED_KEY = 'mythic-thread-details';
const PENDING_KEY = 'mythic-thread-details-pending';

/** Empty details. The country is where the buyer is, which also sets the currency they are charged in. */
export const blankDetails = (country = 'IN'): Details => ({
  country,
  name: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  state: '',
  postcode: '',
});

function isDetails(value: unknown): value is Details {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return DETAIL_FIELDS.every((field) => typeof record[field] === 'string');
}

function read(storage: Storage, key: string): Details | null {
  try {
    const raw = storage.getItem(key);
    if (raw === null) return null;
    const parsed: unknown = JSON.parse(raw);
    return isDetails(parsed) ? parsed : null;
  } catch (err) {
    // a corrupt entry is ignored rather than blocking checkout
    console.error('Could not read the saved details', err);
    return null;
  }
}

/** The details saved on this device, if the shopper kept any. */
export function readSaved(): Details | null {
  return read(window.localStorage, SAVED_KEY);
}

export function clearSaved(): void {
  window.localStorage.removeItem(SAVED_KEY);
}

/** Holds the details of a payment in progress, until the order page confirms it. */
export function stagePending(details: Details): void {
  window.sessionStorage.setItem(PENDING_KEY, JSON.stringify(details));
}

export function clearPending(): void {
  window.sessionStorage.removeItem(PENDING_KEY);
}

/** Called once an order is confirmed as paid. Saves the staged details, then clears them. */
export function commitPending(): boolean {
  const pending = read(window.sessionStorage, PENDING_KEY);
  clearPending();
  if (pending === null) return false;
  window.localStorage.setItem(SAVED_KEY, JSON.stringify(pending));
  return true;
}

/** Reads the delivery fields from a form, leaving out anything that is not text. */
export function detailsFrom(form: HTMLFormElement): Details {
  const data = new FormData(form);
  const details = blankDetails();
  for (const field of DETAIL_FIELDS) {
    const value = data.get(field);
    details[field] = typeof value === 'string' ? value : '';
  }
  return details;
}
