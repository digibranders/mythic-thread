import { loadImage, type Artwork } from './art';

export const PLATE_W = 768;
export const PLATE_H = 1024;
const MARGIN = 40;

/** Deterministic noise so every plate gets the same paper tooth between reloads. */
function seeded(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A mount of warm paper carrying one piece, with a small red seal in the corner. */
export async function buildPlate(art: Artwork, index: number): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = PLATE_W;
  canvas.height = PLATE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context is unavailable');
  const r = seeded(90 + index * 17);

  ctx.fillStyle = '#efe2c8';
  ctx.fillRect(0, 0, PLATE_W, PLATE_H);
  for (let i = 0; i < 1800; i++) {
    const x = r() * PLATE_W;
    const y = r() * PLATE_H;
    const len = 4 + r() * 14;
    const a = r() * Math.PI;
    ctx.strokeStyle = `rgba(110, 80, 40, ${0.03 + r() * 0.05})`;
    ctx.lineWidth = 0.6 + r() * 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }

  // the piece, fitted to cover the window
  const img = await loadImage(art.src);
  const boxW = PLATE_W - MARGIN * 2;
  const boxH = PLATE_H - MARGIN * 2;
  const k = Math.max(boxW / img.naturalWidth, boxH / img.naturalHeight);
  const sw = boxW / k;
  const sh = boxH / k;
  const sx = (img.naturalWidth - sw) / 2;
  const sy = Math.min(img.naturalHeight - sh, Math.max(0, (img.naturalHeight - sh) * (art.focusY ?? 0.5)));
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, MARGIN, MARGIN, boxW, boxH);

  ctx.strokeStyle = 'rgba(23, 18, 13, 0.7)';
  ctx.lineWidth = 2;
  ctx.strokeRect(MARGIN, MARGIN, boxW, boxH);

  // seal
  ctx.save();
  ctx.translate(PLATE_W - MARGIN - 44, PLATE_H - MARGIN - 44);
  ctx.rotate(-0.06);
  ctx.fillStyle = '#c63a22';
  ctx.fillRect(-30, -30, 60, 60);
  ctx.fillStyle = '#efe2c8';
  ctx.font = '500 28px Gambetta, Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MT', 0, 2);
  ctx.restore();

  return canvas;
}
