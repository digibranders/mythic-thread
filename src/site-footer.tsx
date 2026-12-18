'use client';

import { useEffect } from 'react';
import { whatsappUrl } from './contact';
import { initFooterName } from './footer-name';

const ICON_PATHS = {
  instagram: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.4" cy="6.6" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  facebook: <path d="M15 3h-2.5A4.5 4.5 0 0 0 8 7.5V10H5.5v3.5H8V21h3.5v-7.5h2.7l.5-3.5h-3.2V7.7c0-.4.3-.7.7-.7H15z" />,
  whatsapp: (
    <>
      <path d="M3.5 20.5l1.2-4.1A8.5 8.5 0 1 1 8 19.3z" />
      <path d="M9 8.8c0 3.3 2.9 6.2 6.2 6.2l.8-1.3-1.8-.9-.9.9c-1-.5-2-1.5-2.5-2.5l.9-.9-.9-1.8z" fill="currentColor" stroke="none" />
    </>
  ),
} as const;

/** A quiet line icon for a social channel. The link around it carries the name for screen readers. */
function SocialIcon({ name }: { readonly name: keyof typeof ICON_PATHS }) {
  return (
    <svg className="footer__icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {ICON_PATHS[name]}
    </svg>
  );
}

/** The site footer: the closing line, the links, the copyright and the MYTHIC THREAD wordmark. Shared by the pages that are not the home page. */
export function SiteFooter() {
  // the footer's wordmark rises into place as the page reaches it, as on the home page
  useEffect(() => {
    initFooterName();
  }, []);

  return (
    <footer className="footer">
      <div className="wrap footer__center">
        <h2 className="footer__quote">
          Good art shouldn’t stay <em>locked behind glass.</em>
        </h2>
        <a
          className="btn btn--ink"
          href="https://www.facebook.com/share/1EtgSa2Gnd/"
          target="_blank"
          rel="noopener noreferrer"
          data-hover
        >
          Read my writings on Facebook <span className="arrow" aria-hidden="true">↗</span>
        </a>
        <nav className="footer__links" aria-label="Footer">
          <ul className="footer__pages">
            <li>
              <a href="/sketchbook" data-hover>
                Sketchbook
              </a>
            </li>
            <li>
              <a href="/returns" data-hover>
                Returns and refunds
              </a>
            </li>
            <li>
              <a href="/privacy" data-hover>
                Privacy policy
              </a>
            </li>
            <li>
              <a href="/terms" data-hover>
                Terms and conditions
              </a>
            </li>
          </ul>
          <ul className="footer__social" aria-label="Social channels">
            <li>
              <a href="https://www.instagram.com/mythicthreadshop" target="_blank" rel="noopener noreferrer" aria-label="Instagram">
                <SocialIcon name="instagram" />
              </a>
            </li>
            <li>
              <a href="https://www.facebook.com/share/1EtgSa2Gnd/" target="_blank" rel="noopener noreferrer" aria-label="Facebook">
                <SocialIcon name="facebook" />
              </a>
            </li>
            <li>
              <a href={whatsappUrl('Hi Mythic Thread, I would like to know more.')} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp">
                <SocialIcon name="whatsapp" />
              </a>
            </li>
          </ul>
        </nav>
        <p className="footer__legal">
          <span>© 2026 Mythic Thread</span>
          <span>
            Managed by{' '}
            <a href="https://brandbasket.in/" target="_blank" rel="noopener noreferrer">
              BrandBasket
            </a>
          </span>
        </p>
      </div>
      <div className="footer__markwrap" aria-hidden="true">
        <p className="footer__mark">
          <span className="fm__word fm__word--a">
            <span className="fm__rise">
              MYTH
              <span className="footer__i">
                I
                <svg className="footer__bird" viewBox="0 0 64 64" aria-hidden="true">
                  <path d="M23,10 C20,5 16,3 12,3 M25,12 C23,6 21,3 18,1" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" />
                  <path d="M27,14 C31,10 38,12 38,19 C38,23 36,26 38,30 C42,36 54,34 62,30 C58,42 46,52 30,50 C16,48 10,38 14,28 C17,21 22,19 27,14 Z" fill="currentColor" />
                  <circle cx="31" cy="17" r="1.7" fill="#222222" />
                  <path d="M38,16 L46,17 L38,21 Z" fill="currentColor" />
                  <path d="M29,48 L29,64" stroke="currentColor" strokeWidth={4.6} strokeLinecap="butt" />
                </svg>
              </span>
              C
            </span>
          </span>
          <span className="fm__gap">
            <img className="fm__badge" src="/brand/logo.png" width={150} height={150} alt="" />
          </span>
          <span className="fm__word fm__word--b">
            <span className="fm__rise">THREAD</span>
          </span>
        </p>
      </div>
    </footer>
  );
}
