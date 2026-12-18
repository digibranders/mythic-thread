'use client';

import { useEffect } from 'react';
import { FontLinks } from './fonts';
import { SiteFooter } from './site-footer';
import { SiteNav } from './site-nav';

/**
 * The page shoppers land on after paying. Its navbar and footer are the site's; its text is written by src/order.ts,
 * which reads the order number from the address and asks the server for the status.
 */
export function OrderPage() {
  useEffect(() => {
    import('./order').catch((err: unknown) => console.error('Could not load the order page', err));
  }, []);

  return (
    <>
      <FontLinks />
      <SiteNav />
      <main className="policy policy--nav">
        <h1 id="orderTitle">Checking your payment</h1>
        <p className="policy__lead" id="orderText" role="status">
          One moment.
        </p>
        <p className="order__number" id="orderNumber" />
        <div className="order__actions" id="orderActions" />
      </main>
      <SiteFooter />
    </>
  );
}
