// Environments & props for the Ali & Maryam reel
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { mesh, V, hash, clothMat } from './people.js';
RectAreaLightUniformsLib.init();

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...o });
const box = (w, h, d, m, r = 0.01) => mesh(r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)) : new THREE.BoxGeometry(w, h, d), m);
const cyl = (r1, r2, h, m, seg = 24) => mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m);
const put = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; return o; };
export function tex(w, h, draw, rep = null, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t;
}

// ------------------------------------------------------------------ textures
const woodFloor = tex(1024, 1024, (g, w, h) => {
  for (let i = 0; i < 8; i++) { const y = i * h / 8; for (let j = 0; j < 3; j++) { const off = ((i * 0.37) % 1) * w; const x0 = (j * w / 2 + off) % w;
    const base = 150 + hash(i * 7 + j) * 30; g.fillStyle = `rgb(${base + 25},${base - 15},${base - 60})`; g.fillRect(x0, y, w / 2, h / 8); g.fillRect(x0 - w, y, w / 2, h / 8);
    for (let k = 0; k < 40; k++) { g.strokeStyle = `rgba(80,45,20,${0.05 + hash(i * 99 + k) * 0.08})`; g.lineWidth = 1 + hash(k) * 2; const yy = y + hash(i * 31 + k * 3) * h / 8; g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(w * 0.3, yy + 4, w * 0.6, yy - 4, w, yy + 2); g.stroke(); } } }
  g.strokeStyle = 'rgba(40,20,10,0.5)'; g.lineWidth = 2; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(0, i * h / 8); g.lineTo(w, i * h / 8); g.stroke(); }
}, [3, 3]);
const plaster = tex(512, 512, (g, w, h) => { g.fillStyle = '#e9e4dc'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${hash(i) > 0.5 ? '255,255,255' : '120,110,100'},0.015)`; g.beginPath(); g.arc(hash(i + 1) * w, hash(i + 2) * h, 2 + hash(i + 3) * 10, 0, 7); g.fill(); } }, [4, 2]);
function rugTex(colA, colB, colC) {
  return tex(1024, 1536, (g, w, h) => {
    g.fillStyle = colA; g.fillRect(0, 0, w, h);
    g.strokeStyle = colB; g.lineWidth = 26; g.strokeRect(40, 40, w - 80, h - 80); g.lineWidth = 8; g.strokeStyle = colC; g.strokeRect(90, 90, w - 180, h - 180);
    for (let i = 0; i < 26; i++) { const x = 60 + i * (w - 120) / 25; g.fillStyle = colC; g.beginPath(); g.moveTo(x, 50); g.lineTo(x + 12, 66); g.lineTo(x, 82); g.lineTo(x - 12, 66); g.fill(); g.beginPath(); g.moveTo(x, h - 50); g.lineTo(x + 12, h - 66); g.lineTo(x, h - 82); g.lineTo(x - 12, h - 66); g.fill(); }
    g.save(); g.translate(w / 2, h / 2);
    for (let r = 6; r >= 1; r--) { g.fillStyle = r % 2 ? colB : colC; g.beginPath(); for (let a = 0; a <= 8; a++) { const ang = a / 8 * Math.PI * 2; const rr = r * 55 * (a % 2 ? 0.75 : 1); g.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr * 1.25); } g.fill(); }
    g.restore();
    for (let i = 0; i < 4; i++) { const cx = i % 2 ? w - 220 : 220, cy = i < 2 ? 240 : h - 240; g.fillStyle = colB; g.beginPath(); g.arc(cx, cy, 70, 0, 7); g.fill(); g.fillStyle = colC; g.beginPath(); g.arc(cx, cy, 34, 0, 7); g.fill(); }
    for (let i = 0; i < 30000; i++) { g.fillStyle = `rgba(0,0,0,${hash(i) * 0.06})`; g.fillRect(hash(i + 1) * w, hash(i + 2) * h, 2, 2); }
  });
}
function laceTex() {
  return tex(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,0.9)'; g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, 0, w, h);
    g.lineWidth = 3;
    for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 64) {
      const ox = (y / 64) % 2 ? 32 : 0; g.beginPath(); for (let a = 0; a < 6; a++) { const an = a / 6 * Math.PI * 2; g.moveTo(x + ox, y); g.quadraticCurveTo(x + ox + Math.cos(an) * 30, y + Math.sin(an) * 30, x + ox + Math.cos(an + 0.5) * 20, y + Math.sin(an + 0.5) * 20); } g.stroke();
      g.beginPath(); g.arc(x + ox, y, 6, 0, 7); g.fillStyle = 'rgba(255,255,255,0.95)'; g.fill(); g.fillStyle = 'rgba(255,255,255,0.35)';
    }
  }, [3, 4]);
}
// Baghdad skyline painting (no text). mood: 'day' | 'late' | 'dusk' | 'old'
const _sky = {};
export function skylineTex(mood = 'day') {
  return _sky[mood] ||= tex(2048, 1024, (g, w, h) => {
    const skies = { day: ['#9cc4e8', '#d8e6ee', '#efe8da'], late: ['#8fb0d6', '#f0c79a', '#f7d9a8'], dusk: ['#1b2a52', '#3c4f86', '#8b7aa0'], old: ['#a9c6de', '#e2e4dc', '#f1e6cc'] }[mood];
    const sg = g.createLinearGradient(0, 0, 0, h * 0.75); sg.addColorStop(0, skies[0]); sg.addColorStop(0.7, skies[1]); sg.addColorStop(1, skies[2]); g.fillStyle = sg; g.fillRect(0, 0, w, h);
    if (mood === 'late') { const r = g.createRadialGradient(w * 0.7, h * 0.55, 10, w * 0.7, h * 0.55, 500); r.addColorStop(0, 'rgba(255,230,170,0.9)'); r.addColorStop(1, 'rgba(255,200,140,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); }
    const far = mood === 'dusk' ? '#2a3050' : mood === 'late' ? '#b99c86' : '#a9b4bd', near = mood === 'dusk' ? '#151a30' : mood === 'late' ? '#7d6250' : '#7f8890';
    const layer = (col, y0, hmin, hmax, seed, dome) => { g.fillStyle = col; let x = 0, i = 0; while (x < w) { const bw = 40 + hash(seed + i) * 120, bh = hmin + hash(seed + i * 3.1) * (hmax - hmin); g.fillRect(x, y0 - bh, bw, bh + h);
      if (dome && hash(seed + i * 7.7) > 0.86) { g.beginPath(); g.ellipse(x + bw / 2, y0 - bh, bw * 0.45, bw * 0.5, 0, Math.PI, 0); g.fill(); g.fillRect(x + bw + 6, y0 - bh - 140, 14, 140 + bh); g.beginPath(); g.arc(x + bw + 13, y0 - bh - 140, 11, 0, 7); g.fill(); }
      if (mood === 'dusk') { for (let k = 0; k < 6; k++) if (hash(seed + i * 11 + k) > 0.55) { g.fillStyle = hash(k + i) > 0.5 ? '#ffd59a' : '#ffeacc'; g.fillRect(x + 8 + hash(i + k * 5) * (bw - 20), y0 - bh + 10 + hash(i * 2 + k) * (bh - 20), 7, 9); } g.fillStyle = col; }
      x += bw + 4; i++; } };
    layer(far, h * 0.72, 60, 200, 1, true);
    layer(near, h * 0.8, 30, 140, 50, true);
    // palms
    const palm = (x, y, s, col) => { g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 9 * s; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 15 * s, y - 120 * s, x + 5 * s, y - 220 * s); g.stroke();
      for (let k = 0; k < 9; k++) { const a = -Math.PI / 2 + (k - 4) * 0.42; g.lineWidth = 5 * s; g.beginPath(); g.moveTo(x + 5 * s, y - 220 * s); g.quadraticCurveTo(x + 5 * s + Math.cos(a) * 70 * s, y - 220 * s + Math.sin(a) * 50 * s - 20 * s, x + 5 * s + Math.cos(a) * 110 * s, y - 220 * s + Math.sin(a) * 40 * s + 40 * s); g.stroke(); } };
    const pc = mood === 'dusk' ? '#0b0e1c' : mood === 'late' ? '#4f3d30' : '#4d5a48';
    for (let i = 0; i < 14; i++) palm(hash(i * 13) * w, h * 0.86 + hash(i) * 30, 0.6 + hash(i * 3) * 0.5, pc);
    g.fillStyle = mood === 'dusk' ? '#0c0f1c' : '#5f665c'; g.fillRect(0, h * 0.86, w, h);
  });
}

// ------------------------------------------------------------------ props
export function laptop(openAng = 1.85, screenCol = '#cfe0f5') {
  const g = new THREE.Group(); const al = std('#b9bcc2', { metalness: 0.85, roughness: 0.32 });
  g.add(put(box(0.34, 0.016, 0.24, al, 0.006), 0, 0.008, 0));
  g.add(put(box(0.3, 0.002, 0.11, std('#2a2b2e'), 0), 0, 0.017, -0.035));
  const lid = new THREE.Group(); lid.position.set(0, 0.016, -0.12); lid.rotation.x = -(openAng - Math.PI / 2); g.add(lid);
  lid.add(put(box(0.34, 0.23, 0.008, al, 0.004), 0, 0.115, -0.004));
  const scr = mesh(new THREE.PlaneGeometry(0.31, 0.2), new THREE.MeshBasicMaterial({ color: screenCol, toneMapped: true }), false, false); scr.position.set(0, 0.115, 0.0002); lid.add(scr);
  g.userData.screen = scr; return g;
}
function screenTex(kind = 'plan') { // abstract UI with architectural lines, no text
  return tex(620, 400, (g, w, h) => {
    g.fillStyle = '#f4f6f8'; g.fillRect(0, 0, w, h); g.fillStyle = '#2d3340'; g.fillRect(0, 0, w, 26); g.fillStyle = '#e3e7ee'; g.fillRect(0, 26, 90, h);
    g.strokeStyle = '#2f5d8a'; g.lineWidth = 2;
    if (kind === 'plan') { g.strokeRect(140, 70, 380, 260); g.beginPath(); g.moveTo(300, 70); g.lineTo(300, 200); g.lineTo(520, 200); g.moveTo(140, 250); g.lineTo(300, 250); g.stroke(); g.beginPath(); g.arc(300, 200, 50, Math.PI, Math.PI * 1.5); g.stroke(); }
    else { for (let i = 0; i < 6; i++) { g.fillStyle = ['#7aa6d8', '#f0a868', '#8ccf9a'][i % 3]; g.fillRect(130 + i * 70, 300 - (60 + hash(i) * 180), 44, 60 + hash(i) * 180); } }
    for (let i = 0; i < 9; i++) { g.fillStyle = '#c5ccd6'; g.fillRect(12, 46 + i * 34, 64, 10); }
  });
}
function drawingTex(seed = 1) { // architectural sketch sheet (lines only)
  return tex(512, 360, (g, w, h) => {
    g.fillStyle = '#f7f3ea'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(40,50,70,0.8)'; g.lineWidth = 2;
    g.strokeRect(20, 20, w - 40, h - 40);
    for (let i = 0; i < 5; i++) { const x = 60 + hash(seed + i) * 300, y = 60 + hash(seed * 3 + i) * 180, ww = 60 + hash(seed + i * 9) * 120, hh = 40 + hash(seed * 7 + i) * 80; g.strokeRect(x, y, ww, hh); }
    g.beginPath(); g.moveTo(40, h - 70); g.lineTo(w - 40, h - 70); g.stroke(); g.setLineDash([6, 6]); g.beginPath(); g.moveTo(40, 120); g.lineTo(w - 40, 260); g.stroke(); g.setLineDash([]);
    g.beginPath(); g.arc(w * 0.7, h * 0.4, 50, 0, Math.PI); g.stroke();
  });
}
export function glassMat() { return new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.04, transmission: 1, thickness: 0.01, ior: 1.45, transparent: true, opacity: 1, side: THREE.DoubleSide, envMapIntensity: 1.2 }); }
export function waterGlass() {
  const g = new THREE.Group();
  const pts = [V(0.0, 0, 0), V(0.032, 0, 0), V(0.036, 0.11, 0), V(0.034, 0.11, 0), V(0.03, 0.004, 0), V(0, 0.004, 0)].map(v => new THREE.Vector2(v.x, v.y));
  g.add(mesh(new THREE.LatheGeometry(pts, 40), glassMat(), false));
  const w = mesh(new THREE.CylinderGeometry(0.0315, 0.0295, 0.075, 40), new THREE.MeshPhysicalMaterial({ color: '#dff2ff', transmission: 1, roughness: 0.02, ior: 1.33, thickness: 0.05, transparent: true }), false); w.position.y = 0.0415; g.add(w);
  return g;
}
export function istikan(tea = true) {
  const g = new THREE.Group();
  const pts = [[0, 0], [0.018, 0], [0.02, 0.004], [0.013, 0.03], [0.022, 0.07], [0.021, 0.07], [0.012, 0.03], [0.0, 0.006]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(mesh(new THREE.LatheGeometry(pts, 32), glassMat(), false));
  if (tea) { const tp = [[0, 0.007], [0.011, 0.008], [0.012, 0.03], [0.019, 0.062], [0, 0.062]].map(([x, y]) => new THREE.Vector2(x, y)); g.add(mesh(new THREE.LatheGeometry(tp, 32), new THREE.MeshPhysicalMaterial({ color: '#8a2a0c', roughness: 0.05, transmission: 0.5, thickness: 0.02, transparent: true }), false)); }
  const saucer = mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.006, 32), std('#f4f1ea', { roughness: 0.25 })); saucer.position.y = -0.003; g.add(saucer);
  return g;
}
export function packageBox() {
  const g = new THREE.Group(); const kraft = std('#b48a5c', { roughness: 0.9 });
  g.add(put(box(0.26, 0.12, 0.2, kraft, 0.006), 0, 0.06, 0));
  const tape = std('#c9a575', { roughness: 0.5 }); g.add(put(box(0.262, 0.002, 0.05, tape, 0), 0, 0.121, 0));
  const tw = std('#e8ded0', { roughness: 0.8 }); g.add(put(box(0.006, 0.124, 0.204, tw, 0), 0.07, 0.06, 0)); g.add(put(box(0.264, 0.124, 0.006, tw, 0), 0, 0.06, 0.05));
  const bow = new THREE.Group(); [-1, 1].forEach(s => { const l = mesh(new THREE.TorusGeometry(0.018, 0.005, 8, 20), tw); l.position.set(0.07 + s * 0.016, 0.128, 0.05); l.rotation.set(Math.PI / 2, 0, s * 0.5); l.scale.set(1, 0.6, 1); bow.add(l); }); g.add(bow);
  return g;
}
export function medicine() {
  const g = new THREE.Group();
  const b = box(0.09, 0.022, 0.05, std('#f6f6f4', { roughness: 0.5 }), 0.002); b.position.y = 0.011; g.add(b);
  const stripe = box(0.091, 0.008, 0.051, std('#4f9bd0', { roughness: 0.5 }), 0); stripe.position.set(0, 0.012, 0); g.add(stripe);
  const bl = new THREE.Group(); bl.position.set(0.02, 0.0015, 0.065); bl.rotation.y = 0.3; g.add(bl);
  bl.add(put(box(0.07, 0.002, 0.04, std('#d6d8dc', { metalness: 0.8, roughness: 0.35 }), 0), 0, 0.001, 0));
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const p = mesh(new THREE.SphereGeometry(0.007, 12, 8, 0, 7, 0, 1.6), new THREE.MeshPhysicalMaterial({ color: '#ffffff', transmission: 0.6, roughness: 0.1, transparent: true }), false); p.scale.y = 0.6; p.position.set(-0.024 + i * 0.016, 0.002, -0.01 + j * 0.02); bl.add(p); }
  return g;
}
function plant(s = 1) {
  const g = new THREE.Group(); g.add(put(cyl(0.09 * s, 0.07 * s, 0.17 * s, std('#d9d3c9', { roughness: 0.6 })), 0, 0.085 * s, 0));
  const lm = std('#3f6b3a', { roughness: 0.6, side: THREE.DoubleSide });
  for (let i = 0; i < 14; i++) { const l = mesh(new THREE.SphereGeometry(0.06 * s, 10, 8), lm); l.scale.set(0.45, 1.6, 0.12); const a = hash(i) * 6.28; l.position.set(Math.cos(a) * 0.05 * s, 0.25 * s + hash(i + 1) * 0.12 * s, Math.sin(a) * 0.05 * s); l.rotation.set(Math.sin(a) * 0.5, a, Math.cos(a) * 0.5); g.add(l); }
  return g;
}
function officeChair(col = '#2b2d31') {
  const g = new THREE.Group(); const m = std(col, { roughness: 0.6 }), mt = std('#8a8d92', { metalness: 0.9, roughness: 0.3 });
  g.add(put(box(0.5, 0.08, 0.48, m, 0.03), 0, 0.44, 0));
  const back = box(0.46, 0.55, 0.06, m, 0.03); back.position.set(0, 0.78, -0.24); back.rotation.x = 0.12; g.add(back);
  g.add(put(cyl(0.025, 0.025, 0.36, mt), 0, 0.22, 0));
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const l = box(0.3, 0.03, 0.04, mt, 0.01); l.position.set(Math.cos(a) * 0.15, 0.05, Math.sin(a) * 0.15); l.rotation.y = -a; g.add(l); }
  return g;
}
function desk(w = 1.02, d = 0.7, top = '#d8c3a5') {
  const g = new THREE.Group(); const tm = std(top, { roughness: 0.55 }), lm = std('#2b2c2f', { metalness: 0.6, roughness: 0.4 });
  g.add(put(box(w, 0.035, d, tm, 0.008), 0, 0.735, 0));
  [-1, 1].forEach(s => { g.add(put(box(0.04, 0.72, d * 0.9, lm, 0.005), s * (w / 2 - 0.05), 0.36, 0)); });
  g.add(put(box(w - 0.12, 0.3, 0.015, std('#cdb89a'), 0.004), 0, 0.55, d / 2 - 0.06));
  return g;
}
function deskLamp(on = false) {
  const g = new THREE.Group(); const m = std('#1f2023', { metalness: 0.5, roughness: 0.4 });
  g.add(put(cyl(0.07, 0.08, 0.02, m), 0, 0.01, 0));
  const a1 = cyl(0.008, 0.008, 0.34, m); a1.position.set(0, 0.17, 0.02); a1.rotation.x = 0.2; g.add(a1);
  const a2 = cyl(0.008, 0.008, 0.3, m); a2.position.set(0, 0.36, 0.12); a2.rotation.x = 1.2; g.add(a2);
  const shade = mesh(new THREE.ConeGeometry(0.075, 0.12, 24, 1, true), new THREE.MeshStandardMaterial({ color: '#1f2023', side: THREE.DoubleSide, roughness: 0.4 })); shade.position.set(0, 0.35, 0.26); shade.rotation.x = -0.5; g.add(shade);
  const bulb = mesh(new THREE.SphereGeometry(0.03, 16, 12), new THREE.MeshBasicMaterial({ color: on ? '#fff1d0' : '#ddd' }), false, false); bulb.position.set(0, 0.31, 0.28); g.add(bulb);
  g.userData.bulb = bulb; return g;
}
export function splitAC() {
  const g = new THREE.Group(); const w = std('#f4f4f2', { roughness: 0.35 });
  const body = mesh(new RoundedBoxGeometry(0.95, 0.3, 0.22, 4, 0.06), w); g.add(body);
  const vent = box(0.8, 0.02, 0.02, std('#d6d6d4'), 0.005); vent.position.set(0, -0.12, 0.1); vent.rotation.x = 0.5; g.add(vent);
  g.add(put(box(0.82, 0.004, 0.06, std('#3a3b3d'), 0), 0, -0.145, 0.06));
  const led = mesh(new THREE.CircleGeometry(0.006, 12), new THREE.MeshBasicMaterial({ color: '#7ad0ff' }), false, false); led.position.set(0.36, -0.06, 0.111); g.add(led);
  return g;
}
function shelf(items = 5) {
  const g = new THREE.Group(); const wm = std('#c9b08c');
  g.add(put(box(0.9, 0.025, 0.22, wm, 0.004), 0, 0, 0));
  for (let i = 0; i < items; i++) { const b = box(0.04, 0.2 + hash(i) * 0.06, 0.16, std(['#6d7f8c', '#c9a66b', '#8a5a44', '#e6e1d6', '#55606a'][i % 5]), 0.004); b.position.set(-0.38 + i * 0.05, 0.12, 0); b.rotation.z = i === items - 1 ? -0.25 : 0; g.add(b); }
  g.add(put(plant(0.6), 0.28, 0.012, 0));
  return g;
}
function frame(w, h, picture = null, col = '#2b2420') {
  const g = new THREE.Group(); const fm = std(col, { roughness: 0.5 });
  [[0, h / 2, w + 0.04, 0.04], [0, -h / 2, w + 0.04, 0.04], [w / 2, 0, 0.04, h], [-w / 2, 0, 0.04, h]].forEach(([x, y, ww, hh]) => g.add(put(box(ww, hh, 0.03, fm, 0.006), x, y, 0)));
  const p = mesh(new THREE.PlaneGeometry(w, h), picture ? new THREE.MeshStandardMaterial({ map: picture, roughness: 0.8 }) : std('#f1ede6', { roughness: 0.9 }), false); p.position.z = 0.002; g.add(p);
  // passe-partout
  if (!picture) { const pp = mesh(new THREE.PlaneGeometry(w * 0.74, h * 0.78), std('#e3ddd3', { roughness: 0.95 }), false); pp.position.z = 0.004; g.add(pp); }
  return g;
}
function paperStack(n = 6, col = '#f5f3ee') { const g = new THREE.Group(); for (let i = 0; i < n; i++) { const p = box(0.21, 0.0015, 0.297, std(col, { roughness: 0.9 }), 0); p.position.set(hash(i) * 0.01, i * 0.0016, hash(i + 4) * 0.01); p.rotation.y = (hash(i + 9) - 0.5) * 0.08; g.add(p); } return g; }
function pencil() { const g = new THREE.Group(); const b = mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.17, 6), std('#e3b23c', { roughness: 0.5 })); b.rotation.z = Math.PI / 2; g.add(b); const t = mesh(new THREE.ConeGeometry(0.0035, 0.018, 6), std('#d9b99a')); t.rotation.z = -Math.PI / 2; t.position.x = 0.094; g.add(t); return g; }
function mug(col = '#f2efe9') { const g = new THREE.Group(); g.add(put(mesh(new THREE.CylinderGeometry(0.04, 0.037, 0.095, 24, 1, false), std(col, { roughness: 0.3 })), 0, 0.0475, 0)); const h = mesh(new THREE.TorusGeometry(0.025, 0.007, 8, 16), std(col, { roughness: 0.3 })); h.position.set(0.045, 0.05, 0); g.add(h); const c = mesh(new THREE.CircleGeometry(0.036, 20), std('#3b2416', { roughness: 0.1 }), false); c.rotation.x = -Math.PI / 2; c.position.y = 0.085; g.add(c); return g; }

// ------------------------------------------------------------------ office
// layout: back wall z=-1.0, window wall x=+2.6 (window centred z=0.9), Ali desk x=-0.75, Maryam desk x=+0.75, desks at z=0.45 (both face +z)
export const OFFICE = { ali: V(-0.52, 0, 0.0), mar: V(0.52, 0, 0.0), deskZ: 0.5, deskH: 0.755, win: { x: 2.6, z: 0.9, y: 1.45, w: 1.5, h: 1.6 }, portrait: V(-2.585, 1.5, 0.95) };
export function buildOffice() {
  const O = new THREE.Group(); O.name = 'office';
  const floor = mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshStandardMaterial({ map: woodFloor, roughness: 0.55, color: '#c9b49a' })); floor.rotation.x = -Math.PI / 2; floor.position.z = 1.5; O.add(floor);
  const wallM = new THREE.MeshStandardMaterial({ map: plaster, color: '#efe9e0', roughness: 0.95 });
  const back = mesh(new THREE.PlaneGeometry(5.2, 3.2), wallM); back.position.set(0, 1.6, -1.0); O.add(back);
  const left = mesh(new THREE.PlaneGeometry(6, 3.2), wallM); left.rotation.y = Math.PI / 2; left.position.set(-2.6, 1.6, 2.0); O.add(left);
  // right wall with a window hole
  const W = OFFICE.win; const rw = new THREE.Shape(); rw.moveTo(-1.0, 0); rw.lineTo(5.0, 0); rw.lineTo(5.0, 3.2); rw.lineTo(-1.0, 3.2); rw.lineTo(-1.0, 0);
  const hole = new THREE.Path(); hole.moveTo(W.z - W.w / 2, W.y - W.h / 2); hole.lineTo(W.z + W.w / 2, W.y - W.h / 2); hole.lineTo(W.z + W.w / 2, W.y + W.h / 2); hole.lineTo(W.z - W.w / 2, W.y + W.h / 2); rw.holes.push(hole);
  const right = mesh(new THREE.ShapeGeometry(rw), wallM); right.rotation.y = -Math.PI / 2; right.position.set(2.6, 0, 0); O.add(right);
  const ceil = mesh(new THREE.PlaneGeometry(6, 7), std('#f3f1ec')); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 3.1, 1.5); O.add(ceil);
  O.add(put(box(5.2, 0.08, 0.02, std('#d9d2c6'), 0), 0, 0.04, -0.99));
  // window frame + mullions
  const wf = std('#3a3b3e', { metalness: 0.6, roughness: 0.4 });
  const win = new THREE.Group(); win.position.set(W.x, W.y, W.z); win.rotation.y = -Math.PI / 2; O.add(win);
  [[0, W.h / 2, W.w + 0.06, 0.05], [0, -W.h / 2, W.w + 0.06, 0.05], [W.w / 2, 0, 0.05, W.h], [-W.w / 2, 0, 0.05, W.h], [0, 0, 0.035, W.h], [0, -W.h * 0.18, W.w, 0.035]].forEach(([x, y, w, h]) => win.add(put(box(w, h, 0.08, wf, 0.005), x, y, 0)));
  const sill = box(W.w + 0.2, 0.04, 0.22, std('#e8e3da'), 0.01); sill.position.set(0, -W.h / 2 - 0.03, -0.08); win.add(sill);
  const sky = mesh(new THREE.PlaneGeometry(14, 7), new THREE.MeshBasicMaterial({ map: skylineTex('day') }), false, false); sky.position.set(W.x + 5, 1.6, W.z); sky.rotation.y = -Math.PI / 2; O.add(sky); O.userData.sky = sky;
  // AC unit above, between the desks
  const ac = splitAC(); ac.position.set(0, 2.45, -0.88); O.add(ac);
  // desks & chairs
  const dA = desk(); dA.position.set(OFFICE.ali.x, 0, OFFICE.deskZ); O.add(dA);
  const dM = desk(); dM.position.set(OFFICE.mar.x, 0, OFFICE.deskZ); O.add(dM);
  const cA = officeChair(); cA.position.set(OFFICE.ali.x, 0, -0.08); O.add(cA); O.userData.chairA = cA;
  const cM = officeChair('#3a3c40'); cM.position.set(OFFICE.mar.x, 0, -0.08); O.add(cM); O.userData.chairM = cM;
  // Ali desk props: laptop, drawings, papers, pencil, mug
  const lA = laptop(1.85); lA.position.set(OFFICE.ali.x + 0.05, OFFICE.deskH, 0.42); lA.rotation.y = Math.PI; O.add(lA);
  lA.userData.screen.material = new THREE.MeshBasicMaterial({ map: screenTex('plan') });
  [1, 2, 3].forEach(i => { const d = mesh(new THREE.PlaneGeometry(0.42, 0.3), new THREE.MeshStandardMaterial({ map: drawingTex(i), roughness: 0.9 }), false); d.rotation.x = -Math.PI / 2; d.rotation.z = (i - 2) * 0.12 + Math.PI; d.position.set(OFFICE.ali.x - 0.3 + i * 0.02, OFFICE.deskH + 0.001 * i, 0.38 + i * 0.03); O.add(d); });
  const ps = paperStack(5); ps.position.set(OFFICE.ali.x + 0.3, OFFICE.deskH, 0.56); ps.rotation.y = 0.3; O.add(ps);
  const pn = pencil(); pn.position.set(OFFICE.ali.x - 0.25, OFFICE.deskH + 0.006, 0.3); pn.rotation.y = 0.6; O.add(pn);
  const mA = mug('#2c3e50'); mA.position.set(OFFICE.ali.x - 0.4, OFFICE.deskH, 0.62); O.add(mA);
  // Maryam desk: laptop, plant, lamp, notebook
  const lM = laptop(1.85); lM.position.set(OFFICE.mar.x - 0.05, OFFICE.deskH, 0.42); lM.rotation.y = Math.PI; O.add(lM); O.userData.lapM = lM;
  lM.userData.screen.material = new THREE.MeshBasicMaterial({ map: screenTex('chart') });
  const pl = plant(0.9); pl.position.set(OFFICE.mar.x + 0.38, OFFICE.deskH, 0.7); O.add(pl); O.userData.plantM = pl;
  const lamp = deskLamp(); lamp.position.set(OFFICE.mar.x + 0.38, OFFICE.deskH, 0.24); lamp.rotation.y = Math.PI + 0.9; O.add(lamp); O.userData.lamp = lamp;
  const nb = box(0.16, 0.012, 0.22, std('#c06a5a'), 0.003); nb.position.set(OFFICE.mar.x - 0.3, OFFICE.deskH + 0.006, 0.32); nb.rotation.y = -0.2; O.add(nb);
  const mM = mug('#f1e9df'); mM.position.set(OFFICE.mar.x - 0.38, OFFICE.deskH, 0.62); O.add(mM);
  // back wall: shelves, pinboard sketches
  const sh1 = shelf(5); sh1.position.set(-1.65, 1.7, -0.89); O.add(sh1);
  const sh2 = shelf(4); sh2.position.set(1.7, 1.45, -0.89); O.add(sh2);
  const pb = new THREE.Group(); pb.position.set(-1.05, 1.62, -0.985); O.add(pb);
  pb.add(box(0.9, 0.6, 0.02, std('#b89a77', { roughness: 1 }), 0.004));
  [[-0.2, 0.05, 1], [0.2, 0.08, 2], [0.05, -0.15, 3]].forEach(([x, y, i]) => { const d = mesh(new THREE.PlaneGeometry(0.3, 0.21), new THREE.MeshStandardMaterial({ map: drawingTex(i + 7), roughness: 0.9 }), false); d.position.set(x, y, 0.012 + i * 0.001); d.rotation.z = (hash(i) - 0.5) * 0.1; pb.add(d); });
  // portrait area on the left wall, front-facing, blank (filled in post)
  const pf = frame(0.5, 0.64, null, '#2a2522'); pf.position.copy(OFFICE.portrait); pf.rotation.y = Math.PI / 2; O.add(pf); O.userData.portrait = pf;
  const lpl = plant(1.9); lpl.position.set(-2.25, 0, -0.65); O.add(lpl);
  const pl2 = plant(1.6); pl2.position.set(2.25, 0, -0.6); O.add(pl2);
  // ceiling lights
  for (const x of [-1, 1]) { const p = box(0.6, 0.02, 0.6, new THREE.MeshBasicMaterial({ color: '#fffaf0' }), 0.004); p.position.set(x, 3.09, 0.6); O.add(p); }
  return O;
}

// ------------------------------------------------------------------ family sitting room (Iraqi home)
export const LIVING = { sofaBackZ: -1.4 };
export function buildLiving(old = false) {
  const L = new THREE.Group(); L.name = old ? 'livingOld' : 'living';
  const floor = mesh(new THREE.PlaneGeometry(8, 8), std(old ? '#b8ab98' : '#c9bfae', { roughness: 0.5 })); floor.rotation.x = -Math.PI / 2; L.add(floor);
  const tiles = tex(512, 512, (g, w, h) => { g.fillStyle = old ? '#cbbfa9' : '#d6cdbd'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(90,80,60,0.35)'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke(); } }, [8, 8]);
  floor.material.map = tiles; floor.material.color.set('#ffffff');
  const wallC = old ? '#e3d6bd' : '#e8dccb';
  const wm = new THREE.MeshStandardMaterial({ map: plaster, color: wallC, roughness: 0.95 });
  const back = mesh(new THREE.PlaneGeometry(7, 3.2), wm); back.position.set(0, 1.6, -1.8); L.add(back);
  const left = mesh(new THREE.PlaneGeometry(7, 3.2), wm); left.rotation.y = Math.PI / 2; left.position.set(-2.8, 1.6, 1.0); L.add(left);
  const right = mesh(new THREE.PlaneGeometry(7, 3.2), wm); right.rotation.y = -Math.PI / 2; right.position.set(2.8, 1.6, 1.0); L.add(right);
  L.add(put(box(7, 0.12, 0.02, std(old ? '#8b6b4a' : '#7a5a40'), 0), 0, 0.06, -1.79));
  { const ce = mesh(new THREE.PlaneGeometry(7, 7), std('#efe6d6')); ce.rotation.x = Math.PI / 2; ce.position.set(0, 3.0, 1); L.add(ce); }
  // rug
  const rug = mesh(new THREE.PlaneGeometry(2.6, 3.6), new THREE.MeshStandardMaterial({ map: rugTex(old ? '#8e2a22' : '#7d2320', '#1f3550', '#d9b46a'), roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.rotation.z = Math.PI / 2; rug.position.set(0, 0.004, 0.3); L.add(rug);
  // sofas (L-shape)
  const sofaM = clothMat(old ? '#6b4a3a' : '#7b6a58'), cushM = clothMat(old ? '#c7a46a' : '#b49a72');
  const sofa = (len) => { const g = new THREE.Group(); g.add(put(box(len, 0.42, 0.8, sofaM, 0.06), 0, 0.21, 0)); g.add(put(box(len, 0.5, 0.2, sofaM, 0.08), 0, 0.62, -0.32));
    [-1, 1].forEach(s => g.add(put(box(0.18, 0.62, 0.8, sofaM, 0.07), s * (len / 2 + 0.04), 0.31, 0)));
    const n = Math.round(len / 0.65); for (let i = 0; i < n; i++) { const c = box(len / n - 0.04, 0.13, 0.64, cushM, 0.05); c.position.set(-len / 2 + (i + 0.5) * len / n, 0.48, 0.05); g.add(c); const b = box(len / n - 0.1, 0.38, 0.14, cushM, 0.06); b.position.set(-len / 2 + (i + 0.5) * len / n, 0.72, -0.2); b.rotation.x = -0.15; g.add(b); }
    return g; };
  const s1 = sofa(2.6); s1.position.set(0, 0, -1.35); L.add(s1);
  const s2 = sofa(2.0); s2.position.set(-2.35, 0, 0.6); s2.rotation.y = Math.PI / 2; L.add(s2);
  const s3 = sofa(2.0); s3.position.set(2.35, 0, 0.6); s3.rotation.y = -Math.PI / 2; L.add(s3);
  // coffee table + tea tray
  const tbl = new THREE.Group(); tbl.position.set(0, 0, 0.1); L.add(tbl); L.userData.table = tbl; const wd = std('#5a3a24', { roughness: 0.4 });
  tbl.add(put(box(1.1, 0.04, 0.6, wd, 0.01), 0, 0.42, 0)); [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([a, b]) => tbl.add(put(box(0.05, 0.4, 0.05, wd, 0.01), a * 0.5, 0.2, b * 0.25)));
  const tray = new THREE.Group(); tray.position.set(0, 0.44, 0); tbl.add(tray); L.userData.tray = tray;
  const tm = std('#c9a64a', { metalness: 0.95, roughness: 0.25 });
  tray.add(put(mesh(new THREE.CylinderGeometry(0.26, 0.25, 0.012, 48), tm), 0, 0.006, 0));
  tray.add(put(mesh(new THREE.TorusGeometry(0.255, 0.008, 8, 48), tm), 0, 0.014, 0)); tray.children[1].rotation.x = Math.PI / 2;
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.3; const ist = istikan(); ist.position.set(Math.cos(a) * 0.15, 0.015, Math.sin(a) * 0.15); tray.add(ist); }
  const pot = new THREE.Group(); pot.position.set(0, 0.012, 0); tray.add(pot);
  pot.add(put(mesh(new THREE.SphereGeometry(0.07, 24, 16), std('#e9e4da', { roughness: 0.2 })), 0, 0.07, 0)); pot.add(put(mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.05, 20), std('#e9e4da', { roughness: 0.2 })), 0, 0.15, 0));
  const sp = mesh(new THREE.CylinderGeometry(0.008, 0.014, 0.12, 8), std('#e9e4da', { roughness: 0.2 })); sp.position.set(0.09, 0.1, 0); sp.rotation.z = -0.9; pot.add(sp);
  const sugar = put(mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.06, 20), glassMat()), -0.16, 0.045, 0.16); tray.add(sugar);
  // window with lace curtain on the back wall
  const winG = new THREE.Group(); winG.position.set(1.2, 1.65, -1.78); L.add(winG);
  const glow = mesh(new THREE.PlaneGeometry(1.1, 1.3), new THREE.MeshBasicMaterial({ color: old ? '#ffd9a0' : '#9fb4d8' }), false, false); winG.add(glow); L.userData.winGlow = glow;
  const wfm = std('#6e5038', { roughness: 0.5 }); [[0, 0.67, 1.2, 0.06], [0, -0.67, 1.2, 0.06], [0.58, 0, 0.06, 1.4], [-0.58, 0, 0.06, 1.4], [0, 0, 0.04, 1.3]].forEach(([x, y, w, h]) => winG.add(put(box(w, h, 0.06, wfm, 0.006), x, y, 0.02)));
  const lace = laceTex(); const lg = new THREE.PlaneGeometry(1.5, 1.7, 60, 4); const lp = lg.attributes.position; for (let i = 0; i < lp.count; i++) lp.setZ(i, 0.025 * Math.sin(lp.getX(i) * 22));
  lg.computeVertexNormals();
  const curtain = mesh(lg, new THREE.MeshStandardMaterial({ map: lace, transparent: true, side: THREE.DoubleSide, roughness: 0.9, color: '#fffaf0', emissive: '#3a3020' }), false, false); curtain.position.set(0, -0.05, 0.12); winG.add(curtain);
  const drape = (x) => { const dg = new THREE.PlaneGeometry(0.45, 1.9, 30, 4); const p = dg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.05 * Math.sin(p.getX(i) * 30)); dg.computeVertexNormals(); const d = mesh(dg, clothMat(old ? '#7a2f2a' : '#6a4a3a', { side: THREE.DoubleSide })); d.position.set(x, -0.1, 0.16); return d; };
  winG.add(drape(-0.85)); winG.add(drape(0.85));
  // wall decor: framed pictures (abstract), clock-free
  const art = tex(256, 320, (g, w, h) => { g.fillStyle = '#d8c7a6'; g.fillRect(0, 0, w, h); g.fillStyle = '#6b8a70'; g.beginPath(); g.moveTo(0, h * 0.7); g.quadraticCurveTo(w * 0.5, h * 0.45, w, h * 0.7); g.lineTo(w, h); g.lineTo(0, h); g.fill(); g.fillStyle = '#8a5a3a'; g.fillRect(w * 0.6, h * 0.35, 10, h * 0.35); g.fillStyle = '#3f6b3a'; g.beginPath(); g.arc(w * 0.6 + 5, h * 0.33, 40, 0, 7); g.fill(); });
  const f1 = frame(0.5, 0.62, art, '#6e5038'); f1.position.set(-0.9, 1.75, -1.78); L.add(f1);
  // floor lamp (warm)
  const fl = new THREE.Group(); fl.position.set(-2.2, 0, -1.4); L.add(fl);
  fl.add(put(cyl(0.015, 0.015, 1.5, std('#3a2e26')), 0, 0.75, 0)); fl.add(put(mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.28, 24, 1, true), new THREE.MeshStandardMaterial({ color: '#f3dfbf', emissive: '#ffcf8a', emissiveIntensity: 0.6, side: THREE.DoubleSide })), 0, 1.55, 0));
  const pl = plant(1.7); pl.position.set(2.3, 0, -1.45); L.add(pl);
  if (old) { const tv = new THREE.Group(); tv.position.set(-1.9, 0, -1.55); L.add(tv); tv.add(put(box(0.7, 0.6, 0.45, std('#4a3a2c'), 0.01), 0, 0.3, 0)); tv.add(put(box(0.6, 0.48, 0.5, std('#2a2a2c', { roughness: 0.3 }), 0.06), 0, 0.85, 0)); tv.add(put(mesh(new THREE.PlaneGeometry(0.46, 0.36), std('#3a4048', { roughness: 0.15 }), false), 0, 0.86, 0.255)); }
  return L;
}

// ------------------------------------------------------------------ health-centre corridor
export function buildCorridor() {
  const C = new THREE.Group(); C.name = 'corridor';
  const fl = tex(512, 512, (g, w, h) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#c9c4b8' : '#b9b4a6'; g.fillRect(i * 64, j * 64, 64, 64); } }, [6, 30]);
  const floor = mesh(new THREE.PlaneGeometry(3, 16), new THREE.MeshStandardMaterial({ map: fl, roughness: 0.25 })); floor.rotation.x = -Math.PI / 2; floor.position.z = -5; C.add(floor);
  const wallT = tex(64, 512, (g, w, h) => { g.fillStyle = '#e6e8df'; g.fillRect(0, 0, w, h); g.fillStyle = '#9fbcae'; g.fillRect(0, h * 0.62, w, h * 0.38); g.fillStyle = '#7f9c8e'; g.fillRect(0, h * 0.6, w, 8); });
  const wm = new THREE.MeshStandardMaterial({ map: wallT, roughness: 0.8 });
  [-1, 1].forEach(s => { const w = mesh(new THREE.PlaneGeometry(16, 3), wm); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 1.5, 1.5, -5); C.add(w);
    for (let i = 0; i < 4; i++) { const d = new THREE.Group(); d.position.set(s * 1.48, 1.05, -1.5 - i * 3.2 - (s > 0 ? 1.4 : 0)); d.rotation.y = -s * Math.PI / 2; C.add(d);
      d.add(box(0.95, 2.1, 0.04, std('#8a6a4c', { roughness: 0.5 }), 0.01)); d.add(put(mesh(new THREE.SphereGeometry(0.025, 12, 8), std('#c9c9c9', { metalness: 0.9, roughness: 0.2 })), 0.36, 0, 0.04));
      d.add(put(box(1.05, 0.06, 0.05, std('#e3e3dc'), 0.005), 0, 1.08, 0)); }
    // bench of plastic chairs
    if (s < 0) for (let k = 0; k < 4; k++) { const ch = new THREE.Group(); ch.position.set(-1.25, 0, -2.6 - k * 0.5); ch.rotation.y = Math.PI / 2; C.add(ch); const pm = std('#3f6f9a', { roughness: 0.45 }); ch.add(put(box(0.44, 0.04, 0.42, pm, 0.02), 0, 0.45, 0)); const bk = box(0.44, 0.38, 0.04, pm, 0.02); bk.position.set(0, 0.68, -0.2); bk.rotation.x = 0.1; ch.add(bk); }
  });
  const ceil = mesh(new THREE.PlaneGeometry(3, 16), std('#ecece6')); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 3, -5); C.add(ceil);
  for (let i = 0; i < 5; i++) { const l = box(0.25, 0.03, 1.2, new THREE.MeshBasicMaterial({ color: '#f4fbff' }), 0.005); l.position.set(0, 2.98, -0.5 - i * 3); C.add(l); }
  const end = mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ color: '#f2f0e4' })); end.position.set(0, 1.5, -12.5); C.add(end);
  const back = mesh(new THREE.PlaneGeometry(3, 3), wm); back.position.set(0, 1.5, 2.5); back.rotation.y = Math.PI; C.add(back);
  // a small notice board without text
  const nb = box(0.7, 0.5, 0.02, std('#a8835c'), 0.005); nb.position.set(1.48, 1.55, -3.2); nb.rotation.y = -Math.PI / 2; C.add(nb);
  [0, 1, 2].forEach(i => { const p = box(0.18, 0.24, 0.004, std(['#f4f0e6', '#e8f0f4', '#f6e9d8'][i]), 0); p.position.set(1.465, 1.55 + (i - 1) * 0.02, -3.2 - 0.2 + i * 0.2); p.rotation.y = -Math.PI / 2; C.add(p); });
  return C;
}

// ------------------------------------------------------------------ childhood room (Maryam, 2006)
export const CHILD = { win: { x: 0, y: 1.45, z: -1.6, w: 1.5, h: 1.6 } };
export function buildChildRoom() {
  const R = new THREE.Group(); R.name = 'child';
  const floor = mesh(new THREE.PlaneGeometry(6, 6), std('#a88d6c', { roughness: 0.6 })); floor.rotation.x = -Math.PI / 2; R.add(floor);
  const wm = new THREE.MeshStandardMaterial({ map: plaster, color: '#e9d9c4', roughness: 0.95 });
  const W = CHILD.win; const sh = new THREE.Shape(); sh.moveTo(-3, 0); sh.lineTo(3, 0); sh.lineTo(3, 3); sh.lineTo(-3, 3); sh.lineTo(-3, 0);
  const hole = new THREE.Path(); hole.moveTo(-W.w / 2, W.y - W.h / 2); hole.lineTo(W.w / 2, W.y - W.h / 2); hole.lineTo(W.w / 2, W.y + W.h / 2); hole.lineTo(-W.w / 2, W.y + W.h / 2); sh.holes.push(hole);
  const back = mesh(new THREE.ShapeGeometry(sh), wm); back.position.z = W.z; R.add(back);
  [-1, 1].forEach(s => { const w = mesh(new THREE.PlaneGeometry(6, 3), wm); w.rotation.y = -s * Math.PI / 2; w.position.set(s * 2.4, 1.5, 1.2); R.add(w); });
  const wf = std('#f0ebe2', { roughness: 0.45 });
  const win = new THREE.Group(); win.position.set(0, W.y, W.z); R.add(win);
  [[0, W.h / 2, W.w + 0.08, 0.07], [0, -W.h / 2, W.w + 0.08, 0.07], [W.w / 2, 0, 0.07, W.h], [-W.w / 2, 0, 0.07, W.h], [0, 0, 0.045, W.h], [0, -W.h * 0.18, W.w, 0.045]].forEach(([x, y, w, h]) => win.add(put(box(w, h, 0.09, wf, 0.006), x, y, 0)));
  const sill = box(W.w + 0.25, 0.05, 0.26, std('#efe7da'), 0.01); sill.position.set(0, -W.h / 2 - 0.03, 0.1); win.add(sill);
  // iron security grille (typical of Baghdad homes)
  const ir = std('#2b2b2b', { metalness: 0.7, roughness: 0.5 });
  for (let i = 1; i < 6; i++) win.add(put(cyl(0.008, 0.008, W.h, ir, 8), -W.w / 2 + i * W.w / 6, 0, -0.12));
  const sky = mesh(new THREE.PlaneGeometry(12, 6), new THREE.MeshBasicMaterial({ map: skylineTex('old') }), false, false); sky.position.set(0, 1.4, W.z - 5); R.add(sky); R.userData.sky = sky;
  const lace = laceTex(); const lg = new THREE.PlaneGeometry(0.7, 1.7, 30, 4); const lp = lg.attributes.position; for (let i = 0; i < lp.count; i++) lp.setZ(i, 0.03 * Math.sin(lp.getX(i) * 25)); lg.computeVertexNormals();
  [-1, 1].forEach(s => { const c = mesh(lg, new THREE.MeshStandardMaterial({ map: lace, transparent: true, side: THREE.DoubleSide, roughness: 0.9, emissive: '#3a3020' }), false, false); c.position.set(s * 0.82, W.y - 0.02, W.z + 0.12); R.add(c); });
  // bed with bag
  const bed = new THREE.Group(); bed.position.set(-1.5, 0, -0.2); R.add(bed);
  bed.add(put(box(1.0, 0.4, 1.9, std('#7a5a40'), 0.02), 0, 0.2, 0)); bed.add(put(box(0.95, 0.15, 1.85, clothMat('#d9c6e0'), 0.05), 0, 0.47, 0));
  bed.add(put(box(0.6, 0.12, 0.35, clothMat('#f3efe6'), 0.05), 0, 0.6, -0.7));
  // travel bag (half-packed)
  const bag = new THREE.Group(); R.add(bag); R.userData.bag = bag; bag.position.set(0.55, 0, 0.9);
  const bm = clothMat('#3a5a78');
  bag.add(put(box(0.75, 0.32, 0.42, bm, 0.08), 0, 0.16, 0));
  const lidG = new THREE.Group(); lidG.position.set(0, 0.32, -0.21); lidG.rotation.x = -1.9; bag.add(lidG); R.userData.lid = lidG; lidG.add(put(box(0.75, 0.04, 0.42, bm, 0.02), 0, 0, 0.21));
  const inside = box(0.7, 0.02, 0.37, std('#1d2c3a'), 0); inside.position.set(0, 0.3, 0); bag.add(inside);
  [['#e7d8c3', -0.18, 0.0], ['#b8343a', 0.05, 0.05], ['#f2efe8', 0.2, -0.05], ['#6a8caf', -0.05, -0.08]].forEach(([c, x, z], i) => { const cl = box(0.26, 0.07, 0.2, clothMat(c), 0.03); cl.position.set(x, 0.33 + i * 0.012, z); cl.rotation.y = (hash(i) - 0.5) * 0.6; bag.add(cl); });
  const sleeve = mesh(new THREE.CapsuleGeometry(0.03, 0.25, 4, 10), clothMat('#b8343a')); sleeve.position.set(0.3, 0.33, 0.2); sleeve.rotation.set(1.3, 0.4, 0.3); bag.add(sleeve);
  // handle
  const hd = mesh(new THREE.TorusGeometry(0.1, 0.015, 8, 20, Math.PI), std('#1d2c3a')); hd.position.set(0, 0.32, 0.12); hd.rotation.x = -0.4; bag.add(hd);
  // small toys / boxes
  const bx = box(0.35, 0.25, 0.3, std('#b48a5c', { roughness: 0.9 }), 0.01); bx.position.set(1.4, 0.125, -0.6); R.add(bx);
  const bx2 = box(0.3, 0.2, 0.26, std('#a87f52', { roughness: 0.9 }), 0.01); bx2.position.set(1.42, 0.35, -0.6); bx2.rotation.y = 0.2; R.add(bx2);
  return R;
}

// ------------------------------------------------------------------ outdoor (selfie ending, matches the real footage)
export function buildOutdoor() {
  const O = new THREE.Group(); O.name = 'outdoor';
  const skyT = tex(512, 1024, (g, w, h) => { const sg = g.createLinearGradient(0, 0, 0, h); sg.addColorStop(0, '#3f7fd0'); sg.addColorStop(0.6, '#8cb8ec'); sg.addColorStop(1, '#d7e6f2'); g.fillStyle = sg; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 6; g.beginPath(); g.moveTo(w * 0.45, 0); g.lineTo(w * 0.95, h * 0.6); g.stroke();
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(255,255,255,0.08)'; g.beginPath(); g.ellipse(hash(i) * w, hash(i + 1) * h * 0.5, 60 + hash(i + 2) * 90, 15, -0.5, 0, 7); g.fill(); } });
  const dome = mesh(new THREE.SphereGeometry(60, 32, 16), new THREE.MeshBasicMaterial({ map: skyT, side: THREE.BackSide }), false, false); O.add(dome);
  const ground = mesh(new THREE.PlaneGeometry(200, 200), std('#b9b6ae', { roughness: 0.9 })); ground.rotation.x = -Math.PI / 2; O.add(ground);
  return O;
}
