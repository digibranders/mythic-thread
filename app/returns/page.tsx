import type { Metadata } from 'next';
import { FontLinks } from '@/src/fonts';
import { Returns } from '@/src/returns';

export const metadata: Metadata = {
  title: 'Refund and cancellation policy | Mythic Thread',
  description: 'How cancellations, returns, size exchanges, replacements and refunds work at Mythic Thread.',
};

export default function Page() {
  return (
    <>
      <FontLinks />
      <Returns />
    </>
  );
}
