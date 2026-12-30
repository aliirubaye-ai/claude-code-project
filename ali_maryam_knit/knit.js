// Knit engine: every surface is built row by row, each row holding a whole number of stitches.
import * as THREE from 'three';
export { THREE };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k;
export const sm = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const mixc = (a, b, k) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString();

// ---------------------------------------------------------------- stitch tiles (normal.xy, ply, height)
function bake(kind) {
  const N = 96, H = new Float32Array(N * N), P = new Float32Array(N * N);
  const seg = (px, py, ax, ay, bx, by, r, tw) => { const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy; let k = ((px - ax) * dx + (py - ay) * dy) / L2; k = clamp(k); const qx = px - ax - dx * k, qy = py - ay - dy * k, d = Math.hypot(qx, qy) / r; if (d >= 1) return [0, 0]; const side = (qx * dy - qy * dx) / Math.sqrt(L2) / r; const ply = .5 + .5 * Math.sin((k * 3.1 + side * .55 * tw) * Math.PI * 2); return [Math.sqrt(1 - d * d) * (.72 + .28 * k), ply]; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + .5) / N, y = (j + .5) / N; let h = 0, p = 0; const put = a => { if (a[0] > h) { h = a[0]; p = a[1]; } };
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const X = x - ox, Y = y - oy;
      if (kind === 'stock') { put(seg(X, Y, .47, -.12, .2, 1.02, .235, 1)); put(seg(X, Y, .53, -.12, .8, 1.02, .235, -1)); }
      else if (kind === 'crochet') { put(seg(X, Y, .46, .06, .23, .86, .23, 1)); put(seg(X, Y, .54, .06, .77, .86, .23, -1)); const b = seg(X, Y, -.05, .97, 1.05, .97, .13, 1); put([b[0] * .72, b[1]]); }
      else if (kind === 'weave') { const o = (ox + oy) & 1; put(seg(X, Y, .25, -.05, .25, .55, .22, 1)); put(seg(X, Y, .75, .45, .75, 1.05, .22, 1)); put(seg(X, Y, .45, .25, 1.05, .25, .2, 1)); put(seg(X, Y, -.05, .75, .55, .75, .2, 1)); }
      else if (kind === 'wound') { put(seg(X, Y, -.1, .5, 1.1, .5, .52, 1)); }
    }
    const f = hash(i * 7.3 + j * 131.7) * .06; H[j * N + i] = h * (.86 + .14 * p) + f * h; P[j * N + i] = p;
  }
  const d = new Uint8Array(N * N * 4), at = (i, j) => H[((j + N) % N) * N + (i + N) % N];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const gx = (at(i + 1, j) - at(i - 1, j)) * 6, gy = (at(i, j + 1) - at(i, j - 1)) * 6, l = Math.hypot(gx, gy, 1); const o = (j * N + i) * 4; d[o] = (-gx / l * .5 + .5) * 255; d[o + 1] = (-gy / l * .5 + .5) * 255; d[o + 2] = P[j * N + i] * 255; d[o + 3] = clamp(H[j * N + i]) * 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; return t;
}
const TILES = {}; const tile = k => TILES[k] || (TILES[k] = bake(k));
const white = (() => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return t; })();
// pattern canvas: 1 px = 1 stitch. fit:true stretches over the whole surface instead of repeating
export function pat(w, h, draw, fit = false) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.userData = { fit, w, h }; return t; }
export function rows(strs, pal) { return pat(strs[0].length, strs.length, g => strs.forEach((s, j) => [...s].forEach((ch, i) => { g.fillStyle = pal[ch]; g.fillRect(i, j, 1, 1); }))); }

export function yarn(color, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? .92, metalness: 0, side: o.side ?? THREE.FrontSide, transparent: !!o.alpha, opacity: o.alpha ?? 1, emissive: o.glow ? new THREE.Color(o.glow) : 0, emissiveIntensity: o.glowK ?? 1 });
  if (o.alpha) m.depthWrite = false;
  const u = m.userData.u = { uTile: { value: tile(o.kind || 'stock') }, uPat: { value: o.pat || white }, uPW: { value: new THREE.Vector3(o.pat ? o.pat.userData.w : 0, o.pat ? o.pat.userData.h : 1, o.pat?.userData.fit ? 1 : 0) }, uK: { value: new THREE.Vector4(o.bump ?? 1, o.rib || 0, o.fuzz ?? 1, o.holes || 0) }, uVar: { value: o.vary ?? .1 } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute vec4 kn; varying vec4 vKn;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vKn = kn;');
    s.fragmentShader = `varying vec4 vKn; uniform sampler2D uTile, uPat; uniform vec3 uPW; uniform vec4 uK; uniform float uVar;
      float kh(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }\n` + s.fragmentShader
      .replace('#include <map_fragment>', `
        vec2 kc = vec2(floor(min(vKn.x, vKn.z - .001)), floor(min(vKn.y, vKn.w - .001))); float sgx = vKn.x < vKn.z * .5 ? 0. : -vKn.z; vec2 kd1 = dFdx(vKn.xy), kd2 = dFdy(vKn.xy);
        vec4 kt = textureGrad(uTile, vKn.xy, kd1, kd2);
        if (uPW.x > .5) { ivec2 q; if (uPW.z > .5) q = ivec2((kc + .5) / vKn.zw * uPW.xy); else q = ivec2(mod(kc + vec2(sgx, 0.) + .5, uPW.xy)); vec4 pc = texelFetch(uPat, q, 0); diffuseColor.rgb *= pc.rgb; if (pc.a < .1) discard; }
        float wide = clamp(length(vec2(length(kd1), length(kd2))) * 1.2 - .25, 0., 1.);
        if (uK.w > .5 && kt.a < .22) discard;
        float ribV = 0.; if (uK.y > .5) { float r = mod(vKn.x + sgx, 4.) / 4.; ribV = smoothstep(.0, .2, r) * (1. - smoothstep(.5, .7, r)); diffuseColor.rgb *= mix(.62, 1.05, ribV); }
        diffuseColor.rgb *= 1. + (kh(kc + mod(vKn.w, 17.)) - .5) * 2. * uVar;
        float kao = mix(mix(.46, 1.1, smoothstep(.0, .8, kt.a)), .92, wide * .8); diffuseColor.rgb *= kao * mix(.9 + .16 * kt.b, 1., wide);`)
      .replace('#include <normal_fragment_maps>', `
        { vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec3 a1 = cross(q1, normal), a0 = cross(normal, q0);
          vec3 T = a1 * kd1.x + a0 * kd2.x, B = a1 * kd1.y + a0 * kd2.y; T = normalize(T + 1e-9) * faceDirection; B = normalize(B + 1e-9) * faceDirection;
          vec2 nn = (kt.rg * 2. - 1.) * uK.x * (1. - wide * .6); if (uK.y > .5) { float r = mod(vKn.x + sgx, 4.) / 4.; nn.x += (r < .25 ? -.5 : (r > .45 && r < .75 ? .5 : 0.)); }
          normal = normalize(normal + (T * nn.x + B * nn.y) * .95); }`)
      .replace('#include <opaque_fragment>', `
        { float nv = 1. - clamp(dot(normalize(vNormal) * faceDirection, normalize(vViewPosition)), 0., 1.); float fz = pow(nv, 2.6) * uK.z;
          vec3 lt = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse); outgoingLight += lt * fz * 1.5 + diffuseColor.rgb * fz * .05; }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'knit3'; return m;
}
// ---------------------------------------------------------------- surfaces
const _a = V(), _b = V(), _c = V();
// fn(u, v, target) — u around (or across), v along. o: {sw, sh, nu, open, sub, bulge, flip}
export class Surf {
  constructor(fn, mat, o = {}) {
    this.o = o = { sw: .16, sh: .13, nu: 28, sub: 2, bulge: .1, ...o }; const M = 60, nu = o.nu; const len = [0], circ = []; let prev = null;
    for (let j = 0; j <= M; j++) { const ring = []; let c = 0; for (let i = 0; i <= 16; i++) { const p = V(); fn(i / 16, j / M, p); if (i) c += p.distanceTo(ring[i - 1]); ring.push(p); } circ.push(c); if (prev) { let s = 0; for (let i = 0; i <= 16; i++) s += ring[i].distanceTo(prev[i]); len.push(len[j - 1] + s / 17); } prev = ring; }
    const L = len[M], R = this.R = Math.max(1, Math.round(L / o.sh)); const inv = s => { let k = 0; while (k < M - 1 && len[k + 1] < s) k++; const f = (s - len[k]) / Math.max(1e-6, len[k + 1] - len[k]); return [(k + clamp(f)) / M, lerp(circ[k], circ[k + 1], clamp(f))]; };
    const sub = o.sub, kn = [], idx = [], uv = []; this.vs = []; this.off = []; let base = 0;
    for (let r = 0; r < R; r++) { const n = (o.fix && (o.cols = o.cols || Math.round(Math.max(...circ) * .92 / o.sw / 4) * 4)) || o.cols || Math.max(o.open ? 1 : 4, Math.round(inv((r + .5) / R * L)[1] / o.sw)); for (let s = 0; s <= sub; s++) { const v = inv((r + s / sub) / R * L)[0]; this.vs.push(v); this.off.push(Math.sin(Math.PI * s / sub) * o.sh * o.bulge); for (let i = 0; i <= nu; i++) { kn.push(i / nu * n, r + s / sub, n, R); uv.push(i / nu, v); } }
      for (let s = 0; s < sub; s++) for (let i = 0; i < nu; i++) { const a = base + s * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (o.flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); } base += (sub + 1) * (nu + 1); }
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(base * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(base * 3), 3)); g.setAttribute('kn', new THREE.Float32BufferAttribute(kn, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.castShadow = o.cast ?? true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.userData.surf = this; this.update(fn); if (o.hair) this.hair(o.hair);
  }
  update(fn) {
    const { nu, flip } = this.o, P = this.g.attributes.position.array, N = this.g.attributes.normal.array, e = .004, nv = this.vs.length, sg = flip ? -1 : 1; let k = 0;
    for (let j = 0; j < nv; j++) { const v = this.vs[j], v0 = Math.max(0, v - e), v1 = Math.min(1, v + e), of = this.off[j]; for (let i = 0; i <= nu; i++) { const u = i / nu; fn(u - e, v, _a); fn(u + e, v, _b); _b.sub(_a); const x1 = _b.x, y1 = _b.y, z1 = _b.z; fn(u, v0, _a); fn(u, v1, _c); _c.sub(_a); let nx = y1 * _c.z - z1 * _c.y, ny = z1 * _c.x - x1 * _c.z, nz = x1 * _c.y - y1 * _c.x; const l = Math.hypot(nx, ny, nz); if (l > 1e-10) { nx /= l; ny /= l; nz /= l; } else { nx = 0; ny = v > .5 ? 1 : -1; nz = 0; } nx *= sg; ny *= sg; nz *= sg; fn(u, v, _a); P[k] = _a.x + nx * of; P[k + 1] = _a.y + ny * of; P[k + 2] = _a.z + nz * of; N[k] = nx; N[k + 1] = ny; N[k + 2] = nz; k += 3; } }
    this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = true; if (this.fz) this.hairUpdate(); return this;
  }
  hair({ n = 500, len = .08, color, op = .4, curl = 1, mask }) { // loose fibres
    const c = color || '#' + this.mesh.material.color.clone().lerp(new THREE.Color('#fff2dc'), .25).getHexString(); const tri = this.g.index.array.length / 3, P = this.g.attributes.position.array, I = this.g.index.array; const pick = []; let s = 1; const ar = []; let tot = 0;
    for (let i = 0; i < tri; i++) { _a.fromArray(P, I[i * 3] * 3); _b.fromArray(P, I[i * 3 + 1] * 3).sub(_a); _c.fromArray(P, I[i * 3 + 2] * 3).sub(_a); tot += _b.cross(_c).length(); ar.push(tot); }
    for (let i = 0; i < n; i++) { const t = hash(i * 3.17 + n) * tot; let lo = 0, hi = tri - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (ar[m] < t) lo = m + 1; else hi = m; } let a = hash(i + .3), b = hash(i + .7); if (a + b > 1) { a = 1 - a; b = 1 - b; } pick.push([lo, a, b, hash(i + 5.1) - .5, hash(i + 6.2) - .5, hash(i + 7.3) - .5, .35 + hash(i + 8.4) * .9]); }
    this.fz = { pick, len, curl }; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 12), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 12), 3)); this.fg = g; const m = new THREE.LineSegments(g, new THREE.MeshLambertMaterial({ color: c, transparent: true, opacity: op, depthWrite: false })); m.frustumCulled = false; this.mesh.add(m); this.hairUpdate();
  }
  hairUpdate() { const { pick, len, curl } = this.fz, P = this.g.attributes.position.array, N = this.g.attributes.normal.array, I = this.g.index.array, Q = this.fg.attributes.position.array, M = this.fg.attributes.normal.array; let k = 0;
    for (const [t, a, b, x, y, z, l] of pick) { const i = I[t * 3] * 3, j = I[t * 3 + 1] * 3, o = I[t * 3 + 2] * 3, w = 1 - a - b; const px = P[i] * w + P[j] * a + P[o] * b, py = P[i + 1] * w + P[j + 1] * a + P[o + 1] * b, pz = P[i + 2] * w + P[j + 2] * a + P[o + 2] * b, nx = N[i], ny = N[i + 1], nz = N[i + 2], L = len * l, c = curl * 1.5; const mx = px + (nx * .7 + x * c) * L * .5, my = py + (ny * .7 + y * c) * L * .5, mz = pz + (nz * .7 + z * c) * L * .5, ex = px + (nx * .8 + z * c * 1.3) * L, ey = py + (ny * .8 + x * c * 1.3) * L, ez = pz + (nz * .8 + y * c * 1.3) * L; Q.set([px, py, pz, mx, my, mz, mx, my, mz, ex, ey, ez], k); for (let q = 0; q < 4; q++) M.set([nx, ny, nz], k + q * 3); k += 12; }
    this.fg.attributes.position.needsUpdate = this.fg.attributes.normal.needsUpdate = true; }
}
export const add = (g, s, p) => { const m = s.mesh || s; if (p) m.position.copy(p); g.add(m); return s; };
const TAU = Math.PI * 2;
export const ellFn = (rx, ry, rz, e = 1) => (u, v, t) => { const a = u * TAU, b = (v - .5) * Math.PI, c = Math.pow(Math.max(0, Math.cos(b)), e); return t.set(Math.sin(a) * c * rx, Math.sin(b) * ry, Math.cos(a) * c * rz); };
export const ball = (r, mat, o = {}) => new Surf(ellFn(r, o.ry ?? r, o.rz ?? r, o.e), mat, o);
export function latheFn(P, o = {}) { // P: [y, rx, rz?, dz?]; smooth interpolation
  return (u, v, t) => { const k = v * (P.length - 1), i = Math.min(P.length - 2, Math.floor(k)), f = k - i; const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)]; const c = q => { const a = p0[q] ?? p0[1], b = p1[q] ?? p1[1], d = p2[q] ?? p2[1], e = p3[q] ?? p3[1]; return b + .5 * f * (d - a + f * (2 * a - 5 * b + 4 * d - e + f * (3 * (b - d) + e - a))); }; const z = P[0].length > 3; const c4 = q => lerp(p1[q] || 0, p2[q] || 0, f); let rx = Math.max(.0001, c(1)), rz = P[0].length > 2 ? Math.max(.0001, c(2)) : rx; const a = u * TAU; if (o.fold) { const w = 1 + o.fold(a, v); rx *= w; rz *= w; } return t.set(Math.sin(a) * rx, c(0), Math.cos(a) * rz + (z ? c4(3) : 0)); };
}
export const lathe = (P, mat, o = {}) => new Surf(latheFn(P, o), mat, { nu: 32, ...o });
export function tubeFn(pts, rad, o = {}) { // Catmull-Rom path, parallel transported; rounded ends
  const c = new THREE.CatmullRomCurve3(pts, !!o.loop, 'centripetal'), K = o.k || 24, P = [], T = [], X = [], Y = []; for (let i = 0; i <= K; i++) { P.push(c.getPoint(i / K)); T.push(c.getTangent(i / K)); } let n = o.up ? o.up.clone() : (Math.abs(T[0].y) < .9 ? V(0, 1, 0) : V(0, 0, 1)); n.addScaledVector(T[0], -n.dot(T[0])).normalize(); for (let i = 0; i <= K; i++) { n = n.clone().addScaledVector(T[i], -n.dot(T[i])).normalize(); Y.push(n); X.push(V().crossVectors(n, T[i])); }
  const R = typeof rad === 'function' ? rad : () => rad, cap = o.loop ? 0 : (o.cap ?? .06), fl = o.flat ?? 1;
  return (u, v, t) => { v = clamp(v); const k = v * K, i = Math.min(K - 1, Math.floor(k)), f = k - i; let r = R(v); if (cap) { if (v < cap) r *= Math.sqrt(Math.max(0, 1 - (1 - v / cap) ** 2)); if (v > 1 - cap) r *= Math.sqrt(Math.max(0, 1 - (1 - (1 - v) / cap) ** 2)); } r = Math.max(r, 1e-4); const a = u * TAU, ca = Math.cos(a) * r, sa = Math.sin(a) * r * fl; const g = (A, q) => A[i][q] * (1 - f) + A[i + 1][q] * f; return t.set(g(P, 'x') + g(X, 'x') * ca + g(Y, 'x') * sa, g(P, 'y') + g(X, 'y') * ca + g(Y, 'y') * sa, g(P, 'z') + g(X, 'z') * ca + g(Y, 'z') * sa); };
}
export const tube = (pts, rad, mat, o = {}) => new Surf(tubeFn(pts, rad, o), mat, { nu: 12, ...o });
export const sheet = (w, h, mat, o = {}) => new Surf((u, v, t) => t.set((u - .5) * w, v * h, o.wave ? o.wave((u - .5) * w, v * h) : 0), mat, { open: true, nu: o.nu || 8, bulge: .06, ...o });
export const floor = (w, d, mat, o = {}) => { const s = sheet(w, d, mat, o); s.mesh.rotation.x = -Math.PI / 2; return s; };
// soft padded box: cross-section superellipse swept bottom to top
export const box = (w, h, d, mat, o = {}) => { const r = Math.min(o.r ?? .08, w / 2.01, h / 2.01, d / 2.01), S = (x, p) => Math.sign(x) * Math.pow(Math.abs(x), p); const per = 2 * (w + d); return new Surf((u, v, t) => { let s = u * per, x, z; // perimeter walk from front centre
    const hw = w / 2, hd = d / 2; if (s < hw) { x = s; z = hd; } else if (s < hw + d) { x = hw; z = hd - (s - hw); } else if (s < hw + d + w) { x = hw - (s - hw - d); z = -hd; } else if (s < hw + 2 * d + w) { x = -hw; z = -hd + (s - hw - d - w); } else { x = -hw + (s - hw - 2 * d - w); z = hd; }
    const ix = clamp(x, -hw + r, hw - r), iz = clamp(z, -hd + r, hd - r); let nx = x - ix, nz = z - iz; const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl; const cx = ix + nx * r, cz = iz + nz * r;
    const e = .16; let y, k; if (v < e) { k = v / e; const q = clamp(k * 1.6 - .6); const a = q * Math.PI / 2; const inn = clamp(k / .375); if (k < .375) return t.set((ix) * inn, 0, (iz) * inn); return t.set(ix + nx * r * Math.sin(a), r * (1 - Math.cos(a)), iz + nz * r * Math.sin(a)); } if (v > 1 - e) { k = (1 - v) / e; const a = clamp(k * 1.6 - .6) * Math.PI / 2, inn = clamp(k / .375); if (k < .375) return t.set(ix * inn, h, iz * inn); return t.set(ix + nx * r * Math.sin(a), h - r * (1 - Math.cos(a)), iz + nz * r * Math.sin(a)); }
    return t.set(cx, lerp(r, h - r, (v - e) / (1 - 2 * e)), cz); }, mat, { nu: o.nu || 32, sub: 1, ...o }); };
export const merge = (geos) => { let nv = 0, ni = 0; geos.forEach(g => { nv += g.attributes.position.count; ni += g.index.count; }); const g = new THREE.BufferGeometry(), out = {}; for (const [k, s] of [['position', 3], ['normal', 3], ['kn', 4]]) { const a = new Float32Array(nv * s); let o = 0; geos.forEach(q => { a.set(q.attributes[k].array, o); o += q.attributes[k].array.length; }); g.setAttribute(k, new THREE.BufferAttribute(a, s)); } const ix = new Uint32Array(ni); let o = 0, b = 0; geos.forEach(q => { const I = q.index.array; for (let i = 0; i < I.length; i++) ix[o + i] = I[i] + b; o += I.length; b += q.attributes.position.count; }); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g; };
export const mergedMesh = (surfs, mat) => { const m = new THREE.Mesh(merge(surfs.map(s => { const g = s.g; if (s.mesh.matrixAutoUpdate) { s.mesh.updateMatrix(); g.applyMatrix4(s.mesh.matrix); } return g; })), mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
