/**
 * Signing up for the welcome discount, and asking at checkout whether an address gets it. The amount actually
 * charged is always worked out again when the order is placed (see createOrder).
 */
import type { ApiResult } from './checkout';
import { WELCOME_DISCOUNT_PERCENT } from '../src/pricing';

export type Subscribe = (email: string) => Promise<void>;
export type WelcomeEligible = (email: string) => Promise<boolean>;

/** The address in the form it is kept in, or null if it is not an email address. */
export function emailFrom(input: unknown): string | null {
  const value = typeof input === 'object' && input !== null ? (input as { email?: unknown }).email : undefined;
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return email.length <= 100 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

const unavailable: ApiResult = { status: 503, body: { error: 'We could not sign you up just now. Please try again later.' } };

export async function subscribe(input: unknown, add: Subscribe | undefined): Promise<ApiResult> {
  const email = emailFrom(input);
  if (!email) return { status: 400, body: { error: 'Please enter a valid email address.' } };
  if (!add) return unavailable;
  try {
    await add(email);
  } catch (err) {
    // the address itself stays out of the logs
    console.error('Could not keep a subscriber', err instanceof Error ? err.message : err);
    return unavailable;
  }
  return { status: 200, body: { subscribed: true } };
}

/** True if the address gets the discount. A list that cannot be read means no discount, never a failed order. */
export async function isWelcomeEligible(email: string, eligible: WelcomeEligible | undefined): Promise<boolean> {
  if (!eligible) return false;
  try {
    return await eligible(email);
  } catch (err) {
    console.error('Could not check the welcome discount', err instanceof Error ? err.message : err);
    return false;
  }
}

export async function checkDiscount(input: unknown, eligible: WelcomeEligible | undefined): Promise<ApiResult> {
  const email = emailFrom(input);
  const given = email !== null && (await isWelcomeEligible(email, eligible));
  return { status: 200, body: { percent: given ? WELCOME_DISCOUNT_PERCENT : 0 } };
}
