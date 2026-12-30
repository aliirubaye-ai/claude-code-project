// Cut-paper puppets. Units: neck base = (0,0), y down. Head centre (0,-118). Shoulders (+-118,48). Hips y=400. Feet y=780.
import { Pen, ell, rrect, shade, lerp, clamp, applyGrain, hash, mkc } from './paper.js';
const lg = (g, y0, y1, a, b) => { const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, a); q.addColorStop(1, b); return q; };
const K = {
  ali: { skin: '#b57a50', hair: '#1d1613', beard: '#1b1411', glasses: '#241a14', brow: 11, sex: 'm', lip: '#b06a5c' },
  mar: { skin: '#f0c6a6', hair: '#2c1b14', brow: 8.5, sex: 'f', lashes: 1, blush: .5, lip: '#d2655c' },
  mom: { skin: '#d6a37f', hair: '#2c1b14', brow: 7.5, sex: 'f', lashes: .6, blush: .3, lip: '#b9665a', wrinkle: 1 },
  dad: { skin: '#bd7f52', hair: '#40362f', mus: '#5a514a', mus2: '#2f2824', goatee: '#a39b90', bald: 1, brow: 13, browCol: '#33271f', old: 1, sex: 'm', lip: '#a5665a', wrinkle: 1 },
  ydad: { skin: '#b8794f', hair: '#1f1713', recede: 1, mus: '#1f1713', brow: 10, sex: 'm', lip: '#a5665a' },
  yfal: { skin: '#dba783', hair: '#33221a', mus: '#33221a', brow: 9, sex: 'm', lip: '#b56f60' },
  kali: { skin: '#bb8056', hair: '#1d1613', brow: 7, sex: 'm', kid: 1, lip: '#b5665a', blush: .25 },
  kmar: { skin: '#f0c6a6', hair: '#3a2318', brow: 6, sex: 'f', kid: 1, lashes: .7, blush: .6, lip: '#d2655c' },
};
const FIT = {
  grey: { inner: '#c3c1bb', type: 'zip', leg: '#33353d', pat: 'knit', patCol: 'rgba(90,85,80,.13)' },
  orange: { inner: '#c5793a', type: 'shirt', leg: '#33353d', pat: 'twill', patCol: 'rgba(90,40,5,.14)' },
  blazer: { inner: '#f1ece2', jacket: '#2b2b32', type: 'blazer', leg: '#2b2b32', pat: 'twill', patCol: 'rgba(255,255,255,.045)' },
  selfie: { inner: '#c9c8c4', jacket: '#26262b', type: 'coat', leg: '#33353d', pat: 'knit', patCol: 'rgba(90,85,80,.13)' },
  home: { inner: '#7e93a0', type: 'zip', leg: '#4a4541', pat: 'knit', patCol: 'rgba(255,255,255,.12)' },
  mblack: { inner: '#2a2a30', type: 'abaya', scarf: '#232328', pearls: 1, leg: '#2a2a30' },
  mbeige: { inner: '#3d4350', type: 'abaya', scarf: '#d3b498', leg: '#33333a' },
  mrose: { inner: '#dba4b4', type: 'abaya', scarf: '#cf93a4', leg: '#c58b9c' },
  groom: { inner: '#1a1a1e', jacket: '#26262c', type: 'blazer', leg: '#222228', pat: 'twill', patCol: 'rgba(255,255,255,.045)' },
  bride: { inner: '#fffdf8', type: 'abaya', scarf: '#fffdf7', leg: '#fffdf8', pat: 'flower', patCol: 'rgba(205,190,165,.35)', gown: 1 },
  mom: { inner: '#5a4356', type: 'abaya', scarf: '#33323b', leg: '#5a4356', pat: 'flower', patCol: 'rgba(240,200,190,.22)' },
  dad: { inner: '#f6f2e8', jacket: '#33302f', tie: '#1f6f86', type: 'blazer', leg: '#33302f', pat: 'twill', patCol: 'rgba(255,230,200,.08)' },
  ydad: { inner: '#a9c3cc', jacket: '#f3efe6', tie: '#1f6f86', type: 'blazer', leg: '#3f3a38' },
  yfal: { inner: '#eee4d0', type: 'shirt', leg: '#4c4b52', pat: 'stripe', patCol: 'rgba(140,110,80,.16)' },
  kali: { inner: '#4f7fa3', type: 'shirt', leg: '#6a5644', pat: 'stripe', patCol: 'rgba(255,255,255,.3)' },
  kmar: { inner: '#c23b3c', type: 'dress', leg: '#f0c6a6', pat: 'flower', patCol: 'rgba(255,240,225,.75)' },
};
function ik(s, h, l1, l2, bend) { // 2-bone elbow
  let dx = h[0] - s[0], dy = h[1] - s[1], d = Math.hypot(dx, dy); const m = l1 + l2 - 2; if (d > m) { h = [s[0] + dx / d * m, s[1] + dy / d * m]; dx = h[0] - s[0]; dy = h[1] - s[1]; d = m; } d = Math.max(d, Math.abs(l1 - l2) + 4);
  const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), b = Math.atan2(dy, dx) + a * bend; return [s, [s[0] + Math.cos(b) * l1, s[1] + Math.sin(b) * l1], h];
}
export class Puppet {
  // canvas covers x in [-hw,hw], y in [-top, bot] (puppet units) at `res` px per unit
  constructor(kind, fit, o = {}) { this.k = K[kind]; this.f = FIT[fit || kind]; this.kind = kind; this.hw = o.hw || 330; this.top = o.top || 330; this.bot = o.bot || 800; this.res = o.res || 1.25; this.standing = o.standing ?? true;
    this.c = mkc(this.hw * 2 * this.res, (this.top + this.bot) * this.res); this.g = this.c.getContext('2d'); }
  draw(p = {}) {
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.c.width, this.c.height); g.setTransform(this.res, 0, 0, this.res, this.hw * this.res, this.top * this.res);
    const pen = new Pen(g, 8); pen.px = this.res; pen.run(q => this.parts(q, p)); applyGrain(g, this.c.width, this.c.height, .9, 1.2); return this.c;
  }
  parts(q, p) {
    const { k, f } = this, g = q.g, br = p.breath || 0; const kid = k.kid; const S = kid ? .66 : 1;
    g.save(); if (kid) { g.translate(0, 800 * (1 - S) - 20 * (1 - S)); g.scale(S, S); }
    const hipY = kid ? 340 : 400, foot = 780; if (p.sit) { } 
    // ---- legs
    if (this.standing) {
      if (f.type === 'dress') { q.limb([[-34, hipY + 60], [-36, foot - 20]], 34, f.leg); q.limb([[34, hipY + 60], [36, foot - 20]], 34, f.leg); q.shape(rrect(-62, foot - 30, 46, 28, 12), '#7c2324'); q.shape(rrect(16, foot - 30, 46, 28, 12), '#7c2324'); }
      else if (f.type === 'abaya') { if (f.gown) q.shape(`M-100,${hipY - 60} C-150,${hipY + 120} -230,${foot - 90} -262,${foot - 6} C-90,${foot + 18} 90,${foot + 18} 262,${foot - 6} C230,${foot - 90} 150,${hipY + 120} 100,${hipY - 60}Z`, lg(g, hipY, foot, '#fffdf8', '#e2d9c8'), { pat: f.pat, patCol: f.patCol }); q.shape(`M-110,${hipY - 40} C-130,${hipY + 150} -160,${foot - 60} -168,${foot - 14} C-60,${foot + 10} 60,${foot + 10} 168,${foot - 14} C160,${foot - 60} 130,${hipY + 150} 110,${hipY - 40}Z`, lg(g, hipY, foot, f.inner, shade(f.inner, -.22)), { pat: f.pat, patCol: f.patCol }); q.ink(c => { c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 3; for (const x of [-60, 5, 66]) { c.beginPath(); c.moveTo(x * .6, hipY + 20); c.quadraticCurveTo(x * .8, hipY + 200, x * 1.25, foot - 20); c.stroke(); } }); }
      else { for (const s of [-1, 1]) { q.limb([[s * 48, hipY - 30], [s * 54, foot - 30]], 82, f.leg, { cap: 'butt' }); q.shape(`M${s * 54 - 44},${foot} C${s * 54 - 46},${foot - 42} ${s * 54 + 44},${foot - 42} ${s * 54 + 46},${foot} Z`, '#3a2a20'); } }
    }
    g.save(); g.translate(p.sway || 0, 0); g.rotate(p.lean || 0);
    const SH = 46 - br * 3; const sleeve = f.jacket || f.inner; const aw = kid ? 56 : 62;
    const arm = (s, a) => { if (!a) a = { x: s * (kid ? 128 : 168), y: kid ? 320 : 372 }; const L = kid ? 148 : 172; const pts = ik([s * (kid ? 88 : 112), SH + 26], [a.x, a.y], L, L * .94, a.bend ?? (a.y < 215 && a.x * s > 60 ? s : -s)); const [, e, h] = pts; const an = Math.atan2(h[1] - e[1], h[0] - e[0]); const tip = [h[0] - Math.cos(an) * 26, h[1] - Math.sin(an) * 26];
      const hand = () => { g.save(); g.translate(h[0], h[1]); g.rotate(an + (a.rot || 0)); const m = s; // hand points along +x
        const sk = k.skin; const sc = f.type === 'abaya' || kid ? .86 : 1; g.scale(sc, sc);
        if (a.hand === 'point') { q.limb([[6, 6 * m], [52, 4 * m]], 15, sk); q.shape(ell(4, 4, 27, 24), sk); q.limb([[0, -14 * m], [20, -26 * m]], 15, sk); }
        else if (a.hand === 'open') { for (const [an2, l] of [[-.42, 40], [-.14, 48], [.14, 47], [.42, 38]]) q.limb([[10, an2 * 40], [Math.cos(an2) * l, Math.sin(an2) * l]], 14, sk); q.shape(ell(2, 0, 27, 25), sk); q.limb([[-4, -14 * m], [14, -36 * m]], 15, sk); }
        else if (a.hand === 'grip') { q.shape(ell(8, 0, 28, 25), sk); q.ink(c => { c.strokeStyle = shade(sk, -.28); c.lineWidth = 3; for (const y of [-9, 1, 11]) { c.beginPath(); c.moveTo(16, y); c.lineTo(32, y); c.stroke(); } }); }
        else { q.shape(ell(12, 2 * m, 34, 21), sk); q.limb([[0, -12 * m], [24, -21 * m]], 14, sk); q.ink(c => { c.strokeStyle = shade(sk, -.22); c.lineWidth = 2.5; for (const y of [-5, 4]) { c.beginPath(); c.moveTo(26, y); c.lineTo(42, y); c.stroke(); } }); }
        if (a.ring) q.ink(c => { c.strokeStyle = '#d9a520'; c.lineWidth = 6; c.beginPath(); c.moveTo(18, -9); c.lineTo(18, 9); c.stroke(); });
        g.restore(); };
      if (a.item) a.item(q, h, an);
      if (!a.over) hand();
      q.limb([pts[0], e, tip], aw, sleeve, { pat: f.pat && !(f.type === 'coat') ? f.pat : null, patCol: f.patCol });
      if (f.type !== 'abaya') q.ink(c => { c.translate(tip[0], tip[1]); c.rotate(an); c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = 4; c.beginPath(); c.moveTo(10, -aw / 2 + 3); c.lineTo(10, aw / 2 - 3); c.stroke(); });
      if (a.over) hand(); };
    const back = [], front = []; for (const [s, a] of [[-1, p.armL], [1, p.armR]]) (a && a.back ? back : front).push([s, a]);
    back.forEach(x => arm(...x));
    // ---- neck + torso
    if (k.sex === 'm' || kid) q.shape(`M-36,-40 L36,-40 L44,40 L-44,40Z`, shade(k.skin, -.14), { nob: 0 });
    if (p.back && kid) { }
    const w = kid ? 96 : 134, hip = f.type === 'dress' ? 150 : f.type === 'abaya' ? 126 : 112;
    const by = f.type === 'dress' ? hipY + 150 : hipY;
    const torso = `M-52,${SH - 42} C-${w * .72},${SH - 30} -${w},${SH - 8} -${w},${SH + 40} C-${w * .96},${SH + 160} -${hip * .9},${by - 120} -${hip},${by} C-40,${by + 14} 40,${by + 14} ${hip},${by} C${hip * .9},${by - 120} ${w * .96},${SH + 160} ${w},${SH + 40} C${w},${SH - 8} ${w * .72},${SH - 30} 52,${SH - 42} C30,${SH - 18} -30,${SH - 18} -52,${SH - 42}Z`;
    q.shape(torso, lg(g, 0, by, shade(f.inner, .05), shade(f.inner, -.16)), { pat: f.pat, patCol: f.patCol });
    if (f.type === 'zip' || f.type === 'coat') { q.shape(`M-54,${SH - 46} C-60,${SH - 70} -40,${SH - 78} 0,${SH - 76} C40,${SH - 78} 60,${SH - 70} 54,${SH - 46} C40,${SH - 12} -40,${SH - 12} -54,${SH - 46}Z`, shade(f.inner, -.07), { pat: 'stripe', patCol: 'rgba(70,60,50,.18)' }); q.ink(c => { c.strokeStyle = 'rgba(40,36,32,.65)'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, SH - 70); c.lineTo(0, SH + 72); c.stroke(); c.fillStyle = '#8d8a84'; c.fillRect(-5, SH + 66, 10, 24); }); }
    if (f.type === 'shirt') { q.ink(c => { c.strokeStyle = 'rgba(40,16,4,.35)'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(0, SH - 10); c.lineTo(0, by); c.stroke(); c.fillStyle = kid ? '#fff' : '#2c1d14'; for (let y = SH + 40; y < by; y += 72) { c.beginPath(); c.arc(13, y, 6, 0, 7); c.fill(); } if (!kid) { c.strokeRect(38, SH + 74, 62, 72); } });
      q.shape(`M0,${SH - 8} L-54,${SH - 50} L-72,${SH - 12} L-34,${SH + 32}Z`, shade(f.inner, .1)); q.shape(`M0,${SH - 8} L54,${SH - 50} L72,${SH - 12} L34,${SH + 32}Z`, shade(f.inner, .1)); }
    if (f.type === 'blazer') { q.ink(c => { c.strokeStyle = 'rgba(80,60,40,.35)'; c.lineWidth = 5; c.beginPath(); c.moveTo(-46, SH - 34); c.quadraticCurveTo(0, SH + 2, 46, SH - 34); c.stroke(); }); }
    if (f.tie) { q.shape(`M-15,${SH - 18} L15,${SH - 18} L10,${SH + 14} L-10,${SH + 14}Z`, shade(f.tie, -.15)); q.shape(`M-10,${SH + 12} L10,${SH + 12} L22,${SH + 190} L0,${SH + 220} L-22,${SH + 190}Z`, f.tie); q.ink(c => { c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 5; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-10 - i * 2, SH + 50 + i * 38); c.lineTo(11 + i * 2, SH + 34 + i * 38); c.stroke(); } }); for (const s of [-1, 1]) q.shape(`M0,${SH - 16} L${s * 48},${SH - 54} L${s * 56},${SH - 14} L${s * 26},${SH + 22}Z`, '#fffaf0'); }
    if (f.jacket) for (const s of [-1, 1]) {
      const inn = f.type === 'coat' ? 34 : 26; q.shape(`M${s * 50},${SH - 46} C${s * w * .75},${SH - 34} ${s * (w + 4)},${SH - 10} ${s * (w + 4)},${SH + 40} C${s * w},${SH + 160} ${s * (hip + 2)},${by - 120} ${s * (hip + 8)},${by + 6} L${s * inn},${by + 8} C${s * (inn + 4)},${SH + 220} ${s * (inn + 8)},${SH + 120} ${s * 50},${SH - 46}Z`, lg(g, 0, by, shade(f.jacket, .07), shade(f.jacket, -.2)), { pat: f.type === 'blazer' ? f.pat : null, patCol: f.patCol });
      if (f.type === 'blazer') q.shape(`M${s * 50},${SH - 50} L${s * 84},${SH + 30} L${s * 66},${SH + 48} L${s * 80},${SH + 62} L${s * 30},${SH + 200} C${s * 36},${SH + 90} ${s * 40},${SH + 20} ${s * 40},${SH - 30}Z`, shade(f.jacket, .13));
      else q.shape(`M${s * 46},${SH - 58} C${s * 92},${SH - 50} ${s * 86},${SH + 6} ${s * 62},${SH + 44} L${s * 38},${SH + 4}Z`, shade(f.jacket, .16)); }
    if (f.type === 'abaya') { q.ink(c => { c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 3; for (const x of [-50, 30, 74]) { c.beginPath(); c.moveTo(x, SH + 120); c.quadraticCurveTo(x * 1.15, 260, x * 1.1, by); c.stroke(); } }); }
    if (f.type === 'dress') { q.ink(c => { c.strokeStyle = 'rgba(90,0,0,.35)'; c.lineWidth = 4; c.beginPath(); c.moveTo(-104, SH + 190); c.quadraticCurveTo(0, SH + 212, 104, SH + 190); c.stroke(); });
      if (!p.back) { q.shape(`M-58,${SH - 42} C-104,${SH - 20} -96,${SH + 62} -50,${SH + 70} C-20,${SH + 84} 20,${SH + 84} 50,${SH + 70} C96,${SH + 62} 104,${SH - 20} 58,${SH - 42} C30,${SH - 10} -30,${SH - 10} -58,${SH - 42}Z`, '#fbf2e2'); q.ink(c => { c.fillStyle = 'rgba(180,140,110,.45)'; for (let i = 0; i < 9; i++) { const a = .35 + i / 8 * 2.44; c.beginPath(); c.arc(Math.cos(a) * 74, SH - 14 + Math.sin(a) * 74, 4.5, 0, 7); c.fill(); } }); } else q.shape(`M-60,${SH - 40} C-100,${SH - 10} -70,${SH + 50} 0,${SH + 50} C70,${SH + 50} 100,${SH - 10} 60,${SH - 40}Z`, '#fbf2e2'); }
    const scarfDrape = () => { const c0 = f.scarf; q.shape(`M-92,-40 C-128,20 -160,66 -146,112 C-90,166 70,176 146,112 C160,66 128,20 92,-40Z`, lg(g, -40, 160, shade(c0, .06), shade(c0, -.14)));
      q.shape(`M-70,20 C-120,60 -118,190 -104,280 C-86,292 -58,290 -44,280 C-30,190 -34,90 40,30Z`, lg(g, 20, 290, shade(c0, .10), shade(c0, -.1)));
      q.ink(c => { c.strokeStyle = shade(c0, -.3); c.globalAlpha = .55; c.lineWidth = 3.4; for (const [a, b, d, e] of [[-60, 40, -92, 200], [-20, 44, -66, 210], [30, 34, 110, 120], [50, 10, 124, 86], [10, 60, 70, 142]]) { c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo((a + d) / 2 + 14, (b + e) / 2 + 8, d, e); c.stroke(); } }); 
      if (f.pearls) q.ink(c => { for (let r = 0; r < 2; r++) for (let i = 0; i < 13; i++) { const u = i / 12 * 2 - 1; const x = u * (62 + r * 8), y = 48 + r * 15 + (1 - u * u) * 26; c.fillStyle = '#f3ede2'; c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 3; c.beginPath(); c.arc(x, y, 4.6, 0, 7); c.fill(); } }); };
    if (f.scarf) scarfDrape();
    front.filter(x => !x[1]?.top).forEach(x => arm(...x));
    // ---- head
    g.save(); g.translate((p.hx || 0) * 8, -8); g.rotate(p.tilt || 0); g.translate(0, -112 + (p.nod || 0) * 8); if (kid) g.scale(1.22, 1.22);
    p.back ? this.headBack(q, p) : this.head(q, p); g.restore();
    front.filter(x => x[1]?.top).forEach(x => arm(...x));
    g.restore(); g.restore();
  }
  headBack(q, p) { const { k } = this, g = q.g; q.shape(ell(-84, 12, 14, 22), k.skin); q.shape(ell(84, 12, 14, 22), k.skin);
    q.shape(`M-90,10 C-100,-110 -50,-138 0,-138 C50,-138 100,-110 90,10 C84,80 50,104 0,106 C-50,104 -84,80 -90,10Z`, lg(g, -138, 106, shade(k.hair, .12), k.hair));
    q.ink(c => { c.strokeStyle = 'rgba(255,220,190,.16)'; c.lineWidth = 3; for (const x of [-60, -30, 0, 30, 60]) { c.beginPath(); c.moveTo(x * .3, -130); c.quadraticCurveTo(x * 1.4, -30, x * .4, 92); c.stroke(); } });
    const sw = (p.braid || 0); for (let i = 0; i < 6; i++) q.shape(ell(Math.sin(i * .5) * sw * 26, 116 + i * 30, 27 - i * 2.4, 22), shade(k.hair, i % 2 ? .1 : .03)); q.shape(`M${sw * 14 - 34},286 L${sw * 14 + 34},310 L${sw * 14 + 34},280 L${sw * 14 - 34},312Z`, '#f6e9d3'); }
  head(q, p) {
    const { k, f } = this, g = q.g; const hx = p.hx || 0, hy = p.hy || 0, smile = p.smile ?? .35, open = clamp(p.open || 0), blink = p.blink || 0, brow = (p.brow || 0) + .15, frown = p.frown || 0; const sk = k.skin, dk = shade(sk, -.2), scarf = f.scarf;
    const fx = hx * 20, fy = hy * 12;
    if (k.sex === 'm') { for (const s of [-1, 1]) { const w = 17 * (1 - .75 * clamp(s * hx)); q.shape(ell(s * 88 - hx * 12, 6 - fy * .5, w, 27), sk); q.ink(c => { c.strokeStyle = dk; c.lineWidth = 3.5; c.beginPath(); c.arc(s * 90 - hx * 12, 6 - fy * .5, 11 * w / 17, s > 0 ? -1.4 : 1.8, s > 0 ? 1.4 : 4.6); c.stroke(); }); } }
    if (scarf) q.shape(ell(0, 10, 96, 112), shade(scarf, -.35), { nob: 1 });
    if (k.kid && k.sex === 'f') { q.shape(`M-92,30 C-110,-120 110,-120 92,30 C100,100 70,110 60,90 L-60,90 C-70,110 -100,100 -92,30Z`, k.hair); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) q.shape(ell(s * (92 + i * 2), 78 + i * 26, 20 - i * 1.5, 18), shade(k.hair, i % 2 ? .1 : .03)); for (const s of [-1, 1]) q.shape(ell(s * 98, 182, 15, 11), '#f6e9d3'); }
    const face = scarf ? `M-80,-10 C-84,-96 84,-96 80,-10 C80,50 48,106 0,108 C-48,106 -80,50 -80,-10Z` : k.kid ? `M-84,-20 C-90,-108 90,-108 84,-20 C88,56 50,100 0,102 C-50,100 -88,56 -84,-20Z` : `M-84,-40 C-90,-116 90,-116 84,-40 L82,28 C78,88 42,122 0,122 C-42,122 -78,88 -82,28Z`;
    q.shape(face, lg(g, -100, 120, shade(sk, .08), shade(sk, -.07)));
    // blush
    if (k.blush) q.ink(c => { for (const s of [-1, 1]) { const r = c.createRadialGradient(s * 46 + fx, 36 + fy, 2, s * 46 + fx, 36 + fy, 27); r.addColorStop(0, `rgba(226,90,84,${k.blush * (.5 + .4 * smile)})`); r.addColorStop(1, 'rgba(226,90,84,0)'); c.fillStyle = r; c.fillRect(-90, -10, 180, 100); } });
    // beard
    const mx = fx * .95, my = (k.kid ? 58 : k.beard ? 70 : 66) + fy;
    if (k.beard) { const b = fx * .45; q.shape(`M-85,-14 C-84,14 -76,26 ${-60 + b},34 C${-48 + b},40 ${-44 + b},46 ${-38 + b},50 C${-26 + b * 1.5},34 ${26 + b * 1.5},34 ${38 + b},50 C${44 + b},46 ${48 + b},40 ${60 + b},34 C76,26 84,14 85,-14 L87,36 C86,104 46,${150 + open * 9} ${b * .5},${152 + open * 10} C-46,${150 + open * 9} -86,104 -87,36Z`, lg(g, 0, 150, shade(k.beard, .06), k.beard), { blur: 6, dy: 2 }); q.ink(c => { c.strokeStyle = 'rgba(255,225,195,.09)'; c.lineWidth = 2.4; for (let i = 0; i < 22; i++) { const u = i / 21 * 2 - 1, y = 78 + (1 - u * u) * 48 + (i % 3) * 5; c.beginPath(); c.moveTo(u * 68, y - 14); c.lineTo(u * 60, y + 5); c.stroke(); } }); }
    if (k.goatee) { q.shape(`M${mx - 43},${my - 8} C${mx - 48},${my + 30} ${mx - 30},${my + 58 + open * 9} ${mx},${my + 60 + open * 9} C${mx + 30},${my + 58 + open * 9} ${mx + 48},${my + 30} ${mx + 43},${my - 8} L${mx + 32},${my - 6} C${mx + 32},${my + 16 + open * 14} ${mx - 32},${my + 16 + open * 14} ${mx - 32},${my - 6}Z`, lg(g, my - 10, my + 60, k.mus, '#c2bab0'), { blur: 4, dy: 2, noedge: 1 }); q.ink(c => { c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2.2; for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(mx + i * 7, my + 32 + open * 9); c.lineTo(mx + i * 6, my + 50 - Math.abs(i) * 2 + open * 9); c.stroke(); } }); }
    // mouth
    q.ink(c => { c.translate(mx, my); const w = lerp(20, 34, smile) * (k.kid ? .85 : 1), up = lerp(-3, 13, smile), o = open * 25;
      if (o > 2.5) { c.fillStyle = '#5b1d1c'; c.beginPath(); c.moveTo(-w, -up * .55); c.quadraticCurveTo(0, up * .35, w, -up * .55); c.quadraticCurveTo(w * .75, o * 1.15 + up * .5, 0, o * 1.2 + up * .55); c.quadraticCurveTo(-w * .75, o * 1.15 + up * .5, -w, -up * .55); c.save(); c.fill(); c.clip(); c.fillStyle = '#fffaf0'; c.fillRect(-w * .8, -up - 6, w * 1.6, up * .75 + 11); c.fillStyle = '#cf6a62'; c.beginPath(); c.ellipse(0, o * 1.25 + up * .6, w * .55, o * .5, 0, 0, 7); c.fill(); c.restore(); c.strokeStyle = k.lip; c.lineWidth = k.sex === 'f' ? 6 : 4.5; c.beginPath(); c.moveTo(-w, -up * .55); c.quadraticCurveTo(0, up * .35, w, -up * .55); c.quadraticCurveTo(w * .75, o * 1.15 + up * .5, 0, o * 1.2 + up * .55); c.quadraticCurveTo(-w * .75, o * 1.15 + up * .5, -w, -up * .55); c.stroke(); }
      else { if (k.beard || k.sex === 'f') { c.fillStyle = k.lip; c.beginPath(); c.moveTo(-w, -up * .5); c.quadraticCurveTo(-w * .3, -6 + up * .3, 0, -2 + up * .3); c.quadraticCurveTo(w * .3, -6 + up * .3, w, -up * .5); c.quadraticCurveTo(0, 17 + up * .8, -w, -up * .5); c.fill(); } c.strokeStyle = k.beard ? '#5a2a22' : shade(k.lip, -.45); c.lineWidth = 3.6; c.beginPath(); c.moveTo(-w - 2, -up * .55); c.quadraticCurveTo(0, up * .95, w + 2, -up * .55); c.stroke(); } });
    if (k.beard || k.mus) { const m = k.beard ? shade(k.beard, .05) : k.mus, y = my - 19, W = k.beard ? 45 : 41; q.shape(`M${mx},${y - 6} C${mx + 18},${y - 14} ${mx + W - 6},${y - 2} ${mx + W},${y + 15} C${mx + 26},${y + 14} ${mx + 12},${y + 11} ${mx},${y + 7} C${mx - 12},${y + 11} ${mx - 26},${y + 14} ${mx - W},${y + 15} C${mx - W + 6},${y - 2} ${mx - 18},${y - 14} ${mx},${y - 6}Z`, k.mus2 ? (() => { const h = g.createLinearGradient(mx - W, 0, mx + W, 0); h.addColorStop(0, '#9a9189'); h.addColorStop(.3, k.mus); h.addColorStop(.5, k.mus2); h.addColorStop(.7, k.mus); h.addColorStop(1, '#9a9189'); return h; })() : m, { blur: 4, dy: 2, noedge: 1 }); if (k.mus2) q.ink(c => { c.strokeStyle = 'rgba(235,230,222,.4)'; c.lineWidth = 2; for (let i = -6; i <= 6; i++) { if (!i) continue; c.beginPath(); c.moveTo(mx + i * 4.6, y - 5 + Math.abs(i) * .6); c.lineTo(mx + i * 6, y + 7 + Math.abs(i) * .9); c.stroke(); } }); }
    // eyes
    const ey = -14 + fy, ex = k.kid ? 37 : 36, es = k.kid ? 1.08 : k.sex === 'f' ? 1.1 : .96, lx = clamp(p.lookx || 0, -1, 1) * 7, ly = clamp(p.looky || 0, -1, 1) * 5;
    const sq = clamp(p.squint || 0) * .45; q.ink(c => { for (const s of [-1, 1]) { c.save(); c.translate(s * ex + fx * .9, ey); const pers = 1 - .22 * clamp(s * hx); c.scale(es * pers, es);
      const h = 15 * (1 - blink) * (1 - sq);
      if (h < 3.5) { c.strokeStyle = '#2a1812'; c.lineWidth = 4.6; c.beginPath(); const u = smile > .5 ? -9 : 7; c.moveTo(-20, 1); c.quadraticCurveTo(0, u + 2, 20, 1); c.stroke(); if (k.lashes) { c.lineWidth = 3; c.beginPath(); c.moveTo(s * 20, 1); c.lineTo(s * 27, -4); c.stroke(); } c.restore(); continue; }
      const eye = new Path2D(`M${-21 * s},4 C${-12 * s},${-h * 1.25} ${10 * s},${-h * 1.3} 22,0`.replace('22,0', `${22 * s},-1`) + ` C${12 * s},${h * .95} ${-8 * s},${h * 1.0} ${-21 * s},4Z`);
      c.fillStyle = '#fffaf1'; c.fill(eye); c.save(); c.clip(eye); c.fillStyle = 'rgba(70,40,30,.20)'; c.fillRect(-24, -20, 48, 12); c.fillStyle = '#3b2114'; c.beginPath(); c.arc(lx + s * -.5, ly - 1, 11.8, 0, 7); c.fill(); c.fillStyle = '#140a07'; c.beginPath(); c.arc(lx, ly - 1, 6.6, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(lx + 4, ly - 6, 3.4, 0, 7); c.fill(); c.restore();
      c.strokeStyle = '#1f110c'; c.lineWidth = k.sex === 'f' ? 5.4 : 4.2; c.beginPath(); c.moveTo(-21 * s, 4); c.bezierCurveTo(-12 * s, -h * 1.25, 10 * s, -h * 1.3, 22 * s, -1); c.stroke();
      if (k.lashes) { c.lineWidth = 3.4; for (const [a, b, d, e] of [[22, -1, 31, -9], [16, -7, 23, -16], [8, -11, 12, -19]]) { if (k.lashes < 1 && a < 20) continue; c.beginPath(); c.moveTo(a * s, b); c.lineTo(d * s, e); c.stroke(); } }
      if (k.wrinkle) { c.strokeStyle = 'rgba(90,45,25,.35)'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-14 * s, 17); c.quadraticCurveTo(2 * s, 22, 16 * s, 15); c.stroke(); c.beginPath(); c.moveTo(27 * s, -2); c.lineTo(34 * s, -6); c.moveTo(27 * s, 5); c.lineTo(35 * s, 6); c.stroke(); }
      c.restore();
      c.strokeStyle = k.browCol || k.hair; c.lineWidth = k.brow; c.beginPath(); const by = ey - 30 - brow * 9 - (k.kid ? 2 : 0), bx = s * ex + fx; c.moveTo(bx - s * 21, by - (k.sex === 'f' ? 5 : 0) + 3 + frown * 7 - Math.max(0, brow) * (p.worry ? 7 : 0)); c.quadraticCurveTo(bx + s * 4, by - 9 + frown * 3, bx + s * 25, by + 5); c.stroke(); } });
    // nose
    q.ink(c => { const nx = fx * 1.35, ny = 24 + fy * 1.2, m = k.sex === 'm' && !k.kid; c.strokeStyle = shade(sk, -.33); c.lineWidth = m ? 5 : 3.8; c.beginPath(); if (m) { c.moveTo(nx - 6 + hx * 6, -8 + fy); c.quadraticCurveTo(nx + 9 + hx * 12, 8 + fy, nx + 15, ny); c.quadraticCurveTo(nx + 15, ny + 10, nx, ny + 10); c.quadraticCurveTo(nx - 14, ny + 10, nx - 14, ny + 2); } else { c.moveTo(nx - 8, ny + 1); c.quadraticCurveTo(nx, ny + 9, nx + 9, ny); } c.stroke(); });
    // glasses
    if (k.glasses) { q.ink(c => { c.strokeStyle = k.glasses; c.shadowColor = 'rgba(40,15,0,.45)'; c.shadowBlur = 5; c.shadowOffsetY = 4 * q.px; const r = 33, y = ey + 3; for (const s of [-1, 1]) { const x = s * 39 + fx, pr = 1 - .14 * clamp(s * hx); c.fillStyle = 'rgba(255,255,255,.09)'; c.lineWidth = 4.8; c.beginPath(); c.ellipse(x, y, r * pr, r, 0, 0, 7); c.fill(); c.stroke(); c.lineWidth = 3.6; c.beginPath(); c.moveTo(x + s * r * pr, y - 6); c.lineTo(s * 86 - hx * 8, y - 8); c.stroke(); } c.lineWidth = 4; c.beginPath(); c.moveTo(fx - 8, y - 6); c.quadraticCurveTo(fx, y - 13, fx + 8, y - 6); c.stroke(); c.shadowColor = 'transparent'; c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 3; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 39 + fx, y, 24, -2.5, -1.9); c.stroke(); } }); }
    if (k.rimless) q.ink(c => { const y = ey + 4; c.shadowColor = 'rgba(40,15,0,.4)'; c.shadowBlur = 4; c.shadowOffsetY = 3 * q.px; for (const s of [-1, 1]) { const x = s * 39 + fx; c.fillStyle = 'rgba(255,255,255,.14)'; c.strokeStyle = 'rgba(245,245,245,.75)'; c.lineWidth = 2.6; c.beginPath(); c.roundRect(x - 30, y - 17, 60, 40, 13); c.fill(); c.stroke(); c.strokeStyle = '#a9a6a0'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(x + s * 29, y - 11); c.lineTo(s * 86 - hx * 8, y - 12); c.stroke(); } c.strokeStyle = '#a9a6a0'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(fx - 9, y - 9); c.quadraticCurveTo(fx, y - 15, fx + 9, y - 9); c.stroke(); });
    // hair / scarf
    if (scarf) { const sh = hx * 7; const o = new Path2D(`M0,-150 C78,-154 120,-92 113,-6 C110,50 112,96 96,132 C50,160 -50,160 -96,132 C-112,96 -110,50 -113,-6 C-120,-92 -78,-154 0,-150Z`); const hole = new Path2D(`M${-76 + sh},-4 C${-80 + sh},-62 ${-46 + sh},-84 ${sh},-84 C${46 + sh},-84 ${80 + sh},-62 ${76 + sh},-4 C${76 + sh},50 ${46 + sh},100 ${sh},101 C${-46 + sh},100 ${-76 + sh},50 ${-76 + sh},-4Z`);
      if (q.border) q.shape(o, 0); else { const both = new Path2D(); both.addPath(o); both.addPath(hole); q.shape(both, lg(g, -150, 150, shade(scarf, .12), shade(scarf, -.12)), { rule: 'evenodd', blur: 14, sh: .5 }); q.ink(c => { c.clip(both, 'evenodd'); c.strokeStyle = shade(scarf, scarf < '#5' ? .22 : -.28); c.globalAlpha = .5; c.lineWidth = 3.2; for (const d of ['M-20,-148 C-90,-110 -98,-20 -88,60', 'M30,-146 C96,-104 104,-10 90,70', 'M-84,40 C-60,120 20,140 92,96', 'M-92,80 C-50,140 40,150 98,118', 'M60,-128 C20,-112 -40,-108 -84,-60']) c.stroke(new Path2D(d)); }); } }
    else if (k.sex === 'm') { const old = k.wrinkle ? 6 : 0;
      if (k.kid) { q.shape(`M-90,-4 C-104,-90 -70,-140 0,-140 C70,-140 104,-90 90,-4 L80,-34 C70,-52 60,-58 46,-54 L30,-66 L14,-52 L-6,-66 L-24,-52 L-44,-64 C-62,-60 -74,-50 -80,-34Z`, lg(g, -140, 0, shade(k.hair, .14), k.hair)); }
      else if (k.bald) for (const s of [-1, 1]) q.shape(`M${s * 88},-4 L${s * 92},-40 C${s * 93},-66 ${s * 84},-84 ${s * 70},-88 C${s * 71},-74 ${s * 74},-60 ${s * 76},-48 C${s * 77},-40 ${s * 79},-32 ${s * 80},-22Z`, k.hair);
      else if (k.recede) q.shape(`M-88,-8 L-92,-50 C-96,-128 -52,-148 4,-146 C62,-148 98,-124 92,-50 L88,-8 L79,-40 C80,-72 72,-90 ${54 + fx * .5},-93 C30,-86 -28,-86 ${-54 + fx * .5},-93 C-72,-90 -80,-72 -79,-40Z`, lg(g, -150, 0, shade(k.hair, .13), k.hair));
      else q.shape(`M-88,-8 L-92,-50 C-96,-128 -52,${-150 + old} 4,${-148 + old} C62,${-150 + old} 98,-124 92,-50 L88,-8 L79,-40 C78,-66 70,-82 ${52 + fx * .5},-88 C30,-96 -28,-96 ${-52 + fx * .5},-88 C-70,-82 -78,-66 -79,-40Z`, lg(g, -150, 0, shade(k.hair, .13), k.hair));
      if (!k.bald) q.ink(c => { c.strokeStyle = k.wrinkle ? 'rgba(90,80,70,.35)' : 'rgba(255,225,200,.13)'; c.lineWidth = 3; for (let i = 0; i < 11; i++) { const x = -70 + i * 14; c.beginPath(); c.moveTo(x, -100 - (1 - (x / 80) ** 2) * 4); c.quadraticCurveTo(x + 4, -118, x + 11, -122 - (1 - (x / 86) ** 2) * 16); c.stroke(); } });
      if (k.wrinkle) q.ink(c => { c.strokeStyle = 'rgba(90,45,25,.28)'; c.lineWidth = 3; for (const y of [-66, -56]) { c.beginPath(); c.moveTo(-34 + fx, y + fy); c.quadraticCurveTo(fx, y - 5 + fy, 34 + fx, y + fy); c.stroke(); } }); }
    else { q.shape(`M-88,0 C-104,-90 -66,-134 0,-134 C66,-134 104,-90 88,0 C84,-40 60,-70 6,-82 C-50,-72 -84,-40 -88,0Z`, lg(g, -134, 0, shade(k.hair, .12), k.hair)); q.shape(`M-88,-78 L-52,-100 L-54,-64Z M-52,-100 L-18,-106 L-30,-72Z`, '#f6e9d3', { blur: 4 }); }
    if (p.tear) q.ink(c => { c.fillStyle = 'rgba(150,205,235,.9)'; c.beginPath(); c.ellipse(-48 + fx, 14 + p.tear * 26, 5, 8, 0, 0, 7); c.fill(); });
  }
}
