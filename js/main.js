// main.js — lighting, cameras, post-processing, UI wiring, exploded view, render loop
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { renderer, scene, nightMats, PI, M } from './core.js';
import { F2W, RESTO } from './geo.js';
import { buildSite } from './site.js';
import { buildRestaurant } from './restaurant.js';
import { buildBridge } from './bridge.js';

const MOBILE = matchMedia('(pointer:coarse)').matches || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

// ---------- camera / controls ----------
const camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, 0.3, 4000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = PI * 0.495;
controls.minDistance = 1.2;
controls.maxDistance = 800;

function fitFov() {
  const a = innerWidth / innerHeight;
  camera.fov = a < 0.8 ? 66 : a < 1.2 ? 54 : 46;
  camera.aspect = a;
  camera.updateProjectionMatrix();
}
fitFov();

// ---------- sky / lights ----------
const sky = new Sky(); sky.scale.setScalar(6000); scene.add(sky);
const su = sky.material.uniforms;
su.turbidity.value = 6; su.rayleigh.value = 1.6; su.mieCoefficient.value = 0.004; su.mieDirectionalG.value = 0.8;
const sunV = new THREE.Vector3();
const hemi = new THREE.HemisphereLight(0xdde8ff, 0x6b604f, 0.55); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1dc, 3.0);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(2048);
Object.assign(sun.shadow.camera, { left: -120, right: 120, top: 120, bottom: -120, near: 1, far: 700 });
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
const pmrem = new THREE.PMREMGenerator(renderer);
let envRT;
function updateEnv() {
  const s2 = new THREE.Scene(); const sk = new Sky(); sk.scale.setScalar(1000);
  for (const k in su) sk.material.uniforms[k].value = su[k].value; s2.add(sk);
  if (envRT) envRT.dispose();
  envRT = pmrem.fromScene(s2, 0, 0.1, 2000);
  scene.environment = envRT.texture;
}

// ---------- build the world ----------
const site = buildSite();
const resto = buildRestaurant();
const bridge = buildBridge(resto.signW);
resto.kit.build();
{
  const c = new THREE.Color(); const pal = [0x2b2f3a, 0x8c2f2f, 0xe8e2d4, 0x3d5a80, 0x5b4a3a, 0x1f1f1f, 0xb8a07a];
  if (resto.kit.parts.person?.meshes) for (const im of resto.kit.parts.person.meshes) for (let i = 0; i < im.count; i++) { c.set(pal[(i * 3 + im.count) % pal.length]); im.setColorAt(i, c); }
}

// interior point lights (night)
const interior = [];
for (const p of resto.interiorLights) {
  const pl = new THREE.PointLight(0xffb36b, 0, p.i, 2);
  pl.position.set(p.x, p.y, p.z);
  resto.R.add(pl);
  interior.push(pl);
}
// bridge interior light
{
  const pl = new THREE.PointLight(0xcfe4ff, 0, 30, 2);
  pl.position.set(bridge.len / 2, bridge.deckY + 2, 0);
  bridge.B.add(pl);
  interior.push(pl);
}

// ---------- post-processing ----------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
let gtao = null;
if (!MOBILE) {
  gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
  gtao.output = GTAOPass.OUTPUT.Default;
  gtao.blendIntensity = .6;
  composer.addPass(gtao);
}
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.22, 0.5, 0.92);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// ---------- time of day ----------
const [rcx, rcz] = F2W(RESTO.t, RESTO.n);
let curT = 'day';
function setTime(t) {
  curT = t;
  const cfg = {
    day: { el: 34, az: 215, ex: .5, sunI: 3.0, hemi: .55, night: 0, fog: 0xcfd8e0, bloom: .18 },
    dusk: { el: 4, az: 255, ex: .52, sunI: 2.0, hemi: .62, night: .6, fog: 0xd8a47c, bloom: .5 },
    night: { el: -8, az: 280, ex: .62, sunI: .05, hemi: .08, night: 1, fog: 0x0e1420, bloom: .62 },
  }[t];
  const phi = THREE.MathUtils.degToRad(90 - Math.max(cfg.el, -2)), th = THREE.MathUtils.degToRad(cfg.az);
  sunV.setFromSphericalCoords(1, phi, th);
  su.sunPosition.value.copy(sunV);
  sun.position.set(rcx + sunV.x * 300, Math.max(sunV.y, .05) * 300, rcz + sunV.z * 300 - 20);
  sun.target.position.set(rcx, 0, rcz - 20);
  sun.intensity = cfg.sunI;
  sun.color.set(t === 'dusk' ? 0xffb27a : t === 'night' ? 0x8aa4ff : 0xfff1dc);
  hemi.intensity = cfg.hemi;
  renderer.toneMappingExposure = cfg.ex;
  scene.fog.color.set(cfg.fog);
  bloom.strength = cfg.bloom;
  for (const m of nightMats) {
    if (m.userData.sign) m.emissiveIntensity = .45 + cfg.night * 1.3;
    else m.emissiveIntensity = .28 + cfg.night * (m === M.red ? .95 : 1.0);
  }
  for (const pl of interior) pl.intensity = 24 + cfg.night * 66;
  scene.background = null;
  updateEnv();
}

// ---------- camera presets (frame coords: dt/dn relative to restaurant centre) ----------
function fw(t, n, h) { const [x, z] = F2W(t, n); return new THREE.Vector3(x, h, z); }
const RC = { t: RESTO.t, n: RESTO.n };
const CAMS = {
  overview: { p: fw(RC.t - 42, RC.n + 46, 34), t: fw(RC.t + 6, RC.n - 2, 7) },
  street: { p: fw(RC.t - 14, RC.n + 38, 2.4), t: fw(RC.t + 2, RC.n, 9) },
  entrance: { p: fw(RC.t - 13, RC.n + 16, 2.0), t: fw(RC.t - 8, RC.n + 6, 2.5) },
  bridge: { p: fw(RC.t + 22, RC.n + 24, 12), t: fw(31, 55, 7) },
  tsum: { p: fw(RC.t + 6, RC.n - 68, 42), t: fw(RC.t, RC.n - 8, 4) },
  mega: { p: fw(RC.t + 2, RC.n + 56, 16), t: fw(RC.t, RC.n, 7) },
  f1in: { p: fw(RC.t + 8, RC.n + 2, 2.1), t: fw(RC.t - 6, RC.n - 1, 1.6) },
  f2: { p: fw(RC.t - 16, RC.n + 3, RESTO.H1 + 1.8), t: fw(RC.t + 10, RC.n, RESTO.H1 + 1) },
  f3: { p: fw(RC.t + 1, RC.n - 4, RESTO.H2 + 1.8), t: fw(RC.t + 12, RC.n + 2, RESTO.H2 + .8) },
  top: { p: fw(RC.t + .5, RC.n + .5, 150), t: fw(RC.t, RC.n, 0) },
  exploded: { p: fw(RC.t - 26, RC.n - 30, 26), t: fw(RC.t + 2, RC.n, 10) },
};
function jump(name) {
  const c = CAMS[name]; if (!c) return;
  camera.position.copy(c.p);
  controls.target.copy(c.t);
  controls.update();
  // floor-visibility side effects
  if (name === 'f1in') applyFloors({ 1: true, 2: false, 3: false, roof: false, bridge: false });
  else if (name === 'f2') applyFloors({ 1: true, 2: true, 3: false, roof: true, bridge: false });
  else if (name === 'f3') applyFloors({ 1: true, 2: true, 3: true, roof: true, bridge: false });
  else if (name !== 'exploded') applyFloors({ 1: true, 2: true, 3: true, roof: true, bridge: true });
  if (name === 'exploded') setExplode(true); else if (!explodeBtn.classList.contains('on')) setExplode(false);
  syncFloorButtons();
}

// ---------- floor visibility + exploded view ----------
const vis = { 1: true, 2: true, 3: true, roof: true, bridge: true };
function applyFloors(v) {
  Object.assign(vis, v);
  resto.G1.visible = !!vis[1];
  resto.G2.visible = !!vis[2];
  resto.G3.visible = !!vis[3];
  resto.ROOF.visible = !!vis.roof;
  bridge.group.visible = !!vis.bridge;
}
let explodeOn = false, exT = 0;
function setExplode(on) {
  explodeOn = on;
  explodeBtn.classList.toggle('on', on);
  if (on) applyFloors({ 1: true, 2: true, 3: true, roof: true });
}
function syncFloorButtons() {
  document.querySelectorAll('[data-floor]').forEach(b => b.classList.toggle('on', !!vis[b.dataset.floor]));
}

// ---------- UI ----------
const ui = document.getElementById('ui');
const head = document.getElementById('head');
const explodeBtn = document.getElementById('explodeT');
head.addEventListener('click', (e) => { if (e.target.closest('#tog') || e.target.closest('h1') || e.target === head) ui.classList.toggle('collapsed'); });
if (MOBILE) ui.classList.add('collapsed');
document.querySelectorAll('[data-cam]').forEach(b => b.addEventListener('click', () => {
  jump(b.dataset.cam);
  document.querySelectorAll('[data-cam]').forEach(x => x.classList.toggle('on', x === b));
  if (MOBILE) ui.classList.add('collapsed');
}));
document.querySelectorAll('[data-floor]').forEach(b => b.addEventListener('click', () => {
  const k = b.dataset.floor;
  applyFloors({ [k]: !vis[k] });
  syncFloorButtons();
}));
explodeBtn.addEventListener('click', () => setExplode(!explodeOn));
document.querySelectorAll('[data-time]').forEach(b => b.addEventListener('click', () => {
  setTime(b.dataset.time);
  document.querySelectorAll('[data-time]').forEach(x => x.classList.toggle('on', x === b));
}));
let trafficOn = true, rotateOn = false;
const trafficBtn = document.getElementById('traffic');
trafficBtn.addEventListener('click', () => { trafficOn = !trafficOn; trafficBtn.classList.toggle('on', trafficOn); });
const rotateBtn = document.getElementById('rotate');
rotateBtn.classList.remove('on');
rotateBtn.addEventListener('click', () => { rotateOn = !rotateOn; rotateBtn.classList.toggle('on', rotateOn); });
document.getElementById('camreset').addEventListener('click', () => jump('overview'));

// ---------- resize ----------
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  fitFov();
});

// ---------- loop ----------
const clock = new THREE.Clock();
let frames = 0;
const t0boot = performance.now();
function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), .05);
  const t = clock.elapsedTime;
  if (trafficOn) site.updCars(dt);
  // fountain jets animation
  if (site.jets) for (let i = 0; i < site.jets.length; i++) {
    const j = site.jets[i];
    j.scale.y = 1 + Math.sin(t * 2.2 + i * 1.7) * .18;
    j.material.opacity = .45 + Math.sin(t * 3 + i) * .1;
  }
  // exploded-view animation
  const target = explodeOn ? 1 : 0;
  exT += (target - exT) * Math.min(1, dt * 3.2);
  if (exT > .001 || explodeOn) {
    resto.G2.position.y = exT * 4.5;
    resto.G3.position.y = exT * 9;
    resto.ROOF.position.y = exT * 13.5;
  }
  if (rotateOn) {
    const ang = t * .1;
    const r = 70;
    camera.position.x = rcx + Math.cos(ang) * r;
    camera.position.z = rcz + Math.sin(ang) * r;
    camera.position.y = 26;
    controls.target.set(rcx, 8, rcz);
  }
  controls.update();
  composer.render();
  // adaptive quality: if the device can not hold ~50 fps, shed cost once (no user-visible pop-in afterwards)
  if (!window.__aqDone && frames > 90) {
    window.__aqDone = true;
    const fps = frames / ((performance.now() - t0boot) / 1000);
    if (fps < 50) {
      if (typeof gtao !== 'undefined' && gtao) gtao.enabled = false;
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.0));
      composer.setSize(innerWidth, innerHeight);
      bloom.strength *= .7;
      if (fps < 32) renderer.shadowMap.autoUpdate = false;
    }
  }
  if (++frames === 8) {
    const l = document.getElementById('load');
    l.style.opacity = 0;
    setTimeout(() => l.remove(), 700);
  }
}
// ---------- boot (URL params for testing: ?cam=bridge&t=night) ----------
const qp = new URLSearchParams(location.search);
setTime(qp.get('t') || 'day');
jump(qp.get('cam') || 'overview');
if (qp.get('ex') === '1' || qp.get('cam') === 'explode') { jump('exploded'); setExplode(true); }
updateEnv();
tick();
window.__ready = false;
window.__scene = scene;
window.__setCam = (px, py, pz, tx, ty, tz) => {
  camera.position.set(px, py, pz);
  controls.target.set(tx, ty, tz);
  controls.update();
};
window.__fw = (t, n, h) => { const [x, z] = F2W(t, n); return [x, h, z]; };
setTimeout(() => { window.__ready = true; }, 1200);
