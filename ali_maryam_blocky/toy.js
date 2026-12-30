// Turns the built sets into a plastic "block world": studded floors, panelled walls, glossy toy materials
import * as THREE from 'three';

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
const studCache = {};
function studTex(col) { // one stud per tile, lit from top-left
  return studCache[col] ||= canvasTex(128, 128, (g, w, h) => {
    const c = new THREE.Color(col), hex = k => '#' + c.clone().multiplyScalar(k).getHexString();
    g.fillStyle = hex(1); g.fillRect(0, 0, w, h);
    g.strokeStyle = hex(0.82); g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3);
    g.fillStyle = 'rgba(0,0,0,0.22)'; g.beginPath(); g.arc(w / 2 + 6, h / 2 + 7, 34, 0, 7); g.fill();
    const r = g.createRadialGradient(w / 2 - 12, h / 2 - 12, 4, w / 2, h / 2, 36); r.addColorStop(0, hex(1.25)); r.addColorStop(0.7, hex(1.03)); r.addColorStop(1, hex(0.9));
    g.fillStyle = r; g.beginPath(); g.arc(w / 2, h / 2, 33, 0, 7); g.fill();
    g.strokeStyle = hex(0.78); g.lineWidth = 2; g.stroke();
  });
}
const studBump = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); g.fillStyle = '#5a5a5a'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h);
  const r = g.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, 35); r.addColorStop(0, '#ffffff'); r.addColorStop(0.85, '#e8e8e8'); r.addColorStop(1, '#808080');
  g.fillStyle = r; g.beginPath(); g.arc(w / 2, h / 2, 35, 0, 7); g.fill();
}, false);
const panelTex = canvasTex(256, 256, (g, w, h) => { // big plastic wall blocks with seams
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(0, h / 2 - 2, w, 4); g.fillRect(0, h - 4, w, 4); g.fillRect(w / 2 - 2, 0, 4, h / 2); g.fillRect(0, h / 2, 4, h / 2);
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, h / 2 + 2, w, 2); g.fillRect(0, 0, w, 2);
});

const done = new WeakSet();
function plasticFrom(m) {
  if (done.has(m)) return m;
  if (m.isMeshBasicMaterial || m.transmission > 0 || m.transparent) { done.add(m); return m; }
  const n = new THREE.MeshPhysicalMaterial({ color: m.color.clone(), map: m.map || null, roughness: Math.min(0.45, m.roughness ?? 0.5), metalness: Math.min(0.3, m.metalness || 0),
    clearcoat: 0.3, clearcoatRoughness: 0.35, side: m.side, emissive: m.emissive ? m.emissive.clone() : new THREE.Color(0), emissiveIntensity: m.emissiveIntensity ?? 1 });
  done.add(n); return n;
}
const swapped = new Map();
export function toyify(root, floorCol = '#c8ab88', wallTint = null) {
  root.traverse(o => {
    if (!o.isMesh || o.userData.noToy) return;
    const gp = o.geometry.parameters || {};
    const isPlane = o.geometry.type === 'PlaneGeometry';
    if (isPlane && Math.abs(o.rotation.x + Math.PI / 2) < 0.01 && gp.width >= 2.5 && o.position.y < 0.05) { // floor
      const col = floorCol;
      const t = studTex(col).clone(); t.needsUpdate = true; const b = studBump.clone(); b.needsUpdate = true;
      const rx = gp.width / 0.24, ry = gp.height / 0.24; t.repeat.set(rx, ry); b.repeat.set(rx, ry);
      o.material = new THREE.MeshPhysicalMaterial({ map: t, bumpMap: b, bumpScale: 1.2, roughness: 0.38, clearcoat: 0.4, clearcoatRoughness: 0.3 });
      return;
    }
    if (isPlane && Math.abs(o.rotation.x) < 0.01 && gp.width >= 2.5 && gp.height >= 2.5 && o.material.map && !o.material.isMeshBasicMaterial) { // walls (plaster)
      const t = panelTex.clone(); t.needsUpdate = true; t.repeat.set(gp.width / 1.2, gp.height / 1.2);
      o.material = new THREE.MeshPhysicalMaterial({ color: wallTint || o.material.color, map: t, roughness: 0.55, clearcoat: 0.15 });
      return;
    }
    const conv = m => { if (!swapped.has(m)) swapped.set(m, plasticFrom(m)); return swapped.get(m); };
    o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
  });
}
