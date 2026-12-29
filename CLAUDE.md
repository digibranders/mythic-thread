# Mythic Thread: project notes

Portfolio and shop site for Mythic Thread (artist Sanchita Bhattacharya). Tees and hoodies printed with her hand-ink sketches.

Stack: Next.js (App Router), TypeScript (strict), GSAP + ScrollTrigger, Lenis. Pages in app/, API routes in app/api/, client code in src/.

## Working rules
- Do not commit or push. Keep every change as a local edit and say what changed.
- No em dashes or en dashes anywhere (copy, comments, CSS).
- No "AI slop" looks or effects: no gel or glossy glass, no heavy glows, no gratuitous gradients.
- Mobile first. Breakpoints 700px and 1000px.
- No placeholders. Premium, quiet, tactile.
- Before finishing: `npx tsc --noEmit`, `npm run lint`, `npm run build`. `npm run dev` serves the site on localhost with simulated payments (no keys needed).

## Design system
- Palette, roughly 60/30/10: ivory #FAF8F5, ochre #D4A359, terracotta #C84B31. Text charcoal #222222.
- Grounds are textured paper, never flat colour.
- Nav colours transition via `@property` registered colours (--fg, --bg, --glass-*), 0.9s. Nav glow is kept very light.
- Menu button is a quiet frosted pill with a hairline edge. Menu opens on hover on desktop (140ms intent delay, 700ms click grace), closes with a slow symmetric fade.
- Hover flood effect (`[data-flood]`) only on "Read on Facebook" and the WhatsApp enquiry button.

## Hero carousel (src/carousel.ts)
- Centred headline and buttons over an endless, draggable row of fifteen sketches (HERO_IDS in `src/art.ts`), shuffled on each visit, middle one largest, running off both edges. No captions or arrows. Add new hero sketches to HERO_IDS; add new drawings to SKETCHBOOK in `src/art.ts` and the image to `public/sketchbook/`.
- The client asked for no AI Ganesha; it and the live pen drawing were removed. The 3D sketchbook section was removed too, since it repeated the carousel.
- Sketchbook page (served at /sketchbook from sketchbook.html, linked from the menu): every drawing in SKETCHBOOK in src/art.ts, filed into categories (CATEGORY_BY_ID). Only the entries marked printable go into the sketch picker (the two Ganesha photos do not). Real people, tee mockups and multi-panel collages are not added.

## Wear it (src/mockup.ts)
- Each T-shirt fit has its own photo (tee-crop, tee-oversized, tee-kids), reshaped from the regular one by `scripts/make-fit-photos.py`.
- Sketches are composited onto Unsplash photos. Per-artwork `inkFloor` removes paper shadow (black cat uses 0.5).
- Garment colours multiply into the photo through `public/stock/*-mask.webp`; each colour says whether it takes dark or cream ink.
- WhatsApp number in src/contact.ts is the shop's own number (+91 84780 00180).

## Preloader
- Logo badge with an ochre ring, waits for fonts and the ring only. The picker initialises after the curtain is gone.

## Products (src/products.ts)
- Prices (INR, USD), colours and size charts live here. Prices are not set, colours are to be confirmed. Charts (Regular, Oversized, Crop top, Kids, Hoodie) are copied from the maker's images.
- The return, exchange and refund policy is its own page at /returns.
- Tote bags, blouses and jackets come later. Payments are not built.
- Welcome offer (src/welcome.ts, server/subscribers.ts): 10% off the pieces, not shipping, on the first paid order of a signed-up email. Shown only where checkout is open; again after 7 days if closed, never after signing up. Needs db/migrations/0003 in production; no email is sent yet.

## Cart and payments (Cashfree)
- Cart icon top right replaced the lapwing in the nav. Client code: src/cart.ts, src/cart-ui.ts, app/order (src/order-page.tsx + src/order.ts).
- src/pricing.ts is shared with the server: amounts are always worked out server side. TEST_PRICES apply only in mock and sandbox modes.
- server/checkout.ts holds the logic; app/api/*/route.ts are the route handlers. On localhost (server/runtime.ts isLocalRequest) simulated payments are on and orders go to .data/orders.json (git-ignored); deployed, orders are only logged.
- Keys go in .env.local (see env.example) or Vercel settings, never in code or chat. Without keys localhost simulates payment.
- Shipping: after a payment the owner is emailed and ships Indian orders by hand (no Shiprocket). International orders are created in Shiprocket (server/shiprocket.ts) only when SHIPROCKET_INTERNATIONAL=on; otherwise they are flagged for a person. Needs the stored order record, so it does nothing until an order database exists.
- Live payment stays off until ORDERS_ENABLED=true, to be set only once paid orders are recorded or emailed somewhere.
- Tests: `npm test`.
