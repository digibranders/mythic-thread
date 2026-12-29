import { loadImage, printLayer, type Artwork, type PrintInk } from './art';
import { COLOURS, type Colour, type Product } from './products';

/**
 * Product mockups: the shop's sketches printed onto real photographs of blank white pieces.
 * Photos are free to use under the Unsplash License, see public/stock/CREDITS.md.
 */
export type { Product };

/** Black ink on light cloth, cream ink on dark cloth; the turmeric yellow stays as a spot colour. */
const INKS_FOR: Readonly<Record<Colour['ink'], PrintInk>> = {
  dark: { ink: 'dark', accent: '#e2a82a' },
  cream: { ink: 'cream', accent: '#e2a82a' },
};

const PLAIN: Colour = COLOURS[0] as Colour;

/** Output size of a mockup, in pixels, square. */
const OUTPUT = 1000;

type Rect = readonly [number, number, number, number];
type Pt = readonly [number, number];

interface Spec {
  readonly src: string;
  /** Transparent image whose opaque area is the garment, used to dye it. */
  readonly mask: string;
  /** Square crop of the photo, in photo pixels. */
  readonly crop: Rect;
  /** Where the print goes, in photo pixels: centre and the box it must fit. */
  readonly print: { readonly cx: number; readonly cy: number; readonly maxW: number; readonly maxH: number };
  /** Thin things that hang in front of the print (drawstrings): restored from the photo afterwards. */
  readonly inFront?: ReadonlyArray<readonly Pt[]>;
}

const SPECS: Readonly<Record<Product, Spec>> = {
  tee: {
    src: '/stock/tee.webp',
    mask: '/stock/tee-mask.webp',
    crop: [267, 0, 1067, 1067],
    print: { cx: 800, cy: 520, maxW: 340, maxH: 420 },
  },
  hoodie: {
    src: '/stock/hoodie.webp',
    mask: '/stock/hoodie-mask.webp',
    // the crop and the print are centred on the hoodie's chest (measured from its mask), so the print sits in the middle
    crop: [331, 130, 1000, 1000],
    print: { cx: 831, cy: 585, maxW: 250, maxH: 290 },
    inFront: [
      [[761, 380], [758, 440], [772, 520], [770, 575], [772, 592]],
      [[866, 378], [872, 450], [856, 520], [859, 590], [860, 612]],
    ],
  },
};

/**
 * The T-shirt cuts, each with its own photo (made by scripts/make-fit-photos.py from the regular one, to the
 * proportions of the size charts) so a shopper can see the shape before choosing it.
 */
const TEE_FITS: Readonly<Record<string, Spec>> = {
  crop: { ...SPECS.tee, src: '/stock/tee-crop.webp', mask: '/stock/tee-crop-mask.webp', print: { cx: 800, cy: 475, maxW: 300, maxH: 310 } },
  oversized: { ...SPECS.tee, src: '/stock/tee-oversized.webp', mask: '/stock/tee-oversized-mask.webp', print: { cx: 803, cy: 540, maxW: 375, maxH: 450 } },
  kids: { ...SPECS.tee, src: '/stock/tee-kids.webp', mask: '/stock/tee-kids-mask.webp', print: { cx: 800, cy: 395, maxW: 252, maxH: 310 } },
};

/** The photo, dye mask and print position for a piece in a fit. An unknown or missing fit shows the regular piece. */
export function photoFor(product: Product, fitId?: string): Spec {
  return (product === 'tee' && fitId ? TEE_FITS[fitId] : undefined) ?? SPECS[product];
}

function seeded(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Wear the print down a little so it reads as ink on cloth, not a sticker. */
/** `art` is already at print size, so the number of specks follows its area (1800 on a 1500 x 2000 layer). */
function distress(art: HTMLCanvasElement, seed: number): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = art.width;
  out.height = art.height;
  const ctx = out.getContext('2d');
  if (!ctx) return art;
  ctx.drawImage(art, 0, 0);
  const r = seeded(seed);
  ctx.globalCompositeOperation = 'destination-out';
  const specks = Math.max(160, Math.round((1800 * art.width * art.height) / 3_000_000));
  for (let i = 0; i < specks; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.2 + r() * 0.45})`;
    const s = 0.8 + r() * 2.6;
    ctx.fillRect(r() * out.width, r() * out.height, s, s);
  }
  return out;
}

/** The worn ink layer for one sketch on one piece at one size. It never changes, so it is built once. */
const inkCache = new Map<string, HTMLCanvasElement>();
const INK_CACHE_LIMIT = 30;

function context(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context is unavailable');
  return ctx;
}

/** Draw `motif` onto the photo of `product`. The canvas is resized to `size` pixels square. */
export async function drawMockup(
  canvas: HTMLCanvasElement,
  product: Product,
  motif: Artwork,
  size = OUTPUT,
  colour: Colour = PLAIN,
  fitId?: string,
): Promise<void> {
  const spec = photoFor(product, fitId);
  const dyed = colour.hex !== PLAIN.hex;
  const [photo, art, mask] = await Promise.all([
    loadImage(spec.src),
    printLayer(motif, INKS_FOR[colour.ink]),
    dyed ? loadImage(spec.mask) : Promise.resolve(null),
  ]);
  const [cx0, cy0, cw] = spec.crop;
  const k = size / cw;
  canvas.width = size;
  canvas.height = size;
  const ctx = context(canvas);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(photo, cx0, cy0, cw, spec.crop[3], 0, 0, size, size);

  // dye the garment: the colour is multiplied into the photograph inside the mask, so folds and seams stay
  if (mask) {
    const dye = document.createElement('canvas');
    dye.width = size;
    dye.height = size;
    const dctx = context(dye);
    dctx.drawImage(mask, cx0, cy0, cw, spec.crop[3], 0, 0, size, size);
    dctx.globalCompositeOperation = 'source-in';
    dctx.fillStyle = colour.hex;
    dctx.fillRect(0, 0, size, size);
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(dye, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  }
  // the garment before printing, used to bring anything in front of the print back
  const cloth = document.createElement('canvas');
  cloth.width = size;
  cloth.height = size;
  context(cloth).drawImage(canvas, 0, 0);

  // the print box, fitted to the art's proportions
  const { cx, cy, maxW, maxH } = spec.print;
  let w = maxW;
  let h = w * (art.height / art.width);
  if (h > maxH) {
    w *= maxH / h;
    h = maxH;
  }
  const px = cx - w / 2;
  const py = cy - h / 2;
  const tw = Math.max(1, Math.round(w * k));
  const th = Math.max(1, Math.round(h * k));

  // the ink, partly taking on the colour and folds of the cloth beneath it
  const inkKey = `${motif.id}:${spec.src}:${size}:${colour.ink}`;
  let ink = inkCache.get(inkKey);
  if (!ink) {
    ink = document.createElement('canvas');
    ink.width = tw;
    ink.height = th;
    const ictx = context(ink);
    // work at about 1.5x the final size: the wear is made on a small canvas, not on the full ink layer
    const work = document.createElement('canvas');
    work.width = Math.round(tw * 1.5);
    work.height = Math.round(th * 1.5);
    context(work).drawImage(art, 0, 0, work.width, work.height);
    ictx.drawImage(distress(work, 17), 0, 0, tw, th);
    ictx.globalCompositeOperation = 'source-atop';
    // dark ink picks up the white photograph's shading; cream ink needs much less of it
    ictx.globalAlpha = colour.ink === 'dark' ? 0.34 : 0.14;
    ictx.drawImage(photo, px, py, w, h, 0, 0, tw, th);
    if (inkCache.size >= INK_CACHE_LIMIT) {
      const oldest = inkCache.keys().next().value;
      if (oldest !== undefined) inkCache.delete(oldest);
    }
    inkCache.set(inkKey, ink);
  }

  ctx.save();
  ctx.globalCompositeOperation = colour.ink === 'dark' ? 'multiply' : 'source-over';
  ctx.globalAlpha = colour.ink === 'dark' ? 0.96 : 0.92;
  ctx.drawImage(ink, (px - cx0) * k, (py - cy0) * k);
  ctx.restore();

  // anything that hangs in front of the print is brought back from the photo
  spec.inFront?.forEach((path) => {
    const mask = document.createElement('canvas');
    mask.width = size;
    mask.height = size;
    const mctx = context(mask);
    mctx.lineWidth = 12 * k;
    mctx.lineCap = 'round';
    mctx.lineJoin = 'round';
    mctx.beginPath();
    path.forEach(([x, y], i) => {
      const X = (x - cx0) * k;
      const Y = (y - cy0) * k;
      if (i === 0) mctx.moveTo(X, Y);
      else mctx.lineTo(X, Y);
    });
    mctx.stroke();
    mctx.globalCompositeOperation = 'source-in';
    mctx.drawImage(cloth, 0, 0);
    ctx.drawImage(mask, 0, 0);
  });
}

/** The "wear" stage: one photograph that changes with the chosen piece and sketch. */
export class WearStage {
  private requestId = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {}

  async setState(product: Product, motif: Artwork, colour: Colour, animate = true, fitId?: string): Promise<void> {
    const id = ++this.requestId;
    const scratch = document.createElement('canvas');
    await drawMockup(scratch, product, motif, OUTPUT, colour, fitId);
    if (id !== this.requestId) return;
    this.canvas.width = scratch.width;
    this.canvas.height = scratch.height;
    context(this.canvas).drawImage(scratch, 0, 0);
    if (animate) {
      // a fresh fade replaces one still running, so the preview never flickers between two
      this.canvas.getAnimations().forEach((running) => running.cancel());
      this.canvas.animate([{ opacity: 0.35, transform: 'scale(1.025)' }, { opacity: 1, transform: 'scale(1)' }], {
        duration: 700,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
      });
    }
  }
}
