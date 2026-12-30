import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Person, V } from './people.js';
import { buildSets, SHOTS, TIMELINE, END3D, setTimeline } from './shots.js';
import { drawOverlay } from './overlay.js';
const FPS = 24;

const W = innerWidth, H = innerHeight;
const SAMPLES = +(new URLSearchParams(location.search).get('s') || 16);
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setSize(W, H); renderer.setPixelRatio(1);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const pm = new THREE.PMREMGenerator(renderer);
scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(30, W / H, 0.02, 200);

const rtOpt = { type: THREE.HalfFloatType, depthBuffer: true };
const rtS = new THREE.WebGLRenderTarget(W, H, rtOpt), rtA = new THREE.WebGLRenderTarget(W, H, rtOpt);
const qScene = new THREE.Scene(), qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const blendMat = new THREE.MeshBasicMaterial({ map: rtS.texture, transparent: true, toneMapped: false, depthTest: false, depthWrite: false });
const outMat = new THREE.ShaderMaterial({
  uniforms: { map: { value: rtA.texture }, vig: { value: 0.35 }, grain: { value: 0.018 }, seed: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `uniform sampler2D map; uniform float vig, grain, seed; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))+seed)*43758.5453); }
    void main(){ vec4 c = texture2D(map, vUv); vec2 d = vUv-0.5; d.x*=0.75; float v = 1.0 - vig*smoothstep(0.25, 0.85, length(d)*1.3);
      c.rgb *= v; gl_FragColor = vec4(c.rgb, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb += (h(vUv*1000.)-0.5)*grain; }`,
  toneMapped: true,
});
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blendMat); qScene.add(quad);

const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

const ctx = { THREE, scene, camera, renderer, Person, V, W, H };
buildSets(ctx);

function shoot(cam) { // cam: {pos, target, focus?, fov, aperture, roll}
  const pos = cam.pos, target = cam.target, focus = cam.focus || target;
  camera.fov = cam.fov || 30; camera.updateProjectionMatrix();
  const fwd = target.clone().sub(pos).normalize();
  const right = new THREE.Vector3().crossVectors(fwd, V(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(right, fwd);
  const fd = focus.clone().sub(pos).dot(fwd);
  const fpt = pos.clone().addScaledVector(fwd, fd);
  const ap = Math.min(0.022, cam.aperture ?? 0.012); const NS = cam.samples || (ap >= 0.013 ? SAMPLES + 2 : SAMPLES); const rot = (window.__rot || 0);
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  for (let i = 0; i < NS; i++) {
    const a = halton(i + 1, 2) * Math.PI * 2 + rot, r = Math.sqrt(halton(i + 1, 3)) * ap;
    camera.position.copy(pos).addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r);
    camera.up.set(0, 1, 0); if (cam.roll) camera.up.applyAxisAngle(fwd, cam.roll);
    camera.lookAt(fpt);
    camera.setViewOffset(W, H, halton(i + 1, 5) - 0.5, halton(i + 1, 7) - 0.5, W, H);
    renderer.setRenderTarget(rtS); renderer.render(scene, camera);
    blendMat.opacity = 1 / (i + 1); quad.material = blendMat;
    renderer.setRenderTarget(rtA); renderer.autoClear = false; renderer.render(qScene, qCam); renderer.autoClear = true;
  }
  camera.clearViewOffset(); camera.position.copy(pos); camera.up.set(0, 1, 0); if (cam.roll) camera.up.applyAxisAngle(fwd, cam.roll); camera.lookAt(fpt); camera.updateMatrixWorld(true);
  quad.material = outMat; outMat.uniforms.vig.value = cam.vig ?? 0.35; outMat.uniforms.seed.value = Math.random() * 10;
  renderer.setRenderTarget(null); renderer.render(qScene, qCam);
}

const ov = document.createElement('canvas'); ov.width = W; ov.height = H; ov.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none';
document.body.appendChild(ov); const octx = ov.getContext('2d');
function renderAt(id, t, G) {
  window.__rot = ((Math.sin(G * 24 * 12.9898) * 43758.5453) % 1 + 1) % 1 * Math.PI * 2;
  const cam = SHOTS[id](t, G);
  scene.updateMatrixWorld(true);
  if (cam.after) cam.after();
  renderer.toneMappingExposure = cam.exposure ?? 1.0;
  shoot(cam);
  drawOverlay(octx, { G, id, t, camera, W, H });
}
window.renderShot = (id, t = 1) => { const s = TIMELINE.find(x => x[0] === id); renderAt(id, t, s ? s[1] + t : t); };
window.renderTime = G => { const s = TIMELINE.find(x => G >= x[1] && G < x[2]) || TIMELINE[TIMELINE.length - 1]; renderAt(s[0], G - s[1], G); return s[0]; };
window.renderFrame = f => window.renderTime((f + 0.5) / FPS);
window.TOTAL_FRAMES = Math.ceil(END3D * FPS);
window.FPS = FPS;
(async () => {
  setTimeline(await (await fetch('timeline.json')).json());
  await Promise.all(['700 40px Cairo', '400 40px Cairo'].map(f => document.fonts.load(f, 'بداية 2025')));
  window.ready = true;
})();
