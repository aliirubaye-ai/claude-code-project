// «برتقالة في الكافيه» — 3D short, rendered frame by frame (deterministic: everything is a function of time t)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ParametricGeometry } from 'three/addons/geometries/ParametricGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const TL = await (await fetch('timeline.json')).json();
await Promise.all(['400', '700', '800'].map(w => document.fonts.load(`${w} 40px Cairo`, 'عربي')));

const FPS = TL.fps, CUE = TL.cue;
const W = window.innerWidth, H = window.innerHeight;

// ---------------------------------------------------------------- helpers
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const easeIO = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
// keyframes: [[t, value], ...] value = number | array — smooth (ease in/out) between keys
function kf(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, a] = keys[i], [t1, b] = keys[i + 1];
    if (t <= t1) {
      const k = easeIO(clamp((t - t0) / (t1 - t0)));
      return Array.isArray(a) ? a.map((v, j) => lerp(v, b[j], k)) : lerp(a, b, k);
    }
  }
  return keys[keys.length - 1][1];
}
const mouthAt = (who, t) => {
  const arr = TL.mouth[who]; const f = t * FPS; const i = Math.floor(f);
  if (i < 0 || i >= arr.length - 1) return 0;
  return lerp(arr[i], arr[i + 1], f - i);
};
const lineActive = (k, t, pad = 0) => t >= TL.lines[k].start - pad && t <= TL.lines[k].end + pad;

// ---------------------------------------------------------------- renderer / scene
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.getElementById('stage').prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#2b1d14');
const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = envTex;
scene.environmentIntensity = 0.45;

const camera = new THREE.PerspectiveCamera(40, W / H, 0.03, 60);

// ---------------------------------------------------------------- canvas textures
function canvasTex(w, h, draw, { repeat = null, srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const skinTex = canvasTex(1024, 512, (g, w, h) => {
  g.fillStyle = '#ff8c1a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) {
    const x = hash(i) * w, y = hash(i + 7.3) * h, r = 1 + hash(i + 3.1) * 2.6;
    g.fillStyle = hash(i + 9.9) > 0.5 ? 'rgba(255,190,80,0.35)' : 'rgba(200,80,0,0.28)';
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
});
const skinBump = canvasTex(1024, 512, (g, w, h) => {
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 14000; i++) {
    const x = hash(i + 1.7) * w, y = hash(i + 5.3) * h, r = 1.2 + hash(i + 2.2) * 2.4;
    g.fillStyle = 'rgba(30,30,30,0.5)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
}, { srgb: false });
const dressTex = canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = '#17a39a'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffffff';
  for (let yy = 0; yy < 8; yy++) for (let xx = 0; xx < 16; xx++) {
    g.beginPath(); g.arc(xx * 32 + (yy % 2) * 16 + 8, yy * 32 + 16, 6.5, 0, 7); g.fill();
  }
}, { repeat: [3, 1] });
const floorTex = canvasTex(512, 512, (g, w, h) => {
  const n = 8, s = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    g.fillStyle = (i + j) % 2 ? '#e9dcc4' : '#b65a3c'; g.fillRect(i * s, j * s, s, s);
  }
  g.strokeStyle = 'rgba(60,30,20,0.35)'; g.lineWidth = 2;
  for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, h); g.stroke(); g.beginPath(); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke(); }
}, { repeat: [4, 3] });
const woodTex = canvasTex(512, 512, (g, w, h) => {
  const planks = 8, pw = w / planks;
  for (let p = 0; p < planks; p++) {
    const base = 95 + hash(p) * 30;
    g.fillStyle = `rgb(${base + 40},${base - 5},${base - 45})`; g.fillRect(p * pw, 0, pw, h);
    for (let k = 0; k < 40; k++) {
      g.strokeStyle = `rgba(60,30,10,${0.08 + hash(p * 50 + k) * 0.15})`; g.lineWidth = 1 + hash(k + p) * 2;
      const x = p * pw + hash(p * 9 + k) * pw; g.beginPath(); g.moveTo(x, 0);
      g.bezierCurveTo(x + 6, h * 0.3, x - 6, h * 0.6, x + 3, h); g.stroke();
    }
    g.fillStyle = 'rgba(40,20,5,0.6)'; g.fillRect(p * pw, 0, 2, h);
  }
});
const wallTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#f3e3c3'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? 'rgba(230,180,120,0.22)' : 'rgba(255,255,255,0.0)'; g.fillRect(i * 32, 0, 32, h); }
}, { repeat: [5, 1] });
const menuTex = canvasTex(1024, 768, (g, w, h) => {
  g.fillStyle = '#23302a'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#a77b4f'; g.lineWidth = 26; g.strokeRect(0, 0, w, h);
  g.direction = 'rtl'; g.textAlign = 'center'; g.fillStyle = '#ffe9b8';
  g.font = '800 96px Cairo'; g.fillText('المنيو', w / 2, 140);
  g.font = '700 62px Cairo'; g.textAlign = 'right';
  const items = [['عصير برتقال', '٣٠٠٠'], ['موز بالحليب', '٣٥٠٠'], ['قهوة تركية', '٢٠٠٠'], ['شاي مهيّل', '١٠٠٠']];
  items.forEach(([n, p], i) => {
    g.fillStyle = '#ffffff'; g.textAlign = 'right'; g.fillText(n, w - 90, 270 + i * 112);
    g.fillStyle = '#ffcf6b'; g.textAlign = 'left'; g.fillText(p, 90, 270 + i * 112);
  });
});
const signTex = canvasTex(1024, 256, (g, w, h) => {
  g.fillStyle = '#5b2a1a'; g.fillRect(0, 0, w, h);
  g.direction = 'rtl'; g.textAlign = 'center'; g.font = '800 150px Cairo';
  g.shadowColor = '#ffb347'; g.shadowBlur = 30; g.fillStyle = '#ffd27a'; g.fillText('كافيه الموزة', w / 2, 185);
});
const receiptTex = canvasTex(512, 900, (g, w, h) => {
  g.fillStyle = '#fbfaf5'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#222'; g.direction = 'rtl'; g.textAlign = 'center';
  g.font = '800 64px Cairo'; g.fillText('كافيه الموزة', w / 2, 90);
  g.font = '700 40px Cairo'; g.fillText('فاتورة', w / 2, 150);
  g.setLineDash([10, 8]); g.lineWidth = 3; g.beginPath(); g.moveTo(30, 185); g.lineTo(w - 30, 185); g.stroke();
  g.font = '700 46px Cairo'; g.textAlign = 'right';
  g.fillText('عصير برتقال سفري', w - 30, 270);
  g.textAlign = 'left'; g.fillText('٣٠٠٠', 30, 330);
  g.textAlign = 'right'; g.fillStyle = '#b3261e';
  g.fillText('شحن آيفون 🔌', w - 30, 430);
  g.font = '700 38px Cairo'; g.fillText('(من البارحة لهسّه)', w - 30, 485);
  g.font = '700 46px Cairo'; g.textAlign = 'left'; g.fillText('٢٥٠٠٠', 30, 545);
  g.fillStyle = '#222'; g.beginPath(); g.moveTo(30, 600); g.lineTo(w - 30, 600); g.stroke();
  g.font = '800 54px Cairo'; g.textAlign = 'right'; g.fillText('المجموع', w - 30, 690);
  g.textAlign = 'left'; g.fillText('٢٨٠٠٠ د.ع', 30, 690);
  g.setLineDash([]); g.font = '700 36px Cairo'; g.textAlign = 'center'; g.fillText('شكراً لزيارتكم 🍌', w / 2, 800);
  // zig-zag torn bottom
  g.fillStyle = '#000'; g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(0, h);
  for (let x = 0; x <= w; x += 24) g.lineTo(x, h - (x / 24 % 2 ? 16 : 0)); g.lineTo(w, h); g.fill();
});
const phoneTex = canvasTex(256, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0b2a4a'); gr.addColorStop(1, '#071322');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.strokeRect(68, 150, 120, 220); g.fillStyle = '#fff'; g.fillRect(103, 132, 50, 18);
  g.fillStyle = '#34e07a'; g.fillRect(80, 162, 96, 196);
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(140, 190); g.lineTo(105, 270); g.lineTo(132, 270); g.lineTo(115, 335); g.lineTo(155, 245); g.lineTo(128, 245); g.closePath(); g.fill();
  g.font = '800 54px Cairo'; g.textAlign = 'center'; g.fillText('100%', w / 2, 450);
});
const napkinTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(80,140,230,0.35)';
  for (let i = 0; i < 8; i += 2) { g.fillRect(i * 32, 0, 32, h); g.fillRect(0, i * 32, w, 32); }
}, { repeat: [3, 2] });
const polaroidTex = canvasTex(512, 600, (g, w, h) => {
  g.fillStyle = '#fffdf7'; g.fillRect(0, 0, w, h);
  g.direction = 'rtl'; g.textAlign = 'center'; g.fillStyle = '#3a2a6b';
  g.font = '700 58px Cairo'; g.fillText('أنا وأختي 🧡🧡', w / 2, 548);
});
const tagTex = canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#2f7d4f'; g.fillRect(0, 0, w, 26);
  g.fillStyle = '#222'; g.direction = 'rtl'; g.textAlign = 'center'; g.font = '800 64px Cairo'; g.fillText('موزة', w / 2, 102);
});

// ---------------------------------------------------------------- materials
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...o });
const M = {
  skin: new THREE.MeshPhysicalMaterial({ color: '#ffffff', map: skinTex, bumpMap: skinBump, bumpScale: 1.2, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35 }),
  dress: std('#ffffff', { map: dressTex, roughness: 0.75, side: THREE.DoubleSide }),
  white: std('#ffffff', { roughness: 0.25 }),
  eyeWhite: new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.15, clearcoat: 1 }),
  iris: std('#5a3218', { roughness: 0.2 }),
  irisB: std('#2b5f9e', { roughness: 0.2 }),
  pupil: std('#050505', { roughness: 0.1 }),
  shine: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
  limb: std('#2a1a12', { roughness: 0.6 }),
  glove: std('#fafafa', { roughness: 0.5 }),
  shoeRed: std('#d6213a', { roughness: 0.3 }),
  shoeYellow: std('#ffcc00', { roughness: 0.3 }),
  shoeBrown: std('#6b3b1f', { roughness: 0.4 }),
  leaf: std('#3a9a3f', { roughness: 0.5 }),
  stem: std('#6b4a20', { roughness: 0.7 }),
  mouth: std('#5a0f17', { roughness: 0.6 }),
  tongue: std('#ff6f86', { roughness: 0.5 }),
  lip: std('#7a1c22', { roughness: 0.5 }),
  blush: new THREE.MeshStandardMaterial({ color: '#ff4f6d', transparent: true, opacity: 0.35, roughness: 1, depthWrite: false }),
  brow: std('#3b1f10', { roughness: 0.7 }),
  lash: std('#111111', { roughness: 0.7 }),
  ruffle: std('#ffffff', { roughness: 0.8 }),
  bow: std('#ff5fa2', { roughness: 0.5 }),
  bag: std('#7b3fa0', { roughness: 0.4 }),
  gold: std('#e8b23a', { metalness: 1, roughness: 0.25 }),
  chrome: std('#dddddd', { metalness: 1, roughness: 0.15 }),
  floor: std('#ffffff', { map: floorTex, roughness: 0.5 }),
  wall: std('#ffffff', { map: wallTex, roughness: 0.9 }),
  wainscot: std('#2f5d50', { roughness: 0.7 }),
  wood: std('#ffffff', { map: woodTex, roughness: 0.6 }),
  woodDark: std('#6b3f22', { roughness: 0.5 }),
  marble: std('#efe9e1', { roughness: 0.18 }),
  ceiling: std('#6e4a32', { roughness: 0.9 }),
  fridge: new THREE.MeshPhysicalMaterial({ color: '#9fe3d3', roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
  fridgeIn: std('#e6f7ff', { roughness: 0.4, emissive: '#7fd8ff', emissiveIntensity: 0.0 }),
  glass: new THREE.MeshStandardMaterial({ color: '#cfefff', transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.1, depthWrite: false }),
  apron: std('#2f7d4f', { roughness: 0.8, side: THREE.DoubleSide }),
  paper: std('#ffffff', { map: receiptTex, roughness: 0.9, side: THREE.DoubleSide }),
  napkin: std('#ffffff', { map: napkinTex, roughness: 0.95, side: THREE.DoubleSide }),
  phone: std('#1b1b1f', { roughness: 0.3, metalness: 0.4 }),
  screen: new THREE.MeshBasicMaterial({ map: phoneTex, toneMapped: false }),
  cable: std('#f4f4f4', { roughness: 0.6 }),
  dark: std('#262626', { roughness: 0.4 }),
  red: std('#b8262e', { roughness: 0.35 }),
  outside: new THREE.MeshBasicMaterial({ color: '#fff3d6', toneMapped: false }),
};
const banMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, clearcoat: 0.3, clearcoatRoughness: 0.4 });

function mesh(geo, mat, { cast = true, recv = true } = {}) {
  const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = recv; return m;
}
const sph = (r, ws = 32, hs = 24) => new THREE.SphereGeometry(r, ws, hs);

// ---------------------------------------------------------------- character parts
function makeEye(r, irisMat = M.iris, lashes = true) {
  const g = new THREE.Group();          // blink = scale.y
  const ball = mesh(sph(r), M.eyeWhite, { cast: false }); g.add(ball);
  const ir = new THREE.Group(); g.add(ir);
  const iris = mesh(sph(r * 0.56), irisMat, { cast: false }); iris.position.z = r * 0.5; ir.add(iris);
  const pup = mesh(sph(r * 0.33), M.pupil, { cast: false }); pup.position.z = r * 0.78; ir.add(pup);
  const sh = mesh(sph(r * 0.13, 12, 8), M.shine, { cast: false }); sh.position.set(r * 0.22, r * 0.25, r * 0.98); ir.add(sh);
  const sh2 = mesh(sph(r * 0.06, 10, 6), M.shine, { cast: false }); sh2.position.set(-r * 0.15, -r * 0.18, r * 1.0); ir.add(sh2);
  if (lashes) {
    for (let i = 0; i < 3; i++) {
      const l = mesh(new THREE.CapsuleGeometry(r * 0.07, r * 0.42, 3, 6), M.lash, { cast: false });
      const a = 0.55 + i * 0.32;   // around the top-outer rim
      l.position.set(Math.cos(a) * r * 0.98, Math.sin(a) * r * 1.0, r * 0.2);
      l.rotation.z = a - Math.PI / 2 - 0.25;
      l.userData.side = 1; g.add(l);
    }
  }
  return { g, ir };
}
function eyeLookAt(eye, worldTarget, maxA = 0.6) {
  const p = eye.g.worldToLocal(worldTarget.clone());
  // undo non-uniform blink scale influence
  p.y *= eye.g.scale.y;
  const yaw = clamp(Math.atan2(p.x, p.z), -maxA, maxA);
  const pitch = clamp(-Math.atan2(p.y, Math.hypot(p.x, p.z)), -maxA * 0.8, maxA * 0.8);
  eye.ir.rotation.set(pitch, yaw, 0);
}
function orientTo(obj, normal) { obj.quaternion.setFromUnitVectors(V(0, 0, 1), normal.clone().normalize()); }

function makeMouth(w) {
  const g = new THREE.Group();
  const open = new THREE.Group(); g.add(open);
  const cav = mesh(sph(1, 24, 16), M.mouth, { cast: false }); cav.scale.set(w, w * 0.6, w * 0.35); open.add(cav);
  const tg = mesh(sph(1, 16, 12), M.tongue, { cast: false }); tg.scale.set(w * 0.55, w * 0.22, w * 0.25); tg.position.set(0, -w * 0.3, w * 0.12); open.add(tg);
  const teeth = mesh(new THREE.BoxGeometry(w * 0.9, w * 0.14, w * 0.1), M.white, { cast: false }); teeth.position.set(0, w * 0.45, w * 0.18); open.add(teeth);
  const smile = mesh(new THREE.TorusGeometry(w * 0.75, w * 0.09, 8, 24, Math.PI), M.lip, { cast: false });
  smile.rotation.z = Math.PI; g.add(smile);
  return { g, open, smile, teeth, w };
}
// m: 0..1 opening, s: smile (+1 smile, -1 frown)
function setMouth(mo, m, s = 0.6) {
  const talking = m > 0.06;
  mo.open.visible = talking; mo.smile.visible = !talking;
  if (talking) {
    mo.open.scale.set(1 - m * 0.15, 0.22 + m * 1.1, 1);
    mo.teeth.visible = m > 0.15;
  } else {
    mo.smile.scale.set(1, Math.max(0.15, Math.abs(s)) * Math.sign(s || 1), 1);
  }
}

function makeArm(len = 0.34, r = 0.03, handR = 0.062) {
  const pivot = new THREE.Group();
  const arm = mesh(new THREE.CapsuleGeometry(r, len, 4, 10), M.limb); arm.position.y = -len / 2; pivot.add(arm);
  const hand = new THREE.Group(); hand.position.y = -len - r; pivot.add(hand);
  const palm = mesh(sph(handR, 18, 14), M.glove); palm.scale.set(1, 1.05, 0.8); hand.add(palm);
  const thumb = mesh(sph(handR * 0.42, 10, 8), M.glove); thumb.position.set(handR * 0.75, handR * 0.35, handR * 0.2); hand.add(thumb);
  const cuff = mesh(new THREE.TorusGeometry(handR * 0.72, handR * 0.28, 8, 16), M.glove); cuff.rotation.x = Math.PI / 2; cuff.position.y = handR * 0.85; hand.add(cuff);
  return { pivot, hand, thumb };
}
const DOWN = V(0, -1, 0);
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
// aim the arm (in its parent's local frame) — blend between rest dir and aim dir
function aimArm(a, dir, k = 1, rest = null) {
  const r = (rest || a.rest).clone().normalize();
  _q.setFromUnitVectors(DOWN, r);
  if (dir && k > 0) { _q2.setFromUnitVectors(DOWN, dir.clone().normalize()); _q.slerp(_q2, clamp(k)); }
  a.pivot.quaternion.copy(_q);
}
function dirToWorld(a, world) {          // direction from shoulder to world point, in the arm's parent frame
  const p = a.pivot.parent.worldToLocal(world.clone());
  return p.sub(a.pivot.position);
}
function makeLeg(len, r, shoeMat) {
  const pivot = new THREE.Group();
  const leg = mesh(new THREE.CapsuleGeometry(r, len, 4, 10), M.limb); leg.position.y = -len / 2; pivot.add(leg);
  const shoe = mesh(sph(1, 20, 14), shoeMat); shoe.scale.set(0.085, 0.06, 0.13); shoe.position.set(0, -len - 0.03, 0.035); pivot.add(shoe);
  return { pivot };
}

// ---------------------------------------------------------------- ORANGE character
class Orange {
  constructor({ shoe = M.shoeRed, flower = false, iris = M.iris } = {}) {
    const R = this.R = 0.45;
    this.root = new THREE.Group();
    this.hip = new THREE.Group(); this.root.add(this.hip);           // walking bob / lean pivot at feet
    this.body = new THREE.Group(); this.body.position.y = 0.91; this.hip.add(this.body);
    const ball = mesh(new THREE.SphereGeometry(R, 64, 48), M.skin); this.body.add(ball);
    // stem + leaf
    const stem = mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.09, 10), M.stem); stem.position.y = R + 0.03; this.body.add(stem);
    const leaf = mesh(sph(1, 20, 12), M.leaf); leaf.scale.set(0.17, 0.022, 0.075); leaf.position.set(0.11, R + 0.07, 0.0); leaf.rotation.z = 0.45; this.body.add(leaf);
    this.leaf = leaf;
    if (flower) {
      const f = new THREE.Group(); f.position.set(-0.06, R + 0.07, 0.04); this.body.add(f);
      for (let i = 0; i < 5; i++) { const p = mesh(sph(0.03, 10, 8), M.shoeYellow); p.position.set(Math.cos(i * 1.256) * 0.035, 0, Math.sin(i * 1.256) * 0.035); p.scale.y = 0.5; f.add(p); }
      const c = mesh(sph(0.022, 10, 8), M.white); f.add(c);
    }
    const sp = (az, el, out = 0) => V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(R + out);
    // eyes
    this.eyes = [-1, 1].map(s => {
      const e = makeEye(0.1, iris); const p = sp(s * 0.3, 0.27, -0.035);
      e.g.position.copy(p); orientTo(e.g, V(p.x * 0.6, p.y * 0.3, p.z)); if (s < 0) e.g.scale.x = -1;
      this.body.add(e.g); return e;
    });
    // eyebrows
    this.brows = [-1, 1].map(s => {
      const piv = new THREE.Group(); const p = sp(s * 0.3, 0.55, 0.012); piv.position.copy(p); orientTo(piv, p);
      const b = mesh(new THREE.CapsuleGeometry(0.017, 0.085, 4, 8), M.brow, { cast: false }); b.rotation.z = Math.PI / 2; piv.add(b);
      piv.userData.base = p.clone(); piv.userData.s = s; this.body.add(piv); return piv;
    });
    // blush
    [-1, 1].forEach(s => { const b = mesh(sph(1, 16, 10), M.blush, { cast: false }); const p = sp(s * 0.62, 0.03, -0.005); b.position.copy(p); orientTo(b, p); b.scale.set(0.07, 0.04, 0.02); this.body.add(b); });
    // mouth
    this.mouth = makeMouth(0.075); const mp = sp(0, -0.02, -0.004); this.mouth.g.position.copy(mp); orientTo(this.mouth.g, mp); this.body.add(this.mouth.g);
    // dress (A-line, lower part of the body)
    const prof = [[0.437, -0.13], [0.442, -0.2], [0.455, -0.28], [0.482, -0.38], [0.522, -0.48], [0.565, -0.585], [0.555, -0.6]].map(([r, y]) => new THREE.Vector2(r, y));
    const dress = mesh(new THREE.LatheGeometry(prof, 64), M.dress); this.body.add(dress);
    const ruffle = mesh(new THREE.TorusGeometry(0.44, 0.022, 10, 64), M.ruffle); ruffle.rotation.x = Math.PI / 2; ruffle.position.y = -0.13; this.body.add(ruffle);
    const hem = mesh(new THREE.TorusGeometry(0.56, 0.018, 8, 64), M.ruffle); hem.rotation.x = Math.PI / 2; hem.position.y = -0.59; this.body.add(hem);
    const bow = new THREE.Group(); const bp = sp(0, -0.29, 0.02); bow.position.copy(bp); orientTo(bow, bp); this.body.add(bow);
    [-1, 1].forEach(s => { const w = mesh(new THREE.ConeGeometry(0.045, 0.08, 12), M.bow); w.rotation.z = s * Math.PI / 2; w.position.x = s * 0.04; bow.add(w); });
    bow.add(mesh(sph(0.022, 10, 8), M.bow));
    // arms
    this.arms = {};
    [['px', 1], ['nx', -1]].forEach(([k, s]) => {
      const a = makeArm(0.42, 0.03, 0.062); a.pivot.position.set(s * 0.425, -0.08, 0.0); a.rest = V(s * 0.35, -1, 0.05);
      if (s < 0) a.hand.scale.x = -1;
      this.body.add(a.pivot); this.arms[k] = a;
    });
    // legs
    this.legs = {};
    [['px', 1], ['nx', -1]].forEach(([k, s]) => { const l = makeLeg(0.4, 0.034, shoe); l.pivot.position.set(s * 0.14, -0.43, 0); this.body.add(l.pivot); this.legs[k] = l; });
  }
}

// ---------------------------------------------------------------- BANANA character
const BH = 1.45, BR = 0.25;
const bCx = t => 0.9 * (t - 0.5) * (t - 0.5) - 0.225;
const bR = t => BR * Math.pow(Math.sin(Math.PI * (0.03 + 0.94 * t)), 0.55);
function bananaPoint(t, th, extra = 0, ridged = true) {
  const r = bR(t) * (ridged ? 1 + 0.045 * Math.cos(5 * th) : 1) + extra;
  return V(bCx(t) + r * Math.sin(th), t * BH, r * Math.cos(th));
}
class Banana {
  constructor() {
    this.root = new THREE.Group();
    this.hip = new THREE.Group(); this.root.add(this.hip);
    this.body = new THREE.Group(); this.body.position.y = 0.47; this.hip.add(this.body);
    // body geometry
    const geo = new ParametricGeometry((u, v, target) => { const p = bananaPoint(v, Math.PI + u * Math.PI * 2); target.copy(p); }, 48, 64);
    const col = []; const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const t = pos.getY(i) / BH; let c = [1.0, 0.76, 0.06];
      if (t > 0.84) { const k = sstep(0.84, 0.95, t); c = [lerp(1.0, 0.62, k), lerp(0.76, 0.72, k), lerp(0.06, 0.12, k)]; }
      if (t > 0.965 || t < 0.035) c = [0.36, 0.22, 0.1];
      const sx = Math.floor(pos.getX(i) * 40), sy = Math.floor(pos.getY(i) * 40), sz = Math.floor(pos.getZ(i) * 40);
      if (hash(sx * 13.1 + sy * 7.7 + sz * 3.3) > 0.965 && t > 0.1 && t < 0.9 && pos.getZ(i) < -0.06) c = [0.5, 0.3, 0.08];
      col.push(...c);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    this.body.add(mesh(geo, banMat));
    const tipB = mesh(sph(0.045, 14, 10), M.stem); tipB.position.copy(bananaPoint(0.0, 0, -0.035)); this.body.add(tipB);
    const stem = mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.16, 10), M.stem); stem.position.copy(bananaPoint(1.0, 0, -bR(1))); stem.position.y += 0.05; stem.position.x += 0.02; stem.rotation.z = -0.25; this.body.add(stem);
    // apron (follows the banana's bend)
    const ap = new ParametricGeometry((u, v, target) => { const t = lerp(0.16, 0.5, v), th = lerp(-1.25, 1.25, u); target.copy(bananaPoint(t, th, 0.018 + 0.012 * (1 - v), false)); }, 24, 16);
    this.body.add(mesh(ap, M.apron));
    const strap = mesh(new THREE.TorusGeometry(0.16, 0.012, 6, 24, Math.PI), M.apron); strap.position.copy(bananaPoint(0.5, 0, 0.0)); strap.position.z *= 0.2; strap.position.y += 0.0; this.body.add(strap);
    const pocket = mesh(new THREE.BoxGeometry(0.16, 0.08, 0.01), std('#256a41')); pocket.position.copy(bananaPoint(0.24, 0, 0.032, false)); this.body.add(pocket);
    const tag = mesh(new THREE.PlaneGeometry(0.11, 0.055), std('#ffffff', { map: tagTex, roughness: 0.6 }), { cast: false });
    tag.position.copy(bananaPoint(0.43, 0.45, 0.036, false)); tag.rotation.y = 0.45; this.body.add(tag);
    // face
    const ft = 0.665;
    this.eyes = [-1, 1].map(s => {
      const e = makeEye(0.082, M.irisB); const p = bananaPoint(ft, s * 0.36, -0.03, false);
      e.g.position.copy(p); orientTo(e.g, V(Math.sin(s * 0.36) * 0.6, 0.1, 1)); if (s < 0) e.g.scale.x = -1; this.body.add(e.g); return e;
    });
    this.brows = [-1, 1].map(s => {
      const piv = new THREE.Group(); const p = bananaPoint(ft + 0.085, s * 0.36, 0.008, false); piv.position.copy(p); orientTo(piv, V(Math.sin(s * 0.36), 0.15, 1));
      const b = mesh(new THREE.CapsuleGeometry(0.015, 0.075, 4, 8), M.brow, { cast: false }); b.rotation.z = Math.PI / 2; piv.add(b);
      piv.userData.base = p.clone(); piv.userData.s = s; this.body.add(piv); return piv;
    });
    [-1, 1].forEach(s => { const b = mesh(sph(1, 16, 10), M.blush, { cast: false }); const p = bananaPoint(0.6, s * 0.75, 0.0, false); b.position.copy(p); orientTo(b, V(Math.sin(s * 0.75), 0, Math.cos(s * 0.75))); b.scale.set(0.055, 0.032, 0.02); this.body.add(b); });
    this.mouth = makeMouth(0.065); const mp = bananaPoint(0.575, 0, -0.004, false); this.mouth.g.position.copy(mp); this.body.add(this.mouth.g);
    // arms + legs
    this.arms = {};
    [['px', 1], ['nx', -1]].forEach(([k, s]) => {
      const a = makeArm(0.45, 0.03, 0.062); const p = bananaPoint(0.5, s * Math.PI / 2, -0.02, false); a.pivot.position.copy(p); a.rest = V(s * 0.3, -1, 0.08);
      if (s < 0) a.hand.scale.x = -1; this.body.add(a.pivot); this.arms[k] = a;
    });
    this.legs = {};
    [['px', 1], ['nx', -1]].forEach(([k, s]) => { const l = makeLeg(0.42, 0.034, M.shoeBrown); l.pivot.position.set(bCx(0.03) + s * 0.08, 0.04, 0); this.body.add(l.pivot); this.legs[k] = l; });
  }
}

// ---------------------------------------------------------------- shared posing
function setBrows(ch, lift = 0, tilt = 0, asym = 0) {
  // tilt>0: worried (inner up) ; tilt<0: angry (inner down)
  ch.brows.forEach(b => {
    const s = b.userData.s; b.position.copy(b.userData.base); b.position.y += lift * 0.05 + (s > 0 ? asym : 0) * 0.04;
    b.children[0].rotation.z = Math.PI / 2;
    b.rotation.z = 0; b.rotateZ(-s * tilt * 0.45);
  });
}
function blinkAt(t, seed) {
  // deterministic blinks ~every 2.5–4 s
  let b = 0;
  for (let k = 0; k < 20; k++) {
    const bt = 0.8 + k * 3.1 + hash(seed + k) * 1.6;
    const d = Math.abs(t - bt); if (d < 0.09) b = Math.max(b, 1 - d / 0.09);
  }
  return b;
}
function setEyes(ch, { look = null, blink = 0, squint = 0, wide = 0 }) {
  const sy = Math.max(0.06, (1 - blink) * (1 - squint * 0.45) * (1 + wide * 0.18));
  ch.eyes.forEach(e => { e.g.scale.y = sy; e.g.scale.z = 1; const s = e.g.scale.x < 0 ? -1 : 1; e.g.scale.x = s * (1 + wide * 0.12); });
  if (look) ch.eyes.forEach(e => eyeLookAt(e, look));
}
function walkPose(ch, phase, amt, stepH = 0.05) {
  const s = Math.sin(phase);
  ch.legs.px.pivot.rotation.x = s * 0.6 * amt; ch.legs.nx.pivot.rotation.x = -s * 0.6 * amt;
  ch.hip.position.y = Math.abs(Math.cos(phase)) * stepH * amt;
  ch.hip.rotation.z = Math.sin(phase) * 0.06 * amt;
}
function placeRoot(ch, x, z, yaw) { ch.root.position.set(x, 0, z); ch.root.rotation.y = yaw; }
const yawTo = (dx, dz) => Math.atan2(dx, dz);

// path follower with constant speed
function makePath(pts) { const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, 0, z)), false, 'centripetal'); return { c, len: c.getLength() }; }
function onPath(path, k) { const kk = clamp(k); const p = path.c.getPointAt(kk); const tg = path.c.getTangentAt(Math.min(0.999, Math.max(0.001, kk))); return { p, tg, dist: kk * path.len }; }

// ---------------------------------------------------------------- props
function makeBottle(color, h = 0.28, r = 0.05) {
  const g = new THREE.Group();
  const prof = [[0.001, 0], [r, 0], [r, h * 0.62], [r * 0.45, h * 0.82], [r * 0.38, h * 0.95], [r * 0.38, h]].map(([a, b]) => new THREE.Vector2(a, b));
  g.add(mesh(new THREE.LatheGeometry(prof, 20), new THREE.MeshPhysicalMaterial({ color, roughness: 0.12, clearcoat: 1, transparent: true, opacity: 0.9 })));
  const lab = mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, h * 0.28, 20, 1, true), M.white); lab.position.y = h * 0.33; g.add(lab);
  const cap = mesh(new THREE.CylinderGeometry(r * 0.42, r * 0.42, h * 0.07, 14), M.red); cap.position.y = h * 1.02; g.add(cap);
  return g;
}
function makeCup(color = '#ffffff') {
  const g = new THREE.Group();
  const prof = [[0.001, 0], [0.04, 0], [0.05, 0.09], [0.046, 0.09], [0.036, 0.008], [0.001, 0.008]].map(([a, b]) => new THREE.Vector2(a, b));
  g.add(mesh(new THREE.LatheGeometry(prof, 20), std(color, { roughness: 0.2, side: THREE.DoubleSide })));
  const h = mesh(new THREE.TorusGeometry(0.022, 0.007, 6, 12), std(color, { roughness: 0.2 })); h.position.set(0.05, 0.05, 0); g.add(h);
  return g;
}
function makePlant() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.4, 20), std('#c8643c')));
  const leafM = std('#2f8a3c', { roughness: 0.6 });
  for (let i = 0; i < 14; i++) {
    const l = mesh(sph(1, 12, 8), leafM); const a = i * 2.4, h = 0.45 + hash(i) * 0.7;
    l.scale.set(0.07, 0.32, 0.03); l.position.set(Math.cos(a) * 0.12, h, Math.sin(a) * 0.12); l.rotation.set(Math.sin(a) * 0.6, a, Math.cos(a) * 0.6); g.add(l);
  }
  return g;
}

// ---------------------------------------------------------------- SET: café
const set = new THREE.Group(); scene.add(set);
const floor = mesh(new THREE.PlaneGeometry(13, 9), M.floor, { cast: false }); floor.rotation.x = -Math.PI / 2; floor.position.set(0.75, 0, -0.5); set.add(floor);
const ceil = mesh(new THREE.PlaneGeometry(13, 9), M.ceiling, { cast: false }); ceil.rotation.x = Math.PI / 2; ceil.position.set(0.75, 3.3, -0.5); set.add(ceil);
// back wall z=-4
const backWall = mesh(new THREE.PlaneGeometry(13, 3.3), M.wall, { cast: false }); backWall.position.set(0.75, 1.65, -4); set.add(backWall);
const wsB = mesh(new THREE.BoxGeometry(13, 0.9, 0.04), M.wainscot, { cast: false }); wsB.position.set(0.75, 0.45, -3.98); set.add(wsB);
// left wall x=-5.5 with door opening z∈[0.65,1.75]
const doorZ0 = 0.65, doorZ1 = 1.75, doorH = 2.25;
const lwA = mesh(new THREE.PlaneGeometry(doorZ0 + 4, 3.3), M.wall, { cast: false }); lwA.rotation.y = Math.PI / 2; lwA.position.set(-5.5, 1.65, (doorZ0 - 4) / 2); set.add(lwA);
const lwB = mesh(new THREE.PlaneGeometry(4 - doorZ1 + 1, 3.3), M.wall, { cast: false }); lwB.rotation.y = Math.PI / 2; lwB.position.set(-5.5, 1.65, (doorZ1 + 5) / 2); set.add(lwB);
const lwC = mesh(new THREE.PlaneGeometry(doorZ1 - doorZ0, 3.3 - doorH), M.wall, { cast: false }); lwC.rotation.y = Math.PI / 2; lwC.position.set(-5.5, doorH + (3.3 - doorH) / 2, (doorZ0 + doorZ1) / 2); set.add(lwC);
const wsL = mesh(new THREE.BoxGeometry(0.04, 0.9, doorZ0 + 4), M.wainscot, { cast: false }); wsL.position.set(-5.48, 0.45, (doorZ0 - 4) / 2); set.add(wsL);
// right wall x=7
const rWall = mesh(new THREE.PlaneGeometry(9, 3.3), M.wall, { cast: false }); rWall.rotation.y = -Math.PI / 2; rWall.position.set(7, 1.65, -0.5); set.add(rWall);
const wsR = mesh(new THREE.BoxGeometry(0.04, 0.9, 9), M.wainscot, { cast: false }); wsR.position.set(6.98, 0.45, -0.5); set.add(wsR);
// outside (bright street seen through door/window)
const outside = new THREE.Mesh(new THREE.PlaneGeometry(10, 6), M.outside); outside.rotation.y = Math.PI / 2; outside.position.set(-8.5, 2, 0); set.add(outside);
const street = mesh(new THREE.PlaneGeometry(4, 6), std('#b9a991'), { cast: false }); street.rotation.x = -Math.PI / 2; street.position.set(-7.5, 0.001, 0.5); set.add(street);
// door frame + door
const frameM = M.woodDark;
[[doorZ0 - 0.05], [doorZ1 + 0.05]].forEach(([z]) => { const f = mesh(new THREE.BoxGeometry(0.16, doorH + 0.1, 0.1), frameM); f.position.set(-5.48, (doorH + 0.1) / 2, z); set.add(f); });
const ftop = mesh(new THREE.BoxGeometry(0.16, 0.1, doorZ1 - doorZ0 + 0.2), frameM); ftop.position.set(-5.48, doorH + 0.05, (doorZ0 + doorZ1) / 2); set.add(ftop);
const doorPivot = new THREE.Group(); doorPivot.position.set(-5.47, 0, doorZ1); set.add(doorPivot);
const doorW = doorZ1 - doorZ0;
{
  const dp = new THREE.Group(); dp.position.z = -doorW / 2; doorPivot.add(dp);
  const fr = (w, h, x, y) => { const m = mesh(new THREE.BoxGeometry(0.06, h, w), M.woodDark); m.position.set(0, y, x); dp.add(m); };
  fr(doorW, 0.12, 0, doorH - 0.06); fr(doorW, 0.7, 0, 0.35); fr(0.12, doorH, -doorW / 2 + 0.06, doorH / 2); fr(0.12, doorH, doorW / 2 - 0.06, doorH / 2);
  const gl = mesh(new THREE.BoxGeometry(0.02, doorH - 0.82, doorW - 0.24), M.glass, { cast: false }); gl.position.set(0, 0.7 + (doorH - 0.82) / 2, 0); dp.add(gl);
  const kn = mesh(sph(0.04), M.gold); kn.position.set(0.06, 1.05, -doorW / 2 + 0.15); dp.add(kn);
  const kn2 = kn.clone(); kn2.position.x = -0.06; dp.add(kn2);
}
// bell above door
const bellArm = mesh(new THREE.BoxGeometry(0.25, 0.02, 0.02), M.gold); bellArm.position.set(-5.36, doorH + 0.02, doorZ1 - 0.25); set.add(bellArm);
const bellPivot = new THREE.Group(); bellPivot.position.set(-5.27, doorH + 0.01, doorZ1 - 0.25); set.add(bellPivot);
{ const b = mesh(new THREE.ConeGeometry(0.07, 0.11, 16, 1, true), M.gold); b.position.y = -0.09; bellPivot.add(b); const c = mesh(sph(0.02), M.gold); c.position.y = -0.15; bellPivot.add(c); }
// window on left wall
{
  const wz = -2.0; const win = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.2), new THREE.MeshBasicMaterial({ color: '#ffeccc', toneMapped: false }));
  win.rotation.y = Math.PI / 2; win.position.set(-5.49, 1.75, wz); set.add(win);
  const fM = M.woodDark;
  [[0, 0.6], [0, -0.6]].forEach(([_, dy]) => { const b = mesh(new THREE.BoxGeometry(0.08, 0.08, 1.75), fM); b.position.set(-5.46, 1.75 + dy, wz); set.add(b); });
  [[-0.8], [0.8], [0]].forEach(([dz]) => { const b = mesh(new THREE.BoxGeometry(0.08, 1.25, 0.08), fM); b.position.set(-5.46, 1.75, wz + dz); set.add(b); });
}
// sign + menu
const sign = mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshStandardMaterial({ map: signTex, emissive: '#ffffff', emissiveMap: signTex, emissiveIntensity: 0.12, roughness: 0.6 }), { cast: false });
sign.position.set(1.0, 2.85, -3.97); set.add(sign);
const menu = mesh(new THREE.PlaneGeometry(1.4, 1.05), std('#ffffff', { map: menuTex, roughness: 0.9 }), { cast: false }); menu.position.set(-1.6, 2.05, -3.96); set.add(menu);
// framed pictures (simple)
[[-3.6, 1.9, '#f2a541'], [3.4, 2.0, '#7ac36a']].forEach(([x, y, c]) => {
  const f = mesh(new THREE.BoxGeometry(0.7, 0.55, 0.04), M.woodDark); f.position.set(x, y, -3.97); set.add(f);
  const p = mesh(new THREE.CircleGeometry(0.18, 24), std(c)); p.position.set(x, y, -3.945); set.add(p);
});

// BAR COUNTER
const BAR = { x0: -1.2, x1: 3.4, z: -1.6, d: 0.7, h: 0.7 };
{
  const L = BAR.x1 - BAR.x0, cx = (BAR.x0 + BAR.x1) / 2;
  const body = mesh(new THREE.BoxGeometry(L, BAR.h, BAR.d), M.wood); body.position.set(cx, BAR.h / 2, BAR.z); set.add(body);
  const top = mesh(new RoundedBoxGeometry(L + 0.12, 0.07, BAR.d + 0.14, 3, 0.03), M.marble); top.position.set(cx, BAR.h + 0.035, BAR.z); set.add(top);
  const kick = mesh(new THREE.BoxGeometry(L, 0.1, 0.05), M.woodDark); kick.position.set(cx, 0.05, BAR.z + BAR.d / 2 + 0.01); set.add(kick);
  const rail = mesh(new THREE.CylinderGeometry(0.02, 0.02, L, 10), M.gold); rail.rotation.z = Math.PI / 2; rail.position.set(cx, 0.22, BAR.z + BAR.d / 2 + 0.12); set.add(rail);
}
const TOP = BAR.h + 0.07;
// back counter + shelves
{
  const bc = mesh(new THREE.BoxGeometry(5.2, 0.95, 0.55), M.wood); bc.position.set(1.0, 0.475, -3.7); set.add(bc);
  const bt = mesh(new THREE.BoxGeometry(5.3, 0.05, 0.6), M.marble); bt.position.set(1.0, 0.975, -3.7); set.add(bt);
  [1.65, 2.15].forEach(y => { const s = mesh(new THREE.BoxGeometry(4.2, 0.04, 0.3), M.woodDark); s.position.set(-0.2 + 1.2, y, -3.84); set.add(s); });
  const cols = ['#ff9f1c', '#ffd23f', '#ee4266', '#3bceac', '#ff9f1c', '#9b5de5', '#f15bb5', '#00bbf9', '#ffd23f', '#ff9f1c'];
  for (let i = 0; i < 10; i++) { const b = makeBottle(cols[i], 0.26, 0.045); b.position.set(-0.7 + i * 0.36, 1.67, -3.84); set.add(b); }
  for (let i = 0; i < 8; i++) { const c = makeCup(['#ffffff', '#f6d7a7', '#cde7ff'][i % 3]); c.position.set(-0.6 + i * 0.42, 2.17, -3.84); c.rotation.y = 0.6; set.add(c); }
  // espresso machine
  const em = mesh(new RoundedBoxGeometry(0.7, 0.5, 0.42, 3, 0.05), M.chrome); em.position.set(-0.6, 1.25, -3.65); set.add(em);
  const emf = mesh(new THREE.BoxGeometry(0.5, 0.25, 0.02), std('#3a2418', { roughness: 0.3 })); emf.position.set(-0.6, 1.3, -3.43); set.add(emf);
  for (let i = 0; i < 3; i++) { const c = makeCup(); c.position.set(1.6 + i * 0.25, 1.0, -3.6); set.add(c); }
  const fruitBowl = mesh(new THREE.SphereGeometry(0.22, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), std('#e7d3b1', { side: THREE.DoubleSide })); fruitBowl.position.set(2.6, 1.22, -3.65); set.add(fruitBowl);
  for (let i = 0; i < 5; i++) { const o = mesh(sph(0.08), M.skin); o.position.set(2.6 + Math.cos(i * 1.3) * 0.1, 1.12 + (i > 2 ? 0.08 : 0), -3.65 + Math.sin(i * 1.3) * 0.1); set.add(o); }
}
// cups/props on bar
{ const c1 = makeCup('#f6d7a7'); c1.position.set(-0.6, TOP, -1.55); set.add(c1); const c2 = makeCup(); c2.position.set(-0.45, TOP, -1.7); set.add(c2);
  const napHolder = mesh(new THREE.BoxGeometry(0.14, 0.12, 0.08), M.chrome); napHolder.position.set(0.15, TOP + 0.06, -1.5); set.add(napHolder);
  const straws = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.16, 12), M.glass); straws.position.set(0.32, TOP + 0.08, -1.48); set.add(straws);
}
// BLENDER
const BLEND = new THREE.Group(); BLEND.position.set(1.75, TOP, -1.84); set.add(BLEND);
const blendParts = {};
{
  const base = mesh(new RoundedBoxGeometry(0.22, 0.17, 0.22, 3, 0.03), M.red); base.position.y = 0.085; BLEND.add(base);
  const btn = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 14), M.chrome); btn.rotation.x = Math.PI / 2; btn.position.set(0.0, 0.085, -0.115); BLEND.add(btn); blendParts.btn = btn;
  const led = mesh(sph(0.01, 8, 6), new THREE.MeshBasicMaterial({ color: '#33ff66' })); led.position.set(0.06, 0.11, -0.112); BLEND.add(led); blendParts.led = led;
  const jarG = new THREE.Group(); jarG.position.y = 0.17; BLEND.add(jarG); blendParts.jar = jarG;
  const jar = mesh(new THREE.CylinderGeometry(0.12, 0.085, 0.34, 24, 1, true), M.glass, { cast: false }); jar.position.y = 0.17; jarG.add(jar);
  const liquidM = new THREE.MeshStandardMaterial({ color: '#ff9a1f', roughness: 0.3, emissive: '#ff7a00', emissiveIntensity: 0.15 });
  const liq = mesh(new THREE.CylinderGeometry(0.105, 0.08, 0.22, 24), liquidM); liq.position.y = 0.11; jarG.add(liq);
  const vort = mesh(new THREE.ConeGeometry(0.1, 0.08, 24, 1, true), liquidM); vort.rotation.x = Math.PI; vort.position.y = 0.2; jarG.add(vort); blendParts.vort = vort;
  for (let i = 0; i < 6; i++) { const ch = mesh(sph(0.018, 8, 6), std('#ffb347')); ch.userData.k = i; jarG.add(ch); (blendParts.chunks ||= []).push(ch); }
  const lid = mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.03, 24), M.dark); lid.position.y = 0.35; jarG.add(lid);
}
// RECEIPT PRINTER
const PRN = new THREE.Group(); PRN.position.set(2.72, TOP, -1.88); set.add(PRN);
{
  const b = mesh(new RoundedBoxGeometry(0.24, 0.14, 0.26, 3, 0.03), M.dark); b.position.y = 0.07; PRN.add(b);
  const slot = mesh(new THREE.BoxGeometry(0.17, 0.01, 0.03), M.pupil); slot.position.set(0, 0.142, 0.05); PRN.add(slot);
  const scr = mesh(new THREE.BoxGeometry(0.08, 0.05, 0.01), new THREE.MeshBasicMaterial({ color: '#7fe0ff' })); scr.position.set(0.06, 0.09, -0.131); PRN.add(scr);
}
// receipt paper (top-level; we place it every frame)
const receiptGeo = new THREE.PlaneGeometry(1, 1); receiptGeo.translate(0, -0.5, 0);
const receipt = mesh(receiptGeo, M.paper, { cast: true }); scene.add(receipt);

// plants & tables
{ const p1 = makePlant(); p1.position.set(-4.8, 0, -3.4); set.add(p1); const p2 = makePlant(); p2.position.set(6.5, 0, 1.6); set.add(p2); }
function makeTable(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const top = mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 32), M.marble); top.position.y = 0.75; g.add(top);
  const leg = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.73, 12), M.dark); leg.position.y = 0.37; g.add(leg);
  const ft = mesh(new THREE.CylinderGeometry(0.25, 0.28, 0.03, 24), M.dark); ft.position.y = 0.015; g.add(ft);
  [[0.75, 0], [-0.75, 0]].forEach(([dx, dz]) => { const ch = new THREE.Group(); ch.position.set(dx, 0, dz);
    const s = mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 24), std('#d9534f')); s.position.y = 0.47; ch.add(s);
    const l = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 10), M.dark); l.position.y = 0.23; ch.add(l); g.add(ch); });
  const c = makeCup(); c.position.set(0.1, 0.77, 0.05); g.add(c);
  return g;
}
set.add(makeTable(-3.2, -1.6)); set.add(makeTable(-2.2, 2.4)); set.add(makeTable(4.6, 1.6));
// pendant lamps
const lampPos = [[0.0, -1.6], [2.2, -1.6]];
lampPos.forEach(([x, z]) => {
  const cord = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.9, 6), M.dark); cord.position.set(x, 2.85, z); set.add(cord);
  const shade = mesh(new THREE.ConeGeometry(0.22, 0.2, 24, 1, true), std('#1f4d3d', { side: THREE.DoubleSide, roughness: 0.4 })); shade.position.set(x, 2.32, z); set.add(shade);
  const bulb = new THREE.Mesh(sph(0.06), new THREE.MeshBasicMaterial({ color: '#fff2c4', toneMapped: false })); bulb.position.set(x, 2.22, z); set.add(bulb);
});

// FRIDGE ------------------------------------------------------------
const FR = { x: 5.2, z: -3.25, w: 1.25, h: 2.1, d: 0.9 };
const fridge = new THREE.Group(); fridge.position.set(FR.x, 0, FR.z); set.add(fridge);
const fridgeShake = new THREE.Group(); fridge.add(fridgeShake);
{
  const t = 0.06, w = FR.w, h = FR.h, d = FR.d;
  const add = (g, x, y, z, m = M.fridge) => { const o = mesh(g, m); o.position.set(x, y, z); fridgeShake.add(o); return o; };
  add(new THREE.BoxGeometry(t, h, d), -w / 2 + t / 2, h / 2, 0);
  add(new THREE.BoxGeometry(t, h, d), w / 2 - t / 2, h / 2, 0);
  add(new RoundedBoxGeometry(w, 0.1, d, 3, 0.04), 0, h - 0.05, 0);
  add(new THREE.BoxGeometry(w, 0.12, d), 0, 0.06, 0);
  add(new THREE.BoxGeometry(w, h, t), 0, h / 2, -d / 2 + t / 2);
  // interior liners
  add(new THREE.BoxGeometry(w - 2 * t - 0.001, h - 0.22, 0.01), 0, h / 2, -d / 2 + t + 0.006, M.fridgeIn);
  add(new THREE.BoxGeometry(0.01, h - 0.22, d - t), -w / 2 + t + 0.006, h / 2, t / 2, M.fridgeIn);
  add(new THREE.BoxGeometry(0.01, h - 0.22, d - t), w / 2 - t - 0.006, h / 2, t / 2, M.fridgeIn);
  add(new THREE.BoxGeometry(w - 2 * t, 0.01, d - t), 0, 0.125, t / 2, M.fridgeIn);
  [1.12, 1.56].forEach(y => add(new THREE.BoxGeometry(w - 2 * t, 0.015, d - t - 0.05), 0, y, t / 2, M.glass));
  const cols = ['#ff9f1c', '#ffd23f', '#ee4266', '#3bceac', '#ff9f1c', '#9b5de5'];
  for (let i = 0; i < 6; i++) { const b = makeBottle(cols[i], 0.3, 0.05); b.position.set(-0.45 + i * 0.18, 1.13, -0.15 + (i % 2) * 0.1); fridgeShake.add(b); }
  for (let i = 0; i < 5; i++) { const b = makeBottle(cols[(i + 2) % 6], 0.26, 0.045); b.position.set(-0.4 + i * 0.2, 1.575, -0.1); fridgeShake.add(b); }
  // juices next to the sister (bottom section)
  [[0.38, -0.1, '#ff9f1c'], [0.45, 0.12, '#ffd23f'], [0.28, 0.1, '#ff9f1c']].forEach(([x, z, c]) => { const b = makeBottle(c, 0.42, 0.065); b.position.set(x, 0.13, z); fridgeShake.add(b); });
  // power socket inside (left wall)
  const sock = mesh(new THREE.BoxGeometry(0.02, 0.1, 0.07), M.white); sock.position.set(-w / 2 + t + 0.015, 0.75, 0.05); fridgeShake.add(sock);
}
const fridgeLight = new THREE.PointLight('#bfefff', 0, 2.5, 1.5); fridgeLight.position.set(0, 1.85, 0.05); fridgeShake.add(fridgeLight);
const frDoorPivot = new THREE.Group(); frDoorPivot.position.set(FR.w / 2, 0, FR.d / 2); fridgeShake.add(frDoorPivot);
{
  const door = mesh(new RoundedBoxGeometry(FR.w, FR.h - 0.02, 0.08, 3, 0.035), M.fridge); door.position.set(-FR.w / 2, FR.h / 2, 0.04); frDoorPivot.add(door);
  const inner = mesh(new THREE.BoxGeometry(FR.w - 0.16, FR.h - 0.2, 0.02), M.fridgeIn); inner.position.set(-FR.w / 2, FR.h / 2, -0.005); frDoorPivot.add(inner);
  const handle = mesh(new THREE.CapsuleGeometry(0.025, 0.55, 4, 10), M.chrome); handle.position.set(-FR.w + 0.1, 1.15, 0.13); frDoorPivot.add(handle);
  [0.88, 1.42].forEach(y => { const h = mesh(new THREE.BoxGeometry(0.06, 0.03, 0.06), M.chrome); h.position.set(-FR.w + 0.1, y, 0.1); frDoorPivot.add(h); });
  const logo = mesh(new THREE.PlaneGeometry(0.4, 0.12), new THREE.MeshStandardMaterial({ map: canvasTex(256, 80, (g, w, h) => { g.fillStyle = '#c9f2e8'; g.fillRect(0, 0, w, h); g.fillStyle = '#2b7a6b'; g.font = '800 56px Cairo'; g.textAlign = 'center'; g.direction = 'rtl'; g.fillText('بارد ❄', w / 2, 60); }), roughness: 0.4 }), { cast: false });
  logo.position.set(-FR.w / 2, 1.75, 0.082); frDoorPivot.add(logo);
  // door shelves with small bottles
  [0.6, 1.2].forEach(y => { const s = mesh(new THREE.BoxGeometry(FR.w - 0.25, 0.1, 0.08), M.glass); s.position.set(-FR.w / 2, y, -0.06); frDoorPivot.add(s);
    for (let i = 0; i < 4; i++) { const b = makeBottle(['#ff9f1c', '#3bceac', '#ffd23f', '#ee4266'][i], 0.2, 0.03); b.position.set(-FR.w / 2 - 0.3 + i * 0.2, y - 0.04, -0.07); frDoorPivot.add(b); } });
}
// SISTER inside the fridge
const sister = new Orange({ shoe: M.shoeYellow, flower: true });
sister.root.scale.setScalar(0.6);
fridgeShake.add(sister.root);
sister.root.position.set(-0.12, 0.13, 0.02);
{ // sitting pose: legs forward
  sister.body.position.y = 0.6;
  sister.legs.px.pivot.rotation.x = -1.45; sister.legs.nx.pivot.rotation.x = -1.35;
}
// napkin hood
{
  const g = new THREE.SphereGeometry(0.56, 48, 24, Math.PI / 2 + 0.95, Math.PI * 2 - 1.9, 0, Math.PI * 0.64);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const a = Math.atan2(z, x);
    if (y < 0.05) { const w = 1 + 0.07 * Math.sin(a * 9) * sstep(0.05, -0.2, y); p.setXYZ(i, x * w, y, z * w); }
  }
  g.computeVertexNormals();
  const nap = mesh(g, M.napkin); nap.position.y = 0.04; nap.rotation.y = 0; sister.body.add(nap); sister.napkin = nap;
  const tip = mesh(new THREE.ConeGeometry(0.08, 0.14, 12), M.napkin); tip.position.set(0.0, 0.6, -0.05); tip.rotation.x = -0.3; sister.body.add(tip);
}
// phone (in sister's hands) + cable
const phone = new THREE.Group();
{ const b = mesh(new RoundedBoxGeometry(0.1, 0.19, 0.014, 2, 0.008), M.phone); phone.add(b);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(0.088, 0.17), M.screen); s.position.z = 0.0075; phone.add(s); }
sister.body.add(phone); phone.position.set(0.02, -0.12, 0.62); phone.rotation.set(-0.35, 0, 0);
const phoneGlow = new THREE.PointLight('#7fc8ff', 0.0, 0.8, 2); phoneGlow.position.set(0, 0, 0.06); phone.add(phoneGlow);
let cable = null;
function buildCable() {
  fridgeShake.updateMatrixWorld(true);
  const a = phone.localToWorld(V(0, -0.095, 0)); const b = fridgeShake.localToWorld(V(-FR.w / 2 + 0.09, 0.74, 0.05));
  const la = fridgeShake.worldToLocal(a.clone()), lb = fridgeShake.worldToLocal(b.clone());
  const mid1 = la.clone().lerp(lb, 0.33); mid1.y = Math.min(la.y, lb.y) - 0.22;
  const mid2 = la.clone().lerp(lb, 0.7); mid2.y = lb.y - 0.12;
  const curve = new THREE.CatmullRomCurve3([la, la.clone().add(V(0, -0.05, 0)), mid1, mid2, lb]);
  if (cable) fridgeShake.remove(cable);
  cable = mesh(new THREE.TubeGeometry(curve, 40, 0.006, 6), M.cable); fridgeShake.add(cable);
}

// HIBA + BANANA
const hiba = new Orange({ shoe: M.shoeRed });
scene.add(hiba.root);
const banana = new Banana();
scene.add(banana.root);
// handbag on hiba's +x hand
const bag = new THREE.Group();
{ const b = mesh(new RoundedBoxGeometry(0.2, 0.15, 0.08, 3, 0.025), M.bag); b.position.y = -0.1; bag.add(b);
  const h = mesh(new THREE.TorusGeometry(0.06, 0.008, 6, 16, Math.PI), M.bag); h.position.y = -0.03; bag.add(h);
  const cl = mesh(new THREE.BoxGeometry(0.04, 0.03, 0.01), M.gold); cl.position.set(0, -0.06, 0.042); bag.add(cl); }
hiba.arms.px.hand.add(bag); bag.position.set(0, 0.02, 0);
// photo (polaroid) — top-level object
const photo = new THREE.Group(); scene.add(photo);
const photoRT = new THREE.WebGLRenderTarget(512, 448, { samples: 4 });
photoRT.texture.colorSpace = THREE.SRGBColorSpace;
{
  const frame = mesh(new THREE.PlaneGeometry(0.3, 0.35), new THREE.MeshStandardMaterial({ map: polaroidTex, roughness: 0.6, side: THREE.DoubleSide }), { cast: true });
  photo.add(frame);
  const img = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.2275), new THREE.MeshBasicMaterial({ map: photoRT.texture, toneMapped: false }));
  img.position.set(0, 0.035, 0.001); photo.add(img);
}
// bill in banana's hand: we reuse `receipt` mesh

// ---------------------------------------------------------------- photo scene (rendered once into photoRT)
function renderPhoto() {
  const ps = new THREE.Scene(); ps.background = new THREE.Color('#ffd6e7'); ps.environment = envTex; ps.environmentIntensity = 0.6;
  ps.add(new THREE.HemisphereLight('#ffffff', '#ffb3c7', 1.6));
  const dl = new THREE.DirectionalLight('#ffffff', 2.2); dl.position.set(1, 3, 4); ps.add(dl);
  // backdrop with hearts
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), new THREE.MeshBasicMaterial({ map: canvasTex(512, 340, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#ffd1e3'); gr.addColorStop(1, '#ffe9c7'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.font = '40px "Noto Color Emoji"'; for (let i = 0; i < 18; i++) g.fillText(['💛', '🧡', '✨'][i % 3], hash(i) * w, hash(i + 4) * h);
  }) }));
  bg.position.z = -1.2; ps.add(bg);
  const a = new Orange({ shoe: M.shoeRed }); const b = new Orange({ shoe: M.shoeYellow, flower: true });
  a.root.position.set(-0.52, -0.95, 0); a.root.rotation.y = 0.25; b.root.position.set(0.52, -0.95, 0); b.root.rotation.y = -0.25;
  ps.add(a.root); ps.add(b.root); ps.updateMatrixWorld(true);
  [a, b].forEach((c, i) => {
    setMouth(c.mouth, 0.55, 1); c.mouth.open.scale.set(1.05, 0.55, 1); setBrows(c, 0.4, 0.1);
    setEyes(c, { look: V(0, 0.2, 3), squint: 0.1 });
  });
  // a: arm around b ; b: peace sign up
  aimArm(a.arms.px, V(1, 0.15, -0.2), 1); aimArm(a.arms.nx, V(-0.6, 0.9, 0.3), 1);
  aimArm(b.arms.nx, V(-1, 0.15, -0.2), 1); aimArm(b.arms.px, V(0.5, 1, 0.25), 1);
  a.leaf.rotation.z = 0.7;
  const pc = new THREE.PerspectiveCamera(36, 512 / 448, 0.05, 20); pc.position.set(0, 0.15, 3.1); pc.lookAt(0, 0.05, 0);
  renderer.setRenderTarget(photoRT); renderer.render(ps, pc); renderer.setRenderTarget(null);
}

// ---------------------------------------------------------------- lights
scene.add(new THREE.HemisphereLight('#fff1dd', '#7a5238', 0.9));
const sun = new THREE.DirectionalLight('#ffe2b8', 1.7); sun.position.set(-3.5, 7, 4.5); sun.target.position.set(0.8, 0, -1.2);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 6, bottom: -6, near: 0.5, far: 20 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; sun.shadow.radius = 3;
scene.add(sun); scene.add(sun.target);
const lamps = lampPos.map(([x, z]) => { const l = new THREE.PointLight('#ffc77a', 9, 6, 1.6); l.position.set(x, 2.12, z); scene.add(l); return l; });
const doorLight = new THREE.PointLight('#fff1d0', 0, 6, 1.4); doorLight.position.set(-5.0, 1.6, 1.2); scene.add(doorLight);
const fill = new THREE.PointLight('#ffd9a8', 4, 8, 1.4); fill.position.set(2.5, 2.4, 1.5); scene.add(fill);

// ---------------------------------------------------------------- mist / frost particles (deterministic)
const mistTex = canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
const mistMat = new THREE.SpriteMaterial({ map: mistTex, color: '#e8fbff', transparent: true, depthWrite: false, opacity: 0.5 });
const mist = []; for (let i = 0; i < 46; i++) { const s = new THREE.Sprite(mistMat.clone()); s.visible = false; scene.add(s); mist.push(s); }
const breath = []; for (let i = 0; i < 8; i++) { const s = new THREE.Sprite(mistMat.clone()); s.visible = false; scene.add(s); breath.push(s); }

// ---------------------------------------------------------------- choreography
const HB_BAR = [0.6, -0.68];
const pathIn = makePath([[-6.4, 1.2], [-4.6, 1.05], [-2.2, 0.35], [-0.3, -0.45], [HB_BAR[0], HB_BAR[1]]]);
const pathFr = makePath([[HB_BAR[0], HB_BAR[1]], [2.2, -0.5], [3.5, -0.62], [4.35, -1.95]]);
const HB_FR = [4.35, -1.95];
const HB_END = [4.15, -1.7];
const BN0 = [1.0, -2.35], BN1 = [3.1, -2.22];
const fridgeCenterW = V(FR.x, 1.1, FR.z);

const T = {
  doorOpen: 0.75, walkIn0: 0.95, walkIn1: 3.9,
  walkFr0: 27.2, walkFr1: 28.35, frOpen0: 28.25, frOpen1: 29.0,
  bnMove0: 29.6, bnMove1: 31.0,
  prn0: CUE.receipt + 0.05, prn1: CUE.receipt + 1.4, tear: CUE.receipt + 1.55,
};

function hibaState(t) {
  let x, z, yaw, walkAmt = 0, phase = 0;
  if (t < T.walkIn0) { const o = onPath(pathIn, 0); x = o.p.x; z = o.p.z; yaw = yawTo(o.tg.x, o.tg.z); }
  else if (t < T.walkIn1 + 0.01) {
    const k = clamp((t - T.walkIn0) / (T.walkIn1 - T.walkIn0)); const kk = k < 0.12 ? k * k / 0.24 : (k > 0.88 ? 1 - (1 - k) * (1 - k) / 0.24 : k - 0.06);
    const o = onPath(pathIn, kk / 0.88); x = o.p.x; z = o.p.z; yaw = yawTo(o.tg.x, o.tg.z); walkAmt = sstep(0, 0.08, k) * (1 - sstep(0.9, 1, k)); phase = o.dist * 6.2;
  } else if (t < T.walkFr0) {
    x = HB_BAR[0]; z = HB_BAR[1];
    const end = yawTo(-0.05, -1); const o = onPath(pathIn, 1); const y0 = yawTo(o.tg.x, o.tg.z);
    yaw = lerp(y0, end, sstep(T.walkIn1, T.walkIn1 + 0.35, t));
    // turn toward fridge when the banana points + while the sister talks
    const yF = yawTo(FR.x - x, FR.z - z);
    yaw = lerp(yaw, yF, sstep(20.9, 21.5, t));
  } else if (t < T.walkFr1 + 0.01) {
    const k = clamp((t - T.walkFr0) / (T.walkFr1 - T.walkFr0)); const o = onPath(pathFr, easeIO(k));
    x = o.p.x; z = o.p.z; yaw = yawTo(o.tg.x, o.tg.z); walkAmt = sstep(0, 0.1, k) * (1 - sstep(0.9, 1, k)); phase = o.dist * 6.2;
    if (k < 0.15) yaw = lerp(yawTo(FR.x - HB_BAR[0], FR.z - HB_BAR[1]), yaw, k / 0.15);
  } else {
    const yF = yawTo(FR.x - 0.62 - HB_FR[0], FR.z + 0.45 - HB_FR[1]);
    const k = sstep(31.25, 31.95, t);
    x = lerp(HB_FR[0], HB_END[0], k); z = lerp(HB_FR[1], HB_END[1], k);
    const yB = yawTo(BN1[0] + 0.3 - x, BN1[1] - z);
    yaw = lerp(yF, yB, k); walkAmt = Math.sin(k * Math.PI) * 0.5; phase = k * 6;
    yaw = lerp(yaw, yawTo(6.2 - x, 0.8 - z), sstep(37.65, 38.15, t));
  }
  return { x, z, yaw, walkAmt, phase };
}

function poseHiba(t) {
  const s = hibaState(t);
  placeRoot(hiba, s.x, s.z, s.yaw);
  walkPose(hiba, s.phase, s.walkAmt);
  // breathing + lean
  const breathe = Math.sin(t * 2.4) * 0.012;
  hiba.body.scale.set(1 - breathe * 0.5, 1 + breathe, 1 - breathe * 0.5);
  let lean = kf([[7.6, 0], [8.0, 0.13], [10.9, 0.13], [11.3, 0]], t);
  lean += kf([[16.6, 0], [17.1, 0.12], [18.9, 0.12], [19.4, 0]], t);
  hiba.hip.rotation.x = lean;
  hiba.body.rotation.y = 0;
}

function poseHibaDetails(t) {
  const m = mouthAt('hiba', t);
  // expressions
  let smile = 0.7, browLift = 0, browTilt = 0, squint = 0, wide = 0, jaw = 0;
  if (t > 8 && t < 11.2) { browLift = 0.5; wide = 0.4; smile = 0.2; }
  if (t > 13.3 && t < 15.0) { browLift = 0.2; }
  if (t > 14.3 && t < 16.4) { browTilt = 0.8; browLift = 0.3; smile = -0.6; }                 // sad
  if (t > 16.4 && t < 19.8) { browTilt = -0.9; squint = 0.45; smile = -0.3; }                 // determined
  if (t > 21.9 && t < 27.4) { browLift = 1; wide = 0.8; smile = -0.2; jaw = kf([[22.05, 0], [22.25, 0.6], [22.9, 0.5], [23.3, 0]], t); }
  if (t > 24.2 && t < 25.7) { jaw = 0.75; }
  if (t > 28.9 && t < 30.3) { browLift = 1; wide = 1; jaw = kf([[29.0, 0], [29.25, 0.85], [30.0, 0.8], [30.3, 0]], t); }
  if (t > 30.3 && t < 31.6) { squint = 0.55; browTilt = -0.3; smile = -0.4; }                 // flat stare
  if (t > 33.2 && t < 37.6) { wide = 0.7; browLift = 0.9; smile = -0.7; jaw = t > 35.8 ? 0.35 : 0; }
  if (t > 37.6) { squint = 0.6; smile = -0.5; browTilt = 0.6; }
  setMouth(hiba.mouth, Math.max(m, jaw), smile);
  setBrows(hiba, browLift, browTilt);
  // gaze
  let look = banana.body.localToWorld(V(-0.2, 0.95, 0.25));
  if (t < T.walkIn1) look = V(0.9, 1.4, -2.3);
  if (t > 11.0 && t < 12.9) look = hiba.arms.px.hand.localToWorld(V(0, -0.1, 0));
  if (t > 20.9 && t < 27.3) look = fridgeCenterW.clone();
  if (t > 24.2 && t < 25.7) look = camera.position.clone();
  if (t > 27.3 && t < 31.3) look = fridge.localToWorld(V(-0.1, 0.6, 0.3));
  if (t > 33.4 && t < 36.2) look = receipt.localToWorld(V(0, -0.3, 0));
  if (t > 37.6) look = camera.position.clone();
  setEyes(hiba, { look, blink: blinkAt(t, 3), squint, wide });

  // ARMS ------------------------------------------------------------------
  const A = hiba.arms;
  // px arm (bag arm) — local +x
  let pxDir = null, pxK = 0, nxDir = null, nxK = 0;
  const walkSw = s => Math.sin(hibaState(t).phase) * 0.5 * hibaState(t).walkAmt * s;
  aimArm(A.px, V(0.35, -1, 0.05 + walkSw(1)), 0, V(0.35, -1, 0.05 + walkSw(1)));
  aimArm(A.nx, V(-0.35, -1, 0.05 + walkSw(-1)), 0, V(-0.35, -1, 0.05 + walkSw(-1)));
  // gesture "سفري" (takeaway): thumb pointing back over shoulder (+x local = toward door when facing bar)
  const g1 = kf([[5.4, 0], [5.75, 1], [6.7, 1], [7.1, 0]], t);
  if (g1 > 0) aimArm(A.px, V(0.8, 0.65, -0.45), g1);
  // listening: hand to "ear"
  // rummage 11.0 → 12.9: bag forward, nx hand in bag
  const rum = kf([[10.9, 0], [11.25, 1], [12.7, 1], [13.0, 0]], t);
  if (rum > 0) {
    aimArm(A.px, V(0.15, 0.2, 1), rum);
    const w = Math.sin(t * 22) * 0.08;
    const bw = bag.localToWorld(V(0, -0.02, 0)); const bd = dirToWorld(A.nx, bw); bd.x += w; bd.y += Math.cos(t * 17) * 0.05;
    aimArm(A.nx, bd, rum);
  }
  // photo up 12.7 → 16.8
  const ph = kf([[12.6, 0], [13.05, 1], [16.5, 1], [16.95, 0]], t);
  if (ph > 0) aimArm(A.nx, V(-0.25, 0.45, 1), ph * (rum > 0.5 ? 0 : 1));
  // determined finger point at banana 17.1–18.9
  const pt = kf([[16.95, 0], [17.25, 1], [18.9, 1], [19.3, 0]], t);
  if (pt > 0) aimArm(A.nx, V(0.15, 0.35, 1), pt);
  // hands on cheeks 24.2–25.7
  const ch = kf([[22.1, 0], [22.35, 1], [23.2, 1], [23.5, 0]], t) + kf([[24.2, 0], [24.45, 1], [25.6, 1], [25.9, 0]], t);
  if (ch > 0) { aimArm(A.px, V(-0.4, 0.3, 1), clamp(ch)); aimArm(A.nx, V(0.4, 0.3, 1), clamp(ch)); }
  // grab fridge handle
  const gr = kf([[27.9, 0], [28.2, 1], [28.75, 1], [29.0, 0]], t);
  if (gr > 0) { const hw = frDoorPivot.localToWorld(V(-FR.w + 0.1, 1.15, 0.16)); aimArm(A.nx, dirToWorld(A.nx, hw), gr); }
  // facepalm 37.9+
  const fp = kf([[37.8, 0], [38.15, 1], [41, 1]], t);
  if (fp > 0) aimArm(A.nx, V(0.3, 0.65, 0.8), fp);
}

function poseBanana(t) {
  const mv = sstep(T.bnMove0, T.bnMove1, t);
  const x = kf([[0, BN0[0]], [19.0, BN0[0]], [19.45, 1.4], [T.bnMove0, 1.4], [T.bnMove1, BN1[0]]], t), z = kf([[T.bnMove0, BN0[1]], [T.bnMove1, BN1[1]]], t);
  let yaw = 0;
  const walkAmt = Math.sin(mv * Math.PI) * 0.8 + Math.sin(sstep(19.0, 19.45, t) * Math.PI) * 0.6;
  if (t > 20.4 && t < 23.4) yaw = kf([[20.4, 0], [20.8, 0.45], [23.0, 0.45], [23.4, 0]], t);
  if (t > T.bnMove0 && t < T.bnMove1 + 0.4) yaw = kf([[T.bnMove0, 0], [T.bnMove0 + 0.25, Math.PI / 2], [T.bnMove1 - 0.2, Math.PI / 2], [T.bnMove1 + 0.3, 0]], t);
  if (t > T.bnMove1 + 0.3) yaw = kf([[32.6, 0], [33.1, 0.55]], t);
  if (t > 37.5) yaw = kf([[37.5, 0.55], [38.0, 0.15]], t);
  placeRoot(banana, x, z, yaw);
  walkPose(banana, mv * 22 + sstep(19.0, 19.45, t) * 5, walkAmt, 0.06);
  // idle sway + whisper lean
  const lean = kf([[7.3, 0], [7.8, 0.28], [10.9, 0.28], [11.4, 0]], t) + kf([[33.0, 0], [33.4, 0.1], [37.2, 0.1], [37.6, 0]], t) + kf([[19.35, 0], [19.6, 0.16], [20.1, 0.16], [20.4, 0]], t);
  banana.hip.rotation.x = lean;
  banana.hip.rotation.z += Math.sin(t * 1.3) * 0.025;
  const br = Math.sin(t * 2.1 + 1) * 0.01; banana.body.scale.set(1 - br * 0.5, 1 + br, 1 - br * 0.5);
}
function poseBananaDetails(t) {
  const m = mouthAt('banana', t);
  let smile = 0.6, lift = 0, tilt = 0, asym = 0, squint = 0, wide = 0;
  if (t > 7.3 && t < 11.2) { tilt = 0.6; lift = 0.4; squint = 0.15; smile = -0.2; }
  if (t > 13.0 && t < 19.5) { lift = 0.6; wide = 0.3; smile = -0.3; }
  if (t > 19.5 && t < 23.5) { lift = 0.2; tilt = 0.4; smile = -0.4; }
  if (t > 23.5 && t < 29) { tilt = 0.7; lift = 0.3; smile = -0.5; }
  if (t > 31.3) { squint = 0.5; asym = 1; smile = 0.35; lift = -0.2; }        // sarcastic
  setMouth(banana.mouth, m, smile);
  setBrows(banana, lift, tilt, asym);
  let look = hiba.body.localToWorld(V(0, 0.15, 0.3));
  if (t < 1.0) look = BLEND.localToWorld(V(0, 0.2, 0));
  if (t > 7.6 && t < 10.9) look = V(0.6 + Math.sign(Math.sin(t * 2.6)) * 1.5, 1.3, 0.5);   // shifty eyes
  if (t > 13.05 && t < 16.5) look = photo.localToWorld(V(0, 0, 0));
  if (t > 19.4 && t < 20.4) look = BLEND.localToWorld(V(0, 0.1, -0.1));
  if (t > 20.4 && t < 23.0) look = fridgeCenterW.clone();
  if (t > 31.4 && t < 33.0) look = PRN.localToWorld(V(0, 0.15, 0));
  if (t > 37.6) look = camera.position.clone();                                             // deadpan to camera
  setEyes(banana, { look, blink: blinkAt(t, 11), squint, wide });

  const A = banana.arms;
  aimArm(A.px, null, 0); aimArm(A.nx, null, 0);
  // idle: polishing a cup 0–4 (nx hand circles)
  const pol = kf([[0, 1], [3.6, 1], [4.1, 0]], t);
  if (pol > 0) { aimArm(A.nx, V(0.25 + Math.cos(t * 7) * 0.18, -0.55, 1 + Math.sin(t * 7) * 0.15), pol); aimArm(A.px, V(-0.3, -0.5, 1), pol); }
  // whisper: hand beside mouth
  const wh = kf([[7.4, 0], [7.8, 1], [10.8, 1], [11.2, 0]], t);
  if (wh > 0) aimArm(A.px, V(-0.45, 0.3, 1), wh);
  // switch off blender (px = her left, toward +x world when yaw 0)
  const bo = kf([[19.3, 0], [19.65, 1], [20.05, 1], [20.4, 0]], t);
  if (bo > 0) { const bw = BLEND.localToWorld(V(0, 0.08, -0.14)); aimArm(A.px, dirToWorld(A.px, bw), bo); }
  // point at fridge
  const pf = kf([[20.4, 0], [20.85, 1], [22.8, 1], [23.3, 0]], t);
  if (pf > 0) aimArm(A.px, dirToWorld(A.px, fridgeCenterW), pf);
  // printer: tear the receipt with nx hand, then hold the bill out
  const pr = kf([[T.prn0 - 0.3, 0], [T.prn0, 1], [T.tear + 0.1, 1], [T.tear + 0.35, 0]], t);
  if (pr > 0) { const pw = PRN.localToWorld(V(0, 0.2, 0.1)); aimArm(A.nx, dirToWorld(A.nx, pw), pr); }
  const hold = kf([[T.tear + 0.1, 0], [T.tear + 0.5, 1], [41, 1]], t);
  if (hold > 0) aimArm(A.nx, V(0.25, 0.15, 1), hold);
  // tapping foot at the end
  if (t > 38.2) banana.legs.px.pivot.rotation.x = -Math.max(0, Math.sin((t - 38.2) * 9)) * 0.25;
}

function poseSister(t) {
  const m = mouthAt('sister', t);
  const shiver = (Math.sin(t * 61) * 0.5 + Math.sin(t * 47 + 1) * 0.5);
  sister.hip.position.x = shiver * 0.012; sister.hip.rotation.z = shiver * 0.03;
  setMouth(sister.mouth, Math.max(m, t > 29 && t < 37 ? (0.12 + Math.max(0, Math.sin(t * 38)) * 0.1) : 0), 0.4);   // teeth chattering
  setBrows(sister, 0.5, 0.7);
  let look = phone.localToWorld(V(0, 0, 0.1));
  if (t > 29.1 && t < 31.5) look = hiba.body.localToWorld(V(0, 0.1, 0.4));
  if (t > 37.6) look = camera.position.clone();
  setEyes(sister, { look, blink: blinkAt(t, 23) * 0.9, wide: 0.2 });
  // both hands on phone; wave px hand
  aimArm(sister.arms.px, V(-0.35, -0.3, 1), 1); aimArm(sister.arms.nx, V(0.35, -0.3, 1), 1);
  const wv = kf([[29.4, 0], [29.7, 1], [31.2, 1], [31.5, 0]], t) + kf([[38.2, 0], [38.5, 1], [41, 1]], t);
  if (wv > 0) aimArm(sister.arms.px, V(0.6 + Math.sin(t * 14) * 0.35, 1, 0.3), clamp(wv));
  phoneGlow.intensity = 0.25;
}

function poseProps(t) {
  // café door + bell
  const dOpen = kf([[T.doorOpen, 0], [T.doorOpen + 0.45, 1.25], [2.6, 1.25], [3.4, 0]], t);
  doorPivot.rotation.y = -dOpen;     // swings inward (+x)
  const bellA = t > T.doorOpen ? Math.sin((t - T.doorOpen) * 22) * Math.exp(-(t - T.doorOpen) * 2.2) * 0.6 : 0;
  bellPivot.rotation.x = bellA;
  doorLight.intensity = dOpen * 6;
  // blender
  const on = t < CUE.blenderOff + 0.25;
  const spin = on ? t * 40 : (CUE.blenderOff + 0.25) * 40 + (1 - Math.exp(-(t - CUE.blenderOff - 0.25) * 3)) * 13;
  blendParts.vort.rotation.y = spin; blendParts.vort.scale.y = on ? 1 : Math.max(0.05, Math.exp(-(t - CUE.blenderOff - 0.25) * 2.5));
  blendParts.jar.position.x = on ? Math.sin(t * 130) * 0.003 : 0;
  blendParts.chunks.forEach(c => { const k = c.userData.k; const a = spin * 0.8 + k * 1.05; const rr = 0.05 + (k % 3) * 0.015; c.position.set(Math.cos(a) * rr, 0.1 + ((k * 0.37 + (on ? t * 1.7 : 0)) % 1) * 0.11, Math.sin(a) * rr); });
  blendParts.led.material.color.set(on ? '#33ff66' : '#552222');
  blendParts.btn.position.z = -0.115 + (t > CUE.blenderOff + 0.15 && t < CUE.blenderOff + 0.45 ? 0.008 : 0);
  // fridge: shake while the sister talks, door opening
  const sm = mouthAt('sister', t);
  const shk = (t > 21.9 && t < 27.6) ? 0.4 + sm : 0;
  fridgeShake.rotation.z = Math.sin(t * 53) * 0.006 * shk; fridgeShake.position.x = Math.sin(t * 71) * 0.006 * shk;
  const fo = kf([[T.frOpen0, 0], [T.frOpen0 + 0.12, 0.08], [T.frOpen1, 1.95]], t);
  frDoorPivot.rotation.y = fo;
  fridgeLight.intensity = clamp(fo) * 6;
  M.fridgeIn.emissiveIntensity = 0.05 + clamp(fo) * 0.35;
  // mist: rolling out of the fridge after opening + frost puffs from the seal while sister talks
  mist.forEach((s, i) => {
    const seed = i * 3.7;
    if (t > T.frOpen0 + 0.1 && i < 36) {
      const life = 2.2 + hash(seed) * 1.2, born = T.frOpen0 + 0.1 + hash(seed + 1) * 4.5 + Math.floor((t - T.frOpen0) / 6) * 6;
      const a = (t - born) / life;
      if (a > 0 && a < 1) {
        s.visible = true;
        const lx = -0.5 + hash(seed + 2) * 1.0, sp = 0.35 + hash(seed + 3) * 0.4;
        s.position.copy(fridge.localToWorld(V(lx + Math.sin(a * 3 + i) * 0.1, 0.25 + hash(seed + 4) * 0.9 - a * 0.3, FR.d / 2 + a * sp * 1.4)));
        s.position.y = Math.max(0.08, s.position.y);
        const sc = 0.25 + a * 0.55; s.scale.set(sc, sc * 0.7, 1); s.material.opacity = Math.sin(a * Math.PI) * 0.32;
      } else s.visible = false;
    } else if (t > 21.9 && t < 27.6 && i >= 36) {
      const j = i - 36, born = 22 + j * 0.55, a = (t - born) / 1.1;
      if (a > 0 && a < 1) {
        s.visible = true; const side = j % 2 ? 1 : -1;
        s.position.copy(fridge.localToWorld(V(side * (FR.w / 2 + 0.02 + a * 0.15), 0.3 + (j * 0.47 % 1.6), FR.d / 2 + 0.05 + a * 0.1)));
        const sc = 0.12 + a * 0.3; s.scale.set(sc, sc, 1); s.material.opacity = Math.sin(a * Math.PI) * 0.35;
      } else s.visible = false;
    } else s.visible = false;
  });
  // sister's cold breath
  breath.forEach((s, i) => {
    const a = ((t * 0.9 + i / breath.length) % 1);
    if (t > T.frOpen0 + 0.3) {
      s.visible = true; s.position.copy(sister.body.localToWorld(V(0.02 + a * 0.05, 0.0 + a * 0.25, 0.5 + a * 0.2)));
      const sc = 0.04 + a * 0.12; s.scale.set(sc, sc, 1); s.material.opacity = Math.sin(a * Math.PI) * 0.35;
    } else s.visible = false;
  });
  // photo in hiba's nx hand
  const ph = kf([[12.55, 0], [12.75, 1], [16.6, 1], [16.9, 0]], t);
  photo.visible = ph > 0.01;
  if (photo.visible) {
    const hp = hiba.arms.nx.hand.localToWorld(V(0, -0.06, 0));
    photo.position.copy(hp);
    // face the banana side (world -z) — slightly toward camera
    photo.rotation.set(0, Math.PI + 0.12, 0); photo.rotateX(-0.08);
    photo.scale.setScalar(ph);
    photo.position.y += 0.12 * ph;
  }
  // receipt: grows out of printer, then in banana's hand
  const len = kf([[T.prn0, 0.0], [T.prn1, 0.42]], t);
  if (t < T.prn0) receipt.visible = false;
  else if (t < T.tear + 0.2) {
    receipt.visible = true;
    // paper comes up out of the slot and curls forward
    const base = PRN.localToWorld(V(0, 0.145, 0.05));
    receipt.position.copy(base); receipt.position.y += len;
    receipt.rotation.set(0.1, 0, 0); receipt.scale.set(0.16, len, 1);
    M.paper.map.repeat.set(1, Math.max(0.01, len / 0.42)); M.paper.map.offset.set(0, 1 - Math.max(0.01, len / 0.42));
  } else {
    receipt.visible = true;
    const hp = banana.arms.nx.hand.localToWorld(V(0, 0.0, 0.03));
    const toH = hiba.body.getWorldPosition(V(0, 0, 0)).sub(hp); toH.y = 0; toH.normalize();
    receipt.position.copy(hp); receipt.position.y += 0.07;
    receipt.position.addScaledVector(V(toH.z, 0, -toH.x), -0.07).addScaledVector(toH, 0.03);
    receipt.rotation.set(0, Math.atan2(toH.x, toH.z), 0);
    receipt.rotateX(-0.12 + Math.sin(t * 3) * 0.02);
    receipt.scale.set(0.16, 0.42, 1);
    M.paper.map.repeat.set(1, 1); M.paper.map.offset.set(0, 0);
  }
}

// ---------------------------------------------------------------- camera shots
function look(p, tg, fov = 40, roll = 0) { return { p, tg, fov, roll }; }
const SHOTS = [
  // [start, end, from, to]
  [0.0, 4.0, look([3.0, 1.75, 3.6], [-4.6, 1.15, 0.8], 44), look([2.4, 1.55, 2.9], [0.4, 0.95, -1.0], 40)],
  [4.0, 7.3, look([1.75, 1.3, -2.8], [0.62, 1.0, -0.95], 34), look([1.6, 1.25, -2.6], [0.62, 1.0, -0.95], 30)],
  [7.3, 11.0, look([1.4, 1.42, -0.42], [0.82, 1.38, -1.85], 32), look([1.32, 1.42, -0.55], [0.82, 1.36, -1.8], 28)],
  [11.0, 13.2, look([1.45, 1.22, -2.25], [0.7, 0.88, -0.9], 34), look([1.35, 1.2, -2.1], [0.75, 0.9, -0.95], 31)],
  [13.2, 15.9, look([1.22, 1.1, -1.85], [1.18, 1.08, -1.05], 36), look([1.05, 1.12, -2.05], [0.98, 1.04, -1.05], 36)],
  [15.9, 19.35, look([1.45, 1.22, -2.4], [0.62, 1.0, -0.9], 32), look([1.05, 1.12, -1.98], [0.62, 0.99, -0.95], 28)],
  [19.35, 20.5, look([2.05, 1.32, -0.5], [1.5, 1.18, -2.0], 36), look([2.0, 1.3, -0.6], [1.5, 1.2, -2.05], 34)],
  [20.5, 21.95, look([-0.6, 1.6, 1.4], [1.3, 1.2, -1.9], 40), look([0.2, 1.55, 1.2], [4.9, 1.2, -3.0], 40)],
  [21.95, 24.2, look([-0.35, 1.38, 0.45], [5.0, 1.15, -3.0], 30), look([0.05, 1.35, 0.15], [5.05, 1.12, -3.05], 28)],
  [24.2, 25.65, look([1.9, 1.15, -1.45], [0.65, 1.0, -0.75], 32), look([1.75, 1.12, -1.35], [0.65, 1.0, -0.75], 29)],
  [25.65, 27.25, look([3.4, 1.25, -0.6], [5.15, 1.15, -3.0], 38), look([3.9, 1.2, -1.2], [5.15, 1.1, -3.05], 36)],
  [27.25, 29.35, look([1.6, 1.6, 0.9], [4.7, 1.05, -2.6], 42), look([2.2, 1.55, 0.55], [4.9, 1.0, -2.8], 40)],
  [29.35, 31.35, look([5.3, 0.95, -1.2], [5.08, 0.62, -3.2], 40), look([5.25, 0.85, -1.5], [5.08, 0.6, -3.2], 34)],
  [31.35, 33.3, look([3.7, 1.35, -0.8], [2.8, 1.05, -2.0], 38), look([3.55, 1.32, -0.95], [2.85, 1.1, -2.05], 34)],
  [33.3, 35.4, look([4.85, 1.68, -1.15], [3.0, 1.25, -2.05], 36), look([4.7, 1.64, -1.25], [3.0, 1.25, -2.05], 32)],
  [35.4, 37.55, { bill: 0.8, fov: 34 }, { bill: 0.7, fov: 34 }],
  [37.55, 41.0, look([6.0, 1.65, 0.6], [4.2, 0.95, -2.4], 42), look([6.3, 1.75, 1.0], [4.2, 0.95, -2.4], 44)],
];
function setCamera(t) {
  let s = SHOTS.find(s => t >= s[0] && t < s[1]) || SHOTS[SHOTS.length - 1];
  const k = easeIO(clamp((t - s[0]) / (s[1] - s[0])));
  const a = s[2], b = s[3];
  if (a.bill) {
    // looking at the bill held by the banana (computed from the receipt's world transform)
    const c = receipt.localToWorld(V(0, -0.5, 0)), n = V(0, 0, 1).applyQuaternion(receipt.getWorldQuaternion(new THREE.Quaternion()));
    const d = lerp(a.bill, b.bill, k);
    const side = V(n.z, 0, -n.x).multiplyScalar(0.06);
    camera.position.copy(c).addScaledVector(n, d).add(side); camera.position.y += 0.04;
    const tg = c.clone().add(V(0, 0.05, 0));
    camera.fov = lerp(a.fov, b.fov, k); camera.updateProjectionMatrix(); camera.lookAt(tg); return;
  }
  camera.position.set(lerp(a.p[0], b.p[0], k), lerp(a.p[1], b.p[1], k), lerp(a.p[2], b.p[2], k));
  const tg = V(lerp(a.tg[0], b.tg[0], k), lerp(a.tg[1], b.tg[1], k), lerp(a.tg[2], b.tg[2], k));
  // whip-pan shot: faster ease
  if (s[0] === 20.5) { const kk = sstep(0.35, 0.85, (t - s[0]) / (s[1] - s[0])); tg.set(lerp(a.tg[0], b.tg[0], kk), lerp(a.tg[1], b.tg[1], kk), lerp(a.tg[2], b.tg[2], kk)); }
  // handheld micro-motion
  tg.x += Math.sin(t * 0.9) * 0.008; tg.y += Math.sin(t * 1.3 + 2) * 0.006;
  camera.fov = lerp(a.fov, b.fov, k); camera.updateProjectionMatrix();
  camera.lookAt(tg);
}

// ---------------------------------------------------------------- subtitles / overlays
const subEl = document.getElementById('sub'), titleEl = document.getElementById('title'), fadeEl = document.getElementById('fade');
const SUBS = [
  ['L1', 'البرتقالة', '#ffa53a', '«عصير برتقال واحد… وخلّيه سفري.»'],
  ['L2', 'الموزة (تهمس)', '#ffe45c', '«أختي… تعرفين شلون نسوّيه؟»'],
  ['L3', 'البرتقالة', '#ffa53a', '«إي… أختي دخلت هنا البارحة.<br>أريد أعرف بأي قنينة طلعت.»'],
  ['L4', 'صوت من جوّه الثلاجة', '#9ee8ff', '«هبة؟ إنتِ؟ … جيبي جاكيتچ، هنا يموّت برد.»'],
  ['L5', 'الموزة', '#ffe45c', '«عصير واحد… وشحن آيفون من البارحة.»'],
];
function setOverlays(t) {
  let html = '', op = 0;
  for (const [k, who, c, txt] of SUBS) {
    const s = TL.lines[k].start - 0.1, e = TL.lines[k].end + 0.5;
    if (t >= s && t <= e) { html = `<span class="who" style="color:${c}">${who}</span>${txt}`; op = sstep(s, s + 0.15, t) * (1 - sstep(e - 0.2, e, t)); }
  }
  subEl.innerHTML = html; subEl.style.opacity = op;
  const top = t > 35.4 && t < 37.55; subEl.style.bottom = top ? 'auto' : '5.5vh'; subEl.style.top = top ? '4vh' : 'auto';
  const tOp = sstep(0.2, 0.8, t) * (1 - sstep(2.6, 3.3, t));
  if (t < 3.4) { titleEl.innerHTML = 'برتقالة في الكافيه<small>فلم قصير</small>'; titleEl.style.top = '8vh'; titleEl.style.opacity = tOp; }
  else if (t > 39.3) { titleEl.innerHTML = 'النهاية 🍊'; titleEl.style.top = '40vh'; titleEl.style.opacity = sstep(39.3, 39.8, t); }
  else titleEl.style.opacity = 0;
  fadeEl.style.opacity = Math.max(1 - sstep(0.0, 0.5, t), sstep(39.0, 39.7, t) * 0.75);
}

// ---------------------------------------------------------------- frame
let cableBuilt = false;
window.renderFrame = (frame) => {
  const t = frame / FPS;
  poseHiba(t); poseBanana(t);
  setCamera(t);
  scene.updateMatrixWorld(true);
  poseHibaDetails(t); poseBananaDetails(t); poseSister(t);
  scene.updateMatrixWorld(true);
  poseProps(t);
  if (!cableBuilt) { buildCable(); cableBuilt = true; }
  setCamera(t);
  setOverlays(t);
  renderer.render(scene, camera);
  return t;
};

renderPhoto();
scene.updateMatrixWorld(true);
poseSister(0); scene.updateMatrixWorld(true); buildCable(); cableBuilt = true;
window.TOTAL_FRAMES = TL.frames;
window.ready = true;
if (location.hash.startsWith('#t=')) window.renderFrame(Math.round(parseFloat(location.hash.slice(3)) * FPS));
