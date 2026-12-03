/**
 * Shop contact details, kept in one place.
 *
 * WHATSAPP_NUMBER is international format, digits only (country code, then number).
 * It is currently a number from the range UK regulators reserve for fiction, so no real
 * person receives test messages. Replace it with the shop's own number before launch.
 */
export const WHATSAPP_NUMBER = '447700900123';

export function whatsappUrl(message: string): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}
