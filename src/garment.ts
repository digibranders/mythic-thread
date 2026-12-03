import type { InkName } from './art';

export type Product = 'tee' | 'hoodie' | 'bag';
export type Fit = 'men' | 'women' | 'kids';

export interface Swatch {
  readonly id: string;
  readonly name: string;
  readonly hex: string;
  readonly print: InkName;
  /** Spot colour for yellow passages in a drawing. */
  readonly accent: string;
}

/**
 * The shop sells white tees and hoodies and natural canvas totes, printed in black ink,
 * so the cloth is fixed per piece. The yellow is the turmeric passage in the drawings.
 */
export const CLOTH: Readonly<Record<Product, Swatch>> = {
  tee: { id: 'white', name: 'White', hex: '#f8f6f0', print: 'dark', accent: '#e2a82a' },
  hoodie: { id: 'white', name: 'White', hex: '#f8f6f0', print: 'dark', accent: '#e2a82a' },
  bag: { id: 'natural', name: 'Natural canvas', hex: '#e3d8bf', print: 'dark', accent: '#e2a82a' },
};

export const GARMENT_SIZE = 1100;
const S = GARMENT_SIZE;

type Ctx = CanvasRenderingContext2D;

/** Lighten (amt > 0) or darken (amt < 0) a #rrggbb colour. */
export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (shift: number): number => {
    const v = (n >> shift) & 255;
    const out = amt >= 0 ? v + (255 - v) * amt : v * (1 + amt);
    return Math.max(0, Math.min(255, Math.round(out)));
  };
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`;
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

/* ───────── drawing helpers ───────── */

const SHADOW = '30, 16, 8';
const LIGHT = '255, 248, 236';

/**
 * Paint something blurred. Done through the canvas shadow so it works in every browser
 * (ctx.filter is missing in some): the shape is drawn far off to the side and only its shadow lands.
 */
function soft(ctx: Ctx, color: string, blur: number, draw: () => void, dy = 0): void {
  const OFF = 5000;
  ctx.save();
  ctx.setTransform(new DOMMatrix().translate(-OFF, 0).multiply(ctx.getTransform()));
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.shadowOffsetX = OFF;
  ctx.shadowOffsetY = dy;
  ctx.fillStyle = '#000';
  ctx.strokeStyle = '#000';
  draw();
  ctx.restore();
}

/** Run the same drawing for the left half, then mirrored for the right. */
function sym(ctx: Ctx, fn: () => void): void {
  fn();
  ctx.save();
  ctx.translate(S, 0);
  ctx.scale(-1, 1);
  fn();
  ctx.restore();
}

/** A soft crease: a dark line with a faint light line beside it. */
function crease(ctx: Ctx, d: string, width: number, blur: number, dark: number, light = dark * 0.55): void {
  const p = new Path2D(d);
  ctx.lineCap = 'round';
  ctx.lineWidth = width;
  if (light > 0) {
    soft(ctx, `rgba(${LIGHT}, ${light})`, blur, () => {
      ctx.translate(width * 0.95, 0);
      ctx.stroke(p);
    });
  }
  soft(ctx, `rgba(${SHADOW}, ${dark})`, blur, () => ctx.stroke(p));
}

function glow(ctx: Ctx, d: string, width: number, blur: number, alpha: number): void {
  const p = new Path2D(d);
  ctx.lineCap = 'round';
  ctx.lineWidth = width;
  soft(ctx, `rgba(${LIGHT}, ${alpha})`, blur, () => ctx.stroke(p));
}

function stitch(ctx: Ctx, d: string, alpha = 0.26, dash: readonly number[] = [7, 5]): void {
  ctx.save();
  ctx.setLineDash([...dash]);
  ctx.lineWidth = 2;
  ctx.lineCap = 'butt';
  ctx.strokeStyle = `rgba(${SHADOW}, ${alpha})`;
  ctx.stroke(new Path2D(d));
  ctx.setLineDash([]);
  ctx.strokeStyle = `rgba(${LIGHT}, ${alpha * 0.45})`;
  ctx.translate(0, 2);
  ctx.setLineDash([...dash]);
  ctx.stroke(new Path2D(d));
  ctx.restore();
}

function sideShade(ctx: Ctx, x0: number, x1: number, a: number): void {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, `rgba(${SHADOW}, ${a})`);
  g.addColorStop(0.14, `rgba(${SHADOW}, ${a * 0.2})`);
  g.addColorStop(0.5, `rgba(${LIGHT}, 0.05)`);
  g.addColorStop(0.86, `rgba(${SHADOW}, ${a * 0.2})`);
  g.addColorStop(1, `rgba(${SHADOW}, ${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
}

function verticalShade(ctx: Ctx, y0: number, y1: number, top: number, bottom: number): void {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, `rgba(${LIGHT}, ${top})`);
  g.addColorStop(0.45, `rgba(${LIGHT}, 0)`);
  g.addColorStop(1, `rgba(${SHADOW}, ${bottom})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
}

function hotspot(ctx: Ctx, x: number, y: number, radius: number, alpha: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, `rgba(${LIGHT}, ${alpha})`);
  g.addColorStop(1, `rgba(${LIGHT}, 0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
}

/** Fabric surface: knit columns for jersey and fleece, a cross weave for canvas. */
function fabric(ctx: Ctx, r: () => number, kind: 'knit' | 'canvas'): void {
  if (kind === 'knit') {
    for (let x = 0; x < S; x += 3) {
      ctx.fillStyle = `rgba(${SHADOW}, 0.045)`;
      ctx.fillRect(x, 0, 1, S);
      ctx.fillStyle = `rgba(${LIGHT}, 0.04)`;
      ctx.fillRect(x + 1, 0, 1, S);
    }
    for (let i = 0; i < 7500; i++) {
      ctx.fillStyle = r() > 0.5 ? `rgba(${LIGHT}, 0.05)` : `rgba(${SHADOW}, 0.06)`;
      ctx.fillRect(r() * S, r() * S, 1.5, 1.5);
    }
    return;
  }
  for (let p = 0; p < S; p += 4) {
    ctx.fillStyle = `rgba(${SHADOW}, 0.055)`;
    ctx.fillRect(p, 0, 1.4, S);
    ctx.fillRect(0, p, S, 1.4);
    ctx.fillStyle = `rgba(${LIGHT}, 0.05)`;
    ctx.fillRect(p + 2, 0, 1, S);
    ctx.fillRect(0, p + 2, S, 1);
  }
  for (let i = 0; i < 380; i++) {
    const horizontal = r() > 0.5;
    const len = 8 + r() * 26;
    ctx.fillStyle = r() > 0.5 ? `rgba(${SHADOW}, 0.1)` : `rgba(${LIGHT}, 0.16)`;
    if (horizontal) ctx.fillRect(r() * S, r() * S, len, 1.4);
    else ctx.fillRect(r() * S, r() * S, 1.4, len);
  }
}

/** Wear the print down a little so it reads as ink on cloth, not a sticker. */
function distress(art: HTMLCanvasElement, seed: number): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = art.width;
  out.height = art.height;
  const ctx = out.getContext('2d');
  if (!ctx) return art;
  ctx.drawImage(art, 0, 0);
  const r = seeded(seed);
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.25 + r() * 0.5})`;
    const s = 0.8 + r() * 2.8;
    ctx.fillRect(r() * out.width, r() * out.height, s, s);
  }
  return out;
}

function placePrint(ctx: Ctx, art: HTMLCanvasElement, cx: number, cy: number, maxW: number, maxH: number, seed: number): void {
  let w = maxW;
  let h = w * (art.height / art.width);
  if (h > maxH) {
    w *= maxH / h;
    h = maxH;
  }
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.globalAlpha = 0.95;
  ctx.drawImage(distress(art, seed), cx - w / 2, cy - h / 2, w, h);
  ctx.restore();
}

/** Contact shadow on the surface the piece is lying on. */
function groundShadow(ctx: Ctx, body: Path2D, floorY: number, halfWidth: number): void {
  soft(ctx, `rgba(${SHADOW}, 0.3)`, 50, () => ctx.fill(body), 34);
  soft(ctx, `rgba(${SHADOW}, 0.4)`, 26, () => {
    ctx.beginPath();
    ctx.ellipse(S / 2, floorY + 8, halfWidth, 15, 0, 0, Math.PI * 2);
    ctx.fill();
  });
}

/** Vertical ribbing inside a polygon (cuffs, hems). */
function ribbing(ctx: Ctx, outline: Path2D, from: readonly [number, number], to: readonly [number, number], tFrom: readonly [number, number], tTo: readonly [number, number], count: number): void {
  ctx.save();
  ctx.clip(outline);
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const x0 = from[0] + (to[0] - from[0]) * t;
    const y0 = from[1] + (to[1] - from[1]) * t;
    const x1 = tFrom[0] + (tTo[0] - tFrom[0]) * t;
    const y1 = tFrom[1] + (tTo[1] - tFrom[1]) * t;
    ctx.strokeStyle = i % 2 ? `rgba(${SHADOW}, 0.16)` : `rgba(${LIGHT}, 0.08)`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  ctx.restore();
}

/* ───────── t-shirt ───────── */

const TEE_BODY =
  'M438,148 C380,166 300,188 246,214 C204,262 132,336 86,398 L178,466 C216,436 262,408 304,390 ' +
  'C316,540 300,720 308,908 Q550,934 792,908 C800,720 784,540 796,390 C838,408 884,436 922,466 ' +
  'L1014,398 C968,336 896,262 854,214 C800,188 720,166 662,148 C650,236 604,270 550,270 C496,270 450,236 438,148 Z';
const TEE_SCOOP = 'M438,148 C450,236 496,270 550,270 C604,270 650,236 662,148';
const TEE_BACK_ARC = 'M438,148 C470,96 630,96 662,148';

function drawTee(ctx: Ctx, base: string, art: HTMLCanvasElement): void {
  const r = seeded(11);
  const body = new Path2D(TEE_BODY);
  groundShadow(ctx, body, 924, 290);

  // the inside back of the neck, seen through the collar
  ctx.fillStyle = shade(base, -0.46);
  ctx.fill(new Path2D(`${TEE_BACK_ARC} C650,236 604,270 550,270 C496,270 450,236 438,148 Z`));

  ctx.fillStyle = '#c8352b';
  ctx.fillRect(538, 122, 24, 15);
  ctx.fillStyle = base;
  ctx.fill(body);

  ctx.save();
  ctx.clip(body);
  placePrint(ctx, art, 550, 524, 330, 400, 13);
  fabric(ctx, r, 'knit');

  // light falls from above and the sides turn away
  sideShade(ctx, 86, 1014, 0.2);
  verticalShade(ctx, 150, 925, 0.2, 0.1);
  hotspot(ctx, 500, 400, 420, 0.16);

  sym(ctx, () => {
    // the sleeve is a separate tube: dark underneath, light on top
    crease(ctx, 'M200,452 C232,430 268,410 306,392', 26, 14, 0.2, 0);
    glow(ctx, 'M254,228 C214,274 160,338 118,388', 16, 12, 0.2);
    // armpit wrinkles pulling toward the chest
    crease(ctx, 'M314,404 C350,452 376,520 384,598', 18, 12, 0.22);
    crease(ctx, 'M322,436 C346,490 360,548 362,626', 12, 12, 0.14);
    // shoulder
    glow(ctx, 'M256,224 C304,198 380,176 436,160', 22, 14, 0.2);
    // sleeve drape
    crease(ctx, 'M150,392 C176,404 200,424 218,446', 10, 8, 0.16, 0.08);
  });
  // soft fall of the body, never perfectly even
  crease(ctx, 'M404,780 C486,806 640,810 724,784', 20, 16, 0.07, 0.05);
  crease(ctx, 'M352,640 C372,690 380,730 372,790', 20, 16, 0.1, 0.06);
  crease(ctx, 'M688,610 C706,660 716,700 704,760', 22, 16, 0.12, 0.07);

  // hem sits flat and a little darker
  ctx.fillStyle = `rgba(${SHADOW}, 0.07)`;
  ctx.fill(new Path2D('M0,882 Q550,908 1100,882 L1100,1100 L0,1100 Z'));

  // seams
  stitch(ctx, 'M436,162 C378,180 300,202 250,226', 0.2);
  sym(ctx, () => {
    stitch(ctx, 'M306,394 C284,334 264,278 252,228', 0.24);
    stitch(ctx, 'M97,384 L189,452', 0.28, [1, 0]);
    stitch(ctx, 'M101,379 L193,447', 0.2, [1, 0]);
  });
  stitch(ctx, 'M306,884 Q550,910 794,884', 0.3, [1, 0]);
  stitch(ctx, 'M306,876 Q550,902 794,876', 0.22, [1, 0]);
  ctx.restore();

  // ribbed collar
  soft(ctx, `rgba(${SHADOW}, 0.32)`, 14, () => {
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.stroke(new Path2D(TEE_SCOOP));
  }, 9);
  ctx.lineCap = 'round';
  ctx.strokeStyle = shade(base, -0.09);
  ctx.lineWidth = 27;
  ctx.stroke(new Path2D(TEE_SCOOP));
  ctx.strokeStyle = shade(base, 0.1);
  ctx.lineWidth = 3;
  ctx.stroke(new Path2D('M443,150 C455,230 498,262 550,262 C602,262 645,230 657,150'));
  stitch(ctx, 'M432,166 C446,254 496,292 550,292 C604,292 654,254 668,166', 0.2, [6, 4]);
  ctx.strokeStyle = shade(base, -0.3);
  ctx.lineWidth = 17;
  ctx.stroke(new Path2D(TEE_BACK_ARC));
}

/* ───────── hoodie ───────── */

const HOODIE_BODY =
  'M452,176 C390,196 316,214 262,240 C214,330 150,560 108,806 L214,826 C236,700 270,560 304,452 ' +
  'C300,640 312,800 308,940 Q550,966 792,940 C788,800 800,640 796,452 C830,560 864,700 886,826 ' +
  'L992,806 C950,560 886,330 838,240 C784,214 710,196 648,176 C640,300 600,340 550,340 C500,340 460,300 452,176 Z';
const HOOD_BACK = 'M410,214 C326,0 774,0 690,214 C640,150 460,150 410,214 Z';
const HOOD_LINING = 'M452,176 C470,60 630,60 648,176 C640,300 600,340 550,340 C500,340 460,300 452,176 Z';
const HOOD_RIM = 'M452,176 C470,60 630,60 648,176';
const HOOD_NECK = 'M452,176 C460,300 500,340 550,340 C600,340 640,300 648,176';

function drawHoodie(ctx: Ctx, base: string, art: HTMLCanvasElement): void {
  const r = seeded(29);
  const body = new Path2D(HOODIE_BODY);
  const hoodBack = new Path2D(HOOD_BACK);

  soft(ctx, `rgba(${SHADOW}, 0.3)`, 50, () => {
    ctx.fill(body);
    ctx.fill(hoodBack);
  }, 34);
  soft(ctx, `rgba(${SHADOW}, 0.4)`, 26, () => {
    ctx.beginPath();
    ctx.ellipse(S / 2, 958, 300, 15, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // the hood, laid back behind the neck
  ctx.fillStyle = shade(base, -0.12);
  ctx.fill(hoodBack);
  ctx.save();
  ctx.clip(hoodBack);
  fabric(ctx, r, 'knit');
  hotspot(ctx, 550, 60, 300, 0.1);
  crease(ctx, 'M470,70 C456,110 440,150 430,196', 20, 14, 0.18, 0.06);
  crease(ctx, 'M630,70 C644,110 660,150 670,196', 20, 14, 0.18, 0);
  ctx.restore();
  ctx.fillStyle = shade(base, -0.5);
  ctx.fill(new Path2D(HOOD_LINING));
  ctx.save();
  ctx.clip(new Path2D(HOOD_LINING));
  verticalShade(ctx, 60, 340, -0, 0.3);
  ctx.restore();

  ctx.fillStyle = base;
  ctx.fill(body);

  ctx.save();
  ctx.clip(body);
  placePrint(ctx, art, 550, 596, 260, 236, 21);
  fabric(ctx, r, 'knit');

  sideShade(ctx, 108, 992, 0.22);
  verticalShade(ctx, 176, 960, 0.2, 0.11);
  hotspot(ctx, 500, 460, 430, 0.15);

  sym(ctx, () => {
    // the sleeve falls away from the body: dark where it tucks in
    crease(ctx, 'M214,826 C236,700 270,560 304,452', 34, 18, 0.3, 0);
    glow(ctx, 'M258,260 C218,360 166,560 126,780', 18, 14, 0.15);
    // arm wrinkles at the elbow
    crease(ctx, 'M160,566 C190,582 222,582 250,566', 14, 10, 0.2);
    crease(ctx, 'M146,640 C178,658 214,658 244,640', 12, 10, 0.16);
    crease(ctx, 'M136,724 C166,738 200,738 230,724', 12, 10, 0.14);
    // underarm
    crease(ctx, 'M312,466 C340,540 352,620 352,700', 18, 12, 0.2);
    glow(ctx, 'M262,246 C306,222 380,200 452,184', 22, 14, 0.16);
  });
  crease(ctx, 'M330,858 C402,874 480,866 540,878', 18, 10, 0.16, 0.08);
  crease(ctx, 'M570,874 C640,862 720,872 782,856', 18, 10, 0.14, 0.08);

  // kangaroo pocket
  const pocket = new Path2D('M352,742 Q550,732 748,742 L796,886 L304,886 Z');
  ctx.fillStyle = `rgba(${SHADOW}, 0.05)`;
  ctx.fill(pocket);
  glow(ctx, 'M356,735 Q550,725 744,735', 6, 4, 0.22);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = `rgba(${SHADOW}, 0.3)`;
  ctx.lineWidth = 3;
  ctx.stroke(pocket);
  stitch(ctx, 'M362,756 Q550,746 738,756', 0.24, [1, 0]);
  sym(ctx, () => {
    crease(ctx, 'M354,752 C340,776 328,800 318,830', 6, 4, 0.5, 0.22);
    stitch(ctx, 'M372,766 L412,874', 0.18, [5, 4]);
  });
  crease(ctx, 'M330,812 C420,832 680,832 770,812', 20, 16, 0.07, 0);

  // ribbed hem and cuffs
  const hem = new Path2D('M300,894 Q550,912 800,894 L800,1100 L300,1100 Z');
  ctx.save();
  ctx.clip(new Path2D(HOODIE_BODY));
  ctx.fillStyle = `rgba(${SHADOW}, 0.1)`;
  ctx.fill(hem);
  ctx.restore();
  ribbing(ctx, hem, [300, 900], [800, 900], [300, 1000], [800, 1000], 70);
  ctx.save();
  ctx.clip(body);
  stitch(ctx, 'M300,895 Q550,913 800,895', 0.3, [1, 0]);
  ctx.restore();

  const cuffL = new Path2D('M108,806 L214,826 L224,760 L122,740 Z');
  const cuffR = new Path2D('M992,806 L886,826 L876,760 L978,740 Z');
  [cuffL, cuffR].forEach((c) => {
    ctx.fillStyle = `rgba(${SHADOW}, 0.12)`;
    ctx.fill(c);
  });
  ribbing(ctx, cuffL, [108, 806], [214, 826], [122, 740], [224, 760], 12);
  ribbing(ctx, cuffR, [992, 806], [886, 826], [978, 740], [876, 760], 12);
  ctx.strokeStyle = `rgba(${SHADOW}, 0.3)`;
  ctx.lineWidth = 2.5;
  ctx.stroke(new Path2D('M122,740 L224,760'));
  ctx.stroke(new Path2D('M978,740 L876,760'));

  // seams
  sym(ctx, () => stitch(ctx, 'M306,458 C288,384 272,304 266,248', 0.24));
  ctx.restore();

  // hood opening: a rolled edge around the dark lining
  ctx.lineCap = 'round';
  ctx.strokeStyle = shade(base, -0.06);
  ctx.lineWidth = 26;
  ctx.stroke(new Path2D(HOOD_RIM));
  ctx.strokeStyle = shade(base, 0.12);
  ctx.lineWidth = 3;
  ctx.stroke(new Path2D('M458,168 C476,72 624,72 642,168'));
  soft(ctx, `rgba(${SHADOW}, 0.34)`, 14, () => {
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.stroke(new Path2D(HOOD_NECK));
  }, 9);
  ctx.strokeStyle = shade(base, -0.1);
  ctx.lineWidth = 20;
  ctx.stroke(new Path2D(HOOD_NECK));
  ctx.strokeStyle = shade(base, 0.1);
  ctx.lineWidth = 2.5;
  ctx.stroke(new Path2D('M462,178 C470,290 506,328 550,328 C594,328 630,290 638,178'));

  // drawstrings
  const cords = ['M508,352 C500,390 518,430 506,470', 'M592,352 C600,390 582,430 594,470'];
  cords.forEach((d) => {
    const p = new Path2D(d);
    soft(ctx, `rgba(${SHADOW}, 0.4)`, 8, () => {
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.stroke(p);
    }, 7);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#d9ccb0';
    ctx.lineWidth = 9;
    ctx.stroke(p);
    ctx.strokeStyle = '#f2e8d2';
    ctx.lineWidth = 3;
    ctx.stroke(p);
  });
  [
    [506, 470],
    [594, 470],
  ].forEach(([x, y]) => {
    ctx.fillStyle = '#6b5a45';
    ctx.beginPath();
    ctx.roundRect((x ?? 0) - 6, y ?? 0, 12, 30, 5);
    ctx.fill();
  });
  [508, 592].forEach((x) => {
    ctx.fillStyle = shade(base, -0.55);
    ctx.beginPath();
    ctx.arc(x, 350, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = shade(base, 0.2);
    ctx.lineWidth = 2;
    ctx.stroke();
  });
}

/* ───────── tote handbag ───────── */

const BAG_BODY =
  'M262,334 C258,500 250,760 248,944 Q248,964 270,964 L830,964 Q852,964 852,944 C850,760 842,500 838,334 Q550,350 262,334 Z';
const BAG_STRAP =
  'M370,404 L370,340 C358,150 400,44 550,44 C700,44 742,150 730,340 L730,404 L690,404 L690,340 ' +
  'C698,176 666,92 550,92 C434,92 402,176 410,340 L410,404 Z';

function drawBag(ctx: Ctx, base: string, art: HTMLCanvasElement): void {
  const r = seeded(43);
  const body = new Path2D(BAG_BODY);
  const strap = new Path2D(BAG_STRAP);
  groundShadow(ctx, body, 964, 310);

  // the back handle, standing behind the front one
  ctx.save();
  ctx.translate(0, -20);
  ctx.fillStyle = shade(base, -0.34);
  ctx.fill(strap);
  ctx.restore();

  // the mouth of the bag
  ctx.fillStyle = shade(base, -0.58);
  ctx.fill(new Path2D('M262,334 Q550,294 838,334 Q550,350 262,334 Z'));
  ctx.strokeStyle = shade(base, -0.26);
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.stroke(new Path2D('M262,334 Q550,294 838,334'));

  ctx.fillStyle = base;
  ctx.fill(body);

  ctx.save();
  ctx.clip(body);
  placePrint(ctx, art, 550, 664, 410, 430, 37);
  fabric(ctx, r, 'canvas');

  sideShade(ctx, 248, 852, 0.2);
  verticalShade(ctx, 334, 964, 0.18, 0.18);
  hotspot(ctx, 470, 520, 440, 0.14);

  // the fabric sags toward the middle and creases at the corners
  crease(ctx, 'M292,360 C318,470 338,560 344,660', 22, 16, 0.14, 0.08);
  crease(ctx, 'M808,372 C788,480 770,580 764,690', 24, 16, 0.16, 0.08);
  crease(ctx, 'M300,860 C380,904 470,918 560,914', 24, 16, 0.16, 0.06);
  crease(ctx, 'M560,914 C650,918 740,904 800,866', 24, 16, 0.14, 0.06);
  crease(ctx, 'M420,470 C440,540 450,600 446,680', 14, 12, 0.08, 0.06);
  // folded top hem
  ctx.fillStyle = `rgba(${SHADOW}, 0.06)`;
  ctx.fill(new Path2D('M240,330 Q550,346 860,330 L860,392 Q550,408 240,392 Z'));
  glow(ctx, 'M270,342 Q550,356 830,342', 8, 6, 0.2);
  stitch(ctx, 'M256,380 Q550,396 844,380', 0.32, [1, 0]);
  stitch(ctx, 'M256,388 Q550,404 844,388', 0.22, [1, 0]);
  // side seams
  stitch(ctx, 'M272,400 C268,560 262,760 260,930', 0.2, [6, 5]);
  stitch(ctx, 'M828,400 C830,560 836,760 838,930', 0.2, [6, 5]);
  // bottom seam
  stitch(ctx, 'M262,940 L838,940', 0.22, [6, 5]);
  ctx.restore();

  // front handle, stitched to the face of the bag
  soft(ctx, `rgba(${SHADOW}, 0.36)`, 14, () => ctx.fill(strap), 9);
  ctx.fillStyle = shade(base, -0.04);
  ctx.fill(strap);
  ctx.save();
  ctx.clip(strap);
  fabric(ctx, r, 'canvas');
  const sg = ctx.createLinearGradient(0, 44, 0, 404);
  sg.addColorStop(0, `rgba(${LIGHT}, 0.16)`);
  sg.addColorStop(1, `rgba(${SHADOW}, 0.1)`);
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, S, S);
  ctx.restore();
  ctx.strokeStyle = `rgba(${SHADOW}, 0.28)`;
  ctx.lineWidth = 2;
  ctx.stroke(strap);
  stitch(ctx, 'M377,404 L377,340 C366,154 405,52 550,52 C695,52 734,154 723,340 L723,404', 0.4, [8, 5]);
  stitch(ctx, 'M403,404 L403,340 C411,180 442,100 550,100 C658,100 689,180 697,340 L697,404', 0.4, [8, 5]);
  // kraft hang tag, as on the shop's own totes
  ctx.save();
  const tagString = new Path2D('M712,356 C740,372 770,382 786,414');
  ctx.strokeStyle = '#a88556';
  ctx.lineWidth = 3;
  ctx.stroke(tagString);
  ctx.translate(790, 420);
  ctx.rotate(0.14);
  soft(ctx, `rgba(${SHADOW}, 0.4)`, 10, () => ctx.fillRect(-34, 0, 68, 104), 6);
  ctx.fillStyle = '#c29a66';
  ctx.beginPath();
  ctx.roundRect(-34, 0, 68, 104, 5);
  ctx.fill();
  ctx.fillStyle = '#7d6039';
  ctx.beginPath();
  ctx.arc(0, 12, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(60, 38, 14, 0.78)';
  ctx.textAlign = 'center';
  ctx.font = '600 10.5px Gambetta, Georgia, serif';
  ['ARTISANAL', 'SKETCH', 'TOTE'].forEach((t, i) => ctx.fillText(t, 0, 46 + i * 16));
  ctx.restore();

  // box-and-cross stitching where each handle is sewn on
  [390, 710].forEach((x) => {
    ctx.strokeStyle = `rgba(${SHADOW}, 0.5)`;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(x - 26, 356, 52, 52);
    ctx.beginPath();
    ctx.moveTo(x - 26, 356);
    ctx.lineTo(x + 26, 408);
    ctx.moveTo(x + 26, 356);
    ctx.lineTo(x - 26, 408);
    ctx.stroke();
  });
}

/* ───────── public ───────── */

export interface GarmentState {
  readonly product: Product;
  readonly fit: Fit;
  readonly swatch: Swatch;
}

export function drawGarment(canvas: HTMLCanvasElement, state: GarmentState, art: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context is unavailable');
  canvas.width = S;
  canvas.height = S;
  ctx.clearRect(0, 0, S, S);

  const { product, fit, swatch } = state;
  const base = swatch.hex;

  ctx.save();
  if (product !== 'bag') {
    const sx = fit === 'kids' ? 0.8 : fit === 'women' ? 0.92 : 1;
    const sy = fit === 'kids' ? 0.8 : fit === 'women' ? 0.96 : 1;
    ctx.translate(S / 2, S * 0.56);
    ctx.scale(sx, sy);
    ctx.translate(-S / 2, -S * 0.56);
  } else {
    // keep the bag centred in the frame, a little smaller than the clothes
    ctx.translate(S / 2, S * 0.5);
    ctx.scale(0.95, 0.95);
    ctx.translate(-S / 2, -S * 0.5);
  }
  if (product === 'hoodie') drawHoodie(ctx, base, art);
  else if (product === 'bag') drawBag(ctx, base, art);
  else drawTee(ctx, base, art);
  ctx.restore();
}
