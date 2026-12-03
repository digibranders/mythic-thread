/**
 * Mythic Thread artwork.
 *
 * The files in /public/art are the shop's own sketches. To add or swap a piece,
 * drop a file in that folder and edit ARTWORKS. A piece with `printable: true`
 * can be put on a shirt: its line work is lifted off the paper and re-inked in a
 * single screen-print colour.
 */

export interface Artwork {
  readonly id: string;
  readonly title: string;
  readonly line: string;
  readonly src: string;
  /** What the sketch is drawn on: lifts dark lines off paper, or light lines off a dark ground. */
  readonly ground: 'light' | 'dark' | 'photo';
  /** Fractions [x, y, w, h] of the image to keep when printing (drops baked-in captions). */
  readonly crop?: readonly [number, number, number, number];
  /** Where to centre the crop when the image is fitted to a plate, 0 to 1. */
  readonly focusY?: number;
  readonly printable: boolean;
  /** How much paper shadow to ignore when lifting ink, 0 to 1 (default 0.27). Raise it for photos with a shadow across the paper. */
  readonly inkFloor?: number;
}

export const ARTWORKS: readonly Artwork[] = [
  {
    id: 'ganesha',
    title: 'Dancing Ganesha',
    line: 'Ink, with one passage of turmeric yellow.',
    src: '/art/ganesha.jpg',
    ground: 'light',
    printable: true,
    inkFloor: 0.38,
  },
  {
    id: 'kitten',
    title: 'Kitten, looking up',
    line: 'Ink on paper.',
    src: '/art/kitten.jpg',
    ground: 'light',
    printable: true,
  },
  {
    id: 'stretch',
    title: 'The stretch',
    line: 'Loose ink lines, tail to paws.',
    src: '/art/stretch.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'street',
    title: 'Old town street',
    line: 'Pen hatching, a bell tower, a street full of people.',
    src: '/art/street.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'tree',
    title: 'The old oak',
    line: 'An oak, and the field behind it.',
    src: '/art/tree.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'blackcat',
    title: 'The black cat',
    line: 'Dense pen strokes, and one golden eye.',
    src: '/art/blackcat.webp',
    ground: 'light',
    printable: true,
    inkFloor: 0.5,
  },
  {
    id: 'fish',
    title: 'The fish, rising',
    line: 'Fine pen work, fins and bubbles.',
    src: '/art/fish.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'monkeys',
    title: 'Monkey and the toy',
    line: 'Scribbled ink, one hug.',
    src: '/art/monkeys.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'squint',
    title: 'Kitten, eyes closed',
    line: 'Scribbled ink, a happy tongue.',
    src: '/art/squint.webp',
    ground: 'light',
    printable: true,
  },
];

export const PRINTABLE: readonly Artwork[] = ARTWORKS.filter((a) => a.printable);

export const INKS = {
  dark: '#17120d',
  cream: '#faf6ee',
} as const;
export type InkName = keyof typeof INKS;

export interface PrintInk {
  readonly ink: InkName;
  /** Spot colour for the few yellow passages in a drawing. */
  readonly accent: string | null;
}

const images = new Map<string, Promise<HTMLImageElement>>();

export function loadImage(src: string): Promise<HTMLImageElement> {
  let hit = images.get(src);
  if (!hit) {
    hit = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Could not load artwork: ${src}`));
      img.src = src;
    });
    images.set(src, hit);
  }
  return hit;
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function percentile(hist: Uint32Array, total: number, p: number): number {
  const target = total * p;
  let acc = 0;
  for (let i = 0; i < hist.length; i++) {
    acc += hist[i] ?? 0;
    if (acc >= target) return i;
  }
  return hist.length - 1;
}

const printCache = new Map<string, Promise<HTMLCanvasElement>>();

/**
 * The drawing alone, with the paper removed, in one ink colour.
 * Transparent everywhere the pen did not touch.
 */
export function printLayer(art: Artwork, ink: PrintInk): Promise<HTMLCanvasElement> {
  const key = `${art.id}:${ink.ink}:${ink.accent ?? 'none'}`;
  let hit = printCache.get(key);
  if (!hit) {
    hit = buildPrint(art, ink);
    printCache.set(key, hit);
  }
  return hit;
}

async function buildPrint(art: Artwork, ink: PrintInk): Promise<HTMLCanvasElement> {
  const img = await loadImage(art.src);
  const [cx, cy, cw, ch] = art.crop ?? [0, 0, 1, 1];
  const sx = Math.round(img.naturalWidth * cx);
  const sy = Math.round(img.naturalHeight * cy);
  const sw = Math.round(img.naturalWidth * cw);
  const sh = Math.round(img.naturalHeight * ch);
  // about 1100px on the long side: plenty for the biggest print, and far fewer pixels to lift ink from
  const scale = Math.min(1.75, Math.max(1, 1100 / Math.max(sw, sh)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(sw * scale);
  canvas.height = Math.round(sh * scale);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('2D canvas context is unavailable');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = data.data;
  const hist = new Uint32Array(256);
  const total = canvas.width * canvas.height;
  for (let i = 0; i < px.length; i += 4) {
    const l = Math.round(0.299 * (px[i] ?? 0) + 0.587 * (px[i + 1] ?? 0) + 0.114 * (px[i + 2] ?? 0));
    hist[l] = (hist[l] ?? 0) + 1;
  }
  const dark = art.ground === 'dark';
  const bg = dark ? percentile(hist, total, 0.5) : percentile(hist, total, 0.92);
  const fg = dark ? percentile(hist, total, 0.995) : percentile(hist, total, 0.02);
  const span = Math.max(24, Math.abs(bg - fg));

  const floor = art.inkFloor ?? 0.27;
  const [ir, ig, ib] = hexToRgb(INKS[ink.ink]);
  const [ar, ag, ab] = hexToRgb(ink.accent ?? '#000000');

  for (let i = 0; i < px.length; i += 4) {
    const r = px[i] ?? 0;
    const g = px[i + 1] ?? 0;
    const b = px[i + 2] ?? 0;
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    let a = dark ? (l - bg) / span : (bg - l) / span;
    a = Math.min(1, Math.max(0, a));
    // lift paper tone and vignette out entirely, keep only the pen
    a = Math.min(1, Math.max(0, (a - floor) / (0.93 - floor)));
    a = Math.pow(a, 0.8);

    // a turmeric-yellow passage keeps its colour as a spot accent
    const yellow = ink.accent !== null && r > 150 && g > 110 && b < 120 && r - b > 90 && g - b > 60;
    if (yellow && !dark) {
      px[i] = ar;
      px[i + 1] = ag;
      px[i + 2] = ab;
      px[i + 3] = Math.max(a * 255, 215);
    } else {
      px[i] = ir;
      px[i + 1] = ig;
      px[i + 2] = ib;
      px[i + 3] = Math.round(a * 255);
    }
  }
  ctx.putImageData(data, 0, 0);
  return canvas;
}
