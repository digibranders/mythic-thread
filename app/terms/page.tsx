import type { Metadata } from 'next';
import { FontLinks } from '@/src/fonts';
import { Terms } from '@/src/terms';

export const metadata: Metadata = {
  title: 'Terms and conditions | Mythic Thread',
  description: 'The terms that apply to using the Mythic Thread site and buying from it.',
};

export default function Page() {
  return (
    <>
      <FontLinks />
      <Terms />
    </>
  );
}
