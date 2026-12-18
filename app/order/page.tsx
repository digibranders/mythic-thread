import type { Metadata } from 'next';
import { OrderPage } from '@/src/order-page';

export const metadata: Metadata = {
  title: 'Your order | Mythic Thread',
  robots: 'noindex',
};

export default function Page() {
  return <OrderPage />;
}
