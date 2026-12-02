import type { InkName } from './art';

export type Product = 'tee' | 'hoodie';
export type Fit = 'men' | 'women' | 'kids';

export interface Swatch {
  readonly id: string;
  readonly name: string;
  readonly hex: string;
  readonly print: InkName;
  /** Spot colour for yellow passages in a drawing. */
  readonly accent: string;
}

export const SWATCHES: readonly Swatch[] = [
  { id: 'sindoor', name: 'Sindoor red', hex: '#b9301f', print: 'cream', accent: '#f5cb44' },
  { id: 'gold', name: 'Old gold', hex: '#c18f2b', print: 'dark', accent: '#b9301f' },
  { id: 'marigold', name: 'Marigold', hex: '#f09a1a', print: 'dark', accent: '#b9301f' },
  { id: 'haldi', name: 'Haldi yellow', hex: '#f6cf45', print: 'dark', accent: '#b9301f' },
  { id: 'ink', name: 'Ink black', hex: '#1b150f', print: 'cream', accent: '#f0a41c' },
];

export const GARMENT_SIZE = 1100;

type Pt = readonly [number, number];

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

/** Polygon with rounded corners, as SVG path data. */
function roundPoly(pts: readonly Pt[], radius: number): string {
  const n = pts.length;
  let d = '';
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n] as Pt;
    const cur = pts[i] as Pt;
    const next = pts[(i + 1) % n] as Pt;
    const l1 = Math.hypot(cur[0] - prev[0], cur[1] - prev[1]) || 1;
    const l2 = Math.hypot(next[0] - cur[0], next[1] - cur[1]) || 1;
    const r1 = Math.min(radius, l1 / 2.2);
    const r2 = Math.min(radius, l2 / 2.2);
    const a: Pt = [cur[0] + ((prev[0] - cur[0]) / l1) * r1, cur[1] + ((prev[1] - cur[1]) / l1) * r1];
    const b: Pt = [cur[0] + ((next[0] - cur[0]) / l2) * r2, cur[1] + ((next[1] - cur[1]) / l2) * r2];
    d += `${i === 0 ? 'M' : 'L'}${a[0].toFixed(1)},${a[1].toFixed(1)} Q${cur[0]},${cur[1]} ${b[0].toFixed(1)},${b[1].toFixed(1)} `;
  }
  return `${d}Z`;
}

const mirror = (p: Pt): Pt => [GARMENT_SIZE - p[0], p[1]];

function neckline(from: Pt, ctrl: Pt, to: Pt, steps: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    out.push([u * u * from[0] + 2 * u * t * ctrl[0] + t * t * to[0], u * u * from[1] + 2 * u * t * ctrl[1] + t * t * to[1]]);
  }
  return out;
}

function garmentOutline(product: Product): string {
  const hoodie = product === 'hoodie';
  const neckL: Pt = hoodie ? [432, 168] : [430, 142];
  const neckR = mirror(neckL);
  const left: Pt[] = hoodie
    ? [[262, 226], [72, 650], [152, 690], [302, 432], [304, 930]]
    : [[262, 205], [92, 382], [172, 462], [300, 392], [306, 905]];
  const right = [...left].reverse().map(mirror);
  const hemMid: Pt = [550, hoodie ? 950 : 925];
  const neck = neckline(neckR, [550, hoodie ? 330 : 272], neckL, 14);
  return roundPoly([neckL, ...left, hemMid, ...right, neckR, ...neck], 26);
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

/** Wear the print down a little so it reads as ink on cotton, not a sticker. */
function distress(art: HTMLCanvasElement, seed: number): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = art.width;
  out.height = art.height;
  const ctx = out.getContext('2d');
  if (!ctx) return art;
  ctx.drawImage(art, 0, 0);
  const r = seeded(seed);
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 1400; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.25 + r() * 0.5})`;
    const s = 0.8 + r() * 2.6;
    ctx.fillRect(r() * out.width, r() * out.height, s, s);
  }
  return out;
}

export interface GarmentState {
  readonly product: Product;
  readonly fit: Fit;
  readonly swatch: Swatch;
}

export function drawGarment(canvas: HTMLCanvasElement, state: GarmentState, art: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context is unavailable');
  const S = GARMENT_SIZE;
  canvas.width = S;
  canvas.height = S;
  ctx.clearRect(0, 0, S, S);

  const { product, fit, swatch } = state;
  const base = swatch.hex;
  const hoodie = product === 'hoodie';
  const sx = fit === 'kids' ? 0.8 : fit === 'women' ? 0.92 : 1;
  const sy = fit === 'kids' ? 0.8 : fit === 'women' ? 0.96 : 1;

  ctx.save();
  ctx.translate(S / 2, S * 0.56);
  ctx.scale(sx, sy);
  ctx.translate(-S / 2, -S * 0.56);

  const body = new Path2D(garmentOutline(product));

  // hood sits behind the body
  if (hoodie) {
    ctx.fillStyle = shade(base, -0.1);
    ctx.fill(new Path2D('M392,200 C340,10 760,10 708,200 Q550,150 392,200Z'));
    ctx.fillStyle = shade(base, -0.42);
    ctx.fill(new Path2D('M432,168 Q550,40 668,168 Q550,334 432,168Z'));
  }

  // body with a soft drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 55;
  ctx.shadowOffsetY = 34;
  ctx.fillStyle = base;
  ctx.fill(body);
  ctx.restore();

  ctx.save();
  ctx.clip(body);

  // cylindrical shading
  const side = ctx.createLinearGradient(0, 0, S, 0);
  side.addColorStop(0, 'rgba(0,0,0,0.34)');
  side.addColorStop(0.2, 'rgba(0,0,0,0.05)');
  side.addColorStop(0.5, 'rgba(255,255,255,0.07)');
  side.addColorStop(0.8, 'rgba(0,0,0,0.07)');
  side.addColorStop(1, 'rgba(0,0,0,0.36)');
  ctx.fillStyle = side;
  ctx.fillRect(0, 0, S, S);
  const top = ctx.createLinearGradient(0, 100, 0, 960);
  top.addColorStop(0, 'rgba(255,255,255,0.12)');
  top.addColorStop(0.5, 'rgba(255,255,255,0)');
  top.addColorStop(1, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, S, S);

  // soft folds
  const r = seeded(7 + (hoodie ? 3 : 0));
  if ('filter' in ctx) ctx.filter = 'blur(18px)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const x = 330 + r() * 440;
    const y = 480 + r() * 380;
    ctx.strokeStyle = i % 2 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 34 + r() * 30;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (r() - 0.5) * 120, y + 60, x + (r() - 0.5) * 160, y + 150 + r() * 80);
    ctx.stroke();
  }
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = 'rgba(0,0,0,0.09)';
    ctx.lineWidth = 26;
    ctx.beginPath();
    const side2 = i < 2 ? 1 : -1;
    const y0 = 420 + (i % 2) * 70;
    ctx.moveTo(S / 2 - side2 * 250, y0);
    ctx.quadraticCurveTo(S / 2 - side2 * 330, y0 + 20, S / 2 - side2 * 420, y0 + 90 + (i % 2) * 40);
    ctx.stroke();
  }
  if ('filter' in ctx) ctx.filter = 'none';

  // knit grain
  for (let i = 0; i < 5200; i++) {
    ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(r() * S, r() * S, 1.6, 1.6);
  }

  // hem band
  ctx.fillStyle = 'rgba(0,0,0,0.1)';
  ctx.fillRect(0, hoodie ? 892 : 868, S, 120);
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, hoodie ? 892 : 868);
  ctx.lineTo(S, hoodie ? 892 : 868);
  ctx.stroke();

  // side seams
  ctx.strokeStyle = 'rgba(0,0,0,0.14)';
  ctx.setLineDash([9, 7]);
  ctx.lineWidth = 2.5;
  [310, 790].forEach((x) => {
    ctx.beginPath();
    ctx.moveTo(x, hoodie ? 440 : 400);
    ctx.lineTo(x, hoodie ? 930 : 905);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  if (hoodie) {
    // kangaroo pocket
    const pocket = new Path2D(roundPoly([[352, 650], [748, 650], [790, 812], [310, 812]], 26));
    ctx.fillStyle = 'rgba(0,0,0,0.07)';
    ctx.fill(pocket);
    ctx.strokeStyle = 'rgba(0,0,0,0.26)';
    ctx.lineWidth = 4;
    ctx.stroke(pocket);
    // cuffs
    [[60, 640, 164, 700], [936, 640, 1040, 700]].forEach(([x1, y1, x2, y2]) => {
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.save();
      ctx.translate(((x1 ?? 0) + (x2 ?? 0)) / 2, ((y1 ?? 0) + (y2 ?? 0)) / 2);
      ctx.rotate(x1 && x1 < S / 2 ? 0.43 : -0.43);
      ctx.fillRect(-60, 6, 120, 56);
      ctx.restore();
    });
  }

  // the print
  let printW = hoodie ? 290 : 340;
  let printH = printW * (art.height / art.width);
  const maxH = hoodie ? 330 : 440;
  if (printH > maxH) {
    printW *= maxH / printH;
    printH = maxH;
  }
  const printCy = hoodie ? 425 : 458;
  const worn = distress(art, hoodie ? 21 : 13);
  ctx.globalAlpha = 0.94;
  ctx.drawImage(worn, S / 2 - printW / 2, printCy - printH / 2, printW, printH);
  ctx.globalAlpha = 1;
  ctx.restore();

  // rib collar
  ctx.lineCap = 'round';
  ctx.strokeStyle = shade(base, hoodie ? -0.3 : -0.16);
  ctx.lineWidth = hoodie ? 14 : 20;
  const neckL: Pt = hoodie ? [432, 168] : [430, 142];
  const q = neckline(mirror(neckL), [550, hoodie ? 330 : 272], neckL, 24);
  ctx.beginPath();
  ctx.moveTo(mirror(neckL)[0], mirror(neckL)[1]);
  q.forEach((p) => ctx.lineTo(p[0], p[1]));
  ctx.lineTo(neckL[0], neckL[1]);
  ctx.stroke();

  if (!hoodie) {
    ctx.fillStyle = shade(base, -0.38);
    ctx.fill(new Path2D('M432,148 Q550,104 668,148 Q550,262 432,148Z'));
    ctx.strokeStyle = shade(base, -0.16);
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(430, 142);
    q.slice().reverse().forEach((p) => ctx.lineTo(p[0], p[1]));
    ctx.lineTo(670, 142);
    ctx.stroke();
  } else {
    // drawstrings
    ctx.strokeStyle = '#efe3c9';
    ctx.lineWidth = 7;
    [[505, 300, 498, 490], [595, 300, 602, 490]].forEach(([x1, y1, x2, y2]) => {
      ctx.beginPath();
      ctx.moveTo(x1 ?? 0, y1 ?? 0);
      ctx.quadraticCurveTo(((x1 ?? 0) + (x2 ?? 0)) / 2 + 10, ((y1 ?? 0) + (y2 ?? 0)) / 2, x2 ?? 0, y2 ?? 0);
      ctx.stroke();
      ctx.fillStyle = '#efe3c9';
      ctx.beginPath();
      ctx.roundRect((x2 ?? 0) - 6, (y2 ?? 0) - 2, 12, 26, 5);
      ctx.fill();
    });
  }
  ctx.restore();
}
