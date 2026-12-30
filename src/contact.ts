/**
 * Shop contact details, kept in one place.
 *
 * WHATSAPP_NUMBER is international format, digits only (country code, then number).
 */
export const WHATSAPP_NUMBER = '918478000180';
export const WHATSAPP_DISPLAY = '+91 84780 00180';
export const CONTACT_EMAIL = 'mythicthread24@gmail.com';
/** The business address, one line of it per entry. */
export const BUSINESS_ADDRESS = ['Mythic Thread', 'Flat 2B, Swastik Apartment', '7/1/1 Beni Master Lane', 'Kolkata 700061, West Bengal, India'] as const;

export function whatsappUrl(message: string): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}
