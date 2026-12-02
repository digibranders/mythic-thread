import { loadImage, type Artwork } from './art';

export const PLATE_W = 768;
export const PLATE_H = 1024;

/** The drawing alone, cropped to the plate's 3:4 proportions. No mat, no border, no stamp. */
export async function buildPlate(art: Artwork): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = PLATE_W;
  canvas.height = PLATE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context is unavailable');

  const img = await loadImage(art.src);
  const k = Math.max(PLATE_W / img.naturalWidth, PLATE_H / img.naturalHeight);
  const sw = PLATE_W / k;
  const sh = PLATE_H / k;
  const sx = (img.naturalWidth - sw) / 2;
  const sy = Math.min(img.naturalHeight - sh, Math.max(0, (img.naturalHeight - sh) * (art.focusY ?? 0.5)));
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, PLATE_W, PLATE_H);
  return canvas;
}
