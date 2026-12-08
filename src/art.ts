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

    // a passage with real colour (orange, red, yellow, blue) keeps that colour on the cloth, so the print
    // matches the drawing; the grey and black line work stays in the ink
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    const colourful = !dark && ink.accent !== null && chroma > 55 && l > 35;
    if (colourful) {
      px[i + 3] = Math.round(Math.max(a, Math.min(1, (chroma - 55) / 60)) * 255);
      // the drawing's own colour, lifted a little so it reads on white cloth
      px[i] = Math.min(255, r * 0.92);
      px[i + 1] = Math.min(255, g * 0.92);
      px[i + 2] = Math.min(255, b * 0.92);
      continue;
    }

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

/** Every drawing on the Sketchbook page. The picker prints only the ones marked printable. */
export const SKETCHBOOK: readonly Artwork[] = [
  {
    id: 'sb-a-lane-in-italy',
    title: 'A lane in Italy',
    line: 'From the sketchbook.',
    src: '/sketchbook/a-lane-in-italy.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-adiyogi',
    title: 'Adiyogi',
    line: 'From the sketchbook.',
    src: '/sketchbook/adiyogi.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-anjani-putra',
    title: 'Anjani Putra',
    line: 'From the sketchbook.',
    src: '/sketchbook/anjani-putra.webp',
    ground: 'light',
    printable: false,
  },
  {
    id: 'sb-bike',
    title: 'Bike',
    line: 'From the sketchbook.',
    src: '/sketchbook/bike.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-bruce-lee',
    title: 'Bruce lee',
    line: 'From the sketchbook.',
    src: '/sketchbook/bruce-lee.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-bull-head',
    title: 'Bull head',
    line: 'From the sketchbook.',
    src: '/sketchbook/bull-head.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-cat-golden-eye',
    title: 'Cat golden eye',
    line: 'From the sketchbook.',
    src: '/sketchbook/cat-golden-eye.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-cat-greenbell',
    title: 'Cat Greenbell',
    line: 'From the sketchbook.',
    src: '/sketchbook/cat-greenbell.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-cat-stretching',
    title: 'Cat stretching',
    line: 'From the sketchbook.',
    src: '/sketchbook/cat-stretching.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-crow',
    title: 'Crow',
    line: 'From the sketchbook.',
    src: '/sketchbook/crow.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-desert-man',
    title: 'Desert man',
    line: 'From the sketchbook.',
    src: '/sketchbook/desert-man.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-eagle',
    title: 'Eagle',
    line: 'From the sketchbook.',
    src: '/sketchbook/eagle.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-face-off',
    title: 'Face off',
    line: 'From the sketchbook.',
    src: '/sketchbook/face-off.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-hanuman-ji-meditating',
    title: 'Hanuman ji meditating',
    line: 'From the sketchbook.',
    src: '/sketchbook/hanuman-ji-meditating.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-hanuman-ji',
    title: 'Hanuman ji',
    line: 'From the sketchbook.',
    src: '/sketchbook/hanuman-ji.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-hari-om',
    title: 'Hari Om',
    line: 'From the sketchbook.',
    src: '/sketchbook/hari-om.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-indian-city',
    title: 'Indian city',
    line: 'From the sketchbook.',
    src: '/sketchbook/indian-city.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-jesus-path-to-salvation',
    title: 'Jesus path to salvation',
    line: 'From the sketchbook.',
    src: '/sketchbook/jesus-path-to-salvation.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-jesus',
    title: 'Jesus',
    line: 'From the sketchbook.',
    src: '/sketchbook/jesus.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-kanha-immersed-in-flute',
    title: 'Kanha immersed in flute',
    line: 'From the sketchbook.',
    src: '/sketchbook/kanha-immersed-in-flute.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-lotus-feet',
    title: 'Lotus feet',
    line: 'From the sketchbook.',
    src: '/sketchbook/lotus-feet.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-old-calcutta',
    title: 'Old Calcutta',
    line: 'From the sketchbook.',
    src: '/sketchbook/old-calcutta.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-old-lanes-of-calcutta',
    title: 'Old lanes of Calcutta',
    line: 'From the sketchbook.',
    src: '/sketchbook/old-lanes-of-calcutta.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-owl',
    title: 'Owl',
    line: 'From the sketchbook.',
    src: '/sketchbook/owl.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-rama',
    title: 'Rama',
    line: 'From the sketchbook.',
    src: '/sketchbook/rama.webp',
    ground: 'light',
    printable: false,
  },
  {
    id: 'sb-rome',
    title: 'Rome',
    line: 'From the sketchbook.',
    src: '/sketchbook/rome.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-sparrow',
    title: 'Sparrow',
    line: 'From the sketchbook.',
    src: '/sketchbook/sparrow.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-terry-the-dog',
    title: 'Terry the dog',
    line: 'From the sketchbook.',
    src: '/sketchbook/terry-the-dog.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-village-house-with-blue-pot',
    title: 'Village house with blue pot',
    line: 'From the sketchbook.',
    src: '/sketchbook/village-house-with-blue-pot.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-village-house',
    title: 'Village house',
    line: 'From the sketchbook.',
    src: '/sketchbook/village-house.webp',
    ground: 'light',
    printable: true,
  },
  {
    id: 'sb-dancing-ganesha',
    title: 'Dancing Ganesha',
    line: 'From the sketchbook.',
    src: '/sketchbook/dancing-ganesha.webp',
    ground: 'light',
    printable: false,
  },
  {
    id: 'sb-ganesha-in-red',
    title: 'Ganesha in Red',
    line: 'From the sketchbook.',
    src: '/sketchbook/ganesha-in-red.webp',
    ground: 'light',
    printable: false,
  },
];

/** Everything the picker can print: the shop's own sketches, then the sketchbook's. */
export const PICKER: readonly Artwork[] = [...PRINTABLE, ...SKETCHBOOK.filter((a) => a.printable)];

/** The ten strongest of the sketchbook's printable drawings: finished ink, strong contrast, a mix of people and animals. */
const HERO_IDS: readonly string[] = [
  'sb-desert-man',
  'sb-face-off',
  'sb-owl',
  'sb-eagle',
  'sb-cat-golden-eye',
  'sb-bull-head',
  'sb-jesus-path-to-salvation',
  'sb-kanha-immersed-in-flute',
  'sb-crow',
  'sb-terry-the-dog',
];
/** The two drawings of men that look alike, which must never sit side by side in the carousel. */
const HERO_MEN_IDS: readonly string[] = ['sb-desert-man', 'sb-face-off'];
const HERO_POOL: readonly Artwork[] = SKETCHBOOK.filter((a) => HERO_IDS.includes(a.id));

/**
 * The hero carousel's ten in a random order, different on each visit. The two similar drawings of men are
 * kept apart, and the ends count as neighbours because the carousel wraps.
 */
export function heroSketches(random: () => number = Math.random): readonly Artwork[] {
  const list = [...HERO_POOL];
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j] as Artwork, list[i] as Artwork];
  }
  const isMan = (art: Artwork): boolean => HERO_MEN_IDS.includes(art.id);
  const apart = (a: number, b: number): boolean => {
    const gap = Math.abs(a - b);
    return gap >= 2 && gap <= list.length - 2;
  };
  const first = list.findIndex(isMan);
  const second = list.findIndex((art, i) => i !== first && isMan(art));
  if (!apart(first, second)) {
    const target = list.findIndex((art, i) => !isMan(art) && apart(first, i));
    [list[second], list[target]] = [list[target] as Artwork, list[second] as Artwork];
  }
  return list;
}

/** The groups the sketch picker is sorted into, so a shopper can find what they are looking for. */
export const SKETCH_CATEGORIES = ['Animals', 'Birds', 'Religious', 'Houses', 'Lanes', 'Villages', 'People', 'Other'] as const;
export type SketchCategory = (typeof SKETCH_CATEGORIES)[number];

const CATEGORY_BY_ID: Readonly<Record<string, SketchCategory>> = {
  kitten: 'Animals',
  stretch: 'Animals',
  street: 'Lanes',
  tree: 'Other',
  blackcat: 'Animals',
  fish: 'Animals',
  monkeys: 'Animals',
  squint: 'Animals',
  'sb-a-lane-in-italy': 'Lanes',
  'sb-adiyogi': 'Religious',
  'sb-anjani-putra': 'Religious',
  'sb-bike': 'Other',
  'sb-bruce-lee': 'People',
  'sb-bull-head': 'Animals',
  'sb-cat-golden-eye': 'Animals',
  'sb-cat-greenbell': 'Animals',
  'sb-cat-stretching': 'Animals',
  'sb-crow': 'Birds',
  'sb-desert-man': 'People',
  'sb-eagle': 'Birds',
  'sb-face-off': 'People',
  'sb-hanuman-ji-meditating': 'Religious',
  'sb-hanuman-ji': 'Religious',
  'sb-hari-om': 'Religious',
  'sb-indian-city': 'Lanes',
  'sb-jesus-path-to-salvation': 'Religious',
  'sb-jesus': 'Religious',
  'sb-kanha-immersed-in-flute': 'Religious',
  'sb-lotus-feet': 'Religious',
  'sb-old-calcutta': 'Houses',
  'sb-old-lanes-of-calcutta': 'Lanes',
  'sb-owl': 'Birds',
  'sb-rama': 'Religious',
  'sb-rome': 'Houses',
  'sb-sparrow': 'Birds',
  'sb-terry-the-dog': 'Animals',
  'sb-village-house-with-blue-pot': 'Villages',
  'sb-village-house': 'Villages',
  'sb-dancing-ganesha': 'Religious',
  'sb-ganesha-in-red': 'Religious',
};

/** The category a sketch is filed under. Anything not listed is filed under Other. */
export function categoryOf(art: Artwork): SketchCategory {
  return CATEGORY_BY_ID[art.id] ?? 'Other';
}
