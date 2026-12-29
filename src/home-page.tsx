'use client';

import { useEffect } from 'react';
import { FontLinks } from './fonts';
import { SocialGlyph } from './social-icons';

// SVG elements take the hidden attribute through a spread, since the SVG props type does not list it
const HIDDEN = { hidden: true };

/**
 * The home page. Its markup is written out here as it was in the Vite build; the DOM code in src/main.ts
 * finds these elements by id and data attribute, so the ids and attributes must stay as they are.
 * The script loads once the markup is on the page, as the module script did.
 */
export function HomePage() {
  useEffect(() => {
    import('./main').catch((err: unknown) => console.error('Could not start the home page', err));
  }, []);

  return (
    <>
      <FontLinks deferred />
      <a className="skip" href="#main">
        Skip to content
      </a>

      <div className="preloader" id="preloader" aria-hidden="true">
        <div className="preloader__badge">
          <svg className="preloader__ring" viewBox="0 0 100 100" aria-hidden="true">
            <circle className="preloader__track" cx="50" cy="50" r="48.6" />
            <circle className="preloader__thread" cx="50" cy="50" r="48.6" pathLength={1} />
          </svg>
          <img src="/brand/logo.png" width="150" height="150" alt="" />
        </div>
        <p className="preloader__count" id="loadNum">
          000
        </p>
      </div>

      <header className="nav" id="nav" data-theme="dark">
        <a className="nav__logo" href="#top" aria-label="Mythic Thread, home">
          <img src="/brand/logo.png" width="150" height="150" alt="" />
        </a>
        <button className="nav__menu" id="burger" type="button" aria-expanded="false" aria-controls="menu">
          <span className="nav__menu-label" data-open="Menu" data-close="Close">
            Menu
          </span>
        </button>
        <button type="button" className="nav__cart" id="cartOpen" aria-label="Cart" aria-controls="cart">
          <svg className="nav__cart-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path className="nav__cart-bag" d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
            <path className="nav__cart-handle" d="M16 10a4 4 0 0 1-8 0" />
          </svg>
          <span className="nav__count" id="cartCount" hidden />
        </button>
      </header>

      <div className="menu" id="menu" aria-hidden="true">
        <nav className="menu__nav" aria-label="Menu">
          <ol className="menu__list">
            <li style={{ ['--i' as string]: 0 }}>
              <a href="#top" data-spy="top">
                Home
              </a>
            </li>
            <li style={{ ['--i' as string]: 1 }}>
              <a href="#wear" data-spy="wear">
                Wear it
              </a>
            </li>
            <li style={{ ['--i' as string]: 2 }}>
              <a href="#shop" data-spy="shop">
                On cloth
              </a>
            </li>
            <li style={{ ['--i' as string]: 4 }}>
              <a href="/sketchbook">Sketchbook</a>
            </li>
          </ol>
        </nav>
        <div className="menu__shop">
          <h3 className="menu__shop-head">Shop</h3>
          <div className="menu__pieces">
            <a className="menu__piece" href="#wear" data-piece="tee">
              <canvas data-menu="tee" width="360" height="360" aria-hidden="true" />
              <span className="menu__piece-name">T-shirts</span>
              <span className="menu__piece-sub">Men, women and children</span>
              <span className="menu__piece-price" data-price="tee" />
            </a>
            <a className="menu__piece" href="#wear" data-piece="hoodie">
              <canvas data-menu="hoodie" width="360" height="360" aria-hidden="true" />
              <span className="menu__piece-name">Hoodies</span>
              <span className="menu__piece-sub">Men, women and children</span>
              <span className="menu__piece-price" data-price="hoodie" />
            </a>
          </div>
          <p className="menu__later">Coming later: tote bags, blouses and jackets</p>
        </div>
        <div className="menu__info">
          <div>
            <h3>Say hello</h3>
            <a data-wa href="#" target="_blank" rel="noopener noreferrer">
              WhatsApp ↗
            </a>
            <a href="/returns">Returns and refunds</a>
          </div>
          <div>
            <h3>Follow us</h3>
            <a className="follow-link" href="https://www.instagram.com/mythicthreadshop" target="_blank" rel="noopener noreferrer">
              <svg className="follow-link__icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 0C8.74 0 8.333.015 7.053.072 5.775.132 4.905.333 4.14.63c-.789.306-1.459.717-2.126 1.384S.935 3.35.63 4.14C.333 4.905.131 5.775.072 7.053.012 8.333 0 8.74 0 12s.015 3.667.072 4.947c.06 1.277.261 2.148.558 2.913.306.788.717 1.459 1.384 2.126.667.666 1.336 1.079 2.126 1.384.766.296 1.636.499 2.913.558C8.333 23.988 8.74 24 12 24s3.667-.015 4.947-.072c1.277-.06 2.148-.262 2.913-.558.788-.306 1.459-.718 2.126-1.384.666-.667 1.079-1.335 1.384-2.126.296-.765.499-1.636.558-2.913.06-1.28.072-1.687.072-4.947s-.015-3.667-.072-4.947c-.06-1.277-.262-2.149-.558-2.913-.306-.789-.718-1.459-1.384-2.126C21.319 1.347 20.651.935 19.86.63c-.765-.297-1.636-.499-2.913-.558C15.667.012 15.26 0 12 0zm0 2.16c3.203 0 3.585.016 4.85.071 1.17.055 1.805.249 2.227.415.562.217.96.477 1.382.896.419.42.679.819.896 1.381.164.422.36 1.057.413 2.227.057 1.266.07 1.646.07 4.85s-.015 3.585-.074 4.85c-.061 1.17-.256 1.805-.421 2.227-.224.562-.479.96-.899 1.382-.419.419-.824.679-1.38.896-.42.164-1.065.36-2.235.413-1.274.057-1.649.07-4.859.07-3.211 0-3.586-.015-4.859-.074-1.171-.061-1.816-.256-2.236-.421-.569-.224-.96-.479-1.379-.899-.421-.419-.69-.824-.9-1.38-.165-.42-.359-1.065-.42-2.235-.045-1.26-.061-1.649-.061-4.844 0-3.196.016-3.586.061-4.861.061-1.17.255-1.814.42-2.234.21-.57.479-.96.9-1.381.419-.419.81-.689 1.379-.898.42-.166 1.051-.361 2.221-.421 1.275-.045 1.65-.06 4.859-.06l.045.03zm0 3.678c-3.405 0-6.162 2.76-6.162 6.162 0 3.405 2.76 6.162 6.162 6.162 3.405 0 6.162-2.76 6.162-6.162 0-3.405-2.76-6.162-6.162-6.162zM12 16c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4zm7.846-10.405c0 .795-.646 1.44-1.44 1.44-.795 0-1.44-.646-1.44-1.44 0-.794.646-1.439 1.44-1.439.793-.001 1.44.645 1.44 1.439z" />
              </svg>
              Instagram
            </a>
            <a className="follow-link" href="https://www.facebook.com/share/1EtgSa2Gnd/" target="_blank" rel="noopener noreferrer">
              <svg className="follow-link__icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
              Facebook
            </a>
          </div>
          <p className="menu__copy">© 2026 Mythic Thread</p>
        </div>
      </div>

      <main id="main">
        {/* 1. Hero: centred headline over an edge-to-edge carousel of the sketches */}
        <section className="hero" id="top" data-nav="hero" aria-labelledby="hero-h">
          <div className="hero__inner">
            <div className="hero__copy">
              <h1 className="hero__title" id="hero-h">
                <span className="line">
                  <span>Sketches in ink.</span>
                </span>
                <span className="line">
                  <span>
                    Stitched in <em>myth.</em>
                  </span>
                </span>
              </h1>
              <div className="hero__actions">
                <a className="btn btn--ink" href="#wear">
                  See it on cloth <span className="arrow arrow--down" aria-hidden="true">↓</span>
                </a>
                <a className="btn btn--ghost hero__sketchbook" href="/sketchbook">
                  The sketchbook <span className="arrow" aria-hidden="true">→</span>
                </a>
              </div>
            </div>
            <div className="carousel" id="carousel" aria-roledescription="carousel" aria-label="Sketches">
              <ul className="carousel__track" id="track" tabIndex={0} aria-label="Sketches: drag, swipe or use the arrow keys" />
            </div>
            <button type="button" className="music-toggle" id="musicToggle" aria-label="Play music" aria-pressed="false">
              <svg className="music-toggle__icon" data-icon="play" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
                <path fill="currentColor" d="M8 5.5v13l10.5-6.5z" />
              </svg>
              <svg className="music-toggle__icon" data-icon="pause" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false" {...HIDDEN}>
                <path fill="currentColor" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />
              </svg>
            </button>
          </div>
        </section>

        {/* 2. Manifesto */}
        <section className="manifesto" id="manifesto" data-nav="accent" aria-labelledby="manifesto-h">
          <div className="wrap">
            <h2 className="manifesto__text" id="manifesto-h">
              Good art shouldn’t stay locked behind glass, and good stories shouldn’t end on the last page.
            </h2>
            <ol className="steps">
              <li>
                <p>Every piece starts with a sketch.</p>
              </li>
              <li>
                <p>It carries a bit of story.</p>
              </li>
              <li>
                <p>It’s made to feel right at home on you.</p>
              </li>
            </ol>
          </div>
        </section>

        {/* 3. Wear it */}
        <section className="wear" id="wear" data-nav="light" aria-labelledby="wear-h">
          <div className="wrap wear__grid">
            <div className="wear__panel">
              <div className="wear__intro">
                <p className="eyebrow">From ink to thread</p>
                <h2 id="wear-h" className="wear__title">
                  Choose a sketch.
                  <br />
                  See it on cloth.
                </h2>
              </div>

              <div className="buy">
                <div className="buy__head">
                  <div>
                    <h3 className="buy__name" id="pieceName">
                      T-shirt
                    </h3>
                    <span className="buy__unisex" id="pieceUnisex" hidden>
                      Unisex
                    </span>
                    <p className="buy__sketch" id="sketchName">
                      Kitten, looking up
                    </p>
                  </div>
                  <div className="buy__pricing">
                    <p className="buy__price" id="piecePrice" />
                    <p className="buy__price-note" id="priceNote" hidden>
                      Taxes included. Free delivery in India.
                    </p>
                  </div>
                </div>

                <div className="picks" role="radiogroup" aria-label="Piece">
                  <button type="button" className="pick" role="radio" aria-checked="true" data-product="tee" data-hover>
                    <canvas data-thumb="tee" width="240" height="240" aria-hidden="true" />
                    <span>T-shirt</span>
                  </button>
                  <button type="button" className="pick" role="radio" aria-checked="false" data-product="hoodie" data-hover>
                    <canvas data-thumb="hoodie" width="240" height="240" aria-hidden="true" />
                    <span>Hoodie</span>
                  </button>
                </div>

                <div className="ctl ctl--colour">
                  <p className="ctl__label">
                    Colour <span id="colourName">White</span>
                  </p>
                  <div className="swatches" id="swatches" role="radiogroup" aria-label="Colour" />
                </div>
                <div className="ctl ctl--fit" id="fitField">
                  <p className="ctl__label">Fit</p>
                  <div className="segmented" id="fits" role="radiogroup" aria-label="Fit" />
                </div>
                <div className="ctl ctl--size">
                  <div className="ctl__row">
                    <p className="ctl__label">
                      Size <span id="sizeName">M</span>
                    </p>
                    <button type="button" className="textlink" id="sizeGuideOpen">
                      Size guide
                    </button>
                  </div>
                  <div className="tiles" id="sizes" role="radiogroup" aria-label="Size" />
                  <p className="buy__size-note" id="sizeNote" hidden />
                </div>
                <div className="ctl ctl--sketch">
                  <p className="ctl__label">Category</p>
                  <div className="segmented ctl__cats" id="sketchCats" role="radiogroup" aria-label="Category" />
                  <p className="ctl__label">Sketch</p>
                  <div className="thumbs-row">
                    <div className="thumbs" id="thumbs" role="radiogroup" aria-label="Sketch" />
                    <button type="button" className="thumbs__more" aria-controls="thumbs">
                      See more
                    </button>
                  </div>
                  <button type="button" className="textlink thumbs__expand" id="thumbsExpand" aria-controls="thumbs" aria-expanded="false" hidden>
                    <span className="thumbs__expand-label">See more</span>
                    <svg className="thumbs__chevron" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
                      <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  <a className="thumbs__link" href="/sketchbook">
                    See more sketches to try on
                  </a>
                </div>

                <div className="buy__actions">
                  <div className="buy__qty">
                    <p className="ctl__label">Quantity</p>
                    <div className="qty" role="group" aria-label="Quantity">
                      <button type="button" className="qty__step" id="qtyDown" aria-label="One fewer">
                        &minus;
                      </button>
                      <span className="qty__count" id="qtyCount" aria-live="polite">
                        1
                      </span>
                      <button type="button" className="qty__step" id="qtyUp" aria-label="One more">
                        +
                      </button>
                    </div>
                  </div>
                  <button type="button" className="cta cta--priced" id="addToCart" hidden>
                    <span id="addLabel">Add to cart</span>
                    <span className="cta__price-wrap">
                      <span id="addPrice" />
                    </span>
                  </button>
                  <div className="buy__secondary">
                    <a className="btn btn--ghost" data-flood id="askPiece" href="#wear" target="_blank" rel="noopener noreferrer">
                      Ask on WhatsApp <span className="arrow" aria-hidden="true">↗</span>
                    </a>
                    <button type="button" className="btn btn--ghost" data-flood id="shareProduct">
                      <span id="shareLabel">Share</span>
                    </button>
                  </div>
                </div>
                <div className="buy__details">
                  <details>
                    <summary>Size and fit</summary>
                    <p>Measurements are of the garment, not of the body. Open the size guide to compare them with a top you own.</p>
                  </details>
                  <details>
                    <summary>Delivery and returns</summary>
                    <p>
                      Free delivery in India. Returns and size exchanges within 7 days. <a href="/returns">Read the full policy</a>.
                    </p>
                  </details>
                </div>
              </div>
            </div>

            <div className="wear__stage" id="stage">
              <canvas id="shirtCanvas" role="img" aria-label="The chosen piece, printed with the selected ink sketch" />
            </div>
          </div>
        </section>

        {/* 4. On cloth */}
        <section className="shop" id="shop" data-nav="light" aria-labelledby="shop-h">
          <div className="wrap">
            <p className="eyebrow eyebrow--ink">On cloth</p>
            <h2 className="shop__title" id="shop-h">
              Tees, printed from the drawings.
            </h2>
            <div className="shop__grid">
              <figure className="shop__fig">
                <div className="ph">
                  <img
                    src="/art/chairtee.webp"
                    decoding="async"
                    width={825}
                    height={1100}
                    alt="White tee draped over a wooden chair, printed with a pen sketch of a monkey holding a toy"
                    loading="lazy"
                  />
                </div>
              </figure>
              <figure className="shop__fig">
                <div className="ph">
                  <img
                    src="/art/hangertee.webp"
                    decoding="async"
                    width={640}
                    height={862}
                    alt="White tee on a hanger in a studio, printed with a sketch of a kitten looking up"
                    loading="lazy"
                  />
                </div>
              </figure>
            </div>
          </div>
        </section>

        {/* 5. Maker */}
        <section className="maker" id="maker" data-nav="accent" aria-labelledby="maker-h">
          <div className="wrap maker__grid">
            <div className="maker__art">
              <img
                src="/art/street.webp"
                decoding="async"
                width={860}
                height={1100}
                alt="Pen sketch of an old town street with a bell tower, drawn in dense hatching"
                loading="lazy"
              />
            </div>
            <div className="maker__copy">
              <h2 id="maker-h" className="maker__title">
                Sanchita Bhattacharya.
              </h2>
              <p>We believe the best stories don’t just sit on bookshelves. They walk out the front door with you.</p>
              <p>
                Mythic Thread turns raw ink sketches and mythic imagination into everyday tees and hoodies for men and women. Built for the thinkers, the wanderers, and
                anyone who refuses to wear something forgettable.
              </p>
              <p>No hollow trends, just timeless art stitched for the modern street.</p>
              <p>No loud gimmicks, no disposable hype, just thoughtful art you can wear to a coffee shop, a gallery, or a late-night walk.</p>
              <p>Every piece starts with a sketch, carries a bit of story, and is made to feel right at home on you.</p>
              <p>Good art shouldn’t stay locked behind glass, and good stories shouldn’t end on the last page.</p>
              <p>I am Sanchita Bhattacharya, who started Mythic Thread to bridge sketchbooks, literature, and daily streetwear.</p>
              <p>
                My t-shirts and hoodies are made for men and women and children alike, crafted to be effortlessly wearable for anyone, while holding subtle layers of
                meaning for those who look a little closer. From quiet lines on my Facebook feed to light cotton on your shoulders, this is my world in thread.
              </p>
              <a className="btn btn--ink maker__follow" href="https://www.facebook.com/share/1EtgSa2Gnd/" target="_blank" rel="noopener noreferrer" data-hover>
                Read my writings on Facebook <span className="arrow" aria-hidden="true">↗</span>
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer" data-nav="dark">
        <div className="wrap footer__center">
          <h2 className="footer__quote">
            Good art shouldn’t stay <em>locked behind glass.</em>
          </h2>
          <a className="btn btn--ink" href="https://www.facebook.com/share/1EtgSa2Gnd/" target="_blank" rel="noopener noreferrer" data-hover>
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
                  <SocialGlyph name="instagram" />
                </a>
              </li>
              <li>
                <a href="https://www.facebook.com/share/1EtgSa2Gnd/" target="_blank" rel="noopener noreferrer" aria-label="Facebook">
                  <SocialGlyph name="facebook" />
                </a>
              </li>
              <li>
                <a data-wa href="#" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp">
                  <SocialGlyph name="whatsapp" />
                </a>
              </li>
            </ul>
          </nav>
          <p className="footer__legal">
            <span>© 2026 Mythic Thread</span>
            <span>
              Managed by <a href="https://brandbasket.in/" target="_blank" rel="noopener noreferrer">BrandBasket</a>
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
                    <path
                      d="M27,14 C31,10 38,12 38,19 C38,23 36,26 38,30 C42,36 54,34 62,30 C58,42 46,52 30,50 C16,48 10,38 14,28 C17,21 22,19 27,14 Z"
                      fill="currentColor"
                    />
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

      {/* cart drawer and checkout */}
      <div className="cart" id="cart" aria-hidden="true">
        <div className="cart__shade" data-cart-close />
        <aside className="cart__panel" role="dialog" aria-modal="true" aria-labelledby="cart-h" data-lenis-prevent>
          <header className="sheet__head">
            <h2 id="cart-h">Cart</h2>
            <button type="button" className="sheet__close" id="cartClose" data-cart-close aria-label="Close cart">
              &times;
            </button>
          </header>
          <div className="cart__view" id="cartItems">
            <div className="cart__scroll">
              <div className="cart__empty" id="cartEmpty">
                <p>Your cart is empty.</p>
                <button type="button" className="cta cta--short" data-flood id="cartShop">
                  Choose a piece
                </button>
              </div>
              <ul className="cart__list" id="cartList" />
            </div>
            <div className="cart__foot" id="cartSummary">
              <dl className="cart__sums">
                <div>
                  <dt>Shipping</dt>
                  <dd id="cartShipping">Free</dd>
                </div>
                <div className="cart__subtotal">
                  <dt>Subtotal</dt>
                  <dd id="cartTotal" />
                </div>
              </dl>
              <button type="button" className="cta" data-flood id="toCheckout">
                <span>Checkout</span>
                <span id="checkoutTotal" />
              </button>
              <p className="cart__note" id="cartNote" />
            </div>
          </div>
          <form id="checkoutForm" className="cart__view" hidden noValidate>
            <div className="cart__scroll">
              <button type="button" className="textlink" id="backToCart">
                Back to cart
              </button>
              <p className="checkout__summary" id="orderSummary" />
              <div className="checkout__saved" id="savedBox" hidden>
                <p className="checkout__saved-text">We kept the details from your last order on this device.</p>
                <div className="checkout__saved-actions">
                  <button type="button" className="btn btn--ghost" id="useSaved">
                    Continue with these
                  </button>
                  <button type="button" className="btn btn--ghost" id="useNew">
                    Enter new details
                  </button>
                </div>
                <button type="button" className="textlink" id="forgetSaved">
                  Forget my details
                </button>
              </div>
              <div className="checkout">
                <label className="checkout__wide">
                  Country
                  <select name="country" id="country" autoComplete="country">
                    <option value="IN">India</option>
                    <option value="US">United States</option>
                    <option value="GB">United Kingdom</option>
                    <option value="CA">Canada</option>
                    <option value="AU">Australia</option>
                    <option value="AE">United Arab Emirates</option>
                    <option value="SG">Singapore</option>
                    <option value="DE">Germany</option>
                    <option value="FR">France</option>
                    <option value="NL">Netherlands</option>
                    <option value="BD">Bangladesh</option>
                    <option value="NZ">New Zealand</option>
                  </select>
                </label>
                <label className="checkout__wide">
                  Full name
                  <input name="name" type="text" autoComplete="name" required />
                </label>
                <label className="checkout__wide">
                  Email
                  <input name="email" type="email" autoComplete="email" required />
                </label>
                <p className="checkout__discount checkout__wide" id="discountNote" aria-live="polite" />
                <label className="checkout__wide">
                  Mobile phone
                  <input name="phone" type="tel" autoComplete="tel" required />
                </label>
                <label className="checkout__wide">
                  Street address
                  <input name="address" type="text" autoComplete="street-address" required />
                </label>
                <label>
                  City
                  <input name="city" type="text" autoComplete="address-level2" required />
                </label>
                <label>
                  Postcode
                  <input name="postcode" type="text" autoComplete="postal-code" required />
                </label>
                <label className="checkout__wide">
                  State or region
                  <input name="state" type="text" autoComplete="address-level1" required />
                </label>
                <label className="checkout__remember checkout__wide">
                  <input type="checkbox" id="rememberDetails" name="remember" />
                  <span>Save my details for next time</span>
                </label>
              </div>
            </div>
            <div className="cart__foot">
              <p className="checkout__error" id="formError" role="alert" />
              <button type="submit" className="cta" data-flood id="payButton">
                <span>Pay</span>
                <span id="payTotal" />
              </button>
              <p className="cart__note">
                <a href="/returns">Returns and size exchanges within 7 days</a>
              </p>
            </div>
          </form>
        </aside>
      </div>

      {/* the welcome offer */}
      <dialog className="welcome" id="welcome" aria-labelledby="welcome-h" data-lenis-prevent>
        <div className="welcome__box">
          <button type="button" className="sheet__close welcome__close" data-welcome-close aria-label="Close">
            &times;
          </button>
          <form id="welcomeForm" className="welcome__body" noValidate>
            <p className="eyebrow">A welcome from the sketchbook</p>
            <h2 id="welcome-h" className="welcome__title">
              <span data-welcome-percent>10%</span> off your first order
            </h2>
            <p className="welcome__text">Leave your email address and use it at checkout.</p>
            <label className="welcome__field">
              <span>Email address</span>
              <input id="welcomeEmail" name="email" type="email" autoComplete="email" maxLength={100} required />
            </label>
            <p className="welcome__error" id="welcomeError" role="alert" />
            <button type="submit" className="cta" data-flood id="welcomeJoin">
              <span>Get my discount</span>
            </button>
            <p className="welcome__small">
              We keep your address to apply the discount and may write about new pieces. See the <a href="/privacy">privacy policy</a>.
            </p>
          </form>
          <div className="welcome__body" id="welcomeDone" hidden tabIndex={-1}>
            <p className="eyebrow">You are on the list</p>
            <h2 className="welcome__title">
              <span data-welcome-percent>10%</span> is yours
            </h2>
            <p className="welcome__text">Enter the same email address at checkout and the discount comes off your first order.</p>
            <button type="button" className="cta" data-flood data-welcome-close>
              <span>Keep looking</span>
            </button>
          </div>
        </div>
      </dialog>

      <dialog className="guide" id="sizeGuide" aria-labelledby="guide-h" data-lenis-prevent>
        <div className="guide__box">
          <header className="sheet__head">
            <h2 id="guide-h">Size guide</h2>
            <button type="button" className="sheet__close" data-guide-close aria-label="Close size guide">
              &times;
            </button>
          </header>
          <div className="guide__tabs" role="tablist">
            <button type="button" role="tab" aria-selected="true" data-tab="chart">
              Size chart
            </button>
            <button type="button" role="tab" aria-selected="false" data-tab="measure">
              How to measure
            </button>
          </div>
          <div className="guide__body" data-panel="chart">
            <div className="guide__bar">
              <div className="segmented" id="guideFits" role="radiogroup" aria-label="Fit" />
              <div className="segmented" id="guideUnits" role="radiogroup" aria-label="Units" />
            </div>
            <div className="guide__rail">
              <ul className="guide__cards" id="guideCards" aria-label="Sizes" />
              <div className="guide__nav">
                <button type="button" className="guide__arrow" id="guidePrev" aria-label="Show smaller sizes">
                  &larr;
                </button>
                <button type="button" className="guide__arrow" id="guideNext" aria-label="Show larger sizes">
                  &rarr;
                </button>
              </div>
            </div>
            <p className="guide__note">Garment measurements, not body measurements. Press a size to choose it.</p>
          </div>
          <div className="guide__body measure" data-panel="measure" hidden>
            <p className="measure__lead">Lay a top you already like flat, measure it, and check the numbers against the chart.</p>
            <p className="measure__for" id="measureFor" />
            <div className="measure__stage">
              <svg
                className="measure__fig"
                data-figure="tee"
                viewBox="0 0 240 220"
                role="img"
                aria-label="A T-shirt with four measurements marked: chest, length, shoulder and sleeve"
              >
                <defs>
                  <marker id="tip-tee" viewBox="0 0 8 8" refX={4} refY={4} markerWidth={5} markerHeight={5} orient="auto-start-reverse">
                    <path d="M1 1 L7 4 L1 7" fill="none" stroke="#bd4329" strokeWidth={1.3} strokeLinecap="round" />
                  </marker>
                </defs>
                <path
                  d="M84 26 L46 40 L18 86 L46 102 L62 82 L62 200 L178 200 L178 82 L194 102 L222 86 L194 40 L156 26 C150 46 90 46 84 26 Z"
                  fill="#fff"
                  fillOpacity={0.55}
                  stroke="#222"
                  strokeWidth={1.4}
                  strokeLinejoin="round"
                />
                <g fill="none" stroke="#bd4329" strokeWidth={1} strokeDasharray="2 3" markerStart="url(#tip-tee)" markerEnd="url(#tip-tee)">
                  <path data-measure="shoulder" d="M58 52 H182" />
                  <path data-measure="chest" d="M64 108 H176" />
                  <path data-measure="length" d="M92 38 V198" />
                  <path data-measure="sleeve" d="M206 30 L234 76" />
                </g>
                <g className="measure__badge" transform="translate(120 52)" data-measure="shoulder">
                  <circle r="8" />
                  <text y="3.5">3</text>
                </g>
                <g className="measure__badge" transform="translate(120 108)" data-measure="chest">
                  <circle r="8" />
                  <text y="3.5">1</text>
                </g>
                <g className="measure__badge" transform="translate(92 150)" data-measure="length">
                  <circle r="8" />
                  <text y="3.5">2</text>
                </g>
                <g className="measure__badge" transform="translate(220 53)" data-measure="sleeve">
                  <circle r="8" />
                  <text y="3.5">4</text>
                </g>
              </svg>
              <svg
                className="measure__fig"
                data-figure="hoodie"
                viewBox="0 0 240 240"
                role="img"
                aria-label="A hoodie with four measurements marked: chest, length, shoulder and sleeve"
                {...HIDDEN}
              >
                <defs>
                  <marker id="tip-hoodie" viewBox="0 0 8 8" refX={4} refY={4} markerWidth={5} markerHeight={5} orient="auto-start-reverse">
                    <path d="M1 1 L7 4 L1 7" fill="none" stroke="#bd4329" strokeWidth={1.3} strokeLinecap="round" />
                  </marker>
                </defs>
                <path
                  d="M96 46 C84 14 156 14 144 46 L188 64 C196 66 200 72 202 80 L222 176 L202 184 L184 102 L184 226 L56 226 L56 102 L38 184 L18 176 L38 80 C40 72 44 66 52 64 Z"
                  fill="#fff"
                  fillOpacity={0.55}
                  stroke="#222"
                  strokeWidth={1.4}
                  strokeLinejoin="round"
                />
                <path d="M104 46 C110 62 130 62 136 46" fill="none" stroke="#222" strokeWidth={1} strokeLinecap="round" />
                <path d="M88 176 H152 L156 206 H84 Z" fill="none" stroke="#222" strokeWidth={1} strokeLinejoin="round" />
                <g fill="none" stroke="#bd4329" strokeWidth={1} strokeDasharray="2 3" markerStart="url(#tip-hoodie)" markerEnd="url(#tip-hoodie)">
                  <path data-measure="shoulder" d="M52 56 H188" />
                  <path data-measure="chest" d="M56 126 H184" />
                  <path data-measure="length" d="M74 64 V226" />
                  <path data-measure="sleeve" d="M192 58 L232 178" />
                </g>
                <g className="measure__badge" transform="translate(120 56)" data-measure="shoulder">
                  <circle r="8" />
                  <text y="3.5">3</text>
                </g>
                <g className="measure__badge" transform="translate(120 126)" data-measure="chest">
                  <circle r="8" />
                  <text y="3.5">1</text>
                </g>
                <g className="measure__badge" transform="translate(74 150)" data-measure="length">
                  <circle r="8" />
                  <text y="3.5">2</text>
                </g>
                <g className="measure__badge" transform="translate(212 118)" data-measure="sleeve">
                  <circle r="8" />
                  <text y="3.5">4</text>
                </g>
              </svg>
            </div>
            <ol className="measure__legend">
              <li data-measure="chest">
                <span className="measure__num">1</span>
                <div>
                  <p className="measure__name">Chest</p>
                  <p className="measure__tip">Straight across, just under the armholes, then double it.</p>
                </div>
                <span className="measure__value" data-value="chest" />
              </li>
              <li data-measure="length">
                <span className="measure__num">2</span>
                <div>
                  <p className="measure__name">Length</p>
                  <p className="measure__tip">From the highest point of the shoulder down to the hem.</p>
                </div>
                <span className="measure__value" data-value="length" />
              </li>
              <li data-measure="shoulder">
                <span className="measure__num">3</span>
                <div>
                  <p className="measure__name">Shoulder</p>
                  <p className="measure__tip">From one shoulder seam to the other.</p>
                </div>
                <span className="measure__value" data-value="shoulder" />
              </li>
              <li data-measure="sleeve">
                <span className="measure__num">4</span>
                <div>
                  <p className="measure__name">Sleeve length</p>
                  <p className="measure__tip">From the shoulder seam to the end of the sleeve.</p>
                </div>
                <span className="measure__value" data-value="sleeve" />
              </li>
            </ol>
          </div>
        </div>
      </dialog>

      <div className="buybar" id="buyBar" inert>
        <canvas className="buybar__thumb" id="buyBarThumb" width="96" height="96" aria-hidden="true" />
        <div className="buybar__info">
          <p className="buybar__name" id="buyBarName" />
          <p className="buybar__meta" id="buyBarMeta" />
        </div>
        <button type="button" className="cta buybar__cta" id="buyBarAdd">
          <span>Add to cart</span>
        </button>
      </div>

      <a className="float-cta" data-wa href="#" target="_blank" rel="noopener noreferrer" data-hover aria-label="Chat on WhatsApp">
        <svg className="float-cta__icon" viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false">
          <path
            fill="currentColor"
            d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"
          />
        </svg>
      </a>
    </>
  );
}
