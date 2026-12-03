/**
 * Turns a scanned ink sketch into pen strokes, so the site can redraw it live.
 *
 *   node scripts/trace-sketch.mjs public/art/ganesha.jpg public/art/ganesha-strokes.json
 *
 * Steps: find the ink against the local paper tone, thin it to a one pixel centre
 * line (Zhang-Suen), trace the line into polylines, simplify them, then order them
 * the way a hand would draw: start at the top, always pick up the nearest next stroke.
 */
import fs from 'node:fs';
import jpeg from 'jpeg-js';

const [, , src, out] = process.argv;
if (!src || !out) {
  console.error('usage: node scripts/trace-sketch.mjs <input.jpg> <output.json>');
  process.exit(1);
}

const { width: W, height: H, data } = jpeg.decode(fs.readFileSync(src), { useTArray: true });
const N = W * H;

// luminance
const L = new Float32Array(N);
for (let i = 0; i < N; i++) L[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];

// local paper tone, by box blur on an integral image
function boxBlur(a, r) {
  const S = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) {
    let row = 0;
    for (let x = 0; x < W; x++) {
      row += a[y * W + x];
      S[(y + 1) * (W + 1) + x + 1] = S[y * (W + 1) + x + 1] + row;
    }
  }
  const o = new Float32Array(N);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(W, x + r + 1);
      const y0 = Math.max(0, y - r), y1 = Math.min(H, y + r + 1);
      const sum = S[y1 * (W + 1) + x1] - S[y0 * (W + 1) + x1] - S[y1 * (W + 1) + x0] + S[y0 * (W + 1) + x0];
      o[y * W + x] = sum / ((x1 - x0) * (y1 - y0));
    }
  }
  return o;
}
// Ink is neutral grey, clearly darker than the paper overall AND than its own surroundings.
const sorted = Float32Array.from(L).sort();
const paper = sorted[Math.floor(N * 0.9)];
const local = boxBlur(L, 9);
const cut = Number(process.env.INK_CUT ?? 34);
const MARGIN = 6;
let ink = new Uint8Array(N);
for (let y = MARGIN; y < H - MARGIN; y++) {
  for (let x = MARGIN; x < W - MARGIN; x++) {
    const i = y * W + x;
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    if (chroma >= 38) continue; // the yellow wash is not pen ink
    const dark = L[i] < paper - cut && L[i] < local[i] - 10;
    if (dark || L[i] < 85) ink[i] = 1;
  }
}

// drop specks
{
  const seen = new Uint8Array(N);
  const stack = [];
  for (let i = 0; i < N; i++) {
    if (!ink[i] || seen[i]) continue;
    const comp = [];
    stack.push(i);
    seen[i] = 1;
    while (stack.length) {
      const p = stack.pop();
      comp.push(p);
      const x = p % W, y = (p / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const q = ny * W + nx;
        if (ink[q] && !seen[q]) { seen[q] = 1; stack.push(q); }
      }
    }
    if (comp.length < 8) for (const p of comp) ink[p] = 0;
  }
}

// Zhang-Suen thinning
function thin(img) {
  let changed = true;
  const del = [];
  while (changed) {
    changed = false;
    for (let step = 0; step < 2; step++) {
      del.length = 0;
      for (let y = 1; y < H - 1; y++) {
        for (let x = 1; x < W - 1; x++) {
          const i = y * W + x;
          if (!img[i]) continue;
          const p2 = img[i - W], p3 = img[i - W + 1], p4 = img[i + 1], p5 = img[i + W + 1];
          const p6 = img[i + W], p7 = img[i + W - 1], p8 = img[i - 1], p9 = img[i - W - 1];
          const B = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
          if (B < 2 || B > 6) continue;
          const A = (!p2 && p3) + (!p3 && p4) + (!p4 && p5) + (!p5 && p6) + (!p6 && p7) + (!p7 && p8) + (!p8 && p9) + (!p9 && p2);
          if (A !== 1) continue;
          if (step === 0) { if (p2 * p4 * p6 || p4 * p6 * p8) continue; }
          else if (p2 * p4 * p8 || p2 * p6 * p8) continue;
          del.push(i);
        }
      }
      if (del.length) { changed = true; for (const i of del) img[i] = 0; }
    }
  }
}
thin(ink);

// trace the skeleton into polylines
const OFF = [[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]];
const nbrs = (i) => {
  const x = i % W, y = (i / W) | 0, r = [];
  for (const [dx, dy] of OFF) {
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < W && ny < H && ink[ny * W + nx]) r.push(ny * W + nx);
  }
  return r;
};
const deg = new Uint8Array(N);
for (let i = 0; i < N; i++) if (ink[i]) deg[i] = nbrs(i).length;
const visited = new Uint8Array(N);
const raw = [];
function walk(pts, prev) {
  let cur = pts[pts.length - 1], p = prev;
  for (;;) {
    const next = nbrs(cur).find((n) => n !== p && !visited[n] && !pts.includes(n) || (deg[n] >= 3 && n !== p && n !== cur && !pts.includes(n)));
    if (next === undefined) break;
    pts.push(next);
    if (deg[next] >= 3) break;
    visited[next] = 1;
    p = cur;
    cur = next;
  }
  return pts;
}
for (let i = 0; i < N; i++) if (ink[i] && deg[i] === 1 && !visited[i]) { visited[i] = 1; raw.push(walk([i], -1)); }
for (let i = 0; i < N; i++) {
  if (!ink[i] || deg[i] < 3) continue;
  for (const n of nbrs(i)) if (!visited[n] && deg[n] <= 2) { visited[n] = 1; raw.push(walk([i, n], i)); }
}
for (let i = 0; i < N; i++) if (ink[i] && !visited[i]) { visited[i] = 1; raw.push(walk([i], -1)); }

// Douglas-Peucker
function rdp(pts, eps) {
  if (pts.length < 3) return pts;
  const [ax, ay] = pts[0], [bx, by] = pts[pts.length - 1];
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
  let max = 0, at = 0;
  for (let k = 1; k < pts.length - 1; k++) {
    const d = Math.abs(dy * pts[k][0] - dx * pts[k][1] + bx * ay - by * ax) / len;
    if (d > max) { max = d; at = k; }
  }
  if (max <= eps) return [pts[0], pts[pts.length - 1]];
  return [...rdp(pts.slice(0, at + 1), eps).slice(0, -1), ...rdp(pts.slice(at), eps)];
}
const pathLen = (p) => p.reduce((s, q, k) => (k ? s + Math.hypot(q[0] - p[k - 1][0], q[1] - p[k - 1][1]) : 0), 0);
let strokes = raw
  .map((idxs) => rdp(idxs.map((i) => [i % W, (i / W) | 0]), 0.9))
  .filter((p) => p.length > 1 && pathLen(p) >= 5);

// draw order: begin near the top centre, then always the nearest loose end
const used = new Array(strokes.length).fill(false);
let pen = [W * 0.5, 0];
const ordered = [];
for (let n = 0; n < strokes.length; n++) {
  let best = -1, bd = Infinity, rev = false;
  for (let k = 0; k < strokes.length; k++) {
    if (used[k]) continue;
    const s = strokes[k];
    const d0 = Math.hypot(s[0][0] - pen[0], s[0][1] - pen[1]);
    const d1 = Math.hypot(s[s.length - 1][0] - pen[0], s[s.length - 1][1] - pen[1]);
    if (d0 < bd) { bd = d0; best = k; rev = false; }
    if (d1 < bd) { bd = d1; best = k; rev = true; }
  }
  used[best] = true;
  const s = rev ? [...strokes[best]].reverse() : strokes[best];
  ordered.push(s);
  pen = s[s.length - 1];
}

const round = (v) => Math.round(v * 10) / 10;
const json = { w: W, h: H, strokes: ordered.map((s) => s.flatMap(([x, y]) => [round(x), round(y)])) };
fs.writeFileSync(out, JSON.stringify(json));
const pts = ordered.reduce((a, s) => a + s.length, 0);
const total = ordered.reduce((a, s) => a + pathLen(s), 0);
console.log(`${W}x${H}  strokes: ${ordered.length}  points: ${pts}  total length: ${Math.round(total)}px  file: ${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
