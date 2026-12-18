import type { Metadata } from 'next';
import { FontLinks } from '@/src/fonts';
import { Privacy } from '@/src/privacy';

export const metadata: Metadata = {
  title: 'Privacy policy | Mythic Thread',
  description: 'How Mythic Thread collects, uses and protects your personal information.',
};

export default function Page() {
  return (
    <>
      <FontLinks />
      <Privacy />
    </>
  );
}
