// core.js — renderer, materials, canvas textures, geometry helpers, instancing kit, signage
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const PI = Math.PI;
export const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

// ---------- renderer / scene ----------
export const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.5;
document.body.appendChild(renderer.domElement);

export const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xcfd8e0, 300, 1100);

export function setShadows(on) {
  renderer.shadowMap.enabled = on;
  scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
}

// ---------- canvas textures ----------
export function ctex(w, h, draw, rep = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep);
  t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export function noise(g, w, h, base, amp, n = 9000, sz = 2) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    const v = (rnd() - .5) * amp, c = v > 0 ? 255 : 0;
    g.fillStyle = `rgba(${c},${c},${c},${Math.abs(v)})`;
    g.fillRect(rnd() * w, rnd() * h, sz, sz);
  }
}
const texPaving = ctex(512, 512, (g, w, h) => {
  noise(g, w, h, '#a39a8f', .12, 20000);
  g.strokeStyle = 'rgba(70,64,56,.35)'; g.lineWidth = 2;
  for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); }
  for (let j = 0; j < 8; j++) for (let i = 0; i <= 4; i++) { const x = i * 128 + (j % 2) * 64; g.beginPath(); g.moveTo(x, j * 64); g.lineTo(x, j * 64 + 64); g.stroke(); }
  for (let i = 0; i < 20; i++) { g.fillStyle = rnd() > .5 ? 'rgba(150,95,85,.13)' : `rgba(${150 + rnd() * 40 | 0},${140 + rnd() * 40 | 0},${125 + rnd() * 30 | 0},.13)`; g.fillRect(Math.floor(rnd() * 4) * 128 + (rnd() > .5 ? 64 : 0), Math.floor(rnd() * 8) * 64, 128, 64); }
}, [150, 150]);
const texGrass = ctex(256, 256, (g, w, h) => { noise(g, w, h, '#5d7a34', .25, 30000, 2); });
const texAsph = ctex(256, 256, (g, w, h) => noise(g, w, h, '#3c3d40', .18, 25000, 1.5));
export function laneTex(lanes) {
  return ctex(256, 512, (g, w, h) => {
    noise(g, w, h, '#37383b', .2, 30000, 1.5);
    g.fillStyle = 'rgba(240,240,235,.9)';
    g.fillRect(6, 0, 5, h); g.fillRect(w - 11, 0, 5, h);
    for (let i = 1; i < lanes; i++) { const x = 6 + (w - 12) * i / lanes - 2; for (let y = 0; y < h; y += 128) g.fillRect(x, y, 4, 64); }
    for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(20,20,20,.25)'; g.fillRect(30 + rnd() * (w - 60), 0, 18 + rnd() * 10, h); }
  });
}
export const facadeTex = (wall, glass, cols, night = false) => ctex(256, 256, (g, w, h) => {
  noise(g, w, h, night ? '#000' : wall, .08, 3000);
  for (let i = 0; i < cols; i++) {
    const x = 18 + i * (w / cols), ww = w / cols - 36;
    g.fillStyle = night ? (rnd() > .62 ? `rgb(255,${190 + rnd() * 40 | 0},${120 + rnd() * 50 | 0})` : '#000') : glass; g.fillRect(x, 70, ww, 140);
    if (!night) { g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x, 70, ww, 10); g.fillStyle = 'rgba(40,40,40,.6)'; g.fillRect(x + ww / 2 - 2, 70, 4, 140); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x - 4, 212, ww + 8, 8); }
  }
});
export const megaTex = (night) => ctex(512, 256, (g, w, h) => {
  noise(g, w, h, night ? '#000' : '#c79a86', .07, 6000);
  if (!night) { g.strokeStyle = 'rgba(90,50,40,.22)'; g.lineWidth = 1; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }
  const grd = g.createLinearGradient(0, 60, 0, 210); grd.addColorStop(0, '#2f5560'); grd.addColorStop(1, '#173039');
  g.fillStyle = night ? 'rgb(255,214,160)' : grd; g.fillRect(0, 60, w, 150);
  if (!night) { g.fillStyle = 'rgba(255,255,255,.12)'; for (let x = 0; x < w; x += 64) g.fillRect(x, 60, 3, 150); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(0, 60, w, 12); }
  g.fillStyle = night ? '#000' : '#d8b45a'; g.fillRect(0, 210, w, 9); g.fillRect(0, 52, w, 5);
});
export const tsumTex = (night) => ctex(256, 256, (g, w, h) => {
  noise(g, w, h, night ? '#000' : '#b67c69', .09, 9000);
  if (!night) { g.strokeStyle = 'rgba(70,35,25,.2)'; for (let y = 0; y < h; y += 21) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }
  for (let i = 0; i < 2; i++) {
    const x = 22 + i * 128, ww = 84;
    g.fillStyle = night ? (rnd() > .78 ? `rgb(255,${200 + rnd() * 40 | 0},${150 + rnd() * 50 | 0})` : '#000') : '#2a3236'; g.fillRect(x, 54, ww, 150);
    if (!night) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x - 6, 54, 6, 150); g.fillStyle = 'rgba(255,230,210,.25)'; g.fillRect(x + ww, 54, 5, 150); g.fillStyle = 'rgba(255,255,255,.12)'; for (let k = 1; k < 4; k++) g.fillRect(x + k * ww / 4, 54, 2, 150); }
  }
});
const texWood = ctex(512, 512, (g, w, h) => {
  g.fillStyle = '#7a5537'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 32) { g.fillStyle = `hsl(${24 + rnd() * 6},${38 + rnd() * 10}%,${26 + rnd() * 10}%)`; g.fillRect(0, y, w, 31); for (let k = 0; k < 40; k++) { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(rnd() * w, y + rnd() * 30, 40 + rnd() * 120, 1); } g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, y + 31, w, 1); }
}, [0.3, 0.3]);
const texDeck = ctex(512, 512, (g, w, h) => {
  for (let x = 0; x < w; x += 32) { g.fillStyle = `hsl(${28 + rnd() * 8},${30 + rnd() * 12}%,${40 + rnd() * 10}%)`; g.fillRect(x, 0, 30, h); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x + 30, 0, 2, h); }
}, [0.35, 0.35]);
const texStone = ctex(256, 256, (g, w, h) => noise(g, w, h, '#d8d2c6', .1, 6000), [0.2, 0.2]);
const texLouvre = ctex(64, 256, (g, w, h) => { for (let y = 0; y < h; y += 16) { const gr = g.createLinearGradient(0, y, 0, y + 16); gr.addColorStop(0, '#f2f4f6'); gr.addColorStop(.6, '#b9c0c7'); gr.addColorStop(1, '#6f7780'); g.fillStyle = gr; g.fillRect(0, y, w, 16); } });
const texMarbleFloor = ctex(512, 512, (g, w, h) => {
  noise(g, w, h, '#e9e5dc', .05, 4000);
  g.strokeStyle = 'rgba(110,102,92,.4)'; g.lineWidth = 2;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 128); g.lineTo(w, i * 128); g.stroke(); }
  for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(120,112,100,${.05 + rnd() * .1})`; g.lineWidth = 1 + rnd() * 2; g.beginPath(); g.moveTo(rnd() * w, 0); g.bezierCurveTo(rnd() * w, h * .3, rnd() * w, h * .7, rnd() * w, h); g.stroke(); }
}, [0.25, 0.25]);
const texKitchen = ctex(256, 256, (g, w, h) => {
  noise(g, w, h, '#9aa0a4', .08, 8000);
  g.strokeStyle = 'rgba(50,54,58,.5)'; g.lineWidth = 2;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); }
}, [0.3, 0.3]);

// board-formed concrete texture: vertical plank joints + tie holes
const texConc = ctex(512, 512, (g, w, h) => {
  g.fillStyle = '#a29a8c'; g.fillRect(0, 0, w, h);
  noise(g, w, h, '#948c7e', .07, 9000);
  g.strokeStyle = 'rgba(90,86,78,.22)'; g.lineWidth = 1.5;
  for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); }
  g.strokeStyle = 'rgba(90,86,78,.14)';
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, i * 128, 0); g.lineTo(w, i * 128); g.stroke(); }
  g.fillStyle = 'rgba(80,76,70,.22)';
  for (let yy = 96; yy < h; yy += 192) for (let xx = 96; xx < w; xx += 192) { g.beginPath(); g.arc(xx, yy, 2.5, 0, 7); g.fill(); }
}, [0.6, 0.6]);

// ---------- materials ----------
export const M = {
  paving: new THREE.MeshStandardMaterial({ map: texPaving, roughness: .92 }),
  grass: new THREE.MeshStandardMaterial({ map: texGrass, roughness: 1, color: 0xdfe8d0 }),
  asph: new THREE.MeshStandardMaterial({ map: texAsph, roughness: .95 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x8fa3a8, roughness: 0.06, transparent: true, opacity: 0.22, envMapIntensity: 0.85, side: THREE.DoubleSide, depthWrite: false, ior: 1.5 }),
  rail: new THREE.MeshPhysicalMaterial({ color: 0x9db8c2, roughness: .06, transparent: true, opacity: .18, envMapIntensity: .7, side: THREE.DoubleSide, depthWrite: false }),
  steel: new THREE.MeshStandardMaterial({ color: 0x24262a, metalness: .85, roughness: .35 }),
  alu: new THREE.MeshStandardMaterial({ color: 0xd9dee3, metalness: .9, roughness: .22, side: THREE.DoubleSide }),
  louvre: new THREE.MeshStandardMaterial({ map: texLouvre, metalness: .75, roughness: .3, side: THREE.DoubleSide }),
  brass: new THREE.MeshStandardMaterial({ color: 0xb08a4f, metalness: 1, roughness: .28 }),
  bronze: new THREE.MeshStandardMaterial({ color: 0xa87f4e, metalness: .92, roughness: .3, side: THREE.DoubleSide }),
  conc: new THREE.MeshStandardMaterial({ map: texConc, roughness: .82, side: THREE.DoubleSide }),
  concDark: new THREE.MeshStandardMaterial({ map: texConc, color: 0x9d968a, roughness: .85, side: THREE.DoubleSide }),
  red: new THREE.MeshPhysicalMaterial({ color: 0xc8141c, metalness: .2, roughness: .15, clearcoat: 1, emissive: 0xff1010, emissiveIntensity: 0 }),
  white: new THREE.MeshStandardMaterial({ color: 0xf1eee8, roughness: .6 }),
  stone: new THREE.MeshStandardMaterial({ map: texStone, roughness: .7, side: THREE.DoubleSide }),
  fascia: new THREE.MeshStandardMaterial({ color: 0x2b2420, metalness: .5, roughness: .4, side: THREE.DoubleSide }),
  wood: new THREE.MeshStandardMaterial({ map: texWood, roughness: .55 }),
  deck: new THREE.MeshStandardMaterial({ map: texDeck, roughness: .8 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: .6 }),
  marble: new THREE.MeshStandardMaterial({ color: 0xf3f0ea, roughness: .25 }),
  marbleFloor: new THREE.MeshStandardMaterial({ map: texMarbleFloor, roughness: .3 }),
  kitchenFloor: new THREE.MeshStandardMaterial({ map: texKitchen, roughness: .55, metalness: .1 }),
  fabric: new THREE.MeshStandardMaterial({ color: 0x6d4b36, roughness: .9 }),
  fabric2: new THREE.MeshStandardMaterial({ color: 0x3f4a3a, roughness: .9 }),
  canvas: new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: .9, side: THREE.DoubleSide }),
  plant: new THREE.MeshStandardMaterial({ color: 0x3f6b2e, roughness: .9 }),
  water: new THREE.MeshStandardMaterial({ color: 0x3e7ea0, metalness: .2, roughness: .05, envMapIntensity: 2 }),
  warm: new THREE.MeshStandardMaterial({ color: 0xffd39a, emissive: 0xffb15a, emissiveIntensity: 0, side: THREE.DoubleSide }),
  inox: new THREE.MeshStandardMaterial({ color: 0xc8ccd0, metalness: .85, roughness: .3 }),
  wallIn: new THREE.MeshStandardMaterial({ color: 0xe3ded2, roughness: .85 }),
  tileWall: new THREE.MeshStandardMaterial({ color: 0xb9c4c6, roughness: .4 }),
  marking: new THREE.MeshStandardMaterial({ color: 0xd9d9d2, roughness: .8 }),
  curbM: new THREE.MeshStandardMaterial({ color: 0x8e8a80, roughness: .9 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x3f7a33, roughness: .95 }),
  leaf2: new THREE.MeshStandardMaterial({ color: 0x5d9440, roughness: .95 }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x6b5138, roughness: .95 }),
  skin: new THREE.MeshStandardMaterial({ color: 0xcaa180, roughness: .8 }),
  soil: new THREE.MeshStandardMaterial({ color: 0x4a3d2c, roughness: 1 }),
};
export const nightMats = [M.warm];

// ---------- small helpers ----------
export function box(parent, w, h, d, mat, x, y, z, ry = 0, cast = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.rotation.y = ry;
  m.castShadow = cast; m.receiveShadow = true;
  parent.add(m); return m;
}
export function cyl(parent, rt, rb, h, mat, x, y, z, seg = 12, cast = true) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true;
  parent.add(m); return m;
}
export function cylBetween(parent, p0, p1, r, mat, seg = 8) {
  const d = new THREE.Vector3().subVectors(p1, p0), l = d.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, seg), mat);
  m.scale.y = l;
  m.position.copy(p0).addScaledVector(d, .5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  m.castShadow = true; parent.add(m);
  return m;
}

// ---------- 2.5D shape helpers (world XZ polygons; z sign flipped for Shape space) ----------
export const W2S = (p) => new THREE.Vector2(p[0], -p[1]);
export function flatShape(parent, pts, y, mat, recv = true) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(W2S))); g.rotateX(-PI / 2);
  const uv = g.attributes.uv, pos = g.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 8, pos.getZ(i) / 8);
  const m = new THREE.Mesh(g, mat); m.position.y = y; m.receiveShadow = recv; parent.add(m); return m;
}
export function extrude(shape, depth, mats) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 24 });
  g.rotateX(-PI / 2);
  return new THREE.Mesh(g, mats);
}
export function shapeOf(pts) { return new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], -p[1]))); }
export function ringShape(o, i) { const s = shapeOf(o); s.holes.push(new THREE.Path(i.map(p => new THREE.Vector2(p[0], -p[1])))); return s; }
export const ellipse = (cx, cz, rx, rz, n = 48) => Array.from({ length: n }, (_, i) => [cx + rx * Math.cos(i / n * 2 * PI), cz + rz * Math.sin(i / n * 2 * PI)]);
// stadium / rounded-rectangle outline used by the restaurant (local coords)
export function stad(L_, W_, step) {
  const r = W_ / 2, a = L_ / 2 - r, pts = [];
  const per = 4 * a + 2 * PI * r, n = Math.max(8, Math.round(per / step));
  for (let i = 0; i < n; i++) {
    let s = i / n * per;
    if (s < 2 * a) pts.push([-a + s, -r]);
    else if ((s -= 2 * a) < PI * r) { const f = -PI / 2 + s / r; pts.push([a + r * Math.cos(f), r * Math.sin(f)]); }
    else if ((s -= PI * r) < 2 * a) pts.push([a - s, r]);
    else { s -= 2 * a; const f = PI / 2 + s / r; pts.push([-a + r * Math.cos(f), r * Math.sin(f)]); }
  } return pts;
}
// ribbon along world polyline with UVs (roads)
export function ribbon(parent, pts, width, mat, y, vScale = 12) {
  const pos = [], uv = [], idx = []; let len = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const nx = -dz * width / 2, nz = dx * width / 2;
    if (i) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    pos.push(pts[i][0] + nx, y, pts[i][1] + nz, pts[i][0] - nx, y, pts[i][1] - nz);
    uv.push(0, len / vScale, 1, len / vScale);
    if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; parent.add(m); return m;
}
export function offsetLine(pts, d) {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    return [p[0] - dz / l * d, p[1] + dx / l * d];
  });
}
export function inPoly(x, z, p) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { if (((p[i][1] > z) != (p[j][1] > z)) && (x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0])) c = !c; } return c; }
export function resample(pts, step) {
  const out = []; let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!l) continue;
    let t = acc; while (t < l) { out.push([a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l, Math.atan2(b[1] - a[1], b[0] - a[0])]); t += step; } acc = t - l;
  } return out;
}
// vertical strip wall along 3D points (glass facades, railings)
export function strip(pts, h, mat, closed = false) {
  const P = closed ? [...pts, pts[0]] : pts; const pos = [], idx = [], uv = []; let L = 0;
  P.forEach((p, i) => { if (i) L += Math.hypot(p.x - P[i - 1].x, p.z - P[i - 1].z); pos.push(p.x, p.y, p.z, p.x, p.y + h, p.z); uv.push(L / 3, 0, L / 3, h / 3); if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); } });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}
// horizontal strip at fixed height (planar band between two 2D point rows) — for band markings in local space
export function flatBand(parent, pts2, w, y, mat) {
  const pos = [], idx = [], uv = [];
  for (let i = 0; i < pts2.length; i++) {
    const a = pts2[Math.max(0, i - 1)], b = pts2[Math.min(pts2.length - 1, i + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    pos.push(pts2[i][0] - dz * w / 2, y, pts2[i][1] + dx * w / 2, pts2[i][0] + dz * w / 2, y, pts2[i][1] - dx * w / 2);
    uv.push(0, i, 1, i);
    if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; parent.add(m); return m;
}

// ---------- instancing kit ----------
export class Kit {
  constructor(g) { this.parts = {}; this.g = g; }
  def(name, geo, mat, cast = true) { this.parts[name] = { geo, mat, m: new Map(), cast }; }
  add(name, mt, g = this.g) { const m = this.parts[name].m; if (!m.has(g)) m.set(g, []); m.get(g).push(mt); }
  put(name, x, y, z, ry = 0, s = 1, frame = null) {
    const o = new THREE.Object3D(); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); o.updateMatrix();
    let mt = o.matrix;
    if (frame) { frame.updateMatrixWorld(true); mt = frame.matrixWorld.clone().multiply(mt); }
    this.add(name, mt);
  }
  build() {
    for (const k in this.parts) {
      const p = this.parts[k]; p.meshes = [];
      for (const [g, arr] of p.m) {
        if (!arr.length) continue;
        const im = new THREE.InstancedMesh(p.geo, p.mat, arr.length);
        arr.forEach((m, i) => im.setMatrixAt(i, m));
        im.castShadow = p.cast; im.receiveShadow = true;
        g.add(im); p.meshes.push(im); p.mesh = im;
      }
      p.m = new Map();
    }
  }
}

// ---------- signage / labels ----------
export function label(parent, text, x, y, z, size = 1, color = '#fff', bg = 'rgba(15,17,20,.72)') {
  const c = document.createElement('canvas'); const g = c.getContext('2d');
  g.font = '600 44px "Segoe UI", sans-serif'; const w = g.measureText(text).width + 50; c.width = w; c.height = 76;
  g.fillStyle = bg; g.beginPath(); g.roundRect ? g.roundRect(0, 0, w, 76, 38) : g.rect(0, 0, w, 76); g.fill();
  g.font = '600 44px "Segoe UI", sans-serif'; g.fillStyle = color; g.textBaseline = 'middle'; g.fillText(text, 25, 40);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  sp.scale.set(w / 76 * 3 * size, 3 * size, 1); sp.position.set(x, y, z); sp.renderOrder = 10; parent.add(sp);
  return sp;
}
export function textTex(lines, w = 2048, h = 256) {
  const t = ctex(w, h, (g) => {
    g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const l of lines) { g.font = l.f; g.fillStyle = l.c; if (l.s) { g.shadowColor = l.s; g.shadowBlur = 18; } g.fillText(l.t, l.x ?? w / 2, l.y); g.shadowBlur = 0; }
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
export function signMat(tex, emissive = 0xffffff) {
  const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, emissive, emissiveMap: tex, emissiveIntensity: .25, metalness: .2, roughness: .4, side: THREE.DoubleSide, depthWrite: false });
  nightMats.push(m); m.userData.sign = true;
  return m;
}

// ---------- doors & interior walls ----------
// realistic double/single leaf door: frame, hinges, pull handles, kick plates, threshold
export function makeDoor(parent, x, y, z, ry, width = 1.8, height = 2.3, leafs = 2, frameMat = M.steel, leafMat = M.glass) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  const fw = .08;
  // perimeter frame: header + jambs + slim threshold
  box(g, width + fw * 2, fw, fw * 1.6, frameMat, 0, height + fw / 2, 0);
  box(g, fw, height, fw * 1.6, frameMat, -(width / 2 + fw / 2), height / 2, 0);
  box(g, fw, height, fw * 1.6, frameMat, width / 2 + fw / 2, height / 2, 0);
  box(g, width + fw * 2, .03, fw * 2, M.inox, 0, .015, 0, 0, false);
  const lw = width / leafs;
  for (let i = 0; i < leafs; i++) {
    const cx = -width / 2 + lw * (i + .5);
    const leaf = new THREE.Group(); leaf.position.set(cx, 0, 0); g.add(leaf);
    // full-height glass pane
    const gl = box(leaf, lw - .1, height - .18, .03, leafMat, 0, height / 2 - .02, 0, 0, false);
    gl.castShadow = false;
    // slim leaf rails: stiles + top rail + mid rail + bottom kick (250 mm, realistic)
    box(leaf, lw - .08, .09, .05, frameMat, 0, height - .1, 0);
    box(leaf, lw - .08, .07, .05, frameMat, 0, 1.02, 0);                       // mid rail at hand height
    box(leaf, lw - .08, .25, .05, frameMat, 0, .16, 0);                        // kick plate 250 mm
    box(leaf, .05, height - .14, .05, frameMat, -(lw - .05) / 2, height / 2, 0);
    box(leaf, .05, height - .14, .05, frameMat, (lw - .05) / 2, height / 2, 0);
    // long vertical pull handles both faces
    const hd = (i === 0 ? 1 : -1) * (lw / 2 - .16);
    for (const zz of [.05, -.05]) {
      box(leaf, .03, .8, .03, M.inox, hd, 1.05, zz);
      box(leaf, .03, .03, Math.abs(zz) + .04, M.inox, hd, 1.43, zz / 2);
      box(leaf, .03, .03, Math.abs(zz) + .04, M.inox, hd, .67, zz / 2);
    }
  }
  return g;
}
// plaster interior wall with cased doorway + solid leaf (hinges, lever handle)
export function wallWithDoor(parent, x, y, z, ry, len, h, doorOff, doorW = .95, thick = .12, mat = M.wallIn, doorH = 2.1) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  const a0 = -len / 2, a1 = len / 2, d0 = doorOff - doorW / 2, d1 = doorOff + doorW / 2;
  for (const [s0, s1] of [[a0, d0], [d1, a1]]) {
    if (s1 - s0 < .02) continue;
    box(g, s1 - s0, h, thick, mat, (s0 + s1) / 2, h / 2, 0);
  }
  box(g, doorW, h - doorH, thick, mat, doorOff, (h + doorH) / 2, 0);
  box(g, .07, doorH, thick + .05, M.wood, doorOff - doorW / 2 - .035, doorH / 2, 0);
  box(g, .07, doorH, thick + .05, M.wood, doorOff + doorW / 2 + .035, doorH / 2, 0);
  box(g, doorW + .14, .07, thick + .05, M.wood, doorOff, doorH + .035, 0);
  box(g, doorW - .06, doorH - .04, .05, M.wood, doorOff, doorH / 2, 0);
  for (const hy of [.4, doorH - .4]) box(g, .025, .1, thick / 2 + .04, M.inox, doorOff - doorW / 2 + .05, hy, 0);
  const hr = cyl(g, .018, .018, .15, M.inox, doorOff + doorW / 2 - .15, 1.02, thick / 2 + .06, 8);
  hr.rotation.x = PI / 2;
  return g;
}
export function wallPlain(parent, x, y, z, ry, len, h, thick = .12, mat = M.wallIn) {
  return box(parent, len, h, thick, mat, x, y + h / 2, z, ry);
}
