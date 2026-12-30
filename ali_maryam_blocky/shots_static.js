import * as THREE from 'three';
import { V, setHand, mesh } from './people.js';
import * as C from './chars.js';
import * as SET from './sets.js';
const { OFFICE } = SET;
let S, sets = {}, lights = [];
const cache = {};

export function buildSets(ctx) {
  S = ctx;
  sets.office = SET.buildOffice(); sets.living = SET.buildLiving(false); sets.livingOld = SET.buildLiving(true);
  sets.corridor = SET.buildCorridor(); sets.child = SET.buildChildRoom(); sets.outdoor = SET.buildOutdoor();
  const bgT = SET.tex(512, 1024, (g, w, h) => { const r = g.createRadialGradient(w * 0.55, h * 0.4, 20, w / 2, h / 2, h * 0.7); r.addColorStop(0, '#8d8378'); r.addColorStop(1, '#3a3530'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
  const bd = new THREE.Group(); bd.add(mesh(new THREE.PlaneGeometry(6, 8), new THREE.MeshStandardMaterial({ map: bgT, roughness: 1 }), false, true)); sets.backdrop = bd;
  Object.values(sets).forEach(s => { s.visible = false; S.scene.add(s); });
  // extra empty desks / chairs (seen in wide shots)
  const ex = new THREE.Group(); sets.office.add(ex); sets.office.userData.extra = ex;
}
function show(name) { Object.entries(sets).forEach(([k, s]) => s.visible = k === name); Object.values(cache).forEach(p => p.root.visible = false); return sets[name]; }
function cast(k, f) { const p = (cache[k] ||= (() => { const q = f(); S.scene.add(q.root); return q; })()); p.root.visible = true; reset(p); return p; }
function reset(p) {
  p.root.position.set(0, 0, 0); p.root.rotation.set(0, 0, 0); p.pelvis.position.y = 0.9 * p.P.height; p.spine.rotation.set(0, 0, 0); p.chest.rotation.set(0, 0, 0); p.neck.rotation.set(0, 0, 0);
  Object.values(p.legs).forEach(l => { l.hip.rotation.set(0, 0, 0); l.knee.rotation.set(0, 0, 0); });
  if (p.skirt) { p.skirt.scale.set(1, 1, 1); p.skirt.position.set(0, 0, 0); p.skirt.rotation.set(0, 0, 0); }
  p.armRest('L'); p.armRest('R'); setHand(p.arms.L.hand, 0.25); setHand(p.arms.R.hand, 0.25); p.headTurn(0, 0, 0);
}
function clearLights() { lights.forEach(l => { S.scene.remove(l); if (l.target) S.scene.remove(l.target); }); lights = []; }
function add(l, tgt) { S.scene.add(l); if (tgt && l.target) { l.target.position.copy(tgt); S.scene.add(l.target); } lights.push(l); return l; }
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

// ---------------------------------------------------------------- office lighting moods
function officeLight(mood = 'day') {
  clearLights(); const O = sets.office, W = OFFICE.win;
  O.userData.sky.material.map = SET.skylineTex(mood === 'late' ? 'late' : mood === 'dusk' ? 'dusk' : 'day');
  const lamp = O.userData.lamp.userData.bulb.material; lamp.color.set(mood === 'dusk' ? '#fff0c8' : '#cfcfcf');
  if (mood === 'day') {
    S.scene.environmentIntensity = 0.35;
    sun('#fff4e6', 2.6, V(6, 3.6, 2.6), V(0, 0.9, -0.3), 3.5, 4);
    area('#eef4ff', 6, W.w, W.h, V(W.x - 0.05, W.y, W.z), V(0, 1.2, W.z));
    area('#fff7ec', 2.0, 0.6, 0.6, V(-1, 3.05, 0.6), V(-1, 0, 0.6)); area('#fff7ec', 2.0, 0.6, 0.6, V(1, 3.05, 0.6), V(1, 0, 0.6));
    hemi('#e8eef8', '#9a8670', 0.35);
  } else if (mood === 'late') {
    S.scene.environmentIntensity = 0.28;
    sun('#ffbe80', 4.5, V(6, 2.2, 3.4), V(0, 1.2, -0.9), 3.5, 5);
    area('#ffd9a8', 5, W.w, W.h, V(W.x - 0.05, W.y, W.z), V(0, 1.2, W.z));
    area('#ffe8cc', 1.2, 0.6, 0.6, V(-1, 3.05, 0.6), V(-1, 0, 0.6)); area('#ffe8cc', 1.2, 0.6, 0.6, V(1, 3.05, 0.6), V(1, 0, 0.6));
    hemi('#f6dcc0', '#7a5a40', 0.3);
  } else { // blue dusk, one warm lamp
    S.scene.environmentIntensity = 0.05;
    area('#5f7bd0', 3.5, W.w, W.h, V(W.x - 0.05, W.y, W.z), V(0, 1.0, W.z));
    hemi('#3a4f8a', '#1a1a2a', 0.35);
    const b = O.userData.lamp.userData.bulb; b.updateMatrixWorld(true); const bp = b.getWorldPosition(V(0, 0, 0));
    point('#ffb766', 1.6, bp.clone().add(V(0, -0.04, 0)), 0, true);
    spot('#ffc07a', 6, bp.clone().add(V(0, 0.02, 0)), V(0.35, 0.9, 0.2), 1.0, 1, true);
  }
}
function propsOffice(o = {}) {
  const O = sets.office;
  const L = O.userData.lapM; L.position.set(OFFICE.mar.x - 0.05, OFFICE.deskH, 0.42); L.rotation.y = Math.PI;
  if (o.lapToAli) { L.position.set(OFFICE.mar.x - 0.3, OFFICE.deskH, 0.36); L.rotation.y = Math.PI - 0.75; }
  ['pkg', 'glass', 'med'].forEach(k => { if (O.userData[k]) O.userData[k].visible = false; });
  const mk = (k, f) => (O.userData[k] ||= (() => { const m = f(); O.add(m); return m; })());
  if (o.pkg) { const p = mk('pkg', SET.packageBox); p.visible = true; p.position.set(OFFICE.mar.x + 0.06, OFFICE.deskH, 0.68); p.rotation.y = 0.25; }
  O.userData.plantM.position.set(OFFICE.mar.x + 0.38, OFFICE.deskH, 0.7); if (o.plantBack) O.userData.plantM.position.set(OFFICE.mar.x + 0.4, OFFICE.deskH, 0.2);
  if (o.glass) { const g = mk('glass', SET.waterGlass); g.visible = true; g.position.set(OFFICE.ali.x + 0.3, OFFICE.deskH, 0.5); }
  if (o.med) { const m = mk('med', SET.medicine); m.visible = true; m.position.set(OFFICE.ali.x + 0.44, OFFICE.deskH, 0.5); m.rotation.y = -0.4; }
  const ex = O.userData.extra; ex.clear();
  if (o.extra) { // empty colleague desks in the foreground (dusk wide)
    [[-1.55, 2.3, 0.15], [1.45, 2.5, -0.1]].forEach(([x, z, r], i) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.PI + r; ex.add(g);
      const d = new THREE.Group(); g.add(d); const tm = new THREE.MeshStandardMaterial({ color: '#d8c3a5', roughness: 0.55 });
      d.add(Object.assign(mesh(new THREE.BoxGeometry(1.2, 0.035, 0.65), tm), {})); d.children[0].position.y = 0.735;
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

// ---------------------------------------------------------------- posing helpers
const DESK_Y = OFFICE.deskH;
function seat(p, x, z, ry = 0, seatY = 0.5) { p.root.position.set(x, 0, z); p.root.rotation.y = ry; p.sit(seatY); return p; }
function typing(p, cx, cz) { // hands on a keyboard centred at world (cx, cz)
  p.spine.rotation.x = 0.12; S.scene.updateMatrixWorld(true);
  p.reach('L', V(cx + 0.09, DESK_Y + 0.035, cz), V(0.6, -1, -0.2)); p.reach('R', V(cx - 0.09, DESK_Y + 0.035, cz), V(-0.6, -1, -0.2));
  setHand(p.arms.L.hand, 0.45); setHand(p.arms.R.hand, 0.45);
}
const headPos = p => { p.root.updateMatrixWorld(true); return p.face.getWorldPosition(V(0, 0, 0)); };

// outfits per shot
const ali = (o = 'ali_grey') => cast('ali_' + o, () => C.makeAli(o));
const mar = (o = 'mar_black') => cast('mar_' + o, () => C.makeMaryam(o));

function twoShotBase(mood) {
  show('office'); officeLight(mood); propsOffice({});
  const a = ali('ali_grey'), m = mar('mar_black');
  seat(a, OFFICE.ali.x, 0.02); seat(m, OFFICE.mar.x, 0.02, 0, 0.5);
  typing(a, OFFICE.ali.x + 0.05, 0.37);
  m.spine.rotation.x = 0.06; S.scene.updateMatrixWorld(true);
  m.reach('R', V(OFFICE.mar.x - 0.12, DESK_Y + 0.035, 0.38), V(-0.6, -1, -0.2)); setHand(m.arms.R.hand, 0.4);
  m.reach('L', V(OFFICE.mar.x + 0.2, DESK_Y + 0.05, 0.3), V(0.7, -1, -0.2)); setHand(m.arms.L.hand, 0.6);
  a.headTurn(0.05, 0.18, 0); m.headTurn(-0.35, 0.05, 0.04);
  a.setExpr({ smile: 0.2, browIn: 0.15 }); m.setExpr({ smile: 0.55, squint: 0.1 });
  return { a, m };
}

export const SHOTS = {
  '01A'() {
    const { a, m } = twoShotBase('day');
    return { pos: V(0, 1.3, 3.25), target: V(0, 1.4, 0), fov: 50, aperture: 0.006, focus: V(0, 1.2, 0.1),
      after() { a.lookAt(V(-0.55, 0.9, 0.42)); m.lookAt(headPos(a)); } };
  },
  '10'() {
    const { a, m } = twoShotBase('late');
    return { pos: V(0, 1.3, 3.25), target: V(0, 1.4, 0), fov: 50, aperture: 0.006, focus: V(0, 1.2, 0.1), exposure: 1.0,
      after() { a.lookAt(V(-0.55, 0.9, 0.42)); m.lookAt(headPos(a)); } };
  },
};

// ================================================================ remaining shots
function chairs(aPos, aRy, mPos, mRy) { const O = sets.office.userData; O.chairA.position.set(aPos.x - Math.sin(aRy) * 0.1, 0, aPos.z - Math.cos(aRy) * 0.1); O.chairA.rotation.y = aRy; O.chairM.position.set(mPos.x - Math.sin(mRy) * 0.1, 0, mPos.z - Math.cos(mRy) * 0.1); O.chairM.rotation.y = mRy; }
function office(mood, props = {}) { show('office'); officeLight(mood); propsOffice(props); chairs(V(OFFICE.ali.x, 0, 0.02), 0, V(OFFICE.mar.x, 0, 0.02), 0); }
const dofCU = (h, off, o = {}) => ({ pos: h.clone().add(off), target: h.clone().add(V(0, -0.02, 0)), focus: h.clone(), fov: 24, aperture: 0.018, ...o });
const laugh = { smile: 0.85, open: 0.22, squint: 0.35, browUp: 0.1 };

Object.assign(SHOTS, {
  '02A'() {
    office('day'); const m = mar('mar_black'); seat(m, OFFICE.mar.x, 0.02); m.spine.rotation.x = 0.04;
    S.scene.updateMatrixWorld(true); m.reach('R', V(OFFICE.mar.x - 0.1, DESK_Y + 0.035, 0.38), V(-0.6, -1, -0.2)); m.reach('L', V(OFFICE.mar.x + 0.15, DESK_Y + 0.035, 0.38), V(0.6, -1, -0.2));
    m.headTurn(-0.22, 0.02, 0.05); m.setExpr({ smile: 0.62, squint: 0.42, open: 0.03, browUp: 0.12 });
    const h = headPos(m);
    return dofCU(h, V(0.06, 0.03, 0.95), { fov: 30, after() { m.lookAt(V(-0.6, 1.25, 0.4)); } });
  },
  '02B'() {
    office('day'); const a = ali('ali_grey'), m = mar('mar_black'); seat(a, OFFICE.ali.x, 0.02); seat(m, OFFICE.mar.x, 0.02);
    typing(a, OFFICE.ali.x + 0.05, 0.37); a.headTurn(0.0, 0.22, 0); a.setExpr({ smile: 0.15, browIn: 0.2 });
    typing(m, OFFICE.mar.x - 0.05, 0.37); m.headTurn(0, 0.15, 0); m.setExpr({ smile: 0.3 });
    return { pos: V(-2.05, 1.18, 0.42), target: V(-0.2, 1.42, 0.15), focus: headPos(a), fov: 44, aperture: 0.01, after() { a.lookAt(V(-0.47, 0.98, 0.3)); m.lookAt(V(0.47, 0.98, 0.3)); } };
  },
  '03A'() {
    office('day'); const a = ali('ali_orange'), m = mar('mar_beige'); seat(a, OFFICE.ali.x, 0.02); seat(m, OFFICE.mar.x, 0.02);
    a.spine.rotation.x = 0.18; S.scene.updateMatrixWorld(true);
    a.reach('L', V(OFFICE.ali.x + 0.12, DESK_Y + 0.035, 0.36), V(0.6, -1, -0.2)); setHand(a.arms.L.hand, 0.4);
    a.reach('R', V(OFFICE.ali.x - 0.25, DESK_Y + 0.03, 0.42), V(-0.7, -1, -0.1)); setHand(a.arms.R.hand, 0.7);
    const pn = sets.office.children.find(c => c.userData.isPencil); if (pn) pn.visible = false;
    a.headTurn(-0.1, 0.35, 0); a.setExpr({ smile: 0.1, browIn: 0.3 });
    typing(m, OFFICE.mar.x - 0.05, 0.37); m.headTurn(0, 0.12, 0); m.setExpr({ smile: 0.3 });
    return { pos: V(-1.1, 1.5, -0.42), target: V(-0.05, 0.88, 0.6), focus: V(-0.45, 0.86, 0.42), fov: 50, aperture: 0.008, after() { a.lookAt(V(-0.7, 0.77, 0.45)); m.lookAt(V(0.47, 0.98, 0.3)); } };
  },
  '03B'() {
    office('day', { lapToAli: true, plantBack: true }); const a = ali('ali_blazer'), m = mar('mar_beige');
    seat(a, 0.0, 0.2, 0.55); seat(m, OFFICE.mar.x, 0.02, -0.3); chairs(V(0.0, 0, 0.2), 0.55, V(OFFICE.mar.x, 0, 0.02), -0.3);
    m.spine.rotation.x = 0.08; S.scene.updateMatrixWorld(true); m.reach('R', V(0.2, DESK_Y + 0.13, 0.5), V(-0.5, -1, 0)); setHand(m.arms.R.hand, 0.15, true);
    m.reach('L', V(0.55, DESK_Y + 0.03, 0.35), V(0.6, -1, -0.2));
    a.spine.rotation.x = 0.2; S.scene.updateMatrixWorld(true); a.reach('L', V(0.15, DESK_Y + 0.02, 0.5), V(0.5, -1, 0)); a.reach('R', V(-0.02, DESK_Y + 0.02, 0.6), V(-0.5, -1, 0));
    a.headTurn(0.1, 0.25, 0); a.setExpr({ smile: 0.35, browUp: 0.1 });
    m.headTurn(-0.35, 0.0, 0.04); m.setExpr({ smile: 0.6, open: 0.12 });
    return { pos: V(1.55, 1.32, 2.05), target: V(0.2, 1.08, 0.2), focus: V(0.3, 1.15, 0.2), fov: 40, aperture: 0.008, after() { a.lookAt(V(0.25, 0.95, 0.35)); m.lookAt(headPos(a)); } };
  },
  '03C'() {
    office('dusk', { lapToAli: true, extra: true }); const a = ali('ali_orange'), m = mar('mar_beige');
    seat(a, 0.0, 0.2, 0.75); seat(m, OFFICE.mar.x, 0.02, -0.45); chairs(V(0.0, 0, 0.2), 0.75, V(OFFICE.mar.x, 0, 0.02), -0.45);
    S.scene.updateMatrixWorld(true); a.reach('L', V(0.22, DESK_Y + 0.02, 0.45), V(0.5, -1, 0)); a.reach('R', V(0.05, 0.62, 0.38), V(-0.5, -1, 0));
    m.reach('R', V(0.35, DESK_Y + 0.03, 0.4), V(-0.5, -1, 0)); m.reach('L', V(0.62, DESK_Y + 0.03, 0.4), V(0.6, -1, -0.2));
    a.headTurn(0.25, 0.05, 0); a.setExpr({ smile: 0.6, open: 0.15 }); m.headTurn(-0.25, 0, 0.05); m.setExpr({ smile: 0.7, squint: 0.2 });
    return { pos: V(-0.85, 1.52, 3.3), target: V(0.4, 1.0, 0.2), focus: V(0.3, 1.1, 0.2), fov: 52, aperture: 0.01, vig: 0.5, after() { a.lookAt(headPos(m)); m.lookAt(headPos(a)); } };
  },
  '04A'() {
    office('day', { pkg: true, plantBack: true }); const m = mar('mar_rose'); seat(m, OFFICE.mar.x, 0.02);
    m.spine.rotation.x = 0.3; S.scene.updateMatrixWorld(true); const pk = sets.office.userData.pkg;
    m.reach('R', V(pk.position.x - 0.12, DESK_Y + 0.15, pk.position.z - 0.02), V(-0.6, -1, -0.3)); setHand(m.arms.R.hand, 0.15);
    m.reach('L', V(OFFICE.mar.x + 0.15, DESK_Y + 0.035, 0.36), V(0.6, -1, -0.2));
    m.setExpr({ smile: 0.4 });
    return { pos: V(-0.2, 0.9, 1.5), target: V(0.48, 0.88, 0.6), fov: 28, focus: pk.position.clone().add(V(0, 0.07, 0)), fov: 32, aperture: 0.016, after() { m.lookAt(pk.position); } };
  },
  '04B'() {
    office('day', { pkg: true, plantBack: true }); const m = mar('mar_rose'), a = ali('ali_grey'); seat(m, OFFICE.mar.x, 0.02, 0.15); seat(a, OFFICE.ali.x, 0.02);
    typing(a, OFFICE.ali.x + 0.05, 0.37); a.setExpr({ smile: 0.2 });
    m.spine.rotation.x = 0.12; S.scene.updateMatrixWorld(true); const pk = sets.office.userData.pkg;
    m.reach('R', V(pk.position.x - 0.1, DESK_Y + 0.08, pk.position.z - 0.1), V(-0.6, -1, -0.3)); m.reach('L', V(pk.position.x + 0.12, DESK_Y + 0.07, pk.position.z - 0.08), V(0.6, -1, -0.3));
    m.headTurn(0.15, 0.32, 0.05); m.setExpr({ smile: 0.48, squint: 0.15 });
    const h = headPos(m);
    return { pos: V(1.32, 1.12, 1.42), target: h.clone().add(V(0.02, -0.24, 0.12)), focus: h, fov: 34, aperture: 0.016, after() { m.lookAt(pk.position.clone().add(V(0, 0.1, 0))); a.lookAt(V(-0.47, 0.98, 0.3)); } };
  },
  '05A'() {
    office('day'); const a = ali('ali_blazer'), m = mar('mar_beige'); seat(a, OFFICE.ali.x, 0.02, -0.9); seat(m, OFFICE.mar.x, 0.02, -0.5); chairs(V(OFFICE.ali.x, 0, 0.02), -0.9, V(OFFICE.mar.x, 0, 0.02), -0.5);
    a.spine.rotation.x = 0.1; a.headTurn(0.05, 0.25, -0.08); S.scene.updateMatrixWorld(true);
    const h = headPos(a);
    a.reach('R', h.clone().add(V(-0.13, 0.02, 0.01)), V(-0.2, -1, 0.5), [0.2, 1.2, 0]); setHand(a.arms.R.hand, 0.35);
    a.reach('L', V(OFFICE.ali.x + 0.05, DESK_Y + 0.03, 0.35), V(0.6, -1, -0.2));
    a.setExpr({ smile: -0.15, squint: 0.35, browIn: 0.6, lidLow: 0.2 });
    m.spine.rotation.x = 0.05; S.scene.updateMatrixWorld(true); m.reach('R', V(0.32, DESK_Y + 0.03, 0.32), V(-0.6, -1, -0.2)); m.reach('L', V(0.6, DESK_Y + 0.03, 0.32), V(0.6, -1, -0.2));
    m.headTurn(-0.5, 0.0, 0.05); m.setExpr({ smile: 0.05, browUp: 0.35, browIn: 0.2 });
    return { pos: V(-1.95, 1.22, 0.62), target: V(-0.2, 1.2, 0.0), focus: h, fov: 32, aperture: 0.032, after() { a.lookAt(V(-0.3, 0.8, 0.4)); m.lookAt(h); } };
  },
  '05B'() {
    office('day', { glass: true, med: true }); const a = ali('ali_blazer'), m = mar('mar_beige');
    seat(a, OFFICE.ali.x, 0.02);
    const g = sets.office.userData.glass, md = sets.office.userData.med; g.position.set(-0.16, DESK_Y, 0.6); md.position.set(-0.3, DESK_Y, 0.66); md.rotation.y = 0.5;
    m.root.position.set(-0.08, 0, 0.98); m.root.rotation.y = Math.PI + 0.2; m.spine.rotation.x = 0.42; S.scene.updateMatrixWorld(true);
    m.reach('L', V(-0.16 + 0.045, DESK_Y + 0.07, 0.6 + 0.0), V(-0.6, -1, 0.3), [0, 0, 0]); setHand(m.arms.L.hand, 0.55);
    m.armRest('R');
    a.reach('L', V(-0.36, DESK_Y + 0.035, 0.3), V(0.6, -1, -0.2)); a.reach('R', V(-0.6, DESK_Y + 0.035, 0.34), V(-0.6, -1, -0.2));
    return { pos: V(-0.72, 0.92, 0.98), target: V(-0.2, 0.8, 0.6), focus: V(-0.18, 0.82, 0.6), fov: 32, aperture: 0.012 };
  },
  '05C'() {
    office('day', { glass: true, med: true }); const a = ali('ali_blazer'), m = mar('mar_beige');
    seat(a, OFFICE.ali.x, 0.02); const g = sets.office.userData.glass, md = sets.office.userData.med; g.position.set(-0.16, DESK_Y, 0.6); md.position.set(-0.3, DESK_Y, 0.66); md.rotation.y = 0.5;
    m.root.position.set(-0.05, 0, 1.12); m.root.rotation.y = Math.PI + 0.25;
    a.spine.rotation.x = 0.1; a.headTurn(0.35, 0.28, 0.04); S.scene.updateMatrixWorld(true);
    a.reach('L', V(-0.3, DESK_Y + 0.035, 0.3), V(0.6, -1, -0.2)); a.reach('R', V(-0.6, DESK_Y + 0.035, 0.34), V(-0.6, -1, -0.2));
    a.setExpr({ smile: 0.12, browUp: 0.3, squint: 0.05 });
    const h = headPos(a);
    return dofCU(h, V(0.32, -0.04, 0.72), { fov: 27, aperture: 0.014, after() { a.lookAt(headPos(m)); } });
  },
  '06A'() {
    office('day'); const m = mar('mar_black'); m.root.position.set(-1.5, 0, 0.82); m.root.rotation.y = -Math.PI / 2 - 0.1; m.headTurn(0.12, -0.05, 0);
    m.setExpr({ smile: 0.2, browUp: 0.1 });
    const pf = OFFICE.portrait;
    return { pos: V(-1.0, 1.6, 0.97), target: pf.clone().add(V(0, -0.03, 0.02)), focus: pf, fov: 50, aperture: 0.01, after() { m.lookAt(pf); } };
  },
  '06B'() {
    office('day'); const m = mar('mar_black'); m.root.position.set(-1.55, 0, 1.12); m.root.rotation.y = -Math.PI / 2; m.headTurn(0.08, -0.06, 0.03);
    m.setExpr({ smile: 0.15, open: 0.08, browUp: 0.45 });
    const h = headPos(m);
    return { pos: V(-2.35, 1.58, 1.0), target: h.clone().add(V(0, -0.03, 0)), focus: h, fov: 30, aperture: 0.016, after() { m.lookAt(V(-2.4, 1.52, 0.95)); } };
  },
});

// ---------------------------------------------------------------- home / flashbacks
function livingLight(old = false) {
  clearLights(); S.scene.environmentIntensity = 0.12;
  hemi('#ffe2bd', '#4a3020', 0.35);
  if (!old) { // evening: warm lamps, blue window
    point('#ffb260', 5, V(-2.2, 1.55, -1.4), 0, true);
    spot('#ffd09a', 18, V(0.3, 2.9, 1.2), V(0.6, 0.6, -0.6), 0.9, 1, true);
    area('#ffc98a', 2.0, 1.2, 1.2, V(-1.5, 2.95, 0.5), V(-1.5, 0, 0.5));
    sets.living.userData.winGlow.material.color.set('#3c5a92');
  } else { // afternoon sun through lace
    sun('#ffd9a0', 2.6, V(2.8, 3.2, -6), V(0, 0.4, 0.2), 3.5, 6);
    area('#ffe2b8', 5, 1.2, 1.4, V(1.2, 1.65, -1.6), V(1.2, 1.2, 0.5));
    area('#ffe8c8', 1.5, 2, 2, V(0, 2.95, 0.6), V(0, 0, 0.6));
    sets.livingOld.userData.winGlow.material.color.set('#ffe6b8');
  }
}
function sofaSit(p, x, z, ry) { p.root.position.set(x, 0, z); p.root.rotation.y = ry; p.sit(0.56); Object.values(p.legs).forEach(l => { l.hip.rotation.x = -Math.PI / 2 + 0.25; l.knee.rotation.x = Math.PI / 2 - 0.15; }); }
function handsOnLap(p, spread = 0.12) { S.scene.updateMatrixWorld(true); const b = p.pelvis.localToWorld(V(0, 0.08, 0.24)); p.reach('L', p.pelvis.localToWorld(V(spread, 0.07, 0.28)), p.root.localToWorld(V(1, -1, 0)).sub(p.root.position)); p.reach('R', p.pelvis.localToWorld(V(-spread, 0.07, 0.28)), p.root.localToWorld(V(-1, -1, 0)).sub(p.root.position)); return b; }
const mom = () => cast('mom', () => C.makeMother()), dad = () => cast('dad', () => C.makeFather());
const yDadA = () => cast('ydadA', () => C.makeYoungFather('ali')), yFaleh = () => cast('yfaleh', () => C.makeYoungFather('faleh'));
const kidA = () => cast('kidA', () => C.makeYoungAli()), kidM = () => cast('kidM', () => C.makeYoungMaryam());
let pouf;
function getPouf() { if (!pouf) { pouf = mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.4, 32), new THREE.MeshStandardMaterial({ color: '#8a5a3c', roughness: 0.9 })); pouf.position.y = 0.2; sets.living.add(pouf); } return pouf; }
function backdrop(pos, look, tint = '#ffffff') { const b = show('backdrop'); b.position.copy(pos); b.lookAt(look); b.children[0].material.color.set(tint); return b; }

Object.assign(SHOTS, {
  '07A'() {
    show('living'); livingLight(false); sets.living.userData.table.position.set(0, 0, 0.1); const a = ali('ali_home'), mo = mom(), fa = dad();
    sofaSit(a, 0.9, -1.12, 0.25); handsOnLap(a); a.headTurn(0.35, 0.05, 0); a.setExpr({ smile: 0.3 });
    sofaSit(fa, 2.12, -0.5, -Math.PI / 2); handsOnLap(fa, 0.1); fa.headTurn(-0.45, 0.0, 0); fa.setExpr({ smile: 0.45, open: 0.12, browUp: 0.15 });
    const pf = getPouf(); pf.visible = true; pf.position.set(-0.85, 0.2, 1.55);
    mo.root.position.set(-0.85, 0, 1.6); mo.root.rotation.y = Math.PI - 0.75; mo.sit(0.44); handsOnLap(mo); mo.headTurn(0.25, 0.05, 0); mo.setExpr({ smile: 0.5 });
    return { pos: V(-1.65, 1.18, 2.45), target: V(1.5, 0.98, -0.95), focus: headPos(a), fov: 55, aperture: 0.012, vig: 0.45, after() { a.lookAt(headPos(fa)); fa.lookAt(headPos(a)); mo.lookAt(headPos(a)); } };
  },
  '07B'() {
    show('living'); livingLight(false); const a = ali('ali_home'), fa = dad(); getPouf().visible = false;
    sofaSit(a, 0.9, -1.12, 0.45); handsOnLap(a); a.headTurn(0.4, 0.05, 0); a.setExpr({ smile: 0.15 });
    sofaSit(fa, 2.12, -0.5, -Math.PI / 2); fa.spine.rotation.x = 0.12; handsOnLap(fa, 0.1); fa.headTurn(-0.6, 0.06, 0.04); fa.setExpr({ smile: 0.25, open: 0.15, browUp: 0.25, browIn: 0.1 });
    const hf = headPos(fa), ha = headPos(a); const d = ha.clone().sub(hf).setY(0).normalize(), pp = V(-d.z, 0, d.x);
    const cp = ha.clone().addScaledVector(d, 0.8).addScaledVector(pp, pp.z > 0 ? 0.26 : -0.26); cp.y = ha.y + 0.03;
    return { pos: cp, target: hf.clone().lerp(ha, 0.2).add(V(0, -0.08, 0)), focus: hf, fov: 34, aperture: 0.014, vig: 0.45, after() { a.lookAt(hf); fa.lookAt(headPos(a)); } };
  },
  '07C'() {
    clearLights(); S.scene.environmentIntensity = 0.25; const m = mar('mar_black'); backdrop(V(0, 1.5, -1.4), V(0, 1.5, 1), '#c9b8a8'); m.root.visible = true;
    m.root.position.set(0, 0, 0); m.headTurn(0.08, 0.02, 0.02); m.setExpr({ smile: 0.2, browUp: 0.05 });
    area('#ffe9d6', 6, 1, 1.4, V(-1.0, 1.8, 1.2), V(0, 1.5, 0)); area('#cfe0ff', 2.5, 0.6, 1.4, V(1.2, 1.7, -0.6), V(0, 1.55, 0)); hemi('#ffffff', '#605040', 0.25);
    const h = headPos(m);
    return dofCU(h, V(0.0, 0.02, 0.85), { fov: 25, aperture: 0.01, vig: 0.4, after() { m.lookAt(V(0.12, 1.58, 0.8)); } });
  },
  '07D'() {
    clearLights(); S.scene.environmentIntensity = 0.25; const a = ali('ali_home'); backdrop(V(0, 1.5, -1.4), V(0, 1.5, 1), '#b0a497'); a.root.visible = true;
    a.root.position.set(0, 0, 0); a.headTurn(-0.05, 0.02, 0); a.setExpr({ smile: 0.1, browUp: 0.15 });
    area('#ffe2c4', 6, 1, 1.4, V(1.0, 1.9, 1.2), V(0, 1.6, 0)); area('#cfe0ff', 2.5, 0.6, 1.4, V(-1.2, 1.8, -0.6), V(0, 1.65, 0)); hemi('#ffffff', '#605040', 0.25);
    const h = headPos(a);
    return dofCU(h, V(0.0, 0.0, 0.82), { fov: 25, aperture: 0.01, vig: 0.4, after() { a.lookAt(h.clone().add(V(0.09, 0.0, 0.82))); } });
  },
  '08A'() {
    show('livingOld'); clearLights(); S.scene.environmentIntensity = 0.15; const k = kidA();
    k.root.position.set(0.5, 0, -0.55); k.root.rotation.y = 0.0; k.headTurn(-0.05, 0.02, 0); k.setExpr({ smile: 0.25, browUp: 0.15 });
    sun('#ffcf8a', 3, V(4.5, 3.0, -5), V(0.5, 1.0, -0.5), 2, 6); area('#ffd8a8', 6, 1.2, 1.4, V(1.2, 1.6, -1.7), V(0.5, 1.0, -0.4)); area('#ffe6c8', 2, 1, 1, V(-1, 1.5, 1.2), V(0.5, 1.0, -0.5)); hemi('#ffe9cf', '#5a3a28', 0.3);
    sets.livingOld.userData.winGlow.material.color.set('#fff0d0');
    const h = headPos(k);
    return dofCU(h, V(0.0, 0.0, 0.82 * 0.93), { fov: 25, aperture: 0.016, vig: 0.4, after() { k.lookAt(h.clone().add(V(0.09, 0.0, 0.8))); } });
  },
  '08B'() {
    show('corridor'); clearLights(); S.scene.environmentIntensity = 0.3; const f1 = yDadA(), f2 = yFaleh();
    f1.root.position.set(-0.35, 0, -3.0); f1.root.rotation.y = 1.15; f2.root.position.set(0.38, 0, -3.15); f2.root.rotation.y = -1.25;
    f1.headTurn(0.15, 0.05, 0); f2.headTurn(-0.1, 0.05, 0); f1.setExpr({ smile: 0.45, open: 0.1 }); f2.setExpr({ smile: 0.55 });
    S.scene.updateMatrixWorld(true); f1.reach('L', f1.root.localToWorld(V(0.12, 1.08, 0.3)), V(0.5, -1, 0)); setHand(f1.arms.L.hand, 0.1);
    for (let i = 0; i < 4; i++) area('#eef6ff', 3.0, 0.25, 1.2, V(0, 2.96, -0.5 - i * 3), V(0, 0, -0.5 - i * 3));
    hemi('#f2f6ff', '#8a8a7a', 0.5);
    return { pos: V(0.1, 1.55, -0.6), target: V(0, 1.42, -3.1), focus: V(0, 1.55, -3.05), fov: 42, aperture: 0.012, vig: 0.45, after() { f1.lookAt(headPos(f2)); f2.lookAt(headPos(f1)); } };
  },
  '08C'() {
    show('livingOld'); livingLight(true); const f1 = yDadA(), f2 = yFaleh(), mo = mom(), ka = kidA(), km = kidM();
    sofaSit(f1, -0.55, -1.12, 0.15); handsOnLap(f1); f1.headTurn(0.35, 0, 0); f1.setExpr({ smile: 0.7, open: 0.08 });
    sofaSit(f2, 0.45, -1.12, -0.15); handsOnLap(f2); f2.headTurn(-0.3, 0, 0); f2.setExpr({ smile: 0.7 });
    sofaSit(mo, -2.12, -0.2, Math.PI / 2); handsOnLap(mo); mo.headTurn(-0.3, 0, 0); mo.setExpr({ smile: 0.5 });
    sets.livingOld.userData.table.position.set(0, 0, 0.8);
    [[ka, -0.3, -0.05, 0.9], [km, 0.3, 0.0, -0.9]].forEach(([k, x, z, ry]) => { k.root.position.set(x, 0, z); k.root.rotation.y = ry; k.sit(0.1); Object.values(k.legs).forEach(l => { l.hip.rotation.x = -Math.PI / 2 + 0.2; l.knee.rotation.x = Math.PI / 2 + 0.3; }); handsOnLap(k, 0.06); });
    ka.setExpr({ ...laugh, open: 0.3 }); km.setExpr({ smile: 0.8, squint: 0.3 }); ka.headTurn(0, 0.15, 0); km.headTurn(0.1, 0.1, 0);
    return { pos: V(0.12, 0.72, 1.62), target: V(0.1, 0.75, -0.9), focus: V(0, 0.55, 0.0), fov: 54, aperture: 0.01, vig: 0.45, after() { f1.lookAt(headPos(f2)); f2.lookAt(headPos(f1)); mo.lookAt(headPos(f1)); ka.lookAt(headPos(km)); km.lookAt(headPos(ka)); } };
  },
  '09A'() {
    show('child'); clearLights(); S.scene.environmentIntensity = 0.25; const k = kidM();
    k.root.position.set(0.0, 0, -1.22); k.root.rotation.y = Math.PI; k.headTurn(0.1, -0.1, 0); k.setExpr({ smile: 0.0 });
    S.scene.updateMatrixWorld(true); k.reach('L', V(0.22, 0.82, -1.48), V(1, -1, 0)); setHand(k.arms.L.hand, 0.2);
    sun('#fff0d8', 2.4, V(1.5, 4.5, -7), V(0, 0.5, 0), 3, 5); area('#e8f0ff', 6, 1.5, 1.6, V(0, 1.45, -1.55), V(0, 1.2, 0.5)); hemi('#e8eef8', '#6a5a48', 0.3);
    return { pos: V(1.0, 0.74, 2.1), target: V(0.0, 1.05, -1.4), focus: V(0, 0.95, -1.2), fov: 46, aperture: 0.012, vig: 0.45 };
  },
  '09B'() {
    show('child'); clearLights(); S.scene.environmentIntensity = 0.25;
    sun('#fff0d8', 2.4, V(1.5, 4.5, -7), V(0, 0.5, 0), 3, 5); area('#e8f0ff', 6, 1.5, 1.6, V(0, 1.45, -1.55), V(0, 1.2, 0.5)); hemi('#e8eef8', '#6a5a48', 0.3);
    return { pos: V(0, 1.45, 1.75), target: V(0, 1.45, -1.6), fov: 50, aperture: 0.0, vig: 0.4 };
  },
  '09B_office'() { // matching straight-on office window (for the match cut)
    office('day');
    const W = OFFICE.win; return { pos: V(W.x - 3.35, W.y, W.z), target: V(W.x, W.y, W.z), fov: 50, aperture: 0.0, vig: 0.4 };
  },
  '11'() {
    show('outdoor'); clearLights(); S.scene.environmentIntensity = 0.7; const a = ali('ali_selfie'), m = mar('mar_selfie');
    a.root.position.set(0.14, 0, 0); a.root.rotation.y = -0.15; m.root.position.set(-0.2, 0, 0.05); m.root.rotation.y = 0.25;
    a.spine.rotation.set(0.05, 0, 0.06); m.spine.rotation.set(0, 0, -0.08);
    S.scene.updateMatrixWorld(true);
    a.reach('R', V(-0.02, 1.12, 0.52), V(-1, -0.6, 0)); setHand(a.arms.R.hand, 0.6);
    m.reach('L', V(0.02, 1.15, 0.3), V(1, -1, 0.4)); setHand(m.arms.L.hand, 0.35);
    a.headTurn(-0.12, -0.12, 0.12); m.headTurn(0.18, -0.12, -0.12);
    a.setExpr({ ...laugh, open: 0.18 }); m.setExpr({ ...laugh, open: 0.28 });
    sun('#fff6ea', 3.2, V(3, 6, 4), V(0, 1.2, 0), 2, 3); hemi('#9ec4f0', '#b8b0a0', 0.6);
    return { pos: V(0.0, 1.22, 0.62), target: V(-0.02, 1.62, 0.0), focus: V(0, 1.55, 0.02), fov: 72, aperture: 0.0, vig: 0.3, after() { const c = V(0.0, 1.22, 0.62); a.lookAt(c); m.lookAt(c); } };
  },
});
