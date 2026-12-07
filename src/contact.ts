/**
 * Shop contact details, kept in one place.
 *
 * WHATSAPP_NUMBER is international format, digits only (country code, then number).
 */
export const WHATSAPP_NUMBER = '918478000180';

export function whatsappUrl(message: string): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}
