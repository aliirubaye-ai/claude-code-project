// Pop-up book engine: leaves turn about a horizontal spine; every spread is an affine frame spanned by its two pages,
// so all layers fold flat and rise exactly like parallelogram pop-ups.
import * as THREE from 'three';
import { Pen, mkc, applyGrain, clamp, sm, lerp, rp, CREAM, rrect } from './paper.js';
export const PW = 2.1, PL = 2.5, OPEN = 100 * Math.PI / 180, U = 700;
export const BACKS = [];
const dir = a => new THREE.Vector3(0, Math.sin(a), Math.cos(a));
export function tex(c, mip = true) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (!mip) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } return t; }
export const back = x => { x = clamp(x); const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
export const popAt = (t0, d = .55, t1 = 1e9) => G => G < t0 ? 0 : G > t1 ? 1 - sm((G - t1) / .35) : back((G - t0) / d);
export function paint(w, h, res, draw, o = {}) { // art in centi-units, origin bottom-centre, y up is negative
  const c = mkc(w * res, h * res), g = c.getContext('2d'); g.setTransform(res / 100, 0, 0, res / 100, w * res / 2, h * res); const pen = new Pen(g, o.b ?? 1.2); pen.u = 1 / 7; pen.px = res / U;
  if (o.full) draw(pen, g); else pen.run(q => draw(q, g)); applyGrain(g, c.width, c.height, o.grain ?? .9, 1); return c;
}
const flat = (w, h, m) => { const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0); return new THREE.Mesh(g, m); };
export class Spread {
  constructor(o) { this.o = o; this.g = new THREE.Group(); this.g.matrixAutoUpdate = false; this.items = []; this.puppets = [];
    const mk = (draw, side) => { const c = paint(PW, PL, 520, (q, g) => { draw(q, g); const e = g.createLinearGradient(0, 0, 0, -26); e.addColorStop(0, 'rgba(60,30,10,.32)'); e.addColorStop(1, 'rgba(60,30,10,0)'); g.save(); if (side) { g.translate(0, -250); g.scale(1, -1); } g.fillStyle = e; g.fillRect(-105, -26, 210, 26); g.restore(); g.strokeStyle = 'rgba(255,250,236,.9)'; g.lineWidth = 2.4; g.strokeRect(-104, -249, 208, 248); }, { full: 1 }); return new THREE.MeshLambertMaterial({ map: tex(c), side: THREE.FrontSide, shadowSide: THREE.DoubleSide }); };
    this.wall = flat(PW, PL, mk(o.wall, 0)); this.floor = flat(PW, PL, mk(o.floor, 1)); this.floor.rotation.x = -Math.PI / 2; this.floor.position.z = PL; // floor art: top edge at the spine
    for (const m of [this.wall, this.floor]) { m.castShadow = m.receiveShadow = true; this.g.add(m); } this.wall.userData.noScale = 1;
    this.stage = new THREE.Group(); this.g.add(this.stage); o.build?.(this); }
  add(mesh, o) { mesh.position.set(o.x || 0, o.h0 || 0, o.d); const it = { mesh, o, x: o.x || 0, h0: o.h0 || 0, d: o.d }; mesh.castShadow = o.cast !== false; mesh.receiveShadow = true; this.stage.add(mesh); this.items.push(it); return it; }
  layer(o) { const c = paint(o.w, o.h, o.res || 620, o.draw, { b: o.b, full: o.full }); const t = tex(c); const M = o.basic ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial;
    const m = flat(o.w, o.h, new M({ map: t, alphaTest: .5, side: THREE.DoubleSide })); if (o.hang) { m.geometry.scale(1, -1, 1); m.geometry.scale(-1, 1, 1); } if (o.sc) m.scale.setScalar(o.sc); const it = this.add(m, o); it.canvas = c; it.tex = t;
    const bk = flat(o.w, o.h, new THREE.MeshLambertMaterial({ map: t, alphaTest: .5, color: 0, emissive: 0x9a8f7a, side: THREE.DoubleSide })); BACKS.push(bk.material); bk.position.z = -.007; bk.position.x = .002; if (!o.hang) m.add(bk); return it; }
  box(o) { // pop-up box: x centre, w, h, d0..d1
    const g = new THREE.Group(), D = o.d1 - o.d0; const mat = (w, h, dr) => new THREE.MeshLambertMaterial({ map: tex(paint(w, h, 500, dr, { full: 1 })), side: THREE.DoubleSide });
    const F = flat(o.w, o.h, mat(o.w, o.h, o.front)); F.position.z = D; const T = flat(o.w, D, mat(o.w, D, o.top)); T.rotation.x = -Math.PI / 2; T.position.set(0, o.h, D);
    g.add(F, T); for (const s of [-1, 1]) { const S = flat(D, o.h, mat(D, o.h, o.side || o.front)); S.rotation.y = Math.PI / 2; S.position.set(s * o.w / 2, 0, D / 2); g.add(S); }
    g.traverse(m => { m.castShadow = m.receiveShadow = true; }); return this.add(g, { ...o, d: o.d0 }); }
  puppet(p, o) { const w = p.hw * 2 / U * (o.s || 1), h = (p.top + p.bot) / U * (o.s || 1); const t = tex(p.c, false); const m = flat(w, h, new THREE.MeshLambertMaterial({ map: t, alphaTest: .5, side: THREE.DoubleSide }));
    const it = this.add(m, { ...o, h0: (o.h0 || 0) - (p.bot - 780) / U * (o.s || 1) }); it.p = p; it.tex = t; it.pose = o.pose; this.puppets.push(it); return it; }
  pose(thW, thF, G, tOpen, dt) { const rel = thW - thF; this.g.visible = rel > .03 && thF < OPEN - .01; if (!this.g.visible) return;
    const Y = dir(thW), Z = dir(thF); this.g.matrix.makeBasis(new THREE.Vector3(1, 0, 0), Y, Z); this.g.matrixWorldNeedsUpdate = true;
    const k = clamp(rel / OPEN), ys = lerp(.5, 1, sm(k * 1.15)); this.stage.scale.y = ys; const tau = G - tOpen;
    for (const it of this.items) { const { o, mesh } = it; let p = o.pop ? o.pop(G) : 1; mesh.visible = p > .02;
      let w = tau > 0 ? .12 * Math.exp(-3.6 * tau) * Math.sin(13 * tau + it.d * 2) : 0; if (o.box || o.h1) w = 0; w += Math.sin(G * 1.3 + it.x * 5 + it.d * 9) * .004;
      if (o.grow) { mesh.scale.y = Math.max(.02, p); mesh.rotation.x = 0; } else mesh.rotation.x = o.w === undefined || !o.front ? w + (1 - p) * 1.45 : 0;
      mesh.position.set(it.x, it.h0, it.d); mesh.rotation.z = 0; mesh.rotation.y = 0; o.anim?.(it, G); }
    const G12 = Math.floor(G * 12 + .01) / 12; for (const it of this.puppets) if (it.mesh.visible && it.last !== G12) { it.p.draw(it.pose(G12)); it.tex.needsUpdate = true; it.last = G12; } }
}
export class Book {
  constructor(scene, spreads, turns, cover) { this.s = spreads; this.t = turns; this.root = new THREE.Group(); scene.add(this.root); spreads.forEach(s => this.root.add(s.g));
    const cloth = c => new THREE.MeshLambertMaterial({ color: c }); const edge = tex(paint(PW, .3, 400, (q, g) => { g.fillStyle = '#efe4cc'; g.fillRect(-120, -40, 240, 40); for (let y = 0; y < 30; y += .55) { g.fillStyle = `rgba(120,90,50,${.12 + .2 * ((y * 7.3) % 1)})`; g.fillRect(-120, -y, 240, .22); } }, { full: 1 })); const em = new THREE.MeshLambertMaterial({ map: edge });
    const bx = (w, h, d, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.castShadow = b.receiveShadow = true; return b; };
    this.stack = bx(PW, .15, PL, em); this.stack.position.set(0, -.079, PL / 2); this.root.add(this.stack);
    const bot = bx(PW + .1, .035, PL + .07, cloth('#1f3b46')); bot.position.set(0, -.172, PL / 2 + .01); this.root.add(bot);
    const sp = bx(PW + .1, .24, .05, cloth('#1f3b46')); sp.position.set(0, -.07, -.035); this.root.add(sp);
    this.cover = new THREE.Group(); const cb = bx(PW + .1, .035, PL + .07, cloth('#1f3b46')); cb.position.set(0, .034, PL / 2 + .01); this.cover.add(cb); this.root.add(this.cover);
    this.bstack = bx(PW, .06, PL, em); this.root.add(this.bstack);
    const art = new THREE.Mesh(new THREE.PlaneGeometry(PW + .1, PL + .07), new THREE.MeshLambertMaterial({ map: tex(paint(PW + .1, PL + .07, 560, cover, { full: 1 })) })); art.rotation.x = -Math.PI / 2; art.position.set(0, .0525, PL / 2 + .01); art.receiveShadow = true; this.cover.add(art); }
  leaf(k, G) { if (k >= this.t.length) return 0; const [t0, d] = this.t[k]; const u = clamp((G - t0) / d); const e = u < .5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2; return OPEN * lerp(sm(u), e, .45); }
  update(G) { const a0 = this.leaf(0, G); this.cover.rotation.x = -a0;
    // pages already turned pile up behind the wall
    let n = 0; for (let k = 1; k < this.t.length; k++) if (this.leaf(k, G) >= OPEN - .001) n++; const th = .008 + n * .006; this.bstack.visible = a0 > .3; this.bstack.scale.y = th / .06; const y = dir(a0); this.bstack.rotation.x = -a0; const nrm = new THREE.Vector3(0, Math.cos(a0), -Math.sin(a0)); this.bstack.position.copy(y).multiplyScalar(PL / 2).addScaledVector(nrm, th / 2 + .004); this.cover.position.copy(nrm).multiplyScalar(this.bstack.visible ? th - .008 : 0);
    this.s.forEach((s, k) => s.pose(this.leaf(k, G), this.leaf(k + 1, G), G, this.t[k][0] + this.t[k][1])); }
}
