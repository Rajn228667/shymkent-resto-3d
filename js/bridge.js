// bridge.js — enclosed glass pedestrian bridge over Tauke Khan Avenue to MEGA Planet
// Concept proposal: piers ONLY on the median + north sidewalk (never in traffic lanes).
import * as THREE from 'three';
import { scene, M, PI, Kit, box, cyl, textTex, signMat } from './core.js';
import { F2W, T_ANGLE, RESTO, BRIDGE } from './geo.js';

export function buildBridge(signW) {
  const GB = new THREE.Group(); scene.add(GB);
  // axis: frame line t = BRIDGE.t, from restaurant 2F edge (nFrom) to MEGA tower (nTo)
  const [ax, az] = F2W(BRIDGE.t, BRIDGE.nFrom);
  const [bx, bz] = F2W(BRIDGE.t, BRIDGE.nTo);
  const len = Math.hypot(bx - ax, bz - az);
  // bridge group: origin at restaurant end, local +x towards MEGA
  const ry = Math.atan2(-(bz - az), bx - ax);
  const B = new THREE.Group();
  B.position.set(ax, 0, az); B.rotation.y = ry;
  GB.add(B); B.updateMatrixWorld(true);
  const H1 = RESTO.H1, BW = BRIDGE.width;
  const deckY = H1;             // walking surface level with floor-2 deck
  const kit = new Kit(GB);

  // steel truss structure under deck (depth 1.3 -> soffit ~5.5 m over the road: clearance 5.35 m)
  const truss = new THREE.Mesh(new THREE.BoxGeometry(len, .5, BW), M.alu);
  truss.position.set(len / 2, deckY - .45, 0); truss.castShadow = truss.receiveShadow = true; B.add(truss);
  for (const s of [-1, 1]) {
    const chord = new THREE.Mesh(new THREE.BoxGeometry(len, .16, .16), M.steel);
    chord.position.set(len / 2, deckY - 1.15, s * (BW / 2 - .1)); B.add(chord);
    const chord2 = chord.clone(); chord2.position.y = deckY - .25; B.add(chord2);
    // diagonal web members
    kit.def('web' + s, new THREE.CylinderGeometry(.05, .05, 1.15, 6), M.steel);
    for (let u = 1; u < len - 1; u += 1.6) {
      const o = new THREE.Object3D();
      o.position.set(u, deckY - .7, s * (BW / 2 - .1));
      o.rotation.z = (Math.floor(u / 1.6) % 2 ? .6 : -.6);
      o.updateMatrix();
      kit.add('web' + s, B.matrixWorld.clone().multiply(o.matrix));
    }
  }
  // walking floor: stone tiles
  const floor = new THREE.Mesh(new THREE.BoxGeometry(len, .06, BW - .4), M.stone);
  floor.position.set(len / 2, deckY + .01, 0); floor.receiveShadow = true; B.add(floor);
  // barrel-vault glass enclosure
  const gg = new THREE.CylinderGeometry(BW / 2, BW / 2, len, 32, 1, true, 0, PI);
  gg.rotateZ(PI / 2); gg.scale(1, 1.35, 1);
  const glass = new THREE.Mesh(gg, M.glass);
  glass.position.set(len / 2, deckY, 0); glass.castShadow = false; B.add(glass);
  // structural ribs
  const rib = new THREE.TorusGeometry(BW / 2, .07, 8, 32, PI); rib.scale(1, 1.35, 1);
  kit.def('rib', rib, M.alu);
  for (let u = 0; u <= len; u += 2.2) {
    const o = new THREE.Object3D(); o.position.set(u, deckY, 0); o.rotation.y = PI / 2; o.updateMatrix();
    kit.add('rib', B.matrixWorld.clone().multiply(o.matrix));
  }
  // longitudinal tubes
  for (const a of [.25, .6, .9]) {
    const ang = a * PI;
    for (const sz of [-1, 1]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, len, 6), M.alu);
      c.rotation.z = PI / 2;
      c.position.set(len / 2, deckY + Math.sin(ang) * BW / 2 * 1.35, sz * Math.cos(ang) * BW / 2);
      B.add(c);
    }
  }
  // light strips + signage
  for (const s of [-1, 1]) {
    const led = new THREE.Mesh(new THREE.BoxGeometry(len, .08, .02), M.warm);
    led.position.set(len / 2, deckY - .12, s * (BW / 2 + .01)); B.add(led);
    if (signW) {
      const bs = new THREE.Mesh(new THREE.PlaneGeometry(11, .7), signW);
      bs.position.set(len / 2 - 4, deckY - .5, s * (BW / 2 + .03));
      bs.rotation.y = s > 0 ? 0 : PI; B.add(bs);
    }
  }
  // interior handrails + bench niches
  for (const s of [-1, 1]) {
    const hr = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, len, 6), M.brass);
    hr.rotation.z = PI / 2; hr.position.set(len / 2, deckY + 1.0, s * (BW / 2 - .35)); B.add(hr);
  }

  // ---- support piers: median (n 52) + north sidewalk (n 66). NONE in traffic lanes ----
  const pierAt = (n) => {
    const u = ((n - BRIDGE.nFrom) / (BRIDGE.nTo - BRIDGE.nFrom)) * len;
    return u;
  };
  kit.def('pier', new THREE.CylinderGeometry(.4, .48, deckY - 1.3, 20).translate(0, (deckY - 1.3) / 2, 0), M.white);
  kit.def('pierCap', new THREE.BoxGeometry(1.2, .4, BW - .6).translate(0, deckY - 1.3 - .1, 0), M.white);
  for (const n of [52, 66]) {
    const u = pierAt(n);
    for (const s of [-1, 1]) {
      const o = new THREE.Object3D(); o.position.set(u, 0, s * 1.15); o.updateMatrix();
      kit.add('pier', B.matrixWorld.clone().multiply(o.matrix));
    }
    const oc = new THREE.Object3D(); oc.position.set(u, 0, 0); oc.updateMatrix();
    kit.add('pierCap', B.matrixWorld.clone().multiply(oc.matrix));
  }
  // protective barrier around median pier (traffic safety)
  {
    const u52 = pierAt(52);
    for (const s of [-1, 1]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(3.6, .5, .18), M.curbM);
      bar.position.set(u52, .35, s * 1.15); B.add(bar);
    }
  }

  // ---- arrival tower at MEGA: stairs + lift, glass shaft ----
  const tw = new THREE.Group(); tw.position.set(len + 3.2, 0, 0); B.add(tw);
  B.updateMatrixWorld(true);
  const towerH = deckY + 3.6;
  const tb = new THREE.Mesh(new THREE.BoxGeometry(6, towerH, 7), M.glass);
  tb.position.y = towerH / 2; tb.castShadow = false; tw.add(tb);
  const tr = new THREE.Mesh(new THREE.BoxGeometry(6.6, .5, 7.6), M.alu);
  tr.position.y = towerH; tr.castShadow = true; tw.add(tr);
  const lift = new THREE.Mesh(new THREE.BoxGeometry(2, towerH - .2, 2), M.steel);
  lift.position.set(1.4, (towerH - .2) / 2, 2); lift.castShadow = true; tw.add(lift);
  const tfl = new THREE.Mesh(new THREE.BoxGeometry(6, .4, 7), M.alu);
  tfl.position.y = deckY - .2; tw.add(tfl);
  kit.def('tst', new THREE.BoxGeometry(1.5, .12, .3), M.stone);
  for (let i = 0; i < 36; i++) {
    const o = new THREE.Object3D();
    o.position.set(-2 + (i < 18 ? 0 : 1.6), (i + 1) * deckY / 36, i < 18 ? 3 - i * .3 : -2.4 + (i - 18) * .3);
    o.rotation.y = PI / 2; o.updateMatrix();
    kit.add('tst', tw.matrixWorld.clone().multiply(o.matrix));
  }
  for (const z of [-3.5, 3.5]) for (const x of [-3, 3]) {
    const m2 = new THREE.Mesh(new THREE.BoxGeometry(.18, towerH, .18), M.alu);
    m2.position.set(x, towerH / 2, z); tw.add(m2);
  }
  // doors at tower base + at deck level
  kit.build();
  return { group: GB, B, len, deckY };
}
