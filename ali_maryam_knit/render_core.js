import { THREE, V } from './knit.js';
const q = new URLSearchParams(location.search); export const W = innerWidth, H = innerHeight, SAMPLES = +(q.get('s') || 5);
export const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); renderer.setSize(W, H); renderer.setPixelRatio(1); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; document.body.appendChild(renderer.domElement);
export const camera = new THREE.PerspectiveCamera(30, W / H, .1, 400);
const opt = { type: THREE.HalfFloatType }; const rtS = new THREE.WebGLRenderTarget(W, H, opt), rtA = new THREE.WebGLRenderTarget(W, H, { ...opt, depthBuffer: false }), rtB = new THREE.WebGLRenderTarget(W, H, { ...opt, depthBuffer: false });
const qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), bm = new THREE.MeshBasicMaterial({ map: rtS.texture, transparent: true, toneMapped: false, depthTest: false, depthWrite: false });
const om = new THREE.ShaderMaterial({ uniforms: { a: { value: rtA.texture }, b: { value: rtB.texture }, c: { value: null }, uP: { value: -1 }, uC: { value: 0 }, uE: { value: 1 }, uV: { value: .32 }, uF: { value: 1 }, uT: { value: V(1, 1, 1) }, uS: { value: 0 }, uR: { value: new THREE.Vector2(W, H) }, uWarp: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `varying vec2 vUv; uniform sampler2D a,b,c; uniform float uP,uC,uE,uV,uF,uS; uniform vec3 uT; uniform vec2 uR;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+uS)*43758.5453);}
  vec3 tm(vec3 x){ x*=uE; return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
  void main(){ vec3 col=texture2D(a,vUv).rgb; vec3 yarn=vec3(-1.);
    if(uP>=0.){ // unravel: rows come off one by one, side to side, the new picture is already knitted underneath
      vec2 g=vec2(26.,26.*uR.y/uR.x*1.18); float row=floor((1.-vUv.y)*g.y); float dir=mod(row,2.); float x=dir<.5?vUv.x:1.-vUv.x; float t=(row+x)/g.y; float k=uP*1.0; float d=(k-t)*g.y;
      if(d>0.) col=texture2D(b,vUv).rgb; vec2 f=vec2(fract(vUv.x*g.x),fract((1.-vUv.y)*g.y)); float e=(1.-vUv.y)-k; float loop=abs(length((f-vec2(.5,.35))*vec2(1.,1.05))-.32);
      if(d<=0.&&d>-1.&&loop<.12){ float s=sqrt(1.-pow(loop/.12,2.)); yarn=vec3(.62,.07,.06)*(.35+.75*s)*(.8+.2*sin((f.x+f.y)*30.)); } }
    vec2 dd=(vUv-.5)*vec2(.8,1.); col*=1.-uV*smoothstep(.25,.75,length(dd)); if(yarn.x>=0.) col=yarn*1.3;
    col=tm(col*uT); col=pow(col,vec3(1./2.2)); col=mix(col,col*col*(3.-2.*col),.05); if(uC>0.) col=mix(col,texture2D(c,vUv).rgb,uC); col*=uF; col+=(h(vUv*913.)-.5)*.014; gl_FragColor=vec4(col,1.); }` });
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bm); quad.frustumCulled = false; qs.add(quad);
const hal = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
export function shoot(scene, cam, target = 'A') { const rt = target === 'A' ? rtA : rtB, pos = cam.p, tgt = cam.t, fwd = tgt.clone().sub(pos).normalize(), right = V().crossVectors(fwd, V(0, 1, 0)).normalize(), up = V().crossVectors(right, fwd), fd = cam.focus ? cam.focus.clone().sub(pos).dot(fwd) : tgt.distanceTo(pos), fp = pos.clone().addScaledVector(fwd, fd); camera.fov = cam.fov || 30; camera.updateProjectionMatrix(); const ap = cam.ap ?? .12; renderer.shadowMap.needsUpdate = true; scene.updateMatrixWorld(true);
  const key = scene.userData.key, kp = key && key.position.clone(); const N = cam.n || SAMPLES;
  for (let i = 0; i < N; i++) { const a = hal(i + 1, 2) * 6.2832 + (cam.rot || 0), r = Math.sqrt(hal(i + 1, 3)) * ap; camera.position.copy(pos).addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r); camera.up.set(0, 1, 0); if (cam.roll) camera.up.applyAxisAngle(fwd, cam.roll); camera.lookAt(fp); camera.setViewOffset(W, H, hal(i + 1, 5) - .5, hal(i + 1, 7) - .5, W, H);
    if (key && i % 2 === 0) { key.position.copy(kp).add(V(hal(i + 1, 3) - .5, hal(i + 1, 5) - .5, hal(i + 1, 2) - .5).multiplyScalar(key.userData.soft || 1.6)); key.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; }
    renderer.setRenderTarget(rtS); renderer.render(scene, camera); quad.material = bm; bm.opacity = 1 / (i + 1); renderer.autoClear = false; renderer.setRenderTarget(rt); renderer.render(qs, qc); renderer.autoClear = true; }
  if (key) key.position.copy(kp); camera.clearViewOffset(); }
export function present(o = {}) { quad.material = om; const u = om.uniforms; u.uP.value = o.wipe ?? -1; u.uE.value = o.exp ?? 1; u.uV.value = o.vig ?? .32; u.uF.value = o.fade ?? 1; u.uT.value.set(...(o.tint || [1, 1, 1])); u.uS.value = o.seed || 0; u.uC.value = o.mix || 0; if (o.tex) u.c.value = o.tex; renderer.setRenderTarget(null); renderer.render(qs, qc); }
