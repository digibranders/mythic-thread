import gsap from 'gsap';
import { printLayer, type Artwork } from './art';

interface StrokeFile {
  w: number;
  h: number;
  strokes: number[][];
}

export interface DrawTargets {
  /** The finished drawing, ink only with its yellow passage. It fades in at the end over the live ink. */
  final: HTMLCanvasElement;
  /** Where the live ink is painted. */
  canvas: HTMLCanvasElement;
  /** The pen that follows the stroke. */
  pen: HTMLElement;
}

interface Step {
  /** pen travels without ink */
  hop: boolean;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** time cost: length, scaled down for hops */
  cost: number;
}

const easeInOut = (t: number): number => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t)));

/**
 * Redraws a scanned sketch as if by hand. The strokes (traced offline, see scripts/trace-sketch.mjs)
 * only steer the pen. What appears under it is the real ink from the scan, so the pencil texture
 * is the artist's own. When the pen lifts for the last time, the finished drawing develops on top.
 */
export async function drawLive(art: Artwork, strokesUrl: string, t: DrawTargets, seconds: number): Promise<void> {
  const [file, ink] = await Promise.all([
    fetch(strokesUrl).then((r) => {
      if (!r.ok) throw new Error(`Could not load strokes: ${strokesUrl}`);
      return r.json() as Promise<StrokeFile>;
    }),
    printLayer(art, { ink: 'dark', accent: null }),
  ]);

  const k = ink.width / file.w; // stroke space to ink-layer pixels
  const ctx = t.canvas.getContext('2d');
  const mask = document.createElement('canvas');
  mask.width = ink.width;
  mask.height = ink.height;
  const mctx = mask.getContext('2d');
  if (!ctx || !mctx) throw new Error('2D canvas context is unavailable');
  t.canvas.width = ink.width;
  t.canvas.height = ink.height;
  mctx.lineCap = 'round';
  mctx.lineJoin = 'round';
  mctx.strokeStyle = '#000';
  mctx.lineWidth = 12 * k;

  // flatten the strokes into timed steps: pen hops cost a fraction of the distance they cover
  const steps: Step[] = [];
  let px = file.w * 0.5;
  let py = 0;
  for (const s of file.strokes) {
    const hx = s[0] ?? px;
    const hy = s[1] ?? py;
    const hop = Math.hypot(hx - px, hy - py);
    if (hop > 1) steps.push({ hop: true, x0: px, y0: py, x1: hx, y1: hy, cost: hop * 0.18 });
    for (let i = 2; i < s.length; i += 2) {
      const x0 = s[i - 2] ?? 0, y0 = s[i - 1] ?? 0, x1 = s[i] ?? 0, y1 = s[i + 1] ?? 0;
      steps.push({ hop: false, x0, y0, x1, y1, cost: Math.hypot(x1 - x0, y1 - y0) });
    }
    px = s[s.length - 2] ?? px;
    py = s[s.length - 1] ?? py;
  }
  const cum: number[] = [];
  let total = 0;
  for (const st of steps) {
    total += st.cost;
    cum.push(total);
  }

  const compose = (): void => {
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, t.canvas.width, t.canvas.height);
    ctx.drawImage(ink, 0, 0);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(mask, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  };

  const placePen = (x: number, y: number, now: number): void => {
    const ratio = t.canvas.clientWidth / file.w;
    const jx = Math.sin(now / 53) * 0.7;
    const jy = Math.cos(now / 61) * 0.7;
    t.pen.style.setProperty('--x', `${x * ratio + jx}px`);
    t.pen.style.setProperty('--y', `${y * ratio + jy}px`);
  };

  gsap.set(t.pen, { opacity: 0 });
  gsap.to(t.pen, { opacity: 1, duration: 0.5 });

  await new Promise<void>((resolve) => {
    const start = performance.now();
    let idx = 0;
    const frame = (now: number): void => {
      const prog = easeInOut((now - start) / (seconds * 1000));
      const target = prog * total;
      let drew = false;
      while (idx < steps.length && (cum[idx] ?? Infinity) <= target) {
        const st = steps[idx];
        if (st && !st.hop) {
          mctx.beginPath();
          mctx.moveTo(st.x0 * k, st.y0 * k);
          mctx.lineTo(st.x1 * k, st.y1 * k);
          mctx.stroke();
          drew = true;
        }
        if (st) placePen(st.x1, st.y1, now);
        idx++;
      }
      const cur = steps[idx];
      if (cur) {
        const before = idx > 0 ? (cum[idx - 1] ?? 0) : 0;
        const f = Math.min(1, Math.max(0, (target - before) / (cur.cost || 1)));
        const x = cur.x0 + (cur.x1 - cur.x0) * f;
        const y = cur.y0 + (cur.y1 - cur.y0) * f;
        if (!cur.hop) {
          mctx.beginPath();
          mctx.moveTo(cur.x0 * k, cur.y0 * k);
          mctx.lineTo(x * k, y * k);
          mctx.stroke();
          drew = true;
        }
        placePen(x, y, now);
      }
      if (drew) compose();
      if (now - start < seconds * 1000 && idx < steps.length) requestAnimationFrame(frame);
      else resolve();
    };
    requestAnimationFrame(frame);
  });

  // the pen lifts away, and the finished drawing develops: every fine line and the yellow
  gsap.to(t.pen, { opacity: 0, duration: 0.9, ease: 'power2.in' });
  if (t.pen.firstElementChild) gsap.to(t.pen.firstElementChild, { x: 40, y: 30, duration: 0.9, ease: 'power2.in' });
  await gsap.to(t.final, { opacity: 1, duration: 1.6, ease: 'power1.inOut' });
  gsap.to(t.canvas, { opacity: 0, duration: 0.4 });
}
