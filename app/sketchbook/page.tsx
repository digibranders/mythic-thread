import type { Metadata } from 'next';
import { FontLinks } from '@/src/fonts';
import { Sketchbook } from '@/src/sketchbook';

export const metadata: Metadata = {
  title: 'Sketchbook | Mythic Thread',
  description: 'The sketchbook of Sanchita Bhattacharya: hand-inked drawings from which the Mythic Thread pieces are printed.',
};

export default function Page() {
  return (
    <>
      <FontLinks />
      <a className="skip" href="#sketchbook">
        Skip to content
      </a>
      <Sketchbook />
    </>
  );
}
