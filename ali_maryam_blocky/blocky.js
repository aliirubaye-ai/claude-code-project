// Blocky avatar characters (plastic toy look) — same rig API as people.js Person
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V, clamp, lerp, mesh } from './people.js';

const DOWN = V(0, -1, 0);
export function plastic(color, o = {}) { return new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.35, ...o }); }
const rbox = (w, h, d, m, r = 0.018) => mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.2, h / 2.2, d / 2.2)), m);

// rounded cylinder (head) via lathe
function headGeo(R, H, bev) {
  const pts = [V(0, -H / 2, 0)];
  const N = 8;
  for (let i = 0; i <= N; i++) { const a = -Math.PI / 2 + i / N * Math.PI / 2; pts.push(V(R - bev + Math.cos(a) * bev, -H / 2 + bev + Math.sin(a) * bev, 0)); }
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI / 2; pts.push(V(R - bev + Math.cos(a) * bev, H / 2 - bev + Math.sin(a) * bev, 0)); }
  pts.push(V(0, H / 2, 0));
  return new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p.x, p.y)), 48);
}

export class Blocky {
  constructor(P) {
    this.P = P = Object.assign({ skin: '#d9a07a', height: 1.0, build: 1.0, child: false, top: '#ffffff', legs: '#2b2b2e', shoes: '#1c1c1c',
      lipColor: '#8a3b3b', lashes: false, blush: 0 }, P);
    const S = P.height, B = P.build;
    this.skinM = plastic(P.skin, { clearcoat: 0.2, roughness: 0.5 });
    this.root = new THREE.Group();
    this.pelvis = new THREE.Group(); this.pelvis.position.y = 0.9 * S; this.root.add(this.pelvis);
    this.spine = new THREE.Group(); this.pelvis.add(this.spine);
    this.chest = new THREE.Group(); this.chest.position.y = 0.24 * S; this.spine.add(this.chest);
    const TW = 0.44 * B * S, TD = 0.22 * B * S, TH = 0.62 * S;
    const bodyCol = P.jacket || P.dress || P.top;
    const bodyM = plastic(bodyCol);
    this.torso = rbox(TW, TH, TD, bodyM, 0.03 * S); this.torso.position.y = 0.03 * S; this.chest.add(this.torso);
    const front = TD / 2 + 0.002;
    if (P.jacket) { // open jacket: shirt strip in front + lapel edges
      const st = rbox(TW * 0.36, TH * 0.92, 0.012, plastic(P.top), 0.005); st.position.set(0, 0.03 * S + TH * 0.04, front); this.chest.add(st);
      if (P.zip) { const z = rbox(0.012, TH * 0.55, 0.006, plastic('#d8d8d8', { metalness: 0.6, roughness: 0.3 }), 0.002); z.position.set(0, 0.03 * S + TH * 0.2, front + 0.008); this.chest.add(z); }
    } else if (P.zip) { const z = rbox(0.014, TH * 0.8, 0.006, plastic('#d8d8d8', { metalness: 0.6, roughness: 0.3 }), 0.002); z.position.set(0, 0.06 * S, front); this.chest.add(z); }
    if (P.buttons) for (let i = 0; i < 4; i++) { const b = rbox(0.022, 0.022, 0.008, plastic('#2a1a10'), 0.004); b.position.set(0, (0.27 - i * 0.12) * S, front + 0.002); this.chest.add(b); }
    if (P.pocket) { const pk = rbox(0.09 * S, 0.08 * S, 0.01, plastic(new THREE.Color(P.top).multiplyScalar(0.85)), 0.004); pk.position.set(0.1 * S, 0.17 * S, front + 0.003); this.chest.add(pk); }
    if (P.collar && !P.hijab) { const c = rbox(TW * 0.42, 0.035 * S, TD * 0.75, plastic(P.collarCol || P.top), 0.01); c.position.set(0, 0.34 * S, 0); this.chest.add(c); }
    if (P.belt) { const b = rbox(TW * 1.01, 0.04 * S, TD * 1.02, plastic(P.belt), 0.01); b.position.set(0, -0.24 * S, 0); this.chest.add(b); }
    // pelvis block
    this.hipMesh = rbox(TW * 0.98, 0.14 * S, TD * 0.98, plastic(P.dress || P.legs), 0.02 * S); this.hipMesh.position.y = -0.04 * S; this.pelvis.add(this.hipMesh);
    // skirt / abaya (square frustum)
    if (P.dress) {
      const h = 0.82 * S; const g = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2 * 1.35, 1, 4, 1); g.rotateY(Math.PI / 4); g.translate(0, -0.5, 0); g.scale(TW, h, TD * 1.1);
      this.skirt = mesh(g, plastic(P.dress)); this.skirt.position.y = 0; this.pelvis.add(this.skirt);
    }
    // neck + head
    this.neck = new THREE.Group(); this.neck.position.y = 0.335 * S; this.chest.add(this.neck);
    const R = P.child ? 0.112 : 0.14 * (P.headK || 1), Hh = R * 1.78;
    this.R = R; this.Hh = Hh;
    const nk = mesh(new THREE.CylinderGeometry(R * 0.45, R * 0.5, 0.06, 20), this.skinM); nk.position.y = 0.02; this.neck.add(nk);
    this.headG = new THREE.Group(); this.headG.position.set(0, 0.03, 0); this.neck.add(this.headG);
    this.headPivot = new THREE.Group(); this.headG.add(this.headPivot);
    this.face = new THREE.Group(); this.face.position.y = Hh / 2 + 0.005; this.headPivot.add(this.face);
    this.head = mesh(headGeo(R, Hh, R * 0.32), this.skinM); this.face.add(this.head);
    this.buildFace(); this.buildHair(); if (P.hijab) this.buildHijab();
    // arms
    this.arms = {};
    const AW = 0.125 * S * Math.min(1.1, B), ua = 0.28 * S, fa = 0.25 * S;
    const sleeveM = plastic(P.sleeves || P.jacket || P.dress || P.top);
    [['L', 1], ['R', -1]].forEach(([k, s]) => {
      const sh = new THREE.Group(); sh.position.set(s * (TW / 2 + AW / 2 + 0.004), 0.27 * S, 0); this.chest.add(sh);
      const upper = new THREE.Group(); sh.add(upper);
      const ub = rbox(AW, ua + 0.07 * S, AW * 1.05, sleeveM, 0.02 * S); ub.position.y = -ua / 2 + 0.035 * S; upper.add(ub);
      const fore = new THREE.Group(); fore.position.y = -ua; upper.add(fore);
      const fb = rbox(AW * 0.96, fa + 0.02, AW, P.shortSleeve ? this.skinM : sleeveM, 0.02 * S); fb.position.y = -fa / 2; fore.add(fb);
      const wrist = new THREE.Group(); wrist.position.y = -fa - 0.005; fore.add(wrist);
      const hg = new THREE.Group(); wrist.add(hg);
      const hb = rbox(AW * 0.92, 0.1 * S, AW * 0.95, this.skinM, 0.025 * S); hb.position.y = -0.045 * S; hg.add(hb);
      const hand = { g: hg, fingers: [], thumb: new THREE.Group() };
      this.arms[k] = { sh, upper, fore, wrist, hand, ua, fa, s };
    });
    // legs
    this.legs = {};
    const LW = TW / 2 - 0.004, legM = plastic(P.legs), shoeM = plastic(P.shoes, { roughness: 0.3 });
    [['L', 1], ['R', -1]].forEach(([k, s]) => {
      const hip = new THREE.Group(); hip.position.set(s * TW / 4, -0.05 * S, 0); this.pelvis.add(hip);
      const th = 0.4 * S, shn = 0.4 * S;
      const tb = rbox(LW, th + 0.06 * S, TD * 0.98, legM, 0.02 * S); tb.position.y = -th / 2 + 0.02 * S; hip.add(tb);
      const knee = new THREE.Group(); knee.position.y = -th; hip.add(knee);
      const sb = rbox(LW * 0.97, shn, TD * 0.95, legM, 0.02 * S); sb.position.y = -shn / 2; knee.add(sb);
      const shoe = rbox(LW * 1.02, 0.07 * S, TD * 1.25, shoeM, 0.02 * S); shoe.position.set(0, -shn - 0.015 * S, 0.025 * S); knee.add(shoe);
      if (P.dress && P.hideLegs) { tb.visible = false; }
      this.legs[k] = { hip, knee };
    });
    this._expr = {}; this._gaze = [0, 0];
    this.setExpr({});
  }

  // ---------------------------------------------------------- face decal (canvas texture)
  buildFace() {
    const R = this.R, Hh = this.Hh, P = this.P;
    const TH = 2.3; // arc (radians) covered by the decal
    this.fw = 512; this.fh = Math.round(512 * (Hh * 0.86) / (R * TH));
    const c = document.createElement('canvas'); c.width = this.fw; c.height = this.fh; this.fctx = c.getContext('2d');
    this.ftex = new THREE.CanvasTexture(c); this.ftex.colorSpace = THREE.SRGBColorSpace; this.ftex.anisotropy = 8;
    const g = new THREE.CylinderGeometry(R + 0.0015, R + 0.0015, Hh * 0.86, 48, 1, true, -TH / 2, TH);
    const m = mesh(g, new THREE.MeshPhysicalMaterial({ map: this.ftex, transparent: true, roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), false, true);
    m.renderOrder = 1; this.face.add(m); this.faceDecal = m;
  }
  drawFace() {
    const g = this.fctx, W = this.fw, H = this.fh, P = this.P, e = this._expr;
    const { smile = 0.3, open = 0, blink = 0, squint = 0, browUp = 0, browIn = 0, browAsym = 0, lidLow = 0 } = e;
    g.clearRect(0, 0, W, H);
    const cx = W / 2, ey = H * 0.47, ex = W * (P.child ? 0.135 : 0.125), my = H * 0.76;
    const u = W / 512;
    // beard / stubble (under everything else)
    if (P.beard) {
      g.fillStyle = P.beard; g.beginPath();
      g.moveTo(cx - W * 0.33, H * 0.5); g.lineTo(cx - W * 0.31, H * 0.66);
      g.quadraticCurveTo(cx - W * 0.26, H * 0.97, cx, H * 1.0); g.quadraticCurveTo(cx + W * 0.26, H * 0.97, cx + W * 0.31, H * 0.66); g.lineTo(cx + W * 0.33, H * 0.5);
      g.lineTo(cx + W * 0.29, H * 0.5); g.quadraticCurveTo(cx + W * 0.2, H * 0.68, cx + W * 0.11, H * 0.66); g.quadraticCurveTo(cx, H * 0.62, cx - W * 0.11, H * 0.66); g.quadraticCurveTo(cx - W * 0.2, H * 0.68, cx - W * 0.29, H * 0.5);
      g.closePath(); g.globalAlpha = 0.92; g.fill(); g.globalAlpha = 1;
    }
    if (P.mustache) { g.fillStyle = P.mustache; g.beginPath(); g.ellipse(cx, my - H * 0.075, W * 0.085, H * 0.035, 0, 0, Math.PI * 2); g.fill(); }
    if (P.blush) { g.fillStyle = `rgba(255,110,110,${P.blush})`; [-1, 1].forEach(s => { g.beginPath(); g.ellipse(cx + s * W * 0.2, H * 0.64, W * 0.055, H * 0.035, 0, 0, Math.PI * 2); g.fill(); }); }
    // eyes
    const [gx, gy] = this._gaze;
    const eh = 30 * u * (P.child ? 1.12 : 1), ew = 19 * u * (P.child ? 1.12 : 1);
    const open_ = clamp(1 - blink) * (1 - 0.45 * squint - 0.18 * clamp(smile - 0.5) - 0.2 * lidLow);
    [-1, 1].forEach(s => {
      const x = cx + s * ex + gx * 9 * u, y = ey + gy * 7 * u;
      if (open_ > 0.12) {
        g.fillStyle = '#16110d'; g.beginPath(); g.ellipse(x, y, ew, eh * open_, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.95)'; g.beginPath(); g.ellipse(x - ew * 0.3, y - eh * open_ * 0.42, ew * 0.32, Math.max(2, eh * open_ * 0.26), 0, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(x + ew * 0.35, y + eh * open_ * 0.35, ew * 0.13, 0, 7); g.fill();
      } else { // closed: curved line
        g.strokeStyle = '#16110d'; g.lineWidth = 6 * u; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - ew, y); g.quadraticCurveTo(x, y + (smile > 0.5 ? -10 : 8) * u, x + ew, y); g.stroke();
      }
      if (P.lashes && open_ > 0.12) { g.strokeStyle = '#16110d'; g.lineWidth = 5 * u; g.lineCap = 'round'; g.beginPath(); const lx = x + s * ew * 0.85, ly = y - eh * open_ * 0.6; g.moveTo(lx, ly); g.lineTo(lx + s * 10 * u, ly - 9 * u); g.stroke(); }
    });
    // glasses
    if (P.glasses) {
      g.strokeStyle = P.glasses; g.lineWidth = 7 * u; g.lineJoin = 'round';
      [-1, 1].forEach(s => { const x = cx + s * ex; g.beginPath(); g.roundRect(x - 44 * u, ey - 36 * u, 88 * u, 68 * u, 16 * u); g.stroke(); });
      g.beginPath(); g.moveTo(cx - ex + 44 * u, ey - 10 * u); g.quadraticCurveTo(cx, ey - 22 * u, cx + ex - 44 * u, ey - 10 * u); g.stroke();
      g.beginPath(); g.moveTo(cx - ex - 44 * u, ey - 18 * u); g.lineTo(0, ey - 22 * u); g.moveTo(cx + ex + 44 * u, ey - 18 * u); g.lineTo(W, ey - 22 * u); g.stroke();
    }
    // brows
    g.strokeStyle = P.browColor || '#1a120c'; g.lineCap = 'round'; g.lineWidth = (P.browW || 9) * u;
    [-1, 1].forEach(s => {
      const x = cx + s * ex, y = ey - (P.glasses ? 50 : 44) * u - browUp * 16 * u - (s > 0 ? browAsym * 12 * u : 0);
      const inner = browIn * 10 * u;
      g.beginPath(); g.moveTo(x - s * 24 * u, y + inner + 3 * u); g.quadraticCurveTo(x, y - 6 * u, x + s * 26 * u, y + 2 * u); g.stroke();
    });
    // mouth
    const mw = (P.child ? 58 : 66) * u * (1 + 0.1 * smile - 0.1 * open);
    const curve = clamp(smile, -0.4, 1) * 26 * u;
    if (open < 0.04) {
      g.strokeStyle = '#2b0d0c'; g.lineWidth = 6.5 * u; g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx - mw / 2, my - curve * 0.35); g.quadraticCurveTo(cx, my + curve, cx + mw / 2, my - curve * 0.35); g.stroke();
    } else {
      const oh = (open * 95 + 8) * u;
      g.fillStyle = '#4a1212'; g.beginPath();
      g.moveTo(cx - mw / 2, my - curve * 0.35); g.quadraticCurveTo(cx, my + curve * 0.6, cx + mw / 2, my - curve * 0.35);
      g.quadraticCurveTo(cx + mw * 0.3, my + oh + curve * 0.5, cx, my + oh + curve * 0.5); g.quadraticCurveTo(cx - mw * 0.3, my + oh + curve * 0.5, cx - mw / 2, my - curve * 0.35);
      g.fill();
      g.save(); g.clip();
      g.fillStyle = '#f7f2ea'; g.fillRect(cx - mw / 2, my - 30 * u, mw, 30 * u + curve * 0.6 + Math.min(10 * u, oh * 0.3));
      if (open > 0.25) { g.fillStyle = '#c4585c'; g.beginPath(); g.ellipse(cx, my + oh + curve * 0.4, mw * 0.28, oh * 0.35, 0, 0, Math.PI * 2); g.fill(); }
      g.restore();
      g.strokeStyle = '#2b0d0c'; g.lineWidth = 3 * u; g.stroke();
    }
    this.ftex.needsUpdate = true;
  }

  // ---------------------------------------------------------- hair / hijab
  buildHair() {
    const P = this.P, H = P.hair; if (!H || P.hijab) return;
    const R = this.R, Hh = this.Hh, m = plastic(H.color, { roughness: 0.55 });
    const capH = Hh * (H.cap ?? 0.3);
    // top cap (slightly bigger rounded cylinder)
    const top = mesh(headGeo(R * 1.06, capH + R * 0.25, R * 0.3), m); top.position.y = Hh / 2 - capH / 2 + R * 0.06; this.face.add(top);
    // back + sides
    const backG = new THREE.CylinderGeometry(R * 1.05, R * 1.05, Hh * (H.back ?? 0.62), 40, 1, true, Math.PI / 2 + (H.side ?? 0.35), Math.PI - 2 * (H.side ?? 0.35));
    const back = mesh(backG, new THREE.MeshPhysicalMaterial({ color: H.color, roughness: 0.55, clearcoat: 0.3, side: THREE.DoubleSide })); back.position.y = Hh / 2 - Hh * (H.back ?? 0.62) / 2; this.face.add(back);
    // sideburns
    [-1, 1].forEach(s => { const sb = rbox(0.03, Hh * 0.32, R * 0.5, m, 0.008); sb.position.set(s * R * 0.99, Hh * 0.12, -R * 0.12); this.face.add(sb); });
    // front quiff
    if (false && H.quiff) { const q = rbox(R * 1.3, R * 0.32, R * 0.5, m, R * 0.12); q.position.set(R * 0.1, Hh / 2 + R * 0.12, R * 0.48); q.rotation.set(-0.25, 0, -0.06); this.face.add(q); }
    if (H.braid) for (let i = 0; i < 6; i++) { const b = rbox(R * 0.42, R * 0.42, R * 0.42, m, R * 0.15); b.position.set(-R * 0.6 - i * 0.005, -Hh * 0.2 - i * R * 0.42, -R * 0.75 + i * 0.008); b.rotation.y = 0.3 * (i % 2); this.face.add(b); }
    if (H.bangs) { const bg = new THREE.CylinderGeometry(R * 1.04, R * 1.04, Hh * 0.18, 40, 1, true, -1.2, 2.4); const b = mesh(bg, new THREE.MeshPhysicalMaterial({ color: H.color, roughness: 0.55, clearcoat: 0.3, side: THREE.DoubleSide })); b.position.y = Hh / 2 - Hh * 0.13; this.face.add(b); }
  }
  buildHijab() {
    const P = this.P, H = P.hijab, R = this.R, Hh = this.Hh, S = P.height;
    const m = plastic(H.color, { roughness: H.satin ? 0.25 : 0.55, side: THREE.DoubleSide, clearcoat: H.satin ? 0.8 : 0.3 });
    const RR = R * 1.08, y0 = -Hh * 0.6, y1 = Hh * 0.5, WH = y1 - y0, cy = Hh * 0.0, hu = 0.152, hv = Hh * 0.45;
    // shell with an oval face opening (alpha map), front of the cylinder at u = 0.5
    const am = document.createElement('canvas'); am.width = 512; am.height = 512; const ag = am.getContext('2d');
    ag.fillStyle = '#fff'; ag.fillRect(0, 0, 512, 512); ag.fillStyle = '#000'; ag.beginPath();
    ag.ellipse(256, 512 * (1 - (cy - y0) / WH), 512 * hu, 512 * hv / WH, 0, 0, Math.PI * 2); ag.fill();
    const aT = new THREE.CanvasTexture(am);
    const mA = m.clone(); mA.alphaMap = aT; mA.alphaTest = 0.5; mA.transparent = false;
    const wall = mesh(new THREE.CylinderGeometry(RR, RR * 1.05, WH, 64, 8, true, Math.PI, Math.PI * 2), mA); wall.position.y = (y0 + y1) / 2; this.face.add(wall);
    const dome = mesh(new THREE.SphereGeometry(RR, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), m); dome.scale.y = 0.34; dome.position.y = y1 - 0.001; this.face.add(dome);
    // soft rolled rim around the opening
    const rimM = plastic(new THREE.Color(H.color).multiplyScalar(0.9), { roughness: 0.5 });
    const rim = []; for (let i = 0; i < 64; i++) { const t = i / 64 * Math.PI * 2; const ang = Math.cos(t) * hu * Math.PI * 2, y = cy + Math.sin(t) * hv; const r = RR * (1 + 0.05 * (y1 - y) / WH) + 0.004; rim.push(V(Math.sin(ang) * r, y, Math.cos(ang) * r)); }
    this.face.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim, true), 128, R * 0.075, 10, true), rimM));
    // cape over the shoulders (on the chest, does not turn with the head)
    const TW = 0.44 * P.build * S;
    const cape = mesh(new THREE.CylinderGeometry(R * 1.1, TW * 0.62, 0.16 * S, 32, 1, false), m); cape.scale.z = 0.72; cape.position.set(0, 0.31 * S, 0.0); this.chest.add(cape);
    this.hijabMesh = wall;
  }

  // ---------------------------------------------------------- posing (same API as Person)
  setExpr(e) { this._expr = e; this._gaze = [0, 0]; this.drawFace(); }
  lookAt(world) {
    const p = this.face.worldToLocal(world.clone());
    const yaw = Math.atan2(p.x, p.z), pitch = Math.atan2(p.y, Math.hypot(p.x, p.z));
    this._gaze = [clamp(yaw / 0.6, -1, 1), clamp(-pitch / 0.45, -1, 1)]; this.drawFace();
  }
  headTurn(yaw = 0, pitch = 0, roll = 0) { this.headPivot.rotation.set(pitch, yaw, roll, 'YXZ'); }
  sit(seatY = 0.47) {
    const S = this.P.height; this.pelvis.position.y = seatY;
    Object.values(this.legs).forEach(l => { l.hip.rotation.x = -Math.PI / 2 + 0.05; l.knee.rotation.x = Math.PI / 2 - 0.05; });
    if (this.skirt) { this.skirt.scale.set(1, 0.55, 1.6); this.skirt.position.z = 0.16 * S; this.skirt.rotation.x = -0.25; }
  }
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
    A.fore.quaternion.setFromUnitVectors(DOWN, f.clone().applyQuaternion(A.upper.quaternion.clone().invert()));
    if (handRot) A.wrist.rotation.set(...handRot); else A.wrist.rotation.set(0, 0, 0);
  }
  armRest(side, out = 0.08, fwd = 0.03, bend = 0.06) {
    const A = this.arms[side]; A.upper.quaternion.setFromUnitVectors(DOWN, V(A.s * out, -1, fwd).normalize());
    A.fore.quaternion.setFromUnitVectors(DOWN, V(0, -1, bend).normalize()); A.wrist.rotation.set(0, 0, 0);
  }
}
