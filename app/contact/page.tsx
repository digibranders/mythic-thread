import type { Metadata } from 'next';
import { Contact } from '@/src/contact-page';
import { FontLinks } from '@/src/fonts';

export const metadata: Metadata = {
  title: 'Contact us | Mythic Thread',
  description: 'How to reach Mythic Thread about an order, a size or a piece.',
};

export default function Page() {
  return (
    <>
      <FontLinks />
      <Contact />
    </>
  );
}
