// Time-driven shots for the reel. Every SHOTS[id](t, G) poses the scene for local time t (s) / global time G (s)
import * as THREE from 'three';
import { V, setHand, mesh, hash, clamp, lerp } from './people.js';
import * as C from './chars.js';
import * as SET from './sets.js';
import { toyify } from './toy.js';
const { OFFICE } = SET;
let S, sets = {}, lights = [];
const cache = {};
let TL = null;
export function setTimeline(x) { TL = x; }

// ---------------------------------------------------------------- timeline (global seconds)
export const TIMELINE = [
  ['K1', 0, 3.6], ['K2', 3.6, 5.4], ['K3', 5.4, 6.0],
  ['01A', 6.0, 13.2], ['02A', 13.2, 15.4], ['02B', 15.4, 19.0], ['03A', 19.0, 22.6], ['03B', 22.6, 26.4], ['03C', 26.4, 30.6],
  ['04A', 30.6, 33.8], ['04B', 33.8, 38.6], ['05A', 38.6, 41.6], ['05B', 41.6, 44.4], ['05C', 44.4, 48.6],
  ['06A', 48.6, 50.8], ['06B', 50.8, 56.4], ['07A', 56.4, 60.8], ['07B', 60.8, 68.2], ['07C', 68.2, 70.6],
  ['06Af', 70.6, 71.1], ['06Bf', 71.1, 71.6], ['07D', 71.6, 73.2], ['08A', 73.2, 75.8], ['08B', 75.8, 79.4],
  ['08C', 79.4, 84.2], ['09A', 84.2, 88.4], ['09B', 88.4, 91.4], ['09Bo', 91.4, 92.2], ['10', 92.2, 98.0], ['11', 98.0, 104.75],
];
export const END3D = 104.75;

// ---------------------------------------------------------------- anim helpers
const sm = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const rp = (t, a, b) => sm((t - a) / (b - a));
const lv = (a, b, u) => a.clone().lerp(b, u);
const lipAt = (who, G) => { if (!TL) return 0; const a = TL.lip[who], x = G * TL.rate, i = Math.floor(x), f = x - i; return (a[i] || 0) * (1 - f) + (a[i + 1] || 0) * f; };
function blinkAt(t, seed) { const P = 2.6 + hash(seed * 7.1) * 1.8; const ph = (((t + hash(seed * 3.3) * P) % P) + P) % P; return ph < 0.17 ? Math.sin(ph / 0.17 * Math.PI) : 0; }
function mime(t, seed = 0) { // procedural silent talking 0..1
  const v = 0.5 + 0.5 * Math.sin(t * 12.3 + seed) * Math.sin(t * 4.1 + seed * 2.1 + 1);
  const gate = clamp((Math.sin(t * 1.9 + seed * 3) + 0.35) * 2.5); return clamp(v) * gate;
}
const laughOsc = t => 0.5 + 0.5 * Math.sin(t * 15);
// expression with blink + talk; talk 0..1 opens the mouth
function ex(p, e, t, seed, talk = 0, blink = true) {
  p.setExpr({ ...e, open: (e.open || 0) + talk * 0.32, smile: (e.smile ?? 0.3) - talk * 0.08, blink: Math.max(e.blink || 0, blink ? blinkAt(t, seed) : 0) });
}
function breathe(p, t, seed = 0, a = 1) { const s = Math.sin(t * 1.55 + seed); p.chest.rotation.x += 0.012 * a * s; p.neck.rotation.x -= 0.008 * a * s; }
const shake = (t, a = 0.003, f = 1) => V(Math.sin(t * 1.3 * f + 1) + 0.5 * Math.sin(t * 3.1 * f), Math.sin(t * 1.7 * f + 2) + 0.4 * Math.sin(t * 2.9 * f + 1), 0).multiplyScalar(a);

export function buildSets(ctx) {
  S = ctx;
  sets.office = SET.buildOffice(); sets.living = SET.buildLiving(false); sets.livingOld = SET.buildLiving(true);
  sets.corridor = SET.buildCorridor(); sets.child = SET.buildChildRoom(); sets.outdoor = SET.buildOutdoor();
  const bgT = SET.tex(512, 1024, (g, w, h) => { const r = g.createRadialGradient(w * 0.55, h * 0.4, 20, w / 2, h / 2, h * 0.7); r.addColorStop(0, '#8d8378'); r.addColorStop(1, '#3a3530'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
  const bd = new THREE.Group(); bd.add(mesh(new THREE.PlaneGeometry(6, 8), new THREE.MeshStandardMaterial({ map: bgT, roughness: 1 }), false, true)); sets.backdrop = bd;
  toyify(sets.office, '#b8996f'); toyify(sets.living, '#c9b79c'); toyify(sets.livingOld, '#bfa585'); toyify(sets.corridor, '#c4c8cc');
  toyify(sets.child, '#b08d68'); toyify(sets.outdoor, '#b9b3a6'); toyify(sets.backdrop);
  Object.values(sets).forEach(s => { s.visible = false; S.scene.add(s); });
  const ex_ = new THREE.Group(); sets.office.add(ex_); sets.office.userData.extra = ex_;
}
function show(name) { Object.entries(sets).forEach(([k, s]) => s.visible = k === name); Object.values(cache).forEach(p => p.root.visible = false); return sets[name]; }
function cast(k, f) { const p = (cache[k] ||= (() => { const q = f(); S.scene.add(q.root); return q; })()); p.root.visible = true; reset(p); return p; }
function reset(p) {
  p.root.position.set(0, 0, 0); p.root.rotation.set(0, 0, 0); p.pelvis.position.y = 0.9 * p.P.height; p.spine.rotation.set(0, 0, 0); p.chest.rotation.set(0, 0, 0); p.neck.rotation.set(0, 0, 0);
  Object.values(p.legs).forEach(l => { l.hip.rotation.set(0, 0, 0); l.knee.rotation.set(0, 0, 0); });
  if (p.skirt) { p.skirt.scale.set(1, 1, 1); p.skirt.position.set(0, 0, 0); p.skirt.rotation.set(0, 0, 0); }
  p.armRest('L'); p.armRest('R'); setHand(p.arms.L.hand, 0.25); setHand(p.arms.R.hand, 0.25); p.headTurn(0, 0, 0);
}
// ---------------------------------------------------------------- cached light rigs
const rigs = {};
function clearLights() { lights.forEach(l => { S.scene.remove(l); if (l.target) S.scene.remove(l.target); }); lights = []; }
function add(l, tgt) { S.scene.add(l); if (tgt && l.target) { l.target.position.copy(tgt); } if (l.target) S.scene.add(l.target); lights.push(l); return l; }
function rig(key, build) {
  clearLights();
  if (rigs[key]) rigs[key].forEach(l => { S.scene.add(l); if (l.target) S.scene.add(l.target); lights.push(l); });
  else { build(); rigs[key] = lights.slice(); }
}
function sun(col, I, pos, tgt, size = 3, soft = 3) {
  const d = new THREE.DirectionalLight(col, I); d.position.copy(pos); d.castShadow = true; d.shadow.mapSize.set(2048, 2048);
  const c = d.shadow.camera; c.left = c.bottom = -size; c.right = c.top = size; c.near = 0.1; c.far = 30; d.shadow.bias = -0.0003; d.shadow.normalBias = 0.02; d.shadow.radius = soft; return add(d, tgt);
}
function spot(col, I, pos, tgt, angle = 0.6, pen = 0.8, shadow = true, dist = 0) {
  const s = new THREE.SpotLight(col, I, dist, angle, pen, 2); s.position.copy(pos); s.castShadow = shadow; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.02; s.shadow.radius = 4; return add(s, tgt);
}
function area(col, I, w, h, pos, tgt) { const a = new THREE.RectAreaLight(col, I, w, h); a.position.copy(pos); a.lookAt(tgt); return add(a); }
function point(col, I, pos, dist = 0, shadow = false) { const p = new THREE.PointLight(col, I, dist, 2); p.position.copy(pos); p.castShadow = shadow; p.shadow.mapSize.set(1024, 1024); p.shadow.bias = -0.002; p.shadow.radius = 5; return add(p); }
function hemi(sky, gr, I) { return add(new THREE.HemisphereLight(sky, gr, I)); }

// ---------------------------------------------------------------- office
function officeLight(mood = 'day') {
  const O = sets.office, W = OFFICE.win;
  O.userData.sky.material.map = SET.skylineTex(mood === 'late' ? 'late' : mood === 'dusk' ? 'dusk' : 'day');
  O.userData.lamp.userData.bulb.material.color.set(mood === 'dusk' ? '#fff0c8' : '#cfcfcf');
  S.scene.environmentIntensity = { day: 0.35, late: 0.28, dusk: 0.05 }[mood];
  rig('office_' + mood, () => {
    if (mood === 'day') {
      sun('#fff4e6', 2.6, V(6, 3.6, 2.6), V(0, 0.9, -0.3), 3.5, 4);
      area('#eef4ff', 6, W.w, W.h, V(W.x - 0.05, W.y, W.z), V(0, 1.2, W.z));
      area('#fff7ec', 2.0, 0.6, 0.6, V(-1, 3.05, 0.6), V(-1, 0, 0.6)); area('#fff7ec', 2.0, 0.6, 0.6, V(1, 3.05, 0.6), V(1, 0, 0.6));
      hemi('#e8eef8', '#9a8670', 0.35);
    } else if (mood === 'late') {
      sun('#ffbe80', 4.5, V(6, 2.2, 3.4), V(0, 1.2, -0.9), 3.5, 5);
      area('#ffd9a8', 5, W.w, W.h, V(W.x - 0.05, W.y, W.z), V(0, 1.2, W.z));
      area('#ffe8cc', 1.2, 0.6, 0.6, V(-1, 3.05, 0.6), V(-1, 0, 0.6)); area('#ffe8cc', 1.2, 0.6, 0.6, V(1, 3.05, 0.6), V(1, 0, 0.6));
      hemi('#f6dcc0', '#7a5a40', 0.3);
    } else {
      area('#5f7bd0', 3.5, W.w, W.h, V(W.x - 0.05, W.y, W.z), V(0, 1.0, W.z));
      hemi('#3a4f8a', '#1a1a2a', 0.35);
      const b = O.userData.lamp.userData.bulb; b.updateMatrixWorld(true); const bp = b.getWorldPosition(V(0, 0, 0));
      point('#ffb766', 1.6, bp.clone().add(V(0, -0.04, 0)), 0, true);
      spot('#ffc07a', 6, bp.clone().add(V(0, 0.02, 0)), V(0.35, 0.9, 0.2), 1.0, 1, true);
    }
  });
}
function propsOffice(o = {}) {
  const O = sets.office; O.userData.lamp.visible = true; O.userData.plantM.visible = true;
  const L = O.userData.lapM; L.position.set(OFFICE.mar.x - 0.05, OFFICE.deskH, 0.42); L.rotation.y = Math.PI;
  if (o.lapToAli) { L.position.set(OFFICE.mar.x - 0.3, OFFICE.deskH, 0.36); L.rotation.y = Math.PI - 0.75; }
  ['pkg', 'glass', 'med'].forEach(k => { if (O.userData[k]) O.userData[k].visible = false; });
  const mk = (k, f) => (O.userData[k] ||= (() => { const m = f(); O.add(m); return m; })());
  if (o.pkg) { const p = mk('pkg', SET.packageBox); p.visible = true; p.position.set(OFFICE.mar.x + 0.06, OFFICE.deskH, 0.68); p.rotation.set(0, 0.25, 0); }
  O.userData.plantM.position.set(OFFICE.mar.x + 0.38, OFFICE.deskH, 0.7); if (o.plantBack) O.userData.plantM.position.set(OFFICE.mar.x + 0.4, OFFICE.deskH, 0.2);
  if (o.glass) { const g = mk('glass', SET.waterGlass); g.visible = true; g.position.set(OFFICE.ali.x + 0.3, OFFICE.deskH, 0.5); }
  if (o.med) { const m = mk('med', SET.medicine); m.visible = true; m.position.set(OFFICE.ali.x + 0.44, OFFICE.deskH, 0.5); m.rotation.y = -0.4; }
  const ex_ = O.userData.extra; ex_.visible = !!o.extra;
  if (o.extra && !ex_.children.length) {
    [[-1.55, 2.3, 0.15], [1.45, 2.5, -0.1]].forEach(([x, z, r], i) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.PI + r; ex_.add(g);
      const d = new THREE.Group(); g.add(d); const tm = new THREE.MeshStandardMaterial({ color: '#d8c3a5', roughness: 0.55 });
      d.add(mesh(new THREE.BoxGeometry(1.2, 0.035, 0.65), tm)); d.children[0].position.y = 0.735;
      [-1, 1].forEach(s => { const l = mesh(new THREE.BoxGeometry(0.04, 0.72, 0.6), new THREE.MeshStandardMaterial({ color: '#2b2c2f' })); l.position.set(s * 0.55, 0.36, 0); d.add(l); });
      const ch = officeChairLite(); ch.position.set(0.1 * (i ? -1 : 1), 0, -0.6); ch.rotation.y = 0.4 * (i ? 1 : -1); g.add(ch);
      const lp = SET.laptop(0.05); lp.position.set(0.1, 0.755, 0.05); lp.rotation.y = Math.PI; g.add(lp);
    });
  }
}
function officeChairLite() {
  const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: '#2b2d31', roughness: 0.6 });
  const seat = mesh(new THREE.BoxGeometry(0.5, 0.08, 0.48), m); seat.position.y = 0.46; g.add(seat);
  const back = mesh(new THREE.BoxGeometry(0.46, 0.55, 0.06), m); back.position.set(0, 0.8, 0.24); back.rotation.x = -0.12; g.add(back);
  const post = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.4, 12), new THREE.MeshStandardMaterial({ color: '#888', metalness: 0.9, roughness: 0.3 })); post.position.y = 0.22; g.add(post);
  return g;
}
const DESK_Y = OFFICE.deskH;
let handPencilM = null;
function handPencil() {
  if (!handPencilM) { const g = new THREE.Group(); const body = mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.15, 6), new THREE.MeshStandardMaterial({ color: '#e7b53c', roughness: 0.5 }));
    body.rotation.x = Math.PI / 2; body.position.z = 0.085; g.add(body);
    const tip = mesh(new THREE.ConeGeometry(0.0045, 0.012, 6), new THREE.MeshStandardMaterial({ color: '#d9c09a' })); tip.rotation.x = -Math.PI / 2; tip.position.z = 0.005; g.add(tip);
    handPencilM = g; sets.office.add(g); }
  return handPencilM;
}
function seat(p, x, z, ry = 0, seatY = 0.5) { p.root.position.set(x, 0, z); p.root.rotation.y = ry; p.sit(seatY); return p; }
function typing(p, cx, cz, t = 0, seed = 0, on = 1) {
  p.spine.rotation.x = 0.12; S.scene.updateMatrixWorld(true);
  const bl = on * 0.012 * Math.max(0, Math.sin(t * 13 + seed)), br = on * 0.012 * Math.max(0, Math.sin(t * 11.3 + seed + 2));
  p.reach('L', V(cx + 0.09 + on * 0.01 * Math.sin(t * 2.3 + seed), DESK_Y + 0.035 + bl, cz), V(0.6, -1, -0.2));
  p.reach('R', V(cx - 0.09 + on * 0.01 * Math.sin(t * 1.9 + seed), DESK_Y + 0.035 + br, cz), V(-0.6, -1, -0.2));
  setHand(p.arms.L.hand, 0.45); setHand(p.arms.R.hand, 0.45);
}
const headPos = p => { p.root.updateMatrixWorld(true); return p.face.getWorldPosition(V(0, 0, 0)); };
const ali = (o = 'ali_grey') => cast('ali_' + o, () => C.makeAli(o));
const mar = (o = 'mar_black') => cast('mar_' + o, () => C.makeMaryam(o));
function chairs(aPos, aRy, mPos, mRy) { const O = sets.office.userData; O.chairA.position.set(aPos.x - Math.sin(aRy) * 0.1, 0, aPos.z - Math.cos(aRy) * 0.1); O.chairA.rotation.y = aRy; O.chairM.position.set(mPos.x - Math.sin(mRy) * 0.1, 0, mPos.z - Math.cos(mRy) * 0.1); O.chairM.rotation.y = mRy; }
function office(mood, props = {}) { if (handPencilM) handPencilM.visible = false; show('office'); officeLight(mood); propsOffice(props); chairs(V(OFFICE.ali.x, 0, 0.02), 0, V(OFFICE.mar.x, 0, 0.02), 0); }
const dofCU = (h, off, o = {}) => ({ pos: h.clone().add(off.clone().multiplyScalar(o.k ?? 1.65)), target: h.clone().add(V(0, -0.02, 0)), focus: h.clone(), fov: 24, aperture: 0.018, ...o });
const laugh = { smile: 0.85, open: 0.22, squint: 0.35, browUp: 0.1 };
const LAP_A = V(-0.47, 0.98, 0.3), LAP_M = V(0.47, 0.98, 0.3);

// two-shot at the desks (01A / 10): ta = Ali turn-to-Maryam 0..1, tm = Maryam turn-to-Ali 0..1
function twoShot(mood, t, G, o) {
  office(mood);
  const a = ali('ali_grey'), m = mar('mar_black');
  seat(a, OFFICE.ali.x, 0.02); seat(m, OFFICE.mar.x, 0.02, 0, 0.5);
  typing(a, OFFICE.ali.x + 0.05, 0.37, t, 1, o.typeA);
  m.spine.rotation.x = 0.06; S.scene.updateMatrixWorld(true);
  if (o.typeM !== undefined) typing(m, OFFICE.mar.x - 0.05, 0.37, t, 4, o.typeM);
  else { m.reach('R', V(OFFICE.mar.x - 0.12, DESK_Y + 0.035, 0.38), V(-0.6, -1, -0.2)); setHand(m.arms.R.hand, 0.4); m.reach('L', V(OFFICE.mar.x + 0.2, DESK_Y + 0.05, 0.3), V(0.7, -1, -0.2)); setHand(m.arms.L.hand, 0.6); }
  breathe(a, t, 0); breathe(m, t, 2);
  a.headTurn(lerp(0.05, 0.42, o.ta), lerp(0.18, 0.04, o.ta) + (o.nodA || 0), 0); m.headTurn(lerp(0.0, -0.36, o.tm), lerp(0.13, 0.04, o.tm) + (o.nodM || 0), lerp(0, 0.05, o.tm));
  ex(a, o.ea, t, 1, lipAt('ali', G)); ex(m, o.em, t, 2, lipAt('mar', G));
  return { pos: V(0, 1.3, 3.25 - (o.push || 0)), target: V(0, 1.4, 0), fov: 50, aperture: 0.006, focus: V(0, 1.2, 0.1), exposure: 1.0,
    after() { a.lookAt(lv(LAP_A, headPos(m), o.ta)); m.lookAt(lv(LAP_M, headPos(a), o.tm)); } };
}

export const SHOTS = {
  '01A'(t, G) {
    const ta = rp(t, 0.15, 0.55), tm = rp(t, 1.0, 1.55);
    return twoShot('day', t, G, { ta, tm, typeA: 1 - rp(t, 0.0, 0.35), typeM: 1 - rp(t, 0.8, 1.2), push: 0.12 * t / 7.2,
      ea: { smile: lerp(0.15, 0.62, rp(t, 6.2, 7.0)), browIn: 0.12 * (1 - ta), browUp: 0.2 * rp(t, 0.5, 0.9) * (1 - rp(t, 4.9, 5.3)) },
      em: { smile: lerp(0.3, 0.8, rp(t, 5.9, 6.9)) - 0.15 * rp(t, 3.6, 3.9) * (1 - rp(t, 5.2, 5.8)), squint: 0.1 + 0.25 * rp(t, 6.0, 6.9), browUp: 0.15 * rp(t, 1.2, 1.6) + 0.25 * rp(t, 3.7, 4.1) * (1 - rp(t, 5.3, 5.9)), browAsym: 0.4 * rp(t, 3.7, 4.1) * (1 - rp(t, 5.3, 5.9)) },
      nodM: 0.06 * Math.sin(Math.max(0, t - 1.85) * 10) * (t > 1.85 && t < 2.5 ? 1 : 0) });
  },
  '10'(t, G) {
    const ta = rp(t, 2.0, 2.7), tm = rp(t, 2.15, 2.85);
    return twoShot('late', t, G, { ta, tm, typeA: 1 - rp(t, 1.6, 2.0), typeM: 1 - rp(t, 1.7, 2.1),
      ea: { smile: lerp(0.15, 0.55, rp(t, 3.0, 4.4)), browUp: 0.15 * rp(t, 2.6, 3.2) }, em: { smile: lerp(0.3, 0.7, rp(t, 3.1, 4.4)), squint: 0.15 * rp(t, 3.5, 4.5) },
      nodA: -0.04 * Math.sin(clamp((t - 4.4) / 0.8) * Math.PI) });
  },
  '02A'(t, G) {
    office('day'); const m = mar('mar_black'); seat(m, OFFICE.mar.x, 0.02); m.spine.rotation.x = 0.04;
    const L = lipAt('mar', G), lo = laughOsc(t) * clamp(L * 1.5);
    S.scene.updateMatrixWorld(true); m.reach('R', V(OFFICE.mar.x - 0.1, DESK_Y + 0.035, 0.38), V(-0.6, -1, -0.2)); m.reach('L', V(OFFICE.mar.x + 0.15, DESK_Y + 0.035, 0.38), V(0.6, -1, -0.2));
    breathe(m, t, 2, 1 + 2 * lo); m.chest.rotation.x += 0.02 * lo;
    m.headTurn(-0.22 + 0.03 * Math.sin(t * 1.3), 0.02 - 0.05 * lo - 0.04 * rp(t, 0, 0.8), 0.05 + 0.02 * Math.sin(t * 2.1));
    ex(m, { smile: 0.62 + 0.2 * clamp(L * 2), squint: 0.42 + 0.15 * lo, open: 0.03, browUp: 0.12 + 0.1 * lo }, t, 3, L * 0.8);
    const h = headPos(m);
    return dofCU(h, V(0.06, 0.03, 0.95 - 0.08 * t / 3.5), { fov: 30, after() { m.lookAt(V(-0.6, 1.25, 0.4)); } });
  },
  '02B'(t, G) {
    office('day'); const a = ali('ali_grey'), m = mar('mar_black'); seat(a, OFFICE.ali.x, 0.02); seat(m, OFFICE.mar.x, 0.02);
    typing(a, OFFICE.ali.x + 0.05, 0.37, t, 1); a.headTurn(0.0, 0.22, 0); ex(a, { smile: 0.15, browIn: 0.2 }, t, 4);
    typing(m, OFFICE.mar.x - 0.05, 0.37, t, 5); m.headTurn(0, 0.15, 0); ex(m, { smile: 0.3 }, t, 5);
    breathe(a, t); breathe(m, t, 2);
    const u = sm(t / 3.5);
    return { pos: V(-2.05, 1.18, 0.62 - 0.4 * u), target: V(-0.2, 1.42, 0.3 - 0.3 * u), focus: headPos(a), fov: 44, aperture: 0.01, after() { a.lookAt(V(-0.47, 0.98, 0.3)); m.lookAt(V(0.47, 0.98, 0.3)); } };
  },
  '03A'(t, G) {
    office('day'); const a = ali('ali_orange'), m = mar('mar_beige'); seat(a, OFFICE.ali.x, 0.02); seat(m, OFFICE.mar.x, 0.02);
    a.spine.rotation.x = 0.18; breathe(a, t); S.scene.updateMatrixWorld(true);
    a.reach('L', V(OFFICE.ali.x + 0.12, DESK_Y + 0.035, 0.36), V(0.6, -1, -0.2)); setHand(a.arms.L.hand, 0.4);
    const w = t * 2.2, pen = V(OFFICE.ali.x - 0.25 + 0.05 * ((w % 1)) - 0.025, DESK_Y + 0.03 + 0.006 * Math.max(0, Math.sin(t * 17)), 0.42 + 0.012 * Math.sin(t * 9) + 0.03 * Math.floor(w % 3) / 3);
    a.reach('R', pen.clone().add(V(-0.02, 0.07, -0.05)), V(-0.7, -1, -0.1)); setHand(a.arms.R.hand, 0.7);
    const pc = handPencil(); pc.visible = true; pc.position.copy(pen); pc.lookAt(pen.clone().add(V(-0.05, 0.14, -0.09)));
    a.headTurn(-0.1 + 0.03 * Math.sin(t * 0.8), 0.38, 0); ex(a, { smile: 0.1, browIn: 0.3 }, t, 6);
    typing(m, OFFICE.mar.x - 0.05, 0.37, t, 7); m.headTurn(0, 0.12, 0); ex(m, { smile: 0.3 }, t, 7);
    const u = sm(t / 5); const P0 = V(-1.38, 1.62, -0.12), TG = V(-0.72, 0.84, 0.46);
    return { pos: lv(P0, TG, 0.16 * u), target: TG, focus: pen, fov: 44, aperture: 0.012, after() { a.lookAt(pen.clone().add(V(0, 0.01, 0))); m.lookAt(V(0.47, 0.98, 0.3)); } };
  },
  '03B'(t, G) {
    office('day', { lapToAli: true, plantBack: true }); const a = ali('ali_blazer'), m = mar('mar_beige');
    seat(a, 0.0, 0.2, 0.55); seat(m, OFFICE.mar.x, 0.02, -0.3); chairs(V(0.0, 0, 0.2), 0.55, V(OFFICE.mar.x, 0, 0.02), -0.3);
    m.spine.rotation.x = 0.08; breathe(m, t, 2); S.scene.updateMatrixWorld(true);
    const pt = 1 - rp(t, 2.6, 3.2) * 0.85;
    m.reach('R', lv(V(0.36, DESK_Y + 0.04, 0.4), V(0.2 + 0.03 * Math.sin(t * 1.4), DESK_Y + 0.13 + 0.015 * Math.sin(t * 2.3), 0.5), pt * rp(t, 0.0, 0.5)), V(-0.5, -1, 0)); setHand(m.arms.R.hand, 0.15, pt > 0.5);
    m.reach('L', V(0.55, DESK_Y + 0.03, 0.35), V(0.6, -1, -0.2));
    a.spine.rotation.x = 0.2; breathe(a, t); S.scene.updateMatrixWorld(true); a.reach('L', V(0.15, DESK_Y + 0.02, 0.5), V(0.5, -1, 0));
    const g = rp(t, 2.5, 3.1) * (1 - rp(t, 4.3, 4.9));
    a.reach('R', lv(V(-0.02, DESK_Y + 0.02, 0.6), V(0.06 + 0.03 * Math.sin(t * 5), DESK_Y + 0.2 + 0.02 * Math.sin(t * 3.7), 0.55), g), V(-0.5, -1, 0), [0, 0, -0.6 * g]); setHand(a.arms.R.hand, lerp(0.4, 0.15, g));
    const talkA = t > 2.6 && t < 4.6 ? mime(t, 3) * 0.7 : 0, talkM = t > 0.3 && t < 2.4 ? mime(t, 1) * 0.7 : 0;
    a.headTurn(0.1 + 0.15 * rp(t, 2.4, 2.9), 0.25 - 0.2 * rp(t, 2.4, 2.9) + 0.03 * Math.sin(t * 6) * (t < 2.2 ? 1 : 0), 0); ex(a, { smile: 0.35, browUp: 0.1 + 0.15 * g }, t, 8, talkA);
    m.headTurn(-0.35 + 0.15 * (1 - rp(t, 2.2, 2.8)), 0.08 * (1 - rp(t, 2.2, 2.8)), 0.04); ex(m, { smile: 0.55 + 0.15 * rp(t, 3.5, 4.5), open: 0.04 }, t, 9, talkM);
    const dx = 0.08 * sm(t / 5);
    return { pos: V(1.55 - dx, 1.32, 2.05 - dx), target: V(0.2, 1.08, 0.2), focus: V(0.3, 1.15, 0.2), fov: 40, aperture: 0.008,
      after() { a.lookAt(lv(V(0.25, 0.95, 0.35), headPos(m), rp(t, 2.4, 2.9))); m.lookAt(lv(V(0.2, 0.95, 0.45), headPos(a), rp(t, 2.2, 2.8))); } };
  },
  '03C'(t, G) {
    office('dusk', { lapToAli: true, extra: true }); const a = ali('ali_orange'), m = mar('mar_beige');
    seat(a, 0.0, 0.2, 0.75); seat(m, OFFICE.mar.x, 0.02, -0.45); chairs(V(0.0, 0, 0.2), 0.75, V(OFFICE.mar.x, 0, 0.02), -0.45);
    breathe(a, t); breathe(m, t, 2); S.scene.updateMatrixWorld(true);
    a.reach('L', V(0.22, DESK_Y + 0.02, 0.45), V(0.5, -1, 0)); a.reach('R', V(0.05, 0.62, 0.38), V(-0.5, -1, 0));
    m.reach('R', V(0.35, DESK_Y + 0.03, 0.4), V(-0.5, -1, 0)); m.reach('L', V(0.62, DESK_Y + 0.03, 0.4), V(0.6, -1, -0.2));
    const lA = rp(t, 2.6, 3.0) * (1 - rp(t, 3.9, 4.6)), talkM = t < 2.4 ? mime(t, 5) * 0.6 : 0;
    a.headTurn(0.25, 0.05 - 0.03 * lA * laughOsc(t), 0); ex(a, { smile: 0.6 + 0.2 * lA, open: 0.06 + 0.12 * lA * laughOsc(t), squint: 0.2 * lA }, t, 10);
    m.headTurn(-0.25, 0 - 0.03 * lA * laughOsc(t + 0.2), 0.05); ex(m, { smile: 0.7 + 0.1 * lA, squint: 0.2 + 0.15 * lA, open: 0.12 * lA * laughOsc(t + 0.2) }, t, 11, talkM);
    const u = sm(t / 5);
    return { pos: V(-0.85 + 0.12 * u, 1.52, 3.3 - 0.1 * u), target: V(0.4, 1.0, 0.2), focus: V(0.3, 1.1, 0.2), fov: 52, aperture: 0.01, vig: 0.5, after() { a.lookAt(headPos(m)); m.lookAt(headPos(a)); } };
  },
  '04A'(t, G) {
    office('day', { pkg: true, plantBack: true, lapToAli: true }); const m = mar('mar_rose'); seat(m, OFFICE.mar.x, 0.02);
    sets.office.userData.lamp.visible = false; sets.office.userData.plantM.visible = false;
    const pk = sets.office.userData.pkg; const pull = rp(t, 1.4, 2.75);
    const settle = Math.exp(-t * 9) * Math.sin(t * 40) * 0.04 * (t < 0.6 ? 1 : 0);
    pk.position.set(0.63 - 0.08 * pull, DESK_Y, 0.76 - 0.26 * pull); pk.rotation.set(settle, 0.35 - 0.25 * pull, settle * 0.5);
    m.spine.rotation.x = 0.12 + 0.2 * rp(t, 0.8, 1.35) - 0.12 * rp(t, 1.6, 2.8); breathe(m, t, 2); S.scene.updateMatrixWorld(true);
    const grab = rp(t, 0.85, 1.35), grabL = rp(t, 0.95, 1.45);
    const hR = lv(V(0.36, DESK_Y + 0.035, 0.34), V(pk.position.x - 0.13, DESK_Y + 0.09, pk.position.z - 0.01), grab);
    const hL = lv(V(0.68, DESK_Y + 0.035, 0.32), V(pk.position.x + 0.13, DESK_Y + 0.09, pk.position.z - 0.02), grabL);
    m.reach('R', hR, V(-0.7, -1, -0.2)); setHand(m.arms.R.hand, lerp(0.4, 0.2, grab)); m.reach('L', hL, V(0.7, -1, -0.2)); setHand(m.arms.L.hand, lerp(0.4, 0.2, grabL));
    m.headTurn(0.05, 0.3, 0); ex(m, { smile: 0.35 + 0.15 * pull, browUp: 0.15 * rp(t, 0.2, 0.6) + 0.15 * rp(t, 1.7, 2.0) }, t, 12, lipAt('mar', G));
    const u = sm(t / 3.5);
    return { pos: V(1.2 - 0.04 * u, 1.66 - 0.03 * u, -0.3 + 0.08 * u), target: V(0.54, 0.78, 0.6), focus: pk.position.clone().add(V(0, 0.08, 0)), fov: 40, aperture: 0.014, after() { m.lookAt(pk.position); } };
  },
  '04B'(t, G) {
    office('day', { pkg: true, plantBack: true, lapToAli: true }); const m = mar('mar_rose'), a = ali('ali_grey'); seat(m, OFFICE.mar.x, 0.02, 0.15); seat(a, OFFICE.ali.x, 0.02);
    typing(a, OFFICE.ali.x + 0.05, 0.37, t, 2, 1 - rp(t, 0, 0.3)); a.headTurn(0.4, 0.08, 0); ex(a, { smile: 0.35 + 0.2 * rp(t, 3.6, 4.3) }, t, 13, lipAt('ali', G));
    const pk = sets.office.userData.pkg; pk.position.set(0.55, DESK_Y, 0.5); pk.rotation.set(0, 0.1, 0);
    m.spine.rotation.x = 0.12; breathe(m, t, 2); S.scene.updateMatrixWorld(true);
    m.reach('R', V(pk.position.x - 0.1, DESK_Y + 0.08, pk.position.z - 0.1), V(-0.6, -1, -0.3)); m.reach('L', V(pk.position.x + 0.12, DESK_Y + 0.07, pk.position.z - 0.08), V(0.6, -1, -0.3));
    const up = rp(t, 1.35, 2.1);
    m.headTurn(lerp(0.15, -0.3, up), lerp(0.36, 0.02, up), lerp(0.05, 0.08, up)); ex(m, { smile: lerp(0.35, 0.82, rp(t, 1.7, 2.6)), squint: lerp(0.1, 0.32, rp(t, 1.9, 2.8)), browUp: 0.1 * up }, t, 14);
    const h = headPos(m); const u = sm(t / 3.5);
    return { pos: V(1.32 - 0.08 * u, 1.12 + 0.02 * u, 1.42 - 0.1 * u), target: h.clone().add(V(0.02, -0.2, 0.12)), focus: h, fov: 34, aperture: 0.016,
      after() { m.lookAt(lv(pk.position.clone().add(V(0, 0.1, 0)), headPos(a), rp(t, 1.25, 1.9))); a.lookAt(headPos(m)); } };
  },
  '05A'(t, G) {
    office('day'); const a = ali('ali_blazer'), m = mar('mar_beige'); seat(a, OFFICE.ali.x, 0.02, -0.9); seat(m, OFFICE.mar.x, 0.02, -0.5); chairs(V(OFFICE.ali.x, 0, 0.02), -0.9, V(OFFICE.mar.x, 0, 0.02), -0.5);
    a.spine.rotation.x = 0.1; breathe(a, t, 0, 1.4); a.headTurn(0.05, 0.25 + 0.03 * Math.sin(t * 0.9), -0.08 - 0.03 * sm(t / 4)); S.scene.updateMatrixWorld(true);
    const h = headPos(a);
    a.reach('R', h.clone().add(V(-0.13 + 0.006 * Math.sin(t * 4), 0.02 + 0.006 * Math.cos(t * 4), 0.01)), V(-0.2, -1, 0.5), [0.2, 1.2, 0]); setHand(a.arms.R.hand, 0.35);
    a.reach('L', V(OFFICE.ali.x + 0.05, DESK_Y + 0.03, 0.35), V(0.6, -1, -0.2));
    ex(a, { smile: -0.15, squint: 0.35 + 0.2 * rp(t, 1, 2.5), browIn: 0.6, lidLow: 0.2 }, t, 15);
    m.spine.rotation.x = 0.05; breathe(m, t, 2); S.scene.updateMatrixWorld(true); m.reach('R', V(0.32, DESK_Y + 0.03, 0.32), V(-0.6, -1, -0.2)); m.reach('L', V(0.6, DESK_Y + 0.03, 0.32), V(0.6, -1, -0.2));
    const lk = rp(t, 1.2, 1.8);
    m.headTurn(lerp(-0.1, -0.5, lk), lerp(0.12, 0.0, lk), 0.05); ex(m, { smile: 0.05, browUp: 0.35 * lk, browIn: 0.2 * lk }, t, 16);
    const P0 = V(-1.95, 1.22, 0.62), TG = V(-0.2, 1.2, 0.0);
    return { pos: lv(P0, TG, 0.12 * sm(t / 4)), target: TG, focus: h, fov: 32, aperture: 0.032, after() { a.lookAt(V(-0.3, 0.8, 0.4)); m.lookAt(lv(LAP_M, h, lk)); } };
  },
  '05B'(t, G) {
    office('day', { glass: true, med: true }); const a = ali('ali_blazer'), m = mar('mar_beige');
    seat(a, OFFICE.ali.x, 0.02);
    const g = sets.office.userData.glass, md = sets.office.userData.med;
    const dn = 1 - Math.pow(1 - clamp(t / 1.0), 2.2);
    g.position.set(-0.16, DESK_Y + 0.14 * (1 - dn), 0.6 + 0.1 * (1 - dn)); md.position.set(-0.3, DESK_Y, 0.66); md.rotation.y = 0.5;
    m.root.position.set(-0.08, 0, 0.98); m.root.rotation.y = Math.PI + 0.2; m.spine.rotation.x = 0.42 - 0.1 * rp(t, 1.5, 2.6); S.scene.updateMatrixWorld(true);
    const away = rp(t, 1.45, 2.4);
    m.reach('L', lv(g.position.clone().add(V(0.045, 0.07, 0)), V(0.05, DESK_Y + 0.3, 0.85), away), V(-0.6, -1, 0.3), [0, 0, 0]); setHand(m.arms.L.hand, lerp(0.55, 0.3, away));
    m.armRest('R');
    a.reach('L', V(-0.36, DESK_Y + 0.035, 0.3), V(0.6, -1, -0.2)); a.reach('R', V(-0.6, DESK_Y + 0.035, 0.34), V(-0.6, -1, -0.2));
    ex(a, { smile: 0 }, t, 17); ex(m, { smile: 0.3 }, t, 18);
    return { pos: V(-0.86, 1.02, 1.12), target: V(-0.2, 0.8, 0.6), focus: V(-0.18, 0.82, 0.6), fov: 36, aperture: 0.012 };
  },
  '05C'(t, G) {
    office('day', { glass: true, med: true }); const a = ali('ali_blazer'), m = mar('mar_beige');
    seat(a, OFFICE.ali.x, 0.02); const g = sets.office.userData.glass, md = sets.office.userData.med; g.position.set(-0.16, DESK_Y, 0.6); md.position.set(-0.3, DESK_Y, 0.66); md.rotation.y = 0.5;
    m.root.position.set(-0.05, 0, 1.12); m.root.rotation.y = Math.PI + 0.25;
    const lift = rp(t, 1.1, 2.3);
    a.spine.rotation.x = 0.1; breathe(a, t); a.headTurn(lerp(0.12, 0.35, lift), lerp(0.5, 0.2, lift), 0.04); S.scene.updateMatrixWorld(true);
    a.reach('L', V(-0.3, DESK_Y + 0.035, 0.3), V(0.6, -1, -0.2)); a.reach('R', V(-0.6, DESK_Y + 0.035, 0.34), V(-0.6, -1, -0.2));
    ex(a, { smile: lerp(0.0, 0.3, rp(t, 2.3, 3.4)), browUp: 0.3 * rp(t, 0.8, 1.6), squint: 0.05 + 0.1 * rp(t, 2.5, 3.5) }, t, 19);
    const h = headPos(a); const eyes = rp(t, 0.8, 1.3);
    return dofCU(h, V(0.42 - 0.04 * sm(t / 4), 0.0, 0.62 - 0.06 * sm(t / 4)), { k: 1.0, fov: 40, aperture: 0.014, after() { a.lookAt(lv(g.position.clone().add(V(0, 0.05, 0)), headPos(m), eyes)); } });
  },
  '06A'(t, G) {
    office('day'); const m = mar('mar_black'); const wk = 1 - rp(t, 0, 1.4);
    m.root.position.set(-1.5 + 0.22 * wk, 0, 0.82); m.root.rotation.y = -Math.PI / 2 - 0.1;
    const ph = t * 7.5; ['L', 'R'].forEach((s, i) => { m.legs[s].hip.rotation.x = 0.28 * wk * Math.sin(ph + i * Math.PI); m.legs[s].knee.rotation.x = 0.25 * wk * Math.max(0, Math.sin(ph + i * Math.PI + 1)); });
    m.root.position.y = 0.012 * wk * Math.abs(Math.sin(ph)); breathe(m, t, 2);
    m.headTurn(0.12, -0.05, 0); ex(m, { smile: 0.2, browUp: 0.1 + 0.15 * rp(t, 1.4, 2.2) }, t, 20);
    const pf = OFFICE.portrait; const u = sm(t / 2.5);
    return { pos: V(-0.92 - 0.12 * u, 1.62, 1.1 - 0.03 * u), target: pf.clone().add(V(0, -0.05, 0.05)), focus: pf, fov: 48, aperture: 0.01, after() { m.lookAt(pf); } };
  },
  '06B'(t, G) {
    office('day'); const m = mar('mar_black'); m.root.position.set(-1.55, 0, 1.12); m.root.rotation.y = -Math.PI / 2; breathe(m, t, 2);
    const back = rp(t, 1.35, 1.75) * (1 - rp(t, 2.25, 2.7)), L = lipAt('mar', G);
    m.headTurn(0.08 + 0.32 * back, -0.06 + 0.04 * back, 0.03); ex(m, { smile: 0.15 + 0.1 * back, open: 0.02, browUp: 0.3 + 0.25 * rp(t, 2.6, 3.2), squint: 0.15 * rp(t, 3.3, 4.0) }, t, 21, L);
    const h = headPos(m); const u = sm(t / 4.5);
    return { pos: V(-2.75 + 0.08 * u, 1.6, 0.98 + 0.02 * u), target: h.clone().add(V(0, -0.05, 0)), focus: h, fov: 34, aperture: 0.016, after() { m.lookAt(lv(V(-2.4, 1.52, 0.95), V(0.5, 1.2, 0.4), back)); } };
  },
  K1(t, G) { return SHOTS['09A'](0.9 + t * 0.6, G); },
  K2(t, G) { return SHOTS['09B'](t * 1.6, G); },
  K3(t, G) { return SHOTS['09Bo'](t * 1.25, G); },
  '06Af'(t, G) { return SHOTS['06A'](2.2 + t * 0.4, G); },
  '06Bf'(t, G) { return SHOTS['06B'](3.9 + t * 0.4, -1); },
};

// ---------------------------------------------------------------- home / flashbacks
function livingLight(old = false) {
  S.scene.environmentIntensity = 0.12;
  const L = old ? sets.livingOld : sets.living; L.userData.winGlow.material.color.set(old ? '#ffe6b8' : '#3c5a92');
  rig('living_' + old, () => {
    hemi('#ffe2bd', '#4a3020', 0.35);
    if (!old) {
      point('#ffb260', 5, V(-2.2, 1.55, -1.4), 0, true);
      spot('#ffd09a', 18, V(0.3, 2.9, 1.2), V(0.6, 0.6, -0.6), 0.9, 1, true);
      area('#ffc98a', 2.0, 1.2, 1.2, V(-1.5, 2.95, 0.5), V(-1.5, 0, 0.5));
    } else {
      sun('#ffd9a0', 2.6, V(2.8, 3.2, -6), V(0, 0.4, 0.2), 3.5, 6);
      area('#ffe2b8', 5, 1.2, 1.4, V(1.2, 1.65, -1.6), V(1.2, 1.2, 0.5));
      area('#ffe8c8', 1.5, 2, 2, V(0, 2.95, 0.6), V(0, 0, 0.6));
    }
  });
}
function sofaSit(p, x, z, ry) { p.root.position.set(x, 0, z); p.root.rotation.y = ry; p.sit(0.56); Object.values(p.legs).forEach(l => { l.hip.rotation.x = -Math.PI / 2 + 0.25; l.knee.rotation.x = Math.PI / 2 - 0.15; }); }
function handsOnLap(p, spread = 0.12) { S.scene.updateMatrixWorld(true); const b = p.pelvis.localToWorld(V(0, 0.08, 0.24)); p.reach('L', p.pelvis.localToWorld(V(spread, 0.07, 0.28)), p.root.localToWorld(V(1, -1, 0)).sub(p.root.position)); p.reach('R', p.pelvis.localToWorld(V(-spread, 0.07, 0.28)), p.root.localToWorld(V(-1, -1, 0)).sub(p.root.position)); return b; }
const mom = () => cast('mom', () => C.makeMother()), dad = () => cast('dad', () => C.makeFather());
const yDadA = () => cast('ydadA', () => C.makeYoungFather('ali')), yFaleh = () => cast('yfaleh', () => C.makeYoungFather('faleh'));
const kidA = () => cast('kidA', () => C.makeYoungAli()), kidM = () => cast('kidM', () => C.makeYoungMaryam());
let pouf;
function getPouf() { if (!pouf) { pouf = mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.4, 32), new THREE.MeshStandardMaterial({ color: '#8a5a3c', roughness: 0.9 })); pouf.position.y = 0.2; sets.living.add(pouf); } return pouf; }
function backdrop(pos, look, tint = '#ffffff') { const b = show('backdrop'); b.position.copy(pos); b.lookAt(look); b.children[0].material.color.set(tint); return b; }

function light09() { rig('09', () => { sun('#fff0d8', 2.4, V(1.5, 4.5, -7), V(0, 0.5, 0), 3, 5); area('#e8f0ff', 6, 1.5, 1.6, V(0, 1.45, -1.55), V(0, 1.2, 0.5)); hemi('#e8eef8', '#6a5a48', 0.3); }); }
Object.assign(SHOTS, {
  '07A'(t, G) {
    show('living'); livingLight(false); sets.living.userData.table.position.set(0, 0, 0.1); const a = ali('ali_home'), mo = mom(), fa = dad();
    sofaSit(a, 0.9, -1.12, 0.25); breathe(a, t); handsOnLap(a); a.headTurn(0.35 - 0.5 * rp(t, 0.6, 1.1) * (1 - rp(t, 3.4, 4.0)), 0.05, 0);
    const lF = 0;
    sofaSit(fa, 2.12, -0.5, -Math.PI / 2); breathe(fa, t, 1, 1 + lF * 2); handsOnLap(fa, 0.1);
    const fT = rp(t, 3.4, 4.1);
    fa.headTurn(lerp(-0.1, -0.45, fT) + 0.0, 0.0 - 0.04 * lF * laughOsc(t), 0); ex(fa, { smile: 0.45 - 0.25 * rp(t, 2.6, 3.4), browUp: 0.15 + 0.25 * fT, browIn: 0.2 * rp(t, 2.6, 3.4) }, t, 22);
    const pf = getPouf(); pf.visible = true; pf.position.set(-0.85, 0.2, 1.55);
    mo.root.position.set(-0.85, 0, 1.6); mo.root.rotation.y = Math.PI - 0.75; mo.sit(0.44); breathe(mo, t, 3); handsOnLap(mo);
    S.scene.updateMatrixWorld(true); const gest = rp(t, 0.4, 0.9) * (1 - rp(t, 3.3, 3.9));
    if (gest > 0.01) mo.reach('R', lv(mo.pelvis.localToWorld(V(-0.12, 0.07, 0.28)), mo.pelvis.localToWorld(V(-0.18, 0.28 + 0.03 * Math.sin(t * 4), 0.36)), gest), mo.root.localToWorld(V(-1, -1, 0)).sub(mo.root.position));
    mo.headTurn(0.25 + 0.05 * Math.sin(t * 2), 0.05, 0); ex(mo, { smile: 0.5 }, t, 23, lipAt('mom', G));
    ex(a, { smile: 0.3 + 0.2 * lF }, t, 24);
    const P0 = V(-1.45, 1.4, 2.95), TG = V(1.45, 0.98, -0.85);
    return { pos: lv(P0, TG, 0.06 * sm(t / 4.5)), target: TG, focus: headPos(a), fov: 55, aperture: 0.012, vig: 0.45,
      after() { a.lookAt(lv(headPos(fa), headPos(mo), rp(t, 0.6, 1.1) * (1 - rp(t, 3.4, 4.0)))); fa.lookAt(lv(headPos(mo), headPos(a), fT)); mo.lookAt(headPos(a)); } };
  },
  '07B'(t, G) {
    show('living'); livingLight(false); const a = ali('ali_home'), fa = dad(); getPouf().visible = false;
    sofaSit(a, 0.9, -1.12, 0.45); breathe(a, t); handsOnLap(a); a.headTurn(0.4, 0.05 - 0.04 * rp(t, 3.0, 3.4), 0.06 * rp(t, 3.0, 3.5)); ex(a, { smile: 0.15 - 0.15 * rp(t, 2.6, 3.2), browUp: 0.35 * rp(t, 2.9, 3.4), open: 0.06 * rp(t, 2.9, 3.4) * (1 - rp(t, 4.5, 5)) }, t, 25, lipAt('ali', G));
    sofaSit(fa, 2.12, -0.5, -Math.PI / 2); fa.spine.rotation.x = 0.12; breathe(fa, t, 1); handsOnLap(fa, 0.1);
    const ans = rp(t, 4.3, 4.8);
    fa.headTurn(-0.6, 0.06 + 0.05 * ans, 0.04 - 0.03 * ans); ex(fa, { smile: lerp(0.25, 0.55, ans), open: 0.04, browUp: 0.25 + 0.15 * rp(t, 1.0, 1.6) * (1 - ans), browIn: 0.1 + 0.1 * ans, squint: 0.15 * ans }, t, 26, lipAt('dad', G));
    const hf = headPos(fa), ha = headPos(a); const d = ha.clone().sub(hf).setY(0).normalize(), pp = V(-d.z, 0, d.x);
    const cp = ha.clone().addScaledVector(d, 1.05 - 0.1 * sm(t / 7.4)).addScaledVector(pp, pp.z > 0 ? 0.42 : -0.42); cp.y = ha.y + 0.06;
    return { pos: cp, target: hf.clone().lerp(ha, 0.2).add(V(0, -0.08, 0)), focus: hf, fov: 34, aperture: 0.014, vig: 0.45, after() { a.lookAt(hf); fa.lookAt(headPos(a)); } };
  },
  '07C'(t, G) {
    S.scene.environmentIntensity = 0.25; const m = mar('mar_black'); backdrop(V(0, 1.5, -1.4), V(0, 1.5, 1), '#c9b8a8'); m.root.visible = true;
    rig('07C', () => { area('#ffe9d6', 6, 1, 1.4, V(-1.0, 1.8, 1.2), V(0, 1.5, 0)); area('#cfe0ff', 2.5, 0.6, 1.4, V(1.2, 1.7, -0.6), V(0, 1.55, 0)); hemi('#ffffff', '#605040', 0.25); });
    m.root.position.set(0, 0, 0); breathe(m, t, 2); m.headTurn(0.08, 0.02 + 0.04 * rp(t, 0.1, 0.4) * (1 - rp(t, 0.5, 0.8)), 0.02); ex(m, { smile: 0.2 + 0.1 * rp(t, 1.6, 2.3), browUp: 0.05 }, t, 27, lipAt('mar', G));
    const h = headPos(m);
    return dofCU(h, V(0.0, 0.02, 0.85 - 0.06 * sm(t / 2.5)), { fov: 25, aperture: 0.01, vig: 0.4, after() { m.lookAt(V(0.12, 1.58, 0.8)); } });
  },
  '07D'(t, G) {
    S.scene.environmentIntensity = 0.25; const a = ali('ali_home'); backdrop(V(0, 1.5, -1.4), V(0, 1.5, 1), '#b0a497'); a.root.visible = true;
    rig('07D', () => { area('#ffe2c4', 6, 1, 1.4, V(1.0, 1.9, 1.2), V(0, 1.6, 0)); area('#cfe0ff', 2.5, 0.6, 1.4, V(-1.2, 1.8, -0.6), V(0, 1.65, 0)); hemi('#ffffff', '#605040', 0.25); });
    const r = rp(t, 0.2, 0.7);
    a.root.position.set(0, 0, 0); breathe(a, t); a.headTurn(-0.05, 0.02 - 0.04 * r, 0); ex(a, { smile: lerp(0.1, 0.0, r), browUp: lerp(0.15, 0.5, r), lidLow: -0.1 * r, open: 0.05 * r }, t, 28, 0, t > 1.0);
    const h = headPos(a);
    return dofCU(h, V(0.0, 0.0, 0.82 - 0.1 * sm(t / 1.7)), { fov: 25, aperture: 0.01, vig: 0.4, after() { a.lookAt(h.clone().add(V(0.09, 0.0, 0.82))); } });
  },
  '08A'(t, G) {
    show('livingOld'); S.scene.environmentIntensity = 0.15; const k = kidA();
    sets.livingOld.userData.winGlow.material.color.set('#fff0d0');
    rig('08A', () => { sun('#ffcf8a', 3, V(4.5, 3.0, -5), V(0.5, 1.0, -0.5), 2, 6); area('#ffd8a8', 6, 1.2, 1.4, V(1.2, 1.6, -1.7), V(0.5, 1.0, -0.4)); area('#ffe6c8', 2, 1, 1, V(-1, 1.5, 1.2), V(0.5, 1.0, -0.5)); hemi('#ffe9cf', '#5a3a28', 0.3); });
    k.root.position.set(0.5, 0, -0.55); k.root.rotation.y = 0.0; breathe(k, t); k.headTurn(-0.05, 0.02, 0);
    const bl = t > 1.2 && t < 1.55 ? Math.sin((t - 1.2) / 0.35 * Math.PI) : 0;
    ex(k, { smile: 0.25 + 0.15 * rp(t, 1.7, 2.6), browUp: 0.15, blink: bl }, t, 29, 0, false);
    const h = headPos(k);
    return dofCU(h, V(0.0, 0.0, 0.82 * 0.93 - 0.08 * sm(t / 3)), { fov: 25, aperture: 0.016, vig: 0.4, after() { k.lookAt(h.clone().add(V(0.09, 0.0, 0.8))); } });
  },
  '08B'(t, G) {
    show('corridor'); S.scene.environmentIntensity = 0.3; const f1 = yDadA(), f2 = yFaleh();
    rig('08B', () => { for (let i = 0; i < 4; i++) area('#eef6ff', 3.0, 0.25, 1.2, V(0, 2.96, -0.5 - i * 3), V(0, 0, -0.5 - i * 3)); hemi('#f2f6ff', '#8a8a7a', 0.5); });
    const w = rp(t, 2.0, 2.8), step = clamp((t - 2.2) / 1.6), ph = (t - 2.2) * 7.5;
    f1.root.position.set(-0.35, 0, -3.0 + 0.32 * sm(step)); f1.root.rotation.y = lerp(1.15, 0.35, w); f2.root.position.set(0.38, 0, -3.15 + 0.32 * sm(step)); f2.root.rotation.y = lerp(-1.25, -0.35, w);
    if (t > 2.2 && t < 3.9) [f1, f2].forEach((f, j) => ['L', 'R'].forEach((s, i) => { const a = Math.sin(ph + i * Math.PI + j) * Math.sin(step * Math.PI); f.legs[s].hip.rotation.x = 0.3 * a; f.legs[s].knee.rotation.x = 0.3 * Math.max(0, -a); f.root.position.y = 0.01 * Math.abs(a); }));
    breathe(f1, t); breathe(f2, t, 2);
    f1.headTurn(0.15 * (1 - w) + 0.3 * w, 0.05, 0); f2.headTurn(-0.1 * (1 - w) - 0.3 * w, 0.05, 0);
    ex(f1, { smile: 0.5, open: 0.05 }, t, 30, t < 1.8 ? mime(t, 2) * 0.6 : 0); ex(f2, { smile: 0.6 }, t, 31, t > 2.2 ? mime(t, 4) * 0.5 : 0);
    S.scene.updateMatrixWorld(true);
    const hs = 1 - rp(t, 1.6, 2.0);
    if (hs > 0.01) {
      const mid = f1.root.position.clone().lerp(f2.root.position, 0.5).add(V(0, 1.02 + 0.025 * Math.sin(t * 10) * (t < 1.5 ? 1 : 0), 0.12));
      f1.reach('L', lv(f1.root.localToWorld(V(0.12, 0.9, 0.1)), mid, hs * rp(t, 0, 0.3)), V(0.5, -1, 0)); setHand(f1.arms.L.hand, 0.3);
      f2.reach('R', lv(f2.root.localToWorld(V(-0.12, 0.9, 0.1)), mid.clone().add(V(0.02, 0, 0)), hs * rp(t, 0, 0.3)), V(-0.5, -1, 0)); setHand(f2.arms.R.hand, 0.3);
    }
    const u = sm(t / 4), fz = -3.05 + 0.32 * sm(step);
    return { pos: V(0.1 - 0.45 * u, 1.55, -0.6), target: V(0 - 0.15 * u, 1.42, -3.1 + 0.3 * u), focus: V(0, 1.55, fz), fov: 42, aperture: 0.012, vig: 0.45,
      after() { f1.lookAt(lv(headPos(f2), V(0, 1.5, 2), w * 0.7)); f2.lookAt(lv(headPos(f1), V(0, 1.5, 2), w * 0.7)); } };
  },
  '08C'(t, G) {
    show('livingOld'); livingLight(true); const f1 = yDadA(), f2 = yFaleh(), mo = mom(), ka = kidA(), km = kidM();
    sofaSit(f1, -0.55, -1.12, 0.15); breathe(f1, t); handsOnLap(f1); f1.headTurn(0.35, 0, 0); ex(f1, { smile: 0.7, open: 0.08 }, t, 32, mime(t, 6) * 0.5);
    sofaSit(f2, 0.45, -1.12, -0.15); breathe(f2, t, 1); handsOnLap(f2); f2.headTurn(-0.3, -0.03 * laughOsc(t) * rp(t, 2, 2.5), 0); ex(f2, { smile: 0.7, open: 0.1 * rp(t, 2, 2.5) * laughOsc(t) }, t, 33);
    sofaSit(mo, -2.12, -0.2, Math.PI / 2); breathe(mo, t, 2); handsOnLap(mo); mo.headTurn(-0.3, 0, 0); ex(mo, { smile: 0.5 }, t, 34);
    sets.livingOld.userData.table.position.set(0, 0, 0.8);
    [[ka, -0.3, -0.05, 0.9], [km, 0.3, 0.0, -0.9]].forEach(([k, x, z, ry]) => { k.root.position.set(x, 0, z); k.root.rotation.y = ry; k.sit(0.1); Object.values(k.legs).forEach(l => { l.hip.rotation.x = -Math.PI / 2 + 0.2; l.knee.rotation.x = Math.PI / 2 + 0.3; }); handsOnLap(k, 0.06); });
    const lo = laughOsc(t * 1.1);
    ka.chest.rotation.x = 0.04 * lo; km.chest.rotation.x = 0.03 * laughOsc(t + 0.3);
    ex(ka, { ...laugh, open: 0.15 + 0.2 * lo }, t, 35); ex(km, { smile: 0.8, squint: 0.3, open: 0.1 * laughOsc(t + 0.3) }, t, 36);
    ka.headTurn(0, 0.15 - 0.06 * lo, 0); km.headTurn(0.1, 0.1 - 0.04 * laughOsc(t + 0.3), 0.05 * Math.sin(t * 2));
    const fp = rp(t, 1.0, 2.4), tray = sets.livingOld.userData.tray; tray.updateMatrixWorld(true); const tp = tray.getWorldPosition(V(0, 0, 0)).add(V(0, 0.05, 0));
    const u = sm(t / 5);
    return { pos: V(0.12, 0.72 + 0.03 * u, 1.62 - 0.12 * u), target: V(0.1, 0.75, -0.9), focus: lv(tp, V(0, 0.55, 0.0), fp), fov: 54, aperture: 0.014, vig: 0.45,
      after() { f1.lookAt(headPos(f2)); f2.lookAt(headPos(f1)); mo.lookAt(headPos(f1)); ka.lookAt(headPos(km)); km.lookAt(headPos(ka)); } };
  },
  '09A'(t, G) {
    show('child'); S.scene.environmentIntensity = 0.25; const k = kidM();
    light09();
    const cl = clamp((t - 0.25) / 0.6); const lid = sets.child.userData.lid; lid.rotation.x = -1.9 * (1 - cl * cl) + (cl >= 1 ? 0.02 * Math.exp(-(t - 0.85) * 18) * Math.sin((t - 0.85) * 60) : 0);
    k.root.position.set(0.0, 0, -1.22); k.root.rotation.y = Math.PI; breathe(k, t); k.headTurn(0.1 + 0.25 * rp(t, 2.4, 3.6), -0.1, 0); ex(k, { smile: 0.0 }, t, 37);
    S.scene.updateMatrixWorld(true); k.reach('L', V(0.13, 0.68, -1.47), V(1, -1, 0.3)); k.reach('R', V(-0.13, 0.68 + 0.01 * Math.sin(t * 1.3), -1.47), V(-1, -1, 0.3)); setHand(k.arms.L.hand, 0.35); setHand(k.arms.R.hand, 0.35);
    const fp = rp(t, 1.1, 2.4), bag = V(0.55, 0.38, 0.9), u = sm(clamp((t - 1.0) / 3.5));
    return { pos: lv(V(1.0, 0.74, 2.1), V(0.45, 0.95, 0.75), u), target: lv(V(0.0, 1.05, -1.4), V(0.0, 1.15, -1.5), u), focus: lv(bag, V(0, 0.95, -1.2), fp), fov: 46, aperture: 0.016, vig: 0.45 };
  },
  '09B'(t, G) {
    show('child'); S.scene.environmentIntensity = 0.25; sets.child.userData.lid.rotation.x = 0;
    light09();
    const e = sm(t / 3) * 0.5 + t / 3 * 0.5;
    return { pos: V(0, 1.45, 1.75 - 2.15 * e), target: V(0, 1.45, -1.6), fov: 50, aperture: 0.0, vig: 0.4 };
  },
  '09Bo'(t, G) {
    office('day');
    const W = OFFICE.win; const e = sm(t);
    return { pos: V(W.x - 2.3 - 0.9 * e, W.y, W.z), target: V(W.x, W.y, W.z), fov: 50, aperture: 0.0, vig: 0.4 };
  },
  '11'(t, G) {
    show('outdoor'); S.scene.environmentIntensity = 0.7; const a = ali('ali_selfie'), m = mar('mar_selfie');
    rig('11', () => { sun('#fff6ea', 3.2, V(3, 6, 4), V(0, 1.2, 0), 2, 3); hemi('#9ec4f0', '#b8b0a0', 0.6); });
    const lg = rp(t, 5.3, 5.8), lo = laughOsc(t) * lg, lo2 = laughOsc(t + 0.25) * lg;
    a.root.position.set(0.19, 0, 0); a.root.rotation.y = -0.12; m.root.position.set(-0.25, 0, 0.06); m.root.rotation.y = 0.12;
    a.spine.rotation.set(0.05, 0, 0.06); m.spine.rotation.set(0, 0, -0.08); breathe(a, t, 0, 1 + 2 * lg); breathe(m, t, 2, 1 + 2 * lg);
    a.chest.rotation.x += 0.025 * lo; m.chest.rotation.x += 0.02 * lo2;
    S.scene.updateMatrixWorld(true);
    const cam = V(-0.05, 1.32, 1.02).add(shake(t, 0.006, 1.3));
    a.reach('R', V(0.12, 1.06, 0.62).add(shake(t, 0.006, 1.3)), V(-1, -0.6, 0)); setHand(a.arms.R.hand, 0.6);
    m.reach('L', V(0.02, 1.15, 0.3), V(1, -1, 0.4)); setHand(m.arms.L.hand, 0.35);
    const lookM = rp(t, 2.3, 2.8) * (1 - rp(t, 4.6, 5.2)), lookA = rp(t, 0.15, 0.5) * (1 - rp(t, 2.1, 2.5));
    a.headTurn(-0.12 + 0.12 * lookM + 0.08 * lg, -0.12 - 0.07 * lo - 0.05 * lg, 0.12 + 0.03 * lg); m.headTurn(0.18 + 0.12 * lookA + 0.06 * lg, -0.12 - 0.07 * lo2 - 0.04 * lg, -0.12 - 0.05 * lg);
    const LA = lipAt('ali', G), LM = lipAt('mar', G);
    ex(a, { smile: lerp(0.55, 0.9, lg), open: 0.05 + 0.34 * lo, squint: 0.15 + 0.2 * lg, browUp: 0.1 }, t, 38, LA);
    ex(m, { smile: lerp(0.6, 0.9, Math.max(lg, rp(t, 4.4, 5.0))), open: 0.06 + 0.36 * lo2, squint: 0.15 + 0.2 * lg, browUp: 0.1 }, t, 39, LM);
    return { pos: cam, target: V(-0.05, 1.6, 0.0).add(shake(t + 3, 0.01, 1.1)), focus: V(0, 1.55, 0.02), fov: 72, aperture: 0.0, vig: 0.3, roll: 0.01 * Math.sin(t * 1.1),
      after() { a.lookAt(lv(cam, headPos(m), lookM)); m.lookAt(lv(cam, headPos(a), lookA)); } };
  },
});
