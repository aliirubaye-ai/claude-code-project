// Stylized 3D people (Pixar-like proportions) — built procedurally in three.js
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function noise3(x, y, z) { // cheap value noise
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const h = (a, b, c) => hash(a * 157.3 + b * 311.7 + c * 74.9);
  const s = t => t * t * (3 - 2 * t); const u = s(xf), v = s(yf), w = s(zf);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h(xi, yi, zi), h(xi + 1, yi, zi), u), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), v),
    l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), v), w);
}

export function at(o, p) { o.position.copy(p); return o; }
export function mesh(geo, mat, cast = true, recv = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = recv; return m; }
const sph = (r, a = 32, b = 24) => new THREE.SphereGeometry(r, a, b);
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });

function canvasTex(w, h, draw, srgb = true, rep = null) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t;
}
const hairBump = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#777'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { const x = hash(i) * w, y = hash(i + 3.3) * h; g.strokeStyle = hash(i + 7) > 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.45)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (hash(i + 1.1) - 0.5) * 6, y + 9); g.stroke(); }
}, false, [3, 3]);
const fabricBump = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(0,0,0,${0.08 + hash(y) * 0.08})`; g.fillRect(0, y, w, 1); }
  for (let x = 0; x < w; x += 2) { g.fillStyle = `rgba(255,255,255,${0.05 + hash(x + 9) * 0.06})`; g.fillRect(x, 0, 1, h); }
}, false, [6, 6]);

export function skinMat(color) {
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, sheen: 0.4, sheenColor: new THREE.Color('#ffb59a'), sheenRoughness: 0.6, clearcoat: 0.05 });
}
export function clothMat(color, o = {}) { const c = new THREE.Color(color); const l = c.getHSL({}).l; return new THREE.MeshPhysicalMaterial({ color, roughness: 0.85, bumpMap: fabricBump, bumpScale: 0.3, sheen: 0.25 + 0.3 * l, sheenColor: c.clone().lerp(new THREE.Color('#ffffff'), 0.15 + 0.4 * l), sheenRoughness: 0.8, ...o, ...(o.sheen === 1 ? { sheen: 0.6 } : {}) }); }
export function satinMat(color) { return new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, sheen: 1, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.3), sheenRoughness: 0.3, side: THREE.DoubleSide }); }
const hairMat = color => new THREE.MeshPhysicalMaterial({ color, roughness: 0.7, bumpMap: hairBump, bumpScale: 3, sheen: 0.6, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.25), sheenRoughness: 0.5 });

// ------------------------------------------------------------------ head geometry
function headGeo(P) {
  const g = new THREE.SphereGeometry(1, 192, 144);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    // jaw narrowing + chin
    const low = sstep(-0.05, -0.95, y);
    x *= 1 - low * P.jaw;
    z *= 1 - low * 0.12;
    if (z > 0) z += low * P.chin * sstep(0.3, 0.9, z) * (1 - Math.abs(x));
    // cheeks
    const ch = Math.exp(-((y + 0.3) ** 2) / 0.08) * sstep(0.1, 0.6, z);
    x *= 1 + ch * P.cheek; z *= 1 + ch * P.cheek * 0.4;
    // flatten face slightly, round the back
    if (z > 0.2) z -= (z - 0.2) * 0.12;
    // forehead
    if (y > 0.3 && z > 0) z *= 1 + P.forehead * sstep(0.3, 0.8, y) * 0.1;
    p.setXYZ(i, x * P.sx, y * P.sy, z * P.sz);
  }
  g.computeVertexNormals();
  return g;
}
// a shell (hair / beard) built from the head surface: triangles kept where mask>0, pushed out along normals
function shellFrom(head, maskFn, thickFn, noiseAmp = 0.0, mat) {
  const src = head.geometry; const pos = src.attributes.position, nor = src.attributes.normal, idx = src.index.array;
  const n = pos.count; const m = new Float32Array(n);
  const out = new Float32Array(n * 3), col = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    m[i] = maskFn(x, y, z);
    const nz = noise3(x * 14, y * 14, z * 14);
    const t = thickFn(x, y, z) * Math.sqrt(m[i]) * (1 + (nz - 0.5) * noiseAmp) + 0.004;
    out[i * 3] = x + nor.getX(i) * t; out[i * 3 + 1] = y + nor.getY(i) * t; out[i * 3 + 2] = z + nor.getZ(i) * t;
    const a = clamp((m[i] - 0.15) / 0.6 + (nz - 0.5) * 0.5);
    col.set([1, 1, 1, a], i * 4);
  }
  const keep = [];
  for (let k = 0; k < idx.length; k += 3) { const a = idx[k], b = idx[k + 1], c = idx[k + 2]; if (m[a] > 0.05 || m[b] > 0.05 || m[c] > 0.05) keep.push(a, b, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(out, 3));
  g.setAttribute('uv', src.attributes.uv.clone());
  g.setAttribute('color', new THREE.BufferAttribute(col, 4));
  g.setIndex(keep); g.computeVertexNormals();
  const mm = mat.clone(); mm.vertexColors = true; mm.alphaHash = true;
  const me = mesh(g, mm); me.castShadow = false; return me;
}
const rc = new THREE.Raycaster();
function surf(head, x, y, dir = V(0, 0, -1)) { // point on head surface hit by ray toward -z (head local, unscaled)
  const o = V(x, y, 0).addScaledVector(dir, -5);
  rc.set(o, dir.clone().normalize());
  const h = rc.intersectObject(head, false)[0];
  if (!h) return { p: V(x, y, 0.9), n: V(0, 0, 1) };
  return { p: h.point.clone(), n: h.face.normal.clone() };
}

// ------------------------------------------------------------------ eyes
function makeEye(r, P) {
  const g = new THREE.Group();
  const ball = mesh(sph(r, 32, 24), new THREE.MeshPhysicalMaterial({ color: '#fbf8f4', roughness: 0.12, clearcoat: 1 }), false); g.add(ball);
  const ir = new THREE.Group(); g.add(ir);
  const irisMat = new THREE.MeshPhysicalMaterial({ color: P.iris || '#3b2414', roughness: 0.2, clearcoat: 1 });
  const iris = mesh(new THREE.SphereGeometry(r * 1.002, 32, 16, 0, Math.PI * 2, 0, 0.62), irisMat, false); iris.rotation.x = Math.PI / 2; ir.add(iris);
  const pup = mesh(new THREE.SphereGeometry(r * 1.004, 24, 8, 0, Math.PI * 2, 0, 0.3), std('#050302', { roughness: 0.1 }), false); pup.rotation.x = Math.PI / 2; ir.add(pup);
  const sh = mesh(sph(r * 0.12, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }), false); sh.position.set(r * 0.3, r * 0.32, r * 0.93); ir.add(sh);
  // upper & lower lids (skin)
  const lidM = P.skinM;
  const up = new THREE.Group(); g.add(up);
  up.add(mesh(new THREE.SphereGeometry(r * 1.07, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), lidM, false));
  const lash = mesh(new THREE.TorusGeometry(r * 1.07, r * (P.lashes ? 0.075 : 0.045), 6, 32, Math.PI), std('#140c08', { roughness: 0.7 }), false);
  lash.rotation.x = Math.PI / 2; up.add(lash);
  if (P.lashes) { // little wing at the outer corner
    const wing = mesh(new THREE.ConeGeometry(r * 0.08, r * 0.45, 6), std('#140c08'), false); wing.position.set(r * 1.05, r * 0.08, r * 0.1); wing.rotation.z = -1.1; up.add(wing); up.userData.wing = wing;
  }
  const lo = new THREE.Group(); g.add(lo);
  lo.add(mesh(new THREE.SphereGeometry(r * 1.05, 32, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lidM, false));
  return { g, ir, up, lo, r };
}

// ------------------------------------------------------------------ mouth (rebuilt per pose)
function buildMouth(M, open, smile, width) {
  M.g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); M.g.clear();
  const w = width * (1 + smile * 0.08 - open * 0.08), hw = w / 2;
  const cy = smile * 0.045;
  const N = 24, up = [], lo = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, x = lerp(-hw, hw, u), e = 1 - (2 * u - 1) ** 2;
    const yU = cy - smile * 0.045 * e + open * 0.06 * e + 0.006 * Math.sin(u * Math.PI * 2) * 0;
    const yL = cy - smile * 0.045 * e - open * 0.2 * Math.pow(e, 0.8) - smile * open * 0.05 * e;
    up.push(V(x, yU, 0)); lo.push(V(x, yL, 0));
  }
  const bend = v => { v.z = -1.4 * v.x * v.x; return v; };
  up.forEach(bend); lo.forEach(bend);
  if (open > 0.02) {
    const shape = new THREE.Shape(); shape.moveTo(up[0].x, up[0].y);
    up.forEach(v => shape.lineTo(v.x, v.y)); for (let i = N; i >= 0; i--) shape.lineTo(lo[i].x, lo[i].y);
    const geo = new THREE.ShapeGeometry(shape, 4); const pp = geo.attributes.position;
    for (let i = 0; i < pp.count; i++) pp.setZ(i, -1.4 * pp.getX(i) ** 2 - 0.012);
    M.g.add(mesh(geo, M.inMat, false));
    // teeth: band under the upper edge
    const tshape = new THREE.Shape(); const th = Math.min(0.055, open * 0.09 + 0.02);
    tshape.moveTo(up[2].x, up[2].y); for (let i = 2; i <= N - 2; i++) tshape.lineTo(up[i].x * 0.95, up[i].y);
    for (let i = N - 2; i >= 2; i--) tshape.lineTo(up[i].x * 0.95, Math.max(lo[i].y + 0.01, up[i].y - th * (1 - ((2 * i / N - 1) ** 2) * 0.6)));
    const tg = new THREE.ShapeGeometry(tshape, 2); const tp = tg.attributes.position; for (let i = 0; i < tp.count; i++) tp.setZ(i, -1.4 * tp.getX(i) ** 2 - 0.006);
    M.g.add(mesh(tg, M.teethMat, false));
    if (open > 0.35) { const tng = mesh(sph(1, 16, 10), M.tongueMat, false); tng.scale.set(hw * 0.55, 0.05, 0.05); tng.position.set(0, lo[N / 2].y + 0.04, -0.03); M.g.add(tng); }
  }
  // lips
  const lipU = new THREE.CatmullRomCurve3(up), lipL = new THREE.CatmullRomCurve3(lo);
  const tubeVar = (curve, rad, segs) => {
    const g = new THREE.TubeGeometry(curve, segs, 1, 10, false); const p = g.attributes.position;
    // taper radius toward corners
    const tmp = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      const seg = Math.floor(i / 11); const u = seg / segs; curve.getPointAt(Math.min(1, u), c);
      tmp.set(p.getX(i), p.getY(i), p.getZ(i)).sub(c); const k = rad * (0.35 + 0.65 * Math.sin(Math.PI * u));
      tmp.multiplyScalar(k); p.setXYZ(i, c.x + tmp.x, c.y + tmp.y, c.z + tmp.z);
    }
    g.computeVertexNormals(); return g;
  };
  const lu = mesh(tubeVar(lipU, M.lipU, 30), M.lipMat, false); lu.position.y = M.lipU * 0.5; M.g.add(lu);
  const ll = mesh(tubeVar(lipL, M.lipL, 30), M.lipMat, false); ll.position.y = -M.lipL * 0.7; M.g.add(ll);
  // corner dimples
  [-1, 1].forEach(s => { const d = mesh(sph(0.012, 8, 6), M.inMat, false); d.position.set(s * hw * 1.02, cy + 0.003, -1.4 * hw * hw); M.g.add(d); });
}

// ------------------------------------------------------------------ hands
function makeHand(skin, s = 1, side = 1) {
  const h = new THREE.Group();
  const palm = mesh(new RoundedBoxGeometry(0.075, 0.085, 0.03, 3, 0.012), skin); palm.position.y = -0.045; h.add(palm);
  const fingers = [];
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Group(); f.position.set((i - 1.5) * 0.019, -0.088, 0); h.add(f);
    const len = [0.052, 0.06, 0.057, 0.045][i];
    const a = mesh(new THREE.CapsuleGeometry(0.0085, len * 0.5, 4, 8), skin); a.position.y = -len * 0.25; f.add(a);
    const j = new THREE.Group(); j.position.y = -len * 0.5; f.add(j);
    const b = mesh(new THREE.CapsuleGeometry(0.008, len * 0.4, 4, 8), skin); b.position.y = -len * 0.2; j.add(b);
    fingers.push({ f, j });
  }
  const th = new THREE.Group(); th.position.set(side * 0.036, -0.03, 0.01); h.add(th);
  const t1 = mesh(new THREE.CapsuleGeometry(0.01, 0.035, 4, 8), skin); t1.position.y = -0.02; th.add(t1);
  th.rotation.z = side * 0.6; th.rotation.x = 0.5;
  h.scale.setScalar(s);
  return { g: h, fingers, thumb: th };
}
export function setHand(hand, curl = 0.2, point = false) {
  hand.fingers.forEach((F, i) => { const c = point && i === 1 ? 0.05 : curl; F.f.rotation.x = c * 1.2; F.j.rotation.x = c * 1.4; });
}

// ------------------------------------------------------------------ Person
const DOWN = V(0, -1, 0);
export class Person {
  constructor(P) {
    this.P = P = Object.assign({
      skin: '#d9a07a', headR: 0.135, sx: 0.92, sy: 1.08, sz: 0.98, jaw: 0.18, cheek: 0.05, chin: 0.05, forehead: 0.5,
      height: 1.0, build: 1.0, shoulders: 0.2, child: false,
      eyeR: 0.16, eyeX: 0.34, eyeY: 0.06, iris: '#3b2414', lashes: false,
      browW: 0.03, browColor: '#1a120c', browArch: 0.05,
      nose: 1.0, lipColor: '#b0635a', lipU: 0.022, lipL: 0.03, mouthW: 0.36,
      hair: null, beard: false, glasses: false, hijab: null, ears: 1.0,
      top: '#ffffff', jacket: null, sleeves: null, legs: '#2b2b2e', shoes: '#1c1c1c', dress: null,
    }, P);
    P.skinM = skinMat(P.skin);
    const S = P.height; // global scale
    this.root = new THREE.Group();
    this.pelvis = new THREE.Group(); this.pelvis.position.y = 0.9 * S; this.root.add(this.pelvis);
    this.spine = new THREE.Group(); this.pelvis.add(this.spine);
    this.chest = new THREE.Group(); this.chest.position.y = 0.24 * S; this.spine.add(this.chest);
    const B = P.build, W = 0.17 * B * S;
    const topM = P.dress ? (P.dressSatin ? satinMat(P.dress) : clothMat(P.dress)) : clothMat(P.top);
    // torso (lathe)
    const prof = [[0.001, -0.26], [0.88, -0.26], [0.95, -0.16], [0.92, 0.0], [0.98, 0.13], [1.03, 0.2], [0.92, 0.26], [0.7, 0.3], [0.5, 0.33], [0.42, 0.345], [0.001, 0.35]]
      .map(([r, y]) => new THREE.Vector2(r * W, y * S));
    const torsoG = new THREE.LatheGeometry(prof, 40); torsoG.scale(1.12, 1, 0.68);
    this.torso = mesh(torsoG, topM); this.chest.add(this.torso);
    // jacket (open front)
    if (P.jacket) {
      const jm = clothMat(P.jacket, P.jacketSheen ? { sheen: 1 } : {});
      const jp = prof.map(v => new THREE.Vector2(v.x * 1.07 + 0.004, v.y));
      const op = P.jacketOpen ?? 0.32;
      const jg = new THREE.LatheGeometry(jp.slice(1, -2), 40, op, Math.PI * 2 - 2 * op); jg.scale(1.12, 1, 0.68);
      const jmD = jm.clone(); jmD.side = THREE.DoubleSide;
      const j = mesh(jg, jmD); this.chest.add(j); this.jacketMesh = j;
      // collar / lapels
      if (P.lapels) [-1, 1].forEach(s => { const l = mesh(new THREE.BoxGeometry(0.05 * S, 0.2 * S, 0.006), jm); l.position.set(s * 0.07 * S, 0.17 * S, 0.11 * S * B); l.rotation.set(-0.25, 0, s * 0.35); this.chest.add(l); });
    }
    if (P.collar === 'shirt') { const c = mesh(new THREE.CylinderGeometry(0.074 * S, 0.084 * S, 0.06 * S, 32, 1, true, 0.45, Math.PI * 2 - 0.9), clothMat(P.top, { side: THREE.DoubleSide })); c.position.set(0, 0.35 * S, 0.005); c.rotation.x = -0.12; this.chest.add(c); }
    else if (P.collar) { const c = mesh(new THREE.TorusGeometry(0.068 * S, 0.012 * S, 8, 32), topM); c.rotation.x = Math.PI / 2 - 0.2; c.position.set(0, 0.345 * S, 0.008); c.scale.set(1.05, 1, 1); this.chest.add(c); }
    if (P.buttons) for (let i = 0; i < 4; i++) { const b = mesh(sph(0.008, 8, 6), std('#1c1410')); b.position.set(0, (0.22 - i * 0.12) * S, 0.12 * B * S * 0.95 - i * 0.003); this.chest.add(b); }
    if (P.pocket) { const pk = mesh(new THREE.BoxGeometry(0.08 * S, 0.08 * S, 0.006), topM); pk.position.set(0.07 * S, 0.13 * S, 0.122 * B * S); this.chest.add(pk); }
    if (P.zip) { const z = mesh(new THREE.BoxGeometry(0.008, 0.18 * S, 0.006), std('#d0d0d0', { metalness: 0.8, roughness: 0.3 })); z.position.set(0, 0.2 * S, 0.12 * B * S); this.chest.add(z); }
    // skirt / abaya lower part
    if (P.dress) {
      const sk = [[0.85, 0.0], [0.95, -0.25], [1.15, -0.55], [1.4, -0.85], [1.55, -0.93]].map(([r, y]) => new THREE.Vector2(r * W * 1.05, y * S));
      const sg = new THREE.LatheGeometry(sk, 40); sg.scale(1.1, 1, 0.85);
      this.skirt = mesh(sg, P.dressSatin ? satinMat(P.dress) : clothMat(P.dress, { side: THREE.DoubleSide })); this.pelvis.add(this.skirt);
    }
    // neck + head
    this.neck = new THREE.Group(); this.neck.position.y = 0.3 * S; this.chest.add(this.neck);
    this.neck.add(at(mesh(new THREE.CylinderGeometry(0.056 * S, 0.066 * S, 0.12 * S, 16), P.skinM), V(0, 0.04 * S, 0)));
    this.headG = new THREE.Group(); this.headG.position.set(0, 0.035 * S, 0.012); this.neck.add(this.headG);
    this.headPivot = new THREE.Group(); this.headPivot.position.y = 0.04; this.headG.add(this.headPivot);
    this.face = new THREE.Group(); this.face.scale.setScalar(P.headR * S); this.face.position.y = P.headR * S * 0.95; this.headPivot.add(this.face);
    this.buildHead();
    // arms (2-bone)
    this.arms = {};
    [['L', 1], ['R', -1]].forEach(([k, s]) => {
      const sh = new THREE.Group(); sh.position.set(s * P.shoulders * B * S, 0.225 * S, -0.005); this.chest.add(sh);
      const slM = P.sleeves ? clothMat(P.sleeves) : (P.jacket ? clothMat(P.jacket) : topM);
      const ua = 0.28 * S, fa = 0.25 * S;
      const joint = mesh(sph(0.058 * S * B), slM); joint.scale.set(1, 0.9, 1); sh.add(joint);
      const upper = new THREE.Group(); sh.add(upper);
      upper.add(at(mesh(new THREE.CapsuleGeometry(0.054 * S * B, ua, 4, 14), slM), V(0, -ua / 2, 0)));
      const fore = new THREE.Group(); fore.position.y = -ua; upper.add(fore);
      fore.add(at(mesh(new THREE.CapsuleGeometry(0.047 * S * B, fa, 4, 14), slM), V(0, -fa / 2, 0)));
      if (P.wideSleeves) { const cuff = mesh(new THREE.CylinderGeometry(0.055 * S, 0.075 * S, 0.1 * S, 16, 1, true), slM); cuff.position.y = -fa + 0.03; fore.add(cuff); }
      const wrist = new THREE.Group(); wrist.position.y = -fa - 0.01; fore.add(wrist);
      wrist.add(at(mesh(new THREE.CylinderGeometry(0.032 * S, 0.036 * S, 0.05 * S, 12), P.skinM), V(0, 0.005, 0)));
      const hand = makeHand(P.skinM, S * (P.child ? 1.1 : 1.15) * (P.handS || 1), s); wrist.add(hand.g); hand.g.rotation.y = s * Math.PI / 2;
      this.arms[k] = { sh, upper, fore, wrist, hand, ua, fa, s };
      setHand(hand, 0.25);
    });
    // legs
    this.legs = {};
    [['L', 1], ['R', -1]].forEach(([k, s]) => {
      const hip = new THREE.Group(); hip.position.set(s * 0.09 * S * B, -0.05 * S, 0); this.pelvis.add(hip);
      const legM = clothMat(P.legs); const th = 0.4 * S, sh = 0.4 * S;
      hip.add(at(mesh(new THREE.CapsuleGeometry(0.085 * S * B, th, 4, 14), legM), V(0, -th / 2, 0)));
      const knee = new THREE.Group(); knee.position.y = -th; hip.add(knee);
      knee.add(at(mesh(new THREE.CapsuleGeometry(0.065 * S * B, sh, 4, 14), legM), V(0, -sh / 2, 0)));
      const shoe = mesh(new RoundedBoxGeometry(0.1 * S, 0.07 * S, 0.24 * S, 3, 0.03), std(P.shoes, { roughness: 0.4 })); shoe.position.set(0, -sh - 0.06 * S, 0.05 * S); knee.add(shoe);
      this.legs[k] = { hip, knee };
    });
    { const pg = new THREE.SphereGeometry(1, 24, 16); const pm = mesh(pg, clothMat(P.legs)); pm.scale.set(0.19 * S * B, 0.12 * S, 0.12 * S * B); pm.position.y = -0.02 * S; this.pelvis.add(pm); this.hipMesh = pm; }
    if (P.dress) Object.values(this.legs).forEach(l => l.hip.visible = !P.hideLegs);
    this.setExpr({});
  }

  buildHead() {
    const P = this.P, F = this.face;
    const head = mesh(headGeo(P), P.skinM); this.head = head;
    head.updateMatrixWorld(true);
    // ears
    if (!P.hijab) [-1, 1].forEach(s => {
      const e = new THREE.Group(); const sp = surf(head, 0, 0.02, V(-s, 0, 0)); e.position.copy(sp.p).add(V(-s * 0.02, 0, -0.05)); F.add(e);
      const outer = mesh(sph(1, 20, 14), P.skinM); outer.scale.set(0.09 * P.ears, 0.24 * P.ears, 0.15 * P.ears); outer.rotation.y = s * 0.5; e.add(outer);
      const inner = mesh(sph(1, 16, 10), skinMat(new THREE.Color(P.skin).multiplyScalar(0.8))); inner.scale.set(0.05, 0.16 * P.ears, 0.09 * P.ears); inner.position.set(s * 0.04, 0, 0.02); inner.rotation.y = s * 0.5; e.add(inner);
    });
    // eyes
    this.eyes = [-1, 1].map(s => {
      const E = makeEye(P.eyeR, P); const sp = surf(head, s * P.eyeX, P.eyeY);
      E.g.position.copy(sp.p).addScaledVector(sp.n, -P.eyeR * 0.45);
      E.g.quaternion.setFromUnitVectors(V(0, 0, 1), V(sp.n.x * 0.35, 0, 1).normalize());
      if (s < 0) E.g.scale.x = -1;
      F.add(E.g); return E;
    });
    // brows
    this.brows = [-1, 1].map(s => {
      const pts = []; for (let i = 0; i <= 6; i++) { const u = i / 6; const x = s * lerp(P.eyeX - 0.16, P.eyeX + 0.19, u); const y = P.eyeY + 0.25 + P.browArch * Math.sin(u * Math.PI) - 0.03 * u; const sp = surf(head, x, y); pts.push(sp.p.addScaledVector(sp.n, 0.02)); }
      const c = new THREE.CatmullRomCurve3(pts);
      const g = new THREE.TubeGeometry(c, 20, P.browW, 8, false);
      const pos = g.attributes.position; const cc = new THREE.Vector3(), tmp = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) { const seg = Math.floor(i / 9); const u = seg / 20; c.getPointAt(Math.min(1, u), cc); tmp.set(pos.getX(i), pos.getY(i), pos.getZ(i)).sub(cc); tmp.multiplyScalar(1.15 - 0.6 * u); pos.setXYZ(i, cc.x + tmp.x, cc.y + tmp.y, cc.z + tmp.z); }
      g.computeVertexNormals();
      const piv = new THREE.Group(); const m = mesh(g, std(P.browColor, { roughness: 0.9, bumpMap: hairBump, bumpScale: 0.5 }), false);
      const c0 = pts[0].clone(); piv.position.copy(c0); m.position.copy(c0).negate(); piv.add(m); piv.userData = { base: c0.clone(), s };
      F.add(piv); return piv;
    });
    // nose
    {
      const n = P.nose; const sp = surf(head, 0, -0.14);
      const ng = new THREE.Group(); ng.position.copy(sp.p); F.add(ng);
      const tip = mesh(sph(1, 24, 16), P.skinM); tip.scale.set(0.12 * n, 0.12 * n, 0.12 * n); tip.position.set(0, -0.02, 0.04 * n); ng.add(tip);
      [-1, 1].forEach(s => { const w = mesh(sph(1, 16, 12), P.skinM); w.scale.set(0.075 * n, 0.07 * n, 0.07 * n); w.position.set(s * 0.085 * n, -0.06, -0.0); ng.add(w);
        const hole = mesh(sph(1, 10, 8), std('#3a1c14'), false); hole.scale.set(0.028 * n, 0.016 * n, 0.03 * n); hole.position.set(s * 0.045 * n, -0.11 * n + 0.005, 0.045 * n); ng.add(hole); });
      const bridge = mesh(new THREE.CapsuleGeometry(0.06 * n, 0.22, 6, 12), P.skinM); bridge.position.set(0, 0.11, -0.04); bridge.rotation.x = -0.32; ng.add(bridge);
    }
    // mouth
    {
      const sp = surf(head, 0, P.mouthY ?? -0.43);
      const g = new THREE.Group(); g.position.copy(sp.p).addScaledVector(sp.n, 0.008 + (P.mouthOut || 0)); g.quaternion.setFromUnitVectors(V(0, 0, 1), V(0, sp.n.y * 0.5, 1).normalize()); F.add(g);
      this.mouth = { g, lipMat: new THREE.MeshPhysicalMaterial({ color: P.lipColor, roughness: 0.4, clearcoat: 0.3 }), inMat: std('#3d0f10', { roughness: 0.8 }), teethMat: std('#f6f1ea', { roughness: 0.3 }), tongueMat: std('#c45a5e'), lipU: P.lipU, lipL: P.lipL };
    }
    // cheeks blush
    if (P.blush) [-1, 1].forEach(s => { const sp = surf(head, s * 0.5, -0.22); const b = mesh(sph(1, 16, 10), new THREE.MeshStandardMaterial({ color: '#ff7f7f', transparent: true, opacity: P.blush, depthWrite: false, roughness: 1 }), false); b.position.copy(sp.p).addScaledVector(sp.n, 0.004); b.quaternion.setFromUnitVectors(V(0, 0, 1), sp.n); b.scale.set(0.17, 0.11, 0.02); F.add(b); });
    // hair
    if (P.hair) {
      const H = P.hair;
      const hl = phi => { // hairline height by angle around head (0 = front)
        const a = Math.abs(phi);
        const pts = H.line || [[0, 0.56], [0.5, 0.66], [1.0, 0.4], [1.45, 0.22], [2.2, -0.05], [Math.PI, -0.3]];
        for (let i = 0; i < pts.length - 1; i++) if (a <= pts[i + 1][0]) return lerp(pts[i][1], pts[i + 1][1], (a - pts[i][0]) / (pts[i + 1][0] - pts[i][0]));
        return pts[pts.length - 1][1];
      };
      const mask = (x, y, z) => { const phi = Math.atan2(x / P.sx, z / P.sz); return sstep(hl(phi) * P.sy - 0.02, hl(phi) * P.sy + 0.06, y); };
      const thick = (x, y, z) => (H.thick || 0.06) + (H.top || 0.05) * sstep(0.4, 1.0, y / P.sy);
      this.hairMesh = shellFrom(head, mask, thick, 0.5, hairMat(H.color || '#16100c')); F.add(this.hairMesh);
      if (H.bun) { const b = mesh(sph(0.3, 20, 14), hairMat(H.color)); b.position.set(0, 0.45, -0.95); F.add(b); }
      if (H.braid) { for (let i = 0; i < 7; i++) { const b = mesh(sph(0.16 - i * 0.01, 14, 10), hairMat(H.color)); b.scale.set(1, 1.2, 1); b.position.set(-0.55 - i * 0.02, -0.35 - i * 0.22, -0.45 + i * 0.05); F.add(b); } }
    }
    if (P.beard) {
      const Bd = P.beard;
      const CL = Bd.line || [[0, -0.27], [0.22, -0.29], [0.42, -0.36], [0.6, -0.24], [0.8, -0.06], [0.92, 0.1], [1.2, 0.2]];
      const cheekLine = ax => { for (let i = 0; i < CL.length - 1; i++) if (ax <= CL[i + 1][0]) return lerp(CL[i][1], CL[i + 1][1], (ax - CL[i][0]) / (CL[i + 1][0] - CL[i][0])); return CL[CL.length - 1][1]; };
      const mask = (x, y, z) => {
        const xs = x / P.sx, ys = y / P.sy, zs = z / P.sz;
        const ax = Math.abs(xs);
        let m = sstep(cheekLine(ax) + 0.02, cheekLine(ax) - 0.06, ys) * sstep(-0.25, 0.05, zs) * sstep(-1.12, -0.98, ys + 0.25 * (1 - zs));
        const mo = ((xs) / 0.27) ** 2 + ((ys - (P.mouthY ?? -0.43) + 0.01) / 0.085) ** 2; m *= sstep(0.85, 1.35, mo);
        if (Bd.goatee) m *= 1;
        return m;
      };
      const thick = (x, y, z) => (Bd.thick ?? 0.05) + (Bd.chinThick ?? 0.08) * sstep(-0.6, -1.0, y / P.sy);
      this.beardMesh = shellFrom(head, mask, thick, 0.8, hairMat(Bd.color || '#120d0a')); F.add(this.beardMesh);
    }
    if (P.mustache) {
      const m = mesh(new THREE.CapsuleGeometry(0.05, 0.3, 6, 12), hairMat(P.mustache)); const sp = surf(head, 0, -0.33); m.position.copy(sp.p).addScaledVector(sp.n, 0.02); m.rotation.z = Math.PI / 2; m.scale.set(1, 1, 0.7); F.add(m);
    }
    if (P.glasses) {
      const G = P.glasses; const gm = std(G.color || '#6b5a45', { metalness: 0.9, roughness: 0.25 });
      const gg = new THREE.Group(); F.add(gg);
      const lensM = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.06, roughness: 0.05, metalness: 0, depthWrite: false, envMapIntensity: 0.3 });
      const R = G.r || 0.23;
      [-1, 1].forEach(s => {
        const sp = surf(head, s * P.eyeX, P.eyeY);
        const c = sp.p.clone().add(V(0, 0, 0.13));
        const ring = mesh(new THREE.TorusGeometry(R, 0.014, 8, 40), gm); ring.position.copy(c); ring.rotation.y = s * 0.12; gg.add(ring);
        const lens = mesh(new THREE.CircleGeometry(R, 32), lensM, false); lens.position.copy(c); lens.rotation.y = s * 0.12; if (G.lens) gg.add(lens);
        // temple arm to ear
        const ear = surf(head, 0, 0.05, V(-s, 0, 0)).p.add(V(s * 0.06, 0, 0));
        const a = c.clone().add(V(s * R * 0.98, 0.02, -0.03));
        const cur = new THREE.CatmullRomCurve3([a, a.clone().lerp(ear, 0.5).add(V(s * 0.04, 0, 0)), ear]);
        gg.add(mesh(new THREE.TubeGeometry(cur, 16, 0.012, 6), gm));
        if (s > 0) { const br = new THREE.CatmullRomCurve3([c.clone().add(V(-R, 0.05, 0)), V(0, c.y + 0.1, c.z + 0.02), c.clone().add(V(-2 * P.eyeX + R, 0.05, 0))]); gg.add(mesh(new THREE.TubeGeometry(br, 12, 0.013, 6), gm)); }
      });
    }
    if (P.hijab) this.buildHijab();
    F.add(head);
  }

  buildHijab() {
    const P = this.P, F = this.face, H = P.hijab;
    const mat = H.satin ? satinMat(H.color) : clothMat(H.color, { side: THREE.DoubleSide, roughness: 0.9, bumpScale: 0.05 });
    // profile keys (face units): [y, rx, rzFront, rzBack]
    const K = [[1.13, 0.0, 0.0, 0.0], [1.11, 0.24, 0.24, 0.25], [1.05, 0.5, 0.49, 0.53], [0.93, 0.74, 0.72, 0.8], [0.72, 0.93, 0.9, 1.02], [0.4, 1.06, 1.03, 1.18], [0.0, 1.1, 1.06, 1.2], [-0.4, 1.07, 1.03, 1.15],
      [-0.8, 0.98, 0.98, 1.04], [-1.1, 0.9, 0.92, 0.96], [-1.5, 0.98, 0.84, 0.96], [-1.95, 1.4, 1.0, 1.1], [-2.35, 1.75, 1.18, 1.25], [-2.7, 1.85, 1.28, 1.3]];
    const key = v => { const f = v * (K.length - 1), i = Math.min(K.length - 2, Math.floor(f)), t = f - i;
      const k0 = K[Math.max(0, i - 1)], k1 = K[i], k2 = K[i + 1], k3 = K[Math.min(K.length - 1, i + 2)];
      return k1.map((_, j) => { const p0 = k0[j], p1 = k1[j], p2 = k2[j], p3 = k3[j]; const t2 = t * t, t3 = t2 * t;
        return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3); }); };
    const headZ = (x, yy) => { const low = sstep(-0.05, -0.95, yy / P.sy); const xx = x / (P.sx * (1 - low * P.jaw)), y2 = yy / P.sy;
      const r2 = Math.max(0, 1 - xx * xx - y2 * y2); return P.sz * Math.sqrt(r2) * (1 - low * 0.12) + 0.03; };
    const NU = 120, NV = 110; const pos = [], uv = [], inside = [];
    const oy = H.oy ?? -0.13, orx = H.orx ?? 0.76, ory = H.ory ?? 0.74;
    { // tuck the head in under the scarf so cheeks/sides can't poke through it
      this.head.updateMatrix(); const hp = this.head.geometry.attributes.position, hm = this.head.matrix, inv = hm.clone().invert(), v = new THREE.Vector3();
      for (let i = 0; i < hp.count; i++) {
        v.fromBufferAttribute(hp, i).applyMatrix4(hm);
        const e = (v.x / (orx * P.sx)) ** 2 + ((v.y - oy * P.sy) / (ory * P.sy)) ** 2;
        const f = lerp(1, 0.86, v.z < 0 ? 1 : sstep(0.8, 1.05, e));
        if (f < 1) { v.set(v.x * f, v.y, v.z * (v.z < 0 ? f : 1)).applyMatrix4(inv); hp.setXYZ(i, v.x, v.y, v.z); }
      }
      hp.needsUpdate = true; this.head.geometry.computeVertexNormals();
    }
    const profAt = yy => { let lo = 0, hi = 1; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (key(m)[0] * P.sy > yy) lo = m; else hi = m; } return key((lo + hi) / 2); };
    const surfZ = (x, yy) => headZ(x, yy) + 0.05;
    for (let j = 0; j <= NV; j++) {
      const v = j / NV; const [y, rx, rf, rb] = key(v);
      for (let i = 0; i <= NU; i++) {
        const ph = i / NU * Math.PI * 2; const sn = Math.sin(ph), cs = Math.cos(ph);
        let x = sn * rx * P.sx, z = cs * (cs > 0 ? rf : rb) * P.sz, yy = y * P.sy;
        const e = (x / (orx * P.sx)) ** 2 + ((yy - oy * P.sy) / (ory * P.sy)) ** 2;
        inside.push(z > 0 && e < 1);
        if (z > 0 && e < 1) { const k = 1 / Math.sqrt(Math.max(e, 1e-6)); x *= k; yy = oy * P.sy + (yy - oy * P.sy) * k; z = surfZ(x, yy); }
        if (z > 0) { const e2 = (x / (orx * P.sx)) ** 2 + ((yy - oy * P.sy) / (ory * P.sy)) ** 2; const w = sstep(2.2, 1.0, e2);
          if (w > 0) { const hz = headZ(x, yy); z = lerp(z, Math.max(hz + 0.05, Math.min(z, hz + 0.05)), w); } }
        const fold = sstep(-0.9, -2.2, yy / P.sy) * (0.05 * Math.sin(ph * 9 + y * 2) + 0.03 * Math.sin(ph * 17 + 1.3));
        x += sn * fold; z += cs * fold;
        if (cs > 0) z -= 0.12 * Math.exp(-((yy / P.sy + 1.25) ** 2) / 0.05) * cs;
        pos.push(x, yy, z); uv.push(i / NU, v);
      }
    }
    const idx = [];
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1; if (!(inside[a] && inside[c] && inside[b])) idx.push(a, c, b); if (!(inside[b] && inside[c] && inside[d])) idx.push(b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const hj = mesh(g, mat); F.add(hj); this.hijabMesh = hj;
    // soft rolled edge around the face opening
    const pts = [];
    for (let i = 0; i < 96; i++) { const a = i / 96 * Math.PI * 2; const x = Math.cos(a) * orx * P.sx, yy = Math.sin(a) * ory * P.sy + oy * P.sy; pts.push(V(x, yy, surfZ(x, yy) + 0.005)); }
    F.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 160, 0.03, 8, true), mat));
    if (H.studs) { // studded collar like the portrait
      const sm = std('#d8d8d8', { metalness: 1, roughness: 0.2 });
      const S = P.height, W = 0.17 * P.build * S;
      for (let row = 0; row < 3; row++) for (let i = 0; i < 26; i++) { const a = -1.2 + i / 25 * 2.4; const r = (0.62 + row * 0.07) * W; const st = mesh(sph(0.006 + (i % 2) * 0.002, 8, 6), sm, false); st.position.set(Math.sin(a) * r * 1.12, (0.29 - row * 0.028) * S, Math.cos(a) * r * 0.78 + 0.01); this.chest.add(st); }
    }
  }

  // ---------------------------------------------------------- posing
  setExpr({ smile = 0.3, open = 0, blink = 0, squint = 0, browUp = 0, browIn = 0, browAsym = 0, look = null, lidLow = 0 }) {
    const P = this.P;
    buildMouth(this.mouth, open, smile, P.mouthW);
    const lidUp = lerp(-0.62 + squint * 0.35 - browUp * 0.08, 0.95, blink);
    this.eyes.forEach(E => { E.up.rotation.x = lidUp; E.lo.rotation.x = lerp(0.55, 0.2, squint + smile * 0.25 + lidLow) ; });
    this.brows.forEach(b => { const s = b.userData.s; b.position.copy(b.userData.base); b.position.y += browUp * 0.07 + (s > 0 ? browAsym : 0) * 0.06; b.rotation.set(0, 0, s * browIn * 0.25); });
    this._look = look;
  }
  lookAt(world) { // eyes (call after matrices are up to date)
    this.eyes.forEach(E => {
      const p = E.g.worldToLocal(world.clone()); p.x *= 1;
      const yaw = clamp(Math.atan2(p.x, p.z), -0.55, 0.55), pitch = clamp(-Math.atan2(p.y, Math.hypot(p.x, p.z)), -0.4, 0.4);
      E.ir.rotation.set(pitch, yaw, 0);
    });
  }
  headTurn(yaw = 0, pitch = 0, roll = 0) { this.headPivot.rotation.set(pitch, yaw, roll, 'YXZ'); }
  sit(seatY = 0.47) {
    const S = this.P.height; this.pelvis.position.y = seatY;
    Object.values(this.legs).forEach(l => { l.hip.rotation.x = -Math.PI / 2 + 0.05; l.knee.rotation.x = Math.PI / 2 - 0.05; });
    if (this.skirt) { this.skirt.scale.set(1, 0.55, 1.6); this.skirt.position.z = 0.16 * S; this.skirt.rotation.x = -0.25; }
  }
  // two-bone IK: put the hand at a world point; pole = world direction the elbow points toward
  reach(side, world, pole = V(0, -1, -0.3), handRot = null) {
    const A = this.arms[side]; A.sh.parent.updateWorldMatrix(true, false);
    const par = A.sh.parent; const S0 = A.sh.position.clone();
    const T = par.worldToLocal(world.clone());
    const pl = pole.clone().transformDirection(new THREE.Matrix4().copy(par.matrixWorld).invert());
    const d0 = T.clone().sub(S0); let d = d0.length(); const a = A.ua, b = A.fa + 0.06;
    d = Math.min(d, (a + b) * 0.995); d = Math.max(d, Math.abs(a - b) + 0.01);
    const dir = d0.normalize();
    const cosA = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
    const perp = pl.sub(dir.clone().multiplyScalar(pl.dot(dir))).normalize();
    const u = dir.clone().multiplyScalar(cosA).addScaledVector(perp, sinA).normalize();
    A.upper.quaternion.setFromUnitVectors(DOWN, u);
    const E = S0.clone().addScaledVector(u, a); const Tc = S0.clone().addScaledVector(dir, d);
    const f = Tc.sub(E).normalize();
    const fl = f.clone().applyQuaternion(A.upper.quaternion.clone().invert());
    A.fore.quaternion.setFromUnitVectors(DOWN, fl);
    if (handRot) A.wrist.rotation.set(...handRot); else A.wrist.rotation.set(0, 0, 0);
  }
  armRest(side, out = 0.12, fwd = 0.05, bend = 0.15) {
    const A = this.arms[side]; A.upper.quaternion.setFromUnitVectors(DOWN, V(A.s * out, -1, fwd).normalize());
    A.fore.quaternion.setFromUnitVectors(DOWN, V(0, -1, bend).normalize()); A.wrist.rotation.set(0, 0, 0);
  }
}
