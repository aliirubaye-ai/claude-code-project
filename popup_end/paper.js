// Paper primitives: grain, seeded noise, cut-paper pen (cream die-cut border + soft drop shadows)
export const CREAM = '#fbf4e4';
export const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
export const rp = (t, a, b) => sm((t - a) / (b - a));
export function mkc(w, h) { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; }
export function shade(hex, k) { // k<0 darker, >0 lighter
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = n >> 8 & 255, b = n & 255; const f = k < 0 ? 0 : 255, a = Math.abs(k);
  r = Math.round(r + (f - r) * a); g = Math.round(g + (f - g) * a); b = Math.round(b + (f - b) * a); return `rgb(${r},${g},${b})`;
}
let _grain;
export function grain() { // tileable fibre / speck texture with alpha
  if (_grain) return _grain; const c = mkc(512, 512), g = c.getContext('2d'); const im = g.createImageData(512, 512);
  for (let i = 0; i < 512 * 512; i++) { const v = hash(i * 0.731) - 0.5; const d = v < 0; im.data[i * 4] = d ? 60 : 255; im.data[i * 4 + 1] = d ? 40 : 250; im.data[i * 4 + 2] = d ? 20 : 235; im.data[i * 4 + 3] = Math.abs(v) * 44; }
  g.putImageData(im, 0, 0); g.lineCap = 'round';
  for (let i = 0; i < 260; i++) { const x = hash(i) * 512, y = hash(i + 900) * 512, a = hash(i + 50) * 6.28, l = 5 + hash(i + 7) * 16; g.strokeStyle = i % 2 ? 'rgba(90,60,30,.09)' : 'rgba(255,255,245,.09)'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + .7) * l * 1.4, y + Math.sin(a + .7) * l * 1.4); g.stroke(); }
  return _grain = c;
}
export function applyGrain(g, w, h, a = 1, s = 1) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = a; const p = g.createPattern(grain(), 'repeat'); g.fillStyle = p; g.scale(s, s); g.fillRect(0, 0, w / s, h / s); g.restore(); }
const pats = {};
export function pattern(g, kind, col = 'rgba(255,255,255,.5)') {
  const k = kind + col; if (!pats[k]) {
    const c = mkc(48, 48), q = c.getContext('2d'); q.fillStyle = q.strokeStyle = col;
    if (kind === 'dots') for (const [x, y] of [[12, 12], [36, 36]]) { q.beginPath(); q.arc(x, y, 3.2, 0, 7); q.fill(); }
    if (kind === 'flower') for (const [x, y] of [[12, 12], [36, 36]]) for (let i = 0; i < 5; i++) { q.beginPath(); q.arc(x + Math.cos(i * 1.257) * 3.4, y + Math.sin(i * 1.257) * 3.4, 2.1, 0, 7); q.fill(); }
    if (kind === 'stripe') for (let i = 0; i < 6; i++) q.fillRect(i * 8, 0, 1.6, 48);
    if (kind === 'twill') { q.lineWidth = 1.4; for (let i = -6; i < 12; i++) { q.beginPath(); q.moveTo(i * 8, 0); q.lineTo(i * 8 + 48, 48); q.stroke(); } }
    if (kind === 'knit') { q.lineWidth = 1.3; for (let y = 0; y < 48; y += 8) for (let x = 0; x < 48; x += 8) { q.beginPath(); q.moveTo(x, y); q.lineTo(x + 4, y + 5); q.lineTo(x + 8, y); q.stroke(); } }
    pats[k] = c;
  } return g.createPattern(pats[k], 'repeat');
}
// Pen: draw(pen) is executed twice, first to lay down the cream die-cut border, then for real
export class Pen {
  constructor(g, b = 9) { this.g = g; this.b = b; this.border = false; this.px = 1; this.u = 1; }
  shape(p, fill, o = {}) {
    const g = this.g; if (typeof p === 'string') p = new Path2D(p);
    if (this.border) { if (o.nob) return; g.fillStyle = g.strokeStyle = CREAM; g.lineWidth = this.b * 2; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(p); g.fill(p); return; }
    g.save(); if (!o.flat) { g.shadowColor = `rgba(30,14,4,${o.sh ?? .42})`; g.shadowBlur = (o.blur ?? 11) * this.px; g.shadowOffsetX = 2.5 * this.px; g.shadowOffsetY = (o.dy ?? 5) * this.px; }
    g.fillStyle = fill; g.fill(p, o.rule || 'nonzero'); g.restore();
    if (o.pat) { g.save(); { const pt = pattern(g, o.pat, o.patCol); if (this.u !== 1 || o.ps) pt.setTransform(new DOMMatrix().scale(this.u * (o.ps || 1))); g.fillStyle = pt; } g.fill(p, o.rule || 'nonzero'); g.restore(); }
    if (!o.flat && !o.noedge) { g.save(); g.clip(p, o.rule || 'nonzero'); g.strokeStyle = 'rgba(255,248,230,.30)'; g.lineWidth = 3 * this.u; g.translate(this.u, 1.4 * this.u); g.stroke(p); g.restore(); }
  }
  limb(pts, w, fill, o = {}) { // thick rounded polyline (sleeve, leg)
    const g = this.g; const go = () => { g.beginPath(); g.moveTo(...pts[0]); if (pts.length === 3) { const [a, b, c] = pts, k = .72; g.lineTo(lerp(a[0], b[0], k), lerp(a[1], b[1], k)); g.quadraticCurveTo(b[0], b[1], lerp(c[0], b[0], k), lerp(c[1], b[1], k)); g.lineTo(...c); } else for (const q of pts.slice(1)) g.lineTo(...q); g.stroke(); };
    g.save(); g.lineCap = o.cap || 'round'; g.lineJoin = 'round';
    if (this.border) { g.strokeStyle = CREAM; g.lineWidth = w + this.b * 2; go(); }
    else { g.shadowColor = 'rgba(30,14,4,.42)'; g.shadowBlur = 11 * this.px; g.shadowOffsetX = 2.5 * this.px; g.shadowOffsetY = 5 * this.px; g.strokeStyle = fill; g.lineWidth = w; go(); g.shadowColor = 'transparent';
      if (o.pat) { g.strokeStyle = pattern(g, o.pat, o.patCol); go(); }
      g.strokeStyle = 'rgba(255,248,230,.05)'; g.lineWidth = w * .4; g.translate(-w * .16, -w * .1); go(); }
    g.restore();
  }
  ink(fn) { if (!this.border) { this.g.save(); this.g.lineCap = 'round'; this.g.lineJoin = 'round'; fn(this.g); this.g.restore(); } }
  run(draw) { this.border = true; draw(this); this.border = false; draw(this); }
}
export const ell = (x, y, rx, ry, r = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, r, 0, 7); return p; };
export const rrect = (x, y, w, h, r = 8) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; };
