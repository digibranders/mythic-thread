import type { Metadata } from 'next';
import { HomePage } from '@/src/home-page';

export const metadata: Metadata = {
  title: 'Mythic Thread | Hand-sketched tees and hoodies',
  description:
    'Real ink. Wearable chapters. Zero fillers. Hand-sketched tees and hoodies for men, women and children, by Sanchita Bhattacharya.',
  openGraph: {
    title: 'Mythic Thread | Hand-sketched tees and hoodies',
    description: 'Good art shouldn’t stay locked behind glass. Real ink, wearable chapters, zero fillers.',
    type: 'website',
  },
};

export default function Page() {
  return <HomePage />;
}
