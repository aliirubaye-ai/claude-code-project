// 2D overlay drawn over the 3D frame: architectural sketch line, years, flashes, fades
import * as THREE from 'three';
const sm = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const rp = (t, a, b) => sm((t - a) / (b - a));
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const INK = '255,248,236', LEAD = '46,40,36';

// desk geometry (matches sets.js desk(): w 1.02, d 0.7 at z 0.5, top 0.7525)
const DY = 0.7525, DZ = 0.5, HW = 0.51, HD = 0.35;
function deskLines(cx) {
  const A = [cx - HW, DY, DZ - HD], B = [cx + HW, DY, DZ - HD], Cc = [cx + HW, DY, DZ + HD], D = [cx - HW, DY, DZ + HD];
  return [[D, Cc], [Cc, B], [B, A], [A, D], [[cx - HW + 0.05, DY, DZ + HD - 0.04], [cx - HW + 0.05, 0, DZ + HD - 0.04]], [[cx + HW - 0.05, DY, DZ + HD - 0.04], [cx + HW - 0.05, 0, DZ + HD - 0.04]]];
}
function arcLine() { // gentle 3D arc joining the two desks
  const pts = [], a = new THREE.Vector3(-0.52, DY + 0.02, 0.62), b = new THREE.Vector3(0.52, DY + 0.02, 0.62), c = new THREE.Vector3(0, DY + 0.34, 0.62);
  for (let i = 0; i <= 40; i++) { const u = i / 40; pts.push([(1 - u) ** 2 * a.x + 2 * u * (1 - u) * c.x + u * u * b.x, (1 - u) ** 2 * a.y + 2 * u * (1 - u) * c.y + u * u * b.y, a.z]); }
  return pts;
}
// floor plan in a 10 x 6 grid (y down)
const PLAN = [
  [[4.4, 6], [0, 6], [0, 0], [10, 0], [10, 6], [5.6, 6]],
  [[4, 0], [4, 3.3]], [[4, 4.5], [4, 6]],
  [[6.6, 0], [6.6, 2.4], [10, 2.4]],
  [[6.6, 3.6], [6.6, 6]],
  [[1.2, -0.22], [2.8, -0.22]], [[7.2, -0.22], [9.2, -0.22]], [[10.22, 3.4], [10.22, 5.2]],
  [[4.4, 6], [4.4, 4.8]],
];
function planArc() { const pts = []; for (let i = 0; i <= 16; i++) { const a = -Math.PI / 2 + i / 16 * Math.PI / 2; pts.push([4.4 + Math.cos(a) * 1.2, 6 + Math.sin(a) * 1.2]); } return pts; }

function polyLen(p) { let L = 0; for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return L; }
// draw polylines (screen px) progressively; hand-drawn wobble + overshoot
function sketch(g, polys, prog, alpha, width, seed = 1, overshoot = 0.05, ink = LEAD) {
  if (alpha <= 0 || prog <= 0) return;
  const tot = polys.reduce((s, p) => s + polyLen(p), 0); let left = prog * tot;
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.shadowColor = ink === LEAD ? 'rgba(255,250,240,0.9)' : 'rgba(255,236,200,0.55)'; g.shadowBlur = width * 2;
  polys.forEach((p, k) => {
    if (left <= 0) return; const L = polyLen(p); const f = Math.min(1, left / L); left -= L;
    for (let pass = 0; pass < 2; pass++) {
      g.strokeStyle = `rgba(${ink},${alpha * (pass ? 0.35 : 0.9)})`; g.lineWidth = width * (pass ? 0.7 : 1);
      g.beginPath(); let acc = 0, first = true;
      const jx = (hash(seed * 31 + k * 7 + pass) - 0.5) * width * 1.2 * pass, jy = (hash(seed * 17 + k * 3 + pass) - 0.5) * width * 1.2 * pass;
      for (let i = 1; i < p.length; i++) {
        let [x0, y0] = p[i - 1], [x1, y1] = p[i]; const sl = Math.hypot(x1 - x0, y1 - y0);
        if (p.length === 2 && overshoot) { const dx = (x1 - x0) * overshoot, dy = (y1 - y0) * overshoot; x0 -= dx; y0 -= dy; x1 += dx; y1 += dy; }
        const segF = Math.min(1, Math.max(0, (f * L - acc) / sl)); if (segF <= 0) break;
        const n = Math.max(2, Math.ceil(sl * segF / 6));
        for (let j = 0; j <= n; j++) {
          const u = j / n * segF, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u;
          const wob = Math.sin(u * 9 + k * 2 + i) * width * 0.25 + Math.sin(u * 23 + k) * width * 0.12;
          const nx = -(y1 - y0) / sl, ny = (x1 - x0) / sl;
          if (first) { g.moveTo(x + nx * wob + jx, y + ny * wob + jy); first = false; } else g.lineTo(x + nx * wob + jx, y + ny * wob + jy);
        }
        acc += sl;
      }
      g.stroke();
    }
  });
  g.restore();
}
function text(g, s, x, y, size, alpha, o = {}) {
  if (alpha <= 0) return;
  g.save(); g.font = `${o.weight || 700} ${size}px ${o.font || 'Cairo'}`; g.textAlign = o.align || 'center'; g.textBaseline = 'middle'; g.direction = o.dir || 'ltr';
  if (o.spacing) g.letterSpacing = o.spacing + 'px';
  g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = size * 0.25; g.fillStyle = `rgba(${INK},${alpha})`; g.fillText(s, x, y); g.restore();
}

export function drawOverlay(g, s) {
  const { G, id, t, camera, W, H } = s; const k = W / 720;
  g.clearRect(0, 0, W, H);
  const P = ([x, y, z]) => { const v = new THREE.Vector3(x, y, z).project(camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
  const proj = lines => lines.map(l => l.map(P));
  // --- sketch: outline the two desks at the start
  if (id === '01A') {
    const a = 1 - rp(t, 4.6, 5.8);
    sketch(g, proj([...deskLines(-0.52), ...deskLines(0.52)]), rp(t, 0.35, 2.7), a, 3.0 * k, 1);
  }
  // --- same frame returns: redraw outlines, then a thin line joining them
  if (id === '10') {
    sketch(g, proj([...deskLines(-0.52), ...deskLines(0.52)]), rp(t, 0.3, 2.3), 0.9, 3.0 * k, 1);
    const arc = proj([arcLine()]); sketch(g, arc, rp(t, 2.8, 4.3), 1, 2.0 * k, 5, 0);
    const e = rp(t, 4.2, 4.5); if (e > 0) [arc[0][0], arc[0][arc[0].length - 1]].forEach(([x, y]) => { g.fillStyle = `rgba(${LEAD},${0.95 * e})`; g.beginPath(); g.arc(x, y, 3.2 * k, 0, 7); g.fill(); });
  }
  // --- the line becomes a house plan: "بس هالمرة بنفس البيت"
  if (id === '11') {
    const a = 1 - rp(G, 103.7, 104.6);
    const ox = W * 0.2, oy = H * 0.07, sc = W * 0.6 / 10;
    const toS = p => p.map(([x, y]) => [ox + x * sc, oy + y * sc]);
    sketch(g, [...PLAN.map(toS), toS(planArc())], rp(G, 100.5, 102.6), a, 2.6 * k, 9, 0.04, INK);
    // two dots in the plan: them, in the same house
    const d = rp(G, 102.4, 102.8) * a; if (d > 0) [[2.3, 3.4], [2.9, 3.4]].forEach(([x, y]) => { g.fillStyle = `rgba(${INK},${0.95 * d})`; g.beginPath(); g.arc(ox + x * sc, oy + y * sc, 4 * k, 0, 7); g.fill(); });
  }
  // --- years
  if (id === '02B') {
    const out = 1 - rp(t, 3.05, 3.45), y = H * 0.845;
    text(g, '2024', W * 0.78, y, 44 * k, rp(t, 0.25, 0.7) * out);
    const ar = rp(t, 0.75, 1.45); const x0 = W * 0.65, x1 = W * 0.47;
    sketch(g, [[[x0, y], [x0 + (x1 - x0) * 1, y]]], ar, out, 2.6 * k, 3, 0, INK);
    if (ar >= 1) sketch(g, [[[x1 + 14 * k, y - 10 * k], [x1, y], [x1 + 14 * k, y + 10 * k]]], 1, out, 2.6 * k, 4, 0, INK);
    text(g, 'بداية 2025', W * 0.27, y, 40 * k, rp(t, 1.35, 1.85) * out, { dir: 'rtl' });
  }
  if (id === '09A' || id === 'K1') {
    const a = id === 'K1' ? rp(t, 0.4, 1.0) * (1 - rp(t, 3.0, 3.5)) : rp(t, 0.6, 1.3) * (1 - rp(t, 3.9, 4.4)), y = H * 0.86;
    text(g, '2006', W / 2, y, 58 * k, a, { weight: 400, spacing: 10 * k });
    sketch(g, [[[W * 0.38, y + 38 * k], [W * 0.62, y + 38 * k]]], rp(t, 1.0, 1.7), a, 2.2 * k, 6, 0, INK);
  }
  // --- flashes / memory dissolves / fades
  let white = 0, black = 0;
  if (id === '06Af' || id === '06Bf') white = 0.6 * (1 - rp(t, 0, 0.14));
  if (id === '07D') white = 0.55 * rp(t, 1.25, 1.7);
  if (id === '08A') white = 0.55 * (1 - rp(t, 0, 0.55));
  if (id === '09Bo' || id === 'K3') white = 0.35 * (1 - rp(t, 0, 0.3));
  if (G < 0.6) black = 1 - rp(G, 0, 0.6);
  if (white > 0) { g.fillStyle = `rgba(255,246,230,${white})`; g.fillRect(0, 0, W, H); }
  if (black > 0) { g.fillStyle = `rgba(0,0,0,${black})`; g.fillRect(0, 0, W, H); }
}
