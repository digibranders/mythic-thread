# Mythic Thread: project notes

Portfolio and shop site for Mythic Thread (artist Sanchita Bhattacharya, "Titir Pakhi"). Tees, hoodies and handbags printed with her hand-ink sketches.

Stack: Vite, TypeScript (strict), three.js, GSAP + ScrollTrigger, Lenis.

## Working rules
- Do not commit or push. Keep every change as a local edit and say what changed.
- No em dashes or en dashes anywhere (copy, comments, CSS).
- No "AI slop" looks or effects: no gel or glossy glass, no heavy glows, no gratuitous gradients.
- Mobile first. Breakpoints 700px and 1000px.
- No placeholders. Premium, quiet, tactile.
- Before finishing: `npx tsc --noEmit`, `npm run lint`, `npm run build`. The preview server serves `dist`, so rebuild before looking.

## Design system
- Palette, roughly 60/30/10: ivory #FAF8F5, ochre #D4A359, terracotta #C84B31. Text charcoal #222222.
- Grounds are textured paper, never flat colour.
- Nav colours transition via `@property` registered colours (--fg, --bg, --glass-*), 0.9s. Nav glow is kept very light.
- Menu button is a quiet frosted pill with a hairline edge. Menu opens on hover on desktop (140ms intent delay, 700ms click grace), closes with a slow symmetric fade.
- Hover flood effect (`[data-flood]`) only on "Read on Facebook" and the WhatsApp enquiry button.

## Sketchbook (3D corridor, src/corridor.ts)
- Nine plates in `src/art.ts` (ARTWORKS). Add new ones there and in `public/art/`.
- `ARRIVE_AT = 0.93` in main.ts: the last plate arrives at 93% of the scroll, then holds briefly. Do not lengthen the hold.
- Hover uses invisible proxy meshes and only fires when the pointer is idle, to avoid shake.

## Wear it (src/mockup.ts)
- Sketches are composited onto Unsplash photos (multiply blend). Per-artwork `inkFloor` removes paper shadow (black cat uses 0.5).
- WhatsApp number in src/contact.ts is fictional and must be replaced before launch.

## Preloader
- Curtain waits only for fonts plus a 350ms hold. Sketch plates load in the background; 3D scenes and the picker initialise after the curtain is gone. Curtain gone about 1.3s locally.
