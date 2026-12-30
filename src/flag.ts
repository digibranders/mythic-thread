/** The flag emoji for a two letter country code, or nothing when the text is not one. */
export function flagFor(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return '';
  // each letter has a "regional indicator" twin, and a pair of them is drawn as that country's flag
  return String.fromCodePoint(...Array.from(code, (letter) => 0x1f1e6 + letter.charCodeAt(0) - 65));
}
