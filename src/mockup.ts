import gsap from 'gsap';
import { loadImage, printLayer, type Artwork, type PrintInk } from './art';

/**
 * Product mockups: the shop's sketches printed onto real photographs of blank white pieces.
 * Photos are free to use under the Unsplash License, see public/stock/CREDITS.md.
 */
export type Product = 'tee' | 'hoodie' | 'bag';

/** Black ink, with the turmeric yellow kept as a spot colour. */
const INK: PrintInk = { ink: 'dark', accent: '#e2a82a' };

/** Output size of a mockup, in pixels, square. */
const OUTPUT = 1000;

type Rect = readonly [number, number, number, number];
type Pt = readonly [number, number];

interface Spec {
  readonly src: string;
  /** Square crop of the photo, in photo pixels. */
  readonly crop: Rect;
  /** Where the print goes, in photo pixels: centre and the box it must fit. */
  readonly print: { readonly cx: number; readonly cy: number; readonly maxW: number; readonly maxH: number };
  /** Cover a photographer's mark with fabric copied from beside it. */
  readonly patch?: { readonly from: Rect; readonly to: Pt };
  /** Thin things that hang in front of the print (drawstrings): restored from the photo afterwards. */
  readonly inFront?: ReadonlyArray<readonly Pt[]>;
}

const SPECS: Readonly<Record<Product, Spec>> = {
  tee: {
    src: '/stock/tee.jpg',
    crop: [267, 0, 1067, 1067],
    print: { cx: 800, cy: 520, maxW: 340, maxH: 420 },
  },
  hoodie: {
    src: '/stock/hoodie.jpg',
    crop: [310, 130, 1000, 1000],
    print: { cx: 812, cy: 585, maxW: 250, maxH: 290 },
    inFront: [
      [[761, 380], [758, 440], [772, 520], [770, 575], [772, 592]],
      [[866, 378], [872, 450], [856, 520], [859, 590], [860, 612]],
    ],
  },
  bag: {
    src: '/stock/bag.jpg',
    crop: [335, 60, 950, 950],
    print: { cx: 810, cy: 640, maxW: 390, maxH: 450 },
    patch: { from: [940, 835, 60, 60], to: [1022, 908] },
  },
};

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
export async function drawMockup(canvas: HTMLCanvasElement, product: Product, motif: Artwork, size = OUTPUT): Promise<void> {
  const spec = SPECS[product];
  const [photo, art] = await Promise.all([loadImage(spec.src), printLayer(motif, INK)]);
  const [cx0, cy0, cw] = spec.crop;
  const k = size / cw;
  canvas.width = size;
  canvas.height = size;
  const ctx = context(canvas);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(photo, cx0, cy0, cw, spec.crop[3], 0, 0, size, size);

  if (spec.patch) {
    const [fx, fy, fw, fh] = spec.patch.from;
    ctx.drawImage(photo, fx, fy, fw, fh, (spec.patch.to[0] - cx0) * k, (spec.patch.to[1] - cy0) * k, fw * k, fh * k);
  }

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
  const inkKey = `${motif.id}:${product}:${size}`;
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
    ictx.globalAlpha = 0.34;
    ictx.drawImage(photo, px, py, w, h, 0, 0, tw, th);
    if (inkCache.size >= INK_CACHE_LIMIT) {
      const oldest = inkCache.keys().next().value;
      if (oldest !== undefined) inkCache.delete(oldest);
    }
    inkCache.set(inkKey, ink);
  }

  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 0.96;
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
    mctx.drawImage(photo, cx0, cy0, cw, spec.crop[3], 0, 0, size, size);
    ctx.drawImage(mask, 0, 0);
  });
}

/** The "wear" stage: one photograph that changes with the chosen piece and sketch. */
export class WearStage {
  private requestId = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {}

  async setState(product: Product, motif: Artwork, animate = true): Promise<void> {
    const id = ++this.requestId;
    const scratch = document.createElement('canvas');
    await drawMockup(scratch, product, motif);
    if (id !== this.requestId) return;
    this.canvas.width = scratch.width;
    this.canvas.height = scratch.height;
    context(this.canvas).drawImage(scratch, 0, 0);
    if (animate) {
      gsap.fromTo(this.canvas, { opacity: 0.35, scale: 1.025 }, { opacity: 1, scale: 1, duration: 0.7, ease: 'expo.out', overwrite: true });
    }
  }
}
