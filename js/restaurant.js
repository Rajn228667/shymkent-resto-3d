// restaurant.js — three-storey restaurant: structure, full interior program, facade systems,
// entrance vestibules, TSUM entrance pair + covered gallery, signage
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  scene, M, nightMats, rnd, PI, Kit, extrude, shapeOf, ringShape, ellipse, stad, strip,
  box, cyl, textTex, signMat, makeDoor, wallWithDoor, wallPlain,
} from './core.js';
import { F2W, T_ANGLE, RESTO, GALLERY } from './geo.js';

const NAME = 'TAUKE TERRACE';
const { L, W, H0, H1, H2 } = { L: RESTO.L, W: RESTO.W, H0: RESTO.H0, H1: RESTO.H1, H2: RESTO.H2 };
const r0 = W / 2, A = L / 2 - r0;   // stadium straight half-length 13, radius 7
const T3 = { cx: 10, rx: 8.2, rz: 6.6 };
const SPX = T3.cx - T3.rx - 1.4;    // spiral stair x (2->3)

// stairwell opening (floor1 -> floor2), west cap
export const STW = { x0: -18.4, x1: -12.9, z0: -3.1, z1: -0.5 };

export function buildRestaurant() {
  const [cx, cz] = F2W(RESTO.t, RESTO.n);
  const R = new THREE.Group();
  R.position.set(cx, 0, cz); R.rotation.y = T_ANGLE;
  scene.add(R);
  const G1 = new THREE.Group(), G2 = new THREE.Group(), G3 = new THREE.Group(), ROOF = new THREE.Group();
  R.add(G1, G2, G3, ROOF);
  const kit = new Kit(null);
  const out = { R, G1, G2, G3, ROOF, kit };

  // ---------- shared instanced furniture ----------
  const chairGeo = mergeGeometries([
    new THREE.BoxGeometry(.46, .06, .46).translate(0, .46, 0),
    new THREE.BoxGeometry(.46, .42, .05).translate(0, .7, .21),
    ...[[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]].map(([x, z]) => new THREE.CylinderGeometry(.018, .018, .46, 6).translate(x, .23, z)),
  ]);
  kit.def('chair', chairGeo, M.fabric); kit.def('chair2', chairGeo, M.fabric2);
  kit.def('ttop', new THREE.CylinderGeometry(.45, .45, .04, 28).translate(0, .75, 0), M.marble);
  kit.def('tbase', mergeGeometries([new THREE.CylinderGeometry(.04, .04, .73, 8).translate(0, .37, 0), new THREE.CylinderGeometry(.25, .28, .03, 20).translate(0, .015, 0)]), M.steel);
  kit.def('sqtop', new THREE.BoxGeometry(1.4, .05, .8).translate(0, .75, 0), M.wood);
  kit.def('planter', new THREE.BoxGeometry(1.2, .55, .5).translate(0, .27, 0), M.fascia);
  kit.def('pl2', new THREE.BoxGeometry(1.7, .62, .62).translate(0, .31, 0), M.wood);
  const shrub = new THREE.IcosahedronGeometry(.42, 1); shrub.scale(1.3, .8, .7); shrub.translate(0, .75, 0);
  kit.def('shrub', shrub, M.plant);
  kit.def('pend', new THREE.SphereGeometry(.16, 12, 8), M.warm, false);
  kit.def('bulb', new THREE.SphereGeometry(.06, 6, 4), M.warm, false);
  kit.def('post', new THREE.BoxGeometry(.06, 1.1, .06).translate(0, .55, 0), M.steel);
  kit.def('hand', new THREE.CylinderGeometry(.03, .03, 1, 6).rotateZ(PI / 2), M.brass);
  kit.def('stool', mergeGeometries([
    new THREE.CylinderGeometry(.19, .19, .05, 14).translate(0, .62, 0),
    new THREE.CylinderGeometry(.03, .03, .6, 8).translate(0, .31, 0),
    new THREE.CylinderGeometry(.16, .18, .03, 12).translate(0, .015, 0),
  ]), M.fabric);
  function table4(x, y, z, ry, ch = 'chair') {
    kit.put('ttop', x, y, z); kit.put('tbase', x, y, z);
    for (let k = 0; k < 4; k++) { const a = ry + k * PI / 2; kit.put(ch, x + Math.sin(a) * .72, y, z + Math.cos(a) * .72, a); }
  }
  function table2(x, y, z, ry) {
    kit.put('sqtop', x, y, z, ry);
    kit.put('tbase', x - .45 * Math.cos(ry), y, z + .45 * Math.sin(ry));
    kit.put('tbase', x + .45 * Math.cos(ry), y, z - .45 * Math.sin(ry));
    for (const s of [-1, 1]) for (const o of [-.35, .35]) kit.put('chair2', x + o * Math.cos(ry) + s * .62 * Math.sin(ry), y, z - o * Math.sin(ry) + s * .62 * Math.cos(ry), ry + (s > 0 ? 0 : PI));
  }
  const railPts = (pts, y, keep) => {
    const runs = []; let cur = [];
    pts.forEach(p => { if (keep(p)) cur.push(new THREE.Vector3(p[0], y, p[1])); else { if (cur.length > 1) runs.push(cur); cur = []; } });
    if (cur.length > 1) runs.push(cur);
    return runs;
  };
  function railing(group, runs, h = 1.1) {
    for (const run of runs) {
      const gl = strip(run, h - .08, M.rail); gl.castShadow = false; group.add(gl);
      for (let i = 0; i < run.length; i++) {
        const p = run[i]; kit.put('post', p.x, p.y, p.z);
        if (i) {
          const q = run[i - 1], o = new THREE.Object3D();
          o.position.set((p.x + q.x) / 2, p.y + h, (p.z + q.z) / 2);
          o.rotation.y = -Math.atan2(p.z - q.z, p.x - q.x);
          o.scale.set(Math.hypot(p.x - q.x, p.z - q.z), 1, 1); o.updateMatrix();
          kit.add('hand', o.matrix.clone());
        }
      }
    }
  }

  // ================= FLOOR 1 =================
  {
    kit.g = G1;
    const plinth = extrude(shapeOf(stad(L + 3, W + 3, .5)), H0, M.stone);
    plinth.receiveShadow = true; plinth.castShadow = true; G1.add(plinth);
    const fl = extrude(shapeOf(stad(L - .2, W - .2, .5)), 0.02, M.wood);
    fl.position.y = H0; fl.receiveShadow = true; G1.add(fl);
    // porcelain tile in kitchen/service band, marble at the entrance mat well
    const kf = box(G1, 32.5, .03, 7.3, M.kitchenFloor, 3.75, H0 + .015, 6.9, 0, false); kf.receiveShadow = true;
    box(G1, 4.6, .035, 3.4, M.marbleFloor, -8, H0 + .015, -9.2, 0, false);
    // perimeter structural glazing with real mullions
    const per = stad(L, W, 2.0), gh = H1 - H0 - .9;
    const gl1 = strip(per.map(p => new THREE.Vector3(p[0], H0, p[1])), gh, M.glass, true);
    gl1.castShadow = false; G1.add(gl1);
    kit.def('mull', new THREE.BoxGeometry(.09, gh, .16), M.steel);
    per.forEach((p, i) => {
      const q = per[(i + 1) % per.length], pr = per[(i - 1 + per.length) % per.length];
      // skip mullions at the two vestibule mouths
      kit.put('mull', p[0], H0 + gh / 2, p[1], -Math.atan2(q[1] - pr[1], q[0] - pr[0]));
    });
    G1.add(strip(per.map(p => new THREE.Vector3(p[0], 3.9, p[1])), .07, M.steel, true));
    // monolithic frame: rectangular concrete columns every ~4.4 m at the perimeter line,
    // glazing recessed inside them — exactly the system visible in the construction videos
    kit.def('pcol', new THREE.BoxGeometry(.45, gh + .9, .55), M.conc);
    per.forEach((p, i) => {
      const q = per[(i + 1) % per.length], pr = per[(i - 1 + per.length) % per.length];
      kit.put('pcol', p[0], H0 + (gh + .9) / 2, p[1], -Math.atan2(q[1] - pr[1], q[0] - pr[0]));
    });
    // glass recessed 0.35 inside the frame — rebuild the glazing line inset
    gl1.position.y = 0;
    // fascia slab (floor-2 structure) — belongs visually to floor 1 edge, drawn here, lifted with G2 in explode
    const ceil = extrude(shapeOf(stad(L - .3, Wd0(W - .3), .5)), .05, M.wood);
    ceil.position.y = H1 - .98; G1.add(ceil);
    function Wd0(v) { return v; }
    // interior structural columns
    kit.def('col', new THREE.CylinderGeometry(.32, .34, gh, 20), M.conc);
    for (const x of [-12, -4, 4, 12, 20]) for (const z of [-3, 0]) {
      if (x === -12 && z === -3) continue;   // stairwell edge
      kit.put('col', x, H0 + gh / 2, z);
    }
  }

  // ---- floor-1 interior: back-of-house band (south), corridor, bar ----
  {
    kit.g = G1;
    const y0 = H0, wH = 3.1;   // interior wall height (suspended ceiling below)
    // south band outer wall lining z=6.55 (inside the glass) — service rooms get a solid back wall
    wallPlain(G1, 3.75, y0, 10.55, 0, 32.5, wH, .14, M.wallIn);
    // division walls perpendicular (along z 3.4..6.55): x = -12.5, -10.25, -8, 3, 6.5, 10, 13
    for (const x of [-12.5, -10.25, -8, 3, 6.5, 10, 13, 16.5, 20]) wallPlain(G1, x, y0, 6.97, 0, .14, wH, 7.16, M.wallIn).rotation.y = PI / 2;
    // corridor south wall z=3.4 with doors: WC1 x-11.4, WC2 x-9, kitchen x-6.5 & x1.5, dish x4.7, storage x8, staff x11.5
    // build as segments: between divisions, each with its door
    const roomDoors = [
      [-12.5, -10.25, -11.4], [-10.25, -8, -9], [-8, 3, -6.5], [-8, 3, 1.5], [3, 6.5, 4.7], [6.5, 10, 8], [10, 13, 11.5],
    ];
    // wall z=3.4 spans x -12.5..13 with door openings at the positions above
    {
      const x0 = -12.5, x1 = 20, z = 3.4;
      const doors = [-11.4, -9, -6.5, 1.5, 4.7, 8, 11.5, 14.7, 18.2].sort((a, b) => a - b);
      let cur = x0;
      const segs = [];
      for (const d of doors) { segs.push([cur, d - .55]); cur = d + .55; }
      segs.push([cur, x1]);
      for (const [a, b] of segs) if (b - a > .05) wallPlain(G1, (a + b) / 2, y0, z, 0, b - a, wH, .12, M.wallIn);
      for (const d of doors) {
        // cased opening: architrave frame + solid leaf with hinges and lever handle
        box(G1, .07, 2.1, .17, M.wood, d - .51, y0 + 1.05, z, 0, false);
        box(G1, .07, 2.1, .17, M.wood, d + .51, y0 + 1.05, z, 0, false);
        box(G1, 1.09, .07, .17, M.wood, d, y0 + 2.13, z, 0, false);
        box(G1, .92, 2.04, .045, M.wood, d, y0 + 1.02, z, 0, false);
        for (const hy of [.45, 1.75]) box(G1, .025, .1, .09, M.inox, d - .42, y0 + hy, z, 0, false);
        const hr = cyl(G1, .018, .018, .15, M.inox, d + .32, y0 + 1.03, z + .07, 8, false);
        hr.rotation.x = PI / 2;
      }
    }
    // kitchen pass window over the bar (x -2..1) with heat lamps
    box(G1, 3.0, .9, .1, M.inox, -0.5, y0 + 1.55, 3.42, 0, false);
    // corridor north wall z=2.2: solid except bar opening x -7.6..2
    wallPlain(G1, (-12.5 - 7.6) / 2, y0, 2.2, 0, 4.9, wH, .12, M.wallIn);
    wallPlain(G1, (2 + 19.9) / 2, y0, 2.2, 0, 17.9, wH, .12, M.wallIn);
    // --- bar counter along the opening, back-bar shelves on kitchen wall ---
    const bar = box(G1, 9.2, 1.1, .85, M.wood, -2.8, y0 + .55, 1.75);
    box(G1, 9.5, .06, 1.05, M.marble, -2.8, y0 + 1.13, 1.75, 0, false);
    box(G1, 9.2, .12, .1, M.brass, -2.8, y0 + .28, 1.28, 0, false);   // foot rail
    for (let i = 0; i < 6; i++) kit.put('stool', -6.6 + i * 1.55, y0, .85);
    // back-bar: counter + shelving with bottles on wall z 3.4 (north face)
    box(G1, 8.6, .9, .5, M.dark, -2.8, y0 + .45, 3.05);
    for (let s = 0; s < 4; s++) {
      box(G1, 8.6, .04, .3, M.warm, -2.8, y0 + 1.5 + s * .42, 3.28, 0, false);
    }
    kit.def('bottle', new THREE.CylinderGeometry(.045, .045, .3, 6).translate(0, .15, 0), new THREE.MeshStandardMaterial({ color: 0x2c4a2e, roughness: .2, metalness: .1 }));
    for (let s = 0; s < 4; s++) for (let i = 0; i < 14; i++) kit.put('bottle', -6.6 + i * .58 + (s % 2) * .1, y0 + 1.52 + s * .42, 3.28, rnd() * 3, .9 + rnd() * .3);
  }

  // ---- kitchen equipment ----
  {
    kit.g = G1;
    const y0 = H0;
    kit.def('range', mergeGeometries([
      new THREE.BoxGeometry(1.2, .9, .8).translate(0, .45, 0),
      new THREE.BoxGeometry(1.2, .06, .8).translate(0, .93, 0),
    ]), M.inox);
    kit.def('prepT', mergeGeometries([
      new THREE.BoxGeometry(1.6, .06, .8).translate(0, .88, 0),
      new THREE.BoxGeometry(1.5, .5, .7).translate(0, .55, 0),
    ]), M.inox);
    kit.def('shelfU', mergeGeometries([
      new THREE.BoxGeometry(1.8, .04, .5).translate(0, .5, 0),
      new THREE.BoxGeometry(1.8, .04, .5).translate(0, 1.0, 0),
      new THREE.BoxGeometry(1.8, .04, .5).translate(0, 1.5, 0),
      new THREE.BoxGeometry(.05, 1.5, .5).translate(-.87, .75, 0),
      new THREE.BoxGeometry(.05, 1.5, .5).translate(.87, .75, 0),
    ]), M.inox);
    // cooking line along south wall x -7..2: ranges, fryer, grill + continuous hood
    for (const x of [-6.8, -5.4, -4.0, -2.6, 0.6, 2.0]) kit.put('range', x, y0, 5.95, PI);
    const hood = box(G1, 10.6, .7, 1.1, M.inox, -2.5, y0 + 2.45, 5.95);
    box(G1, .8, 1.6, .8, M.inox, -2.5, y0 + 3.6, 6.1, 0, false);   // duct
    for (const x of [-6.8, -4.0, 0.6]) box(G1, .5, .12, .5, M.dark, x, y0 + 2.05, 5.95, 0, false);
    // prep tables centre
    for (const z of [4.6]) for (const x of [-5.5, -3.6, -1.7, .2]) kit.put('prepT', x, y0, z, 0);
    // sink + shelving
    box(G1, 1.4, .85, .7, M.inox, -7.3, y0 + .42, 4.2);
    kit.put('shelfU', 1.6, y0, 4.2, PI / 2);
    // deep zone: second prep line + back-wall shelving rows
    for (const x of [-5.5, -3.6, -1.7, .2, 2.0]) kit.put('prepT', x, y0, 7.6, PI);
    for (const x of [-6.5, -4.3, -2.1, .1, 2.3]) kit.put('shelfU', x, y0, 10.1, 0);
    for (const x of [4.5, 6.7, 8.9]) kit.put('shelfU', x, y0, 10.1, 0);
    // dishwashing: machine + racks
    box(G1, 1.6, 1.5, .8, M.inox, 4.2, y0 + .75, 5.9);
    box(G1, .9, .1, .7, M.inox, 5.8, y0 + .9, 5.9, 0, false);
    kit.put('shelfU', 6.0, y0, 4.1, PI / 2);
    // storage: shelves + cold room box
    for (const x of [7.2, 9.2]) kit.put('shelfU', x, y0, 6.1, 0);
    box(G1, 2.0, 2.2, 1.6, M.inox, 8.2, y0 + 1.1, 4.3);
    box(G1, .8, 1.9, .06, M.dark, 7.6, y0 + .95, 3.49, 0, false);
    // staff room: lockers + table
    for (let i = 0; i < 5; i++) box(G1, .45, 1.9, .5, M.inox, 10.4 + i * .48, y0 + .95, 6.2, 0, false);
    kit.put('sqtop', 11.5, y0, 4.4, 0); kit.put('tbase', 11.5, y0, 4.4);
    kit.put('chair2', 11.5, y0, 5.1, PI); kit.put('chair2', 11.0, y0, 3.8, 0);
    // east stores (x 13..20): shelving rows + crates
    for (const x of [14.2, 16.0, 17.8]) kit.put('shelfU', x, y0, 6.1, 0);
    for (const x of [14.0, 15.6, 18.6]) kit.put('shelfU', x, y0, 9.9, 0);
    for (const [bx, bz] of [[13.8, 4.3], [15.2, 4.5], [17.5, 4.2], [19.0, 4.6]]) box(G1, .8, .6, .8, M.wood, bx, y0 + .3, bz);
    // WC rooms: stalls + sinks + mirrors (x -12.5..-8, two rooms split at -10.25)
    for (const xc of [-11.4, -9.1]) {
      // stalls along south wall
      for (const sx of [xc - .75, xc + .45]) {
        box(G1, .04, 1.9, 1.1, M.wood, sx - .55, y0 + .95, 5.9, 0, false);
        box(G1, .9, 1.9, .04, M.wood, sx, y0 + .95, 5.35, 0, false);
        box(G1, .7, 1.75, .04, M.wood, sx + .02, y0 + .9, 5.37, .35, false);
        box(G1, .45, .42, .55, M.white, sx, y0 + .25, 6.15, 0, false);
      }
      box(G1, 1.3, .1, .55, M.marble, xc, y0 + .85, 3.75, 0, false);
      cyl(G1, .17, .14, .12, M.white, xc - .3, y0 + .95, 3.75, 12);
      cyl(G1, .17, .14, .12, M.white, xc + .3, y0 + .95, 3.75, 12);
      box(G1, 1.2, .9, .03, M.glass, xc, y0 + 1.65, 3.5, 0, false);
    }
  }

  // ---- TSUM connection passage: dining -> south wall door -> junction court -> TSUM portal ----
  {
    kit.g = G1;
    const y0 = H0;
    // west wall of the passage (east wall is the WC block division at x -12.5)
    wallPlain(G1, -14.6, y0, 6.5, 0, .14, 3.1, 7.0, M.wallIn).rotation.y = PI / 2;
    // timber slat feature wall inside the passage + recessed warm strips
    box(G1, .05, 3.1, 6.6, M.wood, -12.62, y0 + 1.55, 6.6, 0, false);
    for (const zz of [4.2, 6.2, 8.2]) box(G1, .04, .05, 1.2, M.warm, -14.52, y0 + 2.4, zz, 0, false);
    // passage floor: marble runner
    box(G1, 2.0, .025, 8.2, M.marbleFloor, -13.6, y0 + .012, 6.4, 0, false);
    // south door to the junction court / TSUM portal + signage
    makeDoor(G1, -13.6, y0, 10.5, PI, 2.0, 2.6, 2);
    const puT = textTex([{ t: 'ЦУМ  →', f: '700 100px "Segoe UI", sans-serif', c: '#f3dcae', y: 110 }], 640, 220);
    const puS = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .55), signMat(puT, 0xffcf8a));
    puS.position.set(-13.6, 2.85, 10.3); puS.rotation.y = PI; G1.add(puS);
  }

  // ---- dining hall furniture (floor 1) ----
  {
    kit.g = G1;
    const y0 = H0;
    const inStair = (x, z) => x > STW.x0 - .6 && x < STW.x1 + .6 && z > STW.z0 - .6 && z < STW.z1 + .6;
    const inBar = (x, z) => x > -8.2 && x < 2.6 && z > .4 && z < 3.4;
    // round 4-seat tables in the main hall
    for (let x = -11.5; x <= 7; x += 2.9) for (const z of [-4.6, -1.6, -7.8]) {
      if (inStair(x, z) || inBar(x, z)) continue;
      table4(x, y0, z, PI / 4, (Math.round(x) & 1) ? 'chair' : 'chair2');
    }
    for (let x = -12.5; x <= 5; x += 3.4) {
      if (inStair(x, 1.1) || inBar(x, 1.1)) continue;
      table4(x, y0, 1.1, 0, 'chair');
    }
    // two-seat squares along the panoramic north glass
    for (let x = -6; x <= 22; x += 3.1) {
      if (x > -10.5 && x < -5.5) continue;   // entrance zone
      table2(x, y0, -9.7, 0);
      table2(x, y0, -6.6, 0);
    }
    // east cap: VIP rounds + banquette curve
    table4(20.8, y0, -2.5, .4, 'chair'); table4(21.8, y0, 1.8, .9, 'chair2'); table4(19.5, y0, 4.2, .2, 'chair');
    // curved banquette along east glass
    kit.def('banq', new THREE.BoxGeometry(1.5, .5, .6).translate(0, .25, 0), M.fabric);
    kit.def('banqB', new THREE.BoxGeometry(1.5, .8, .18).translate(0, .75, 0), M.fabric);
    for (let i = 0; i < 5; i++) {
      const a = -1.1 + i * .55;
      const bx = 19 + Math.cos(a) * 5.2, bz = Math.sin(a) * 5.2;
      kit.put('banq', bx, y0, bz, -a + PI / 2); kit.put('banqB', bx + Math.cos(a) * .32, y0, bz + Math.sin(a) * .32, -a + PI / 2);
    }
    // east hall rounds (extended wing)
    table4(17.5, y0, -4.4, .3, 'chair'); table4(20.5, y0, -4.6, .8, 'chair');
    table4(23.2, y0, -2.0, .1, 'chair'); table4(18.6, y0, .6, .5, 'chair2');
    table4(23.6, y0, 2.8, .9, 'chair');
    // host desk at entrance
    box(G1, 1.5, 1.05, .55, M.marble, -8, y0 + .52, -8.3);
    box(G1, .5, .32, .35, M.dark, -8.3, y0 + 1.2, -8.3, 0, false);
    // pendant lights over tables
    for (let x = -11.5; x <= 20; x += 2.9) for (const z of [-4.6, -1.6, -7.8]) kit.put('pend', x, H1 - 2.3, z);
    for (let x = -6.6; x <= 2; x += 1.55) kit.put('pend', x, H1 - 2.5, .9);
    // interior plants
    for (const [x, z] of [[-13.5, -5.5], [12.8, -4.8], [5.5, 1.5], [-12.9, 1.6]]) {
      cyl(G1, .32, .26, .55, M.fascia, x, y0 + .27, z, 10);
      const pl = new THREE.Mesh(new THREE.IcosahedronGeometry(.5, 1), M.plant);
      pl.scale.set(1, 1.4, 1); pl.position.set(x, y0 + 1.15, z); pl.castShadow = true; G1.add(pl);
    }
  }

  // ---- interior stair floor1 -> floor2 (west cap) ----
  {
    kit.g = G1;
    kit.def('step', new THREE.BoxGeometry(.28, .07, 1.05), M.wood);
    kit.def('sPost', new THREE.CylinderGeometry(.025, .025, .95, 6).translate(0, .47, 0), M.steel);
    const y0 = H0, rise = (H1 - H0) / 36, run = .28;
    const rails = { A: [], B: [] };
    // flight 1: ascends westwards at z = -1.15, from x -13.2 (low) to x -17.96 (high) — 18 rises
    for (let i = 0; i < 17; i++) {
      const x = -13.2 - (i + .5) * run, y = y0 + (i + 1) * rise;
      kit.put('step', x, y, -1.15, 0);
      if (i % 3 === 0) kit.put('sPost', x, y + .04, -1.68, 0);
      rails.A.push(new THREE.Vector3(x, y + .98, -1.68));
    }
    // landing
    box(G1, 1.15, .09, 2.35, M.wood, -18.35, y0 + 18 * rise - .045, -1.75);
    // flight 2: ascends eastwards at z = -2.4, from x -17.96 up to x -13.2 — 18 rises
    for (let i = 0; i < 18; i++) {
      const x = -17.96 + (i + .5) * run, y = y0 + 18 * rise + (i + 1) * rise;
      kit.put('step', x, y, -2.4, 0);
      if (i % 3 === 0) kit.put('sPost', x, y + .04, -2.93, 0);
      rails.B.push(new THREE.Vector3(x, y + .98, -2.93));
    }
    for (const k of ['A', 'B']) {
      const tb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rails[k]), 40, .028, 6), M.brass);
      tb.castShadow = true; G1.add(tb);
    }
    // stringers
    box(G1, 5.3, .3, .06, M.steel, -15.6, y0 + 1.6, -1.7, 0, false).rotation.z = .565;
    box(G1, 5.3, .3, .06, M.steel, -15.6, y0 + 4.85, -2.97, 0, false).rotation.z = -.565;
  }

  // ---- entrance vestibules + doors ----
  {
    kit.g = G1;
    const y0 = H0;
    // MAIN entrance (street, north): double doors in the glazing line + portal frame,
    // thin concrete canopy cantilevered from the frame — monolithic-language entrance
    const vx = -8;
    makeDoor(G1, vx, y0, -11.02, 0, 2.2, 2.6, 2);                          // double door in the glass line
    box(G1, .18, 3.3, .18, M.fascia, vx - 1.35, 1.65, -10.95);             // portal blades
    box(G1, .18, 3.3, .18, M.fascia, vx + 1.35, 1.65, -10.95);
    box(G1, 2.9, .3, .18, M.fascia, vx, 3.45, -10.95);                     // portal header
    box(G1, 2.2, .02, 1.1, M.fascia, vx, y0 + .02, -11.9, 0, false);       // mat well
    // cantilevered concrete canopy slab + steel tension rods back to the slab edge
    const cnc = box(G1, 4.6, .22, 1.9, M.conc, vx, 3.62, -11.85);

    // signage over main entrance
    // french door pairs in the north (avenue) glazing — the full-length facade opens to the street
    for (const dx of [6, 18]) {
      makeDoor(G1, dx, y0, -10.98, 0, 1.9, 2.5, 2);
      box(G1, 2.2, .02, .9, M.fascia, dx, y0 + .02, -11.6, 0, false);
    }
    // emergency exits: west cap + dishwashing service door
    makeDoor(G1, -(L / 2) + .45, y0, .8, -PI / 2, 1.1, 2.3, 1);
    // EXIT signs
    const exT = textTex([{ t: 'ВЫХОД', f: '700 90px "Segoe UI", sans-serif', c: '#30ff70', y: 120 }], 512, 220);
    const exM = signMat(exT, 0x30ff70);
    for (const [x, z, ry] of [[-(L / 2) + .6, .8, PI / 2]]) {
      const sgn = new THREE.Mesh(new THREE.PlaneGeometry(.8, .34), exM);
      sgn.position.set(x, 2.75, z); sgn.rotation.y = ry; G1.add(sgn);
    }
  }

  // ================= FLOOR 2 (east half only — stepped massing) =================
  const H3 = H2 + 4.4;   // floor-3 roof level
  {
    kit.g = G2;
    // --- floor-1 roof slab: FULL footprint (west half = open terrace, east half = floor-2 floor) ---
    const deckShape = shapeOf(stad(L + 1.5, W + 1.5, .4));
    deckShape.holes.push(new THREE.Path([
      new THREE.Vector2(STW.x0, -STW.z0), new THREE.Vector2(STW.x1, -STW.z0),
      new THREE.Vector2(STW.x1, -STW.z1), new THREE.Vector2(STW.x0, -STW.z1),
    ]));
    const slab = extrude(deckShape, .9, M.conc);
    slab.position.y = H1 - .9; slab.castShadow = slab.receiveShadow = true; G2.add(slab);

    // --- floor-2 interior floor finish (east half) ---
    {
      const f2shape = new THREE.Shape();
      // east half of the stadium: straight edges + east cap arc
      f2shape.moveTo(.6, -(r0 - .2));
      f2shape.lineTo(A, -(r0 - .2));
      f2shape.absarc(A, 0, r0 - .2, -PI / 2, PI / 2, false);
      f2shape.lineTo(.6, r0 - .2);
      f2shape.closePath();
      const f2deck = extrude(f2shape, .03, M.wood);
      f2deck.position.y = H1; f2deck.receiveShadow = true; G2.add(f2deck);
    }
    // west half terrace: timber deck strips
    {
      const wshape = new THREE.Shape();
      wshape.moveTo(-.4, -(r0 - .6));
      wshape.lineTo(-A, -(r0 - .6));
      wshape.absarc(-A, 0, r0 - .6, -PI / 2 - .0, PI / 2, true);
      wshape.lineTo(-.4, r0 - .6);
      wshape.closePath();
      const wdeck = extrude(wshape, .04, M.deck);
      wdeck.position.y = H1 + .01; wdeck.receiveShadow = true; G2.add(wdeck);
    }

    // --- floor-2 perimeter: concrete columns + recessed glazing around the EAST half ---
    // perimeter path: cut line x=0.3 -> north edge -> east cap arc -> south edge -> back along cut
    const halfPer = [];
    halfPer.push([.3, r0 - .1]);
    halfPer.push([.3, -(r0 - .1)]);
    for (let x = .3 + 2; x < A; x += 2.6) halfPer.push([x, -(r0 - .1)]);
    for (let a = -PI / 2; a <= PI / 2 + .01; a += PI / 10) halfPer.push([A + Math.cos(a) * (r0 - .1), Math.sin(a) * (r0 - .1)]);
    for (let x = A - 2.6; x > .3; x -= 2.6) halfPer.push([x, r0 - .1]);
    const gh2 = H2 - H1 - .9;
    const gl2 = strip(halfPer.map(p => new THREE.Vector3(p[0], H1, p[1])), gh2, M.glass, true);
    gl2.castShadow = false; G2.add(gl2);
    kit.def('pcol2', new THREE.BoxGeometry(.45, gh2 + .9, .55), M.conc);
    kit.def('mull2', new THREE.BoxGeometry(.08, gh2, .13), M.steel);
    halfPer.forEach((p, i) => {
      const q = halfPer[(i + 1) % halfPer.length], pr = halfPer[(i - 1 + halfPer.length) % halfPer.length];
      const ry = -Math.atan2(q[1] - pr[1], q[0] - pr[0]);
      kit.put('pcol2', p[0], H1 + (gh2 + .9) / 2 - .45, p[1], ry);
      kit.put('mull2', p[0], H1 + gh2 / 2, p[1], ry);
    });
    // door in the cut-line glazing: west terrace -> floor-2 interior
    makeDoor(G2, .32, H1, -3, PI / 2, 2.0, 2.5, 2);
    makeDoor(G2, .32, H1, 4, PI / 2, 2.0, 2.5, 2);

    // --- floor-2 interior fitout (east half) ---
    for (let x = 2.5; x <= A + 6; x += 3.1) for (const z of [-6.8, -3.9, 0, 3.9, 6.8]) {
      if (Math.hypot(x - SPX, z - 4.5) < 2.9) continue;
      if (Math.hypot(Math.max(0, x - A), z) > r0 - 1.6) continue;
      table4(x, H1, z, 0, (Math.round(x) & 1) ? 'chair' : 'chair2');
    }
    // floor-2 bar
    box(G2, 4.2, 1.1, .8, M.wood, 8, H1 + .55, 4.9);
    box(G2, 4.4, .06, 1.0, M.marble, 8, H1 + 1.13, 4.9, 0, false);
    for (let i = 0; i < 4; i++) kit.put('stool', 6.6 + i * .95, H1, 3.9);
    // planters along the glazing line
    for (let x = 2; x < A - 2; x += 4.2) for (const z of [-r0 + 1.1, r0 - 1.1]) {
      kit.put('planter', x, H1, z); kit.put('shrub', x, H1, z);
    }
    // ceiling pendants under the floor-2 roof plate
    for (let x = 2.5; x <= A + 4; x += 3.4) for (const z of [-4.5, 0, 4.5]) {
      if (Math.hypot(x - SPX, z - 4.5) < 2.6) continue;
      kit.put('pend', x, H2 - 2.0, z);
    }
    // interior columns east half
    kit.def('colF2', new THREE.CylinderGeometry(.3, .32, gh2, 18), M.conc);
    for (const x of [6, 14, 20]) for (const z of [-3, 3]) {
      if (Math.hypot(x - SPX, z - 4.5) < 2.2) continue;
      kit.put('colF2', x, H1 + gh2 / 2, z);
    }
    // sofa lounge on floor 2 (east cap, panoramic)
    kit.def('sofa', mergeGeometries([
      new THREE.BoxGeometry(1.9, .35, .8).translate(0, .35, 0),
      new THREE.BoxGeometry(1.9, .55, .2).translate(0, .75, .3),
      new THREE.BoxGeometry(.2, .55, .8).translate(-.85, .7, 0),
      new THREE.BoxGeometry(.2, .55, .8).translate(.85, .7, 0),
    ]), M.fabric2);
    for (const [x, z, ry] of [[A + 4.5, -2.5, -PI / 2], [A + 4.5, 2.5, -PI / 2]]) kit.put('sofa', x, H1, z, ry);

    // --- WEST TERRACE on the floor-1 roof (H1 level, west half) ---
    railing(G2, railPts(stad(L + 1.3, W + 1.3, 1.2).filter(p => p[0] < .5), H1, () => true), 1.05);
    // pergola over the west terrace
    {
      const px0 = -A - 3, px1 = -7, pz0 = -6.5, pz1 = 6.5;
      kit.def('pgpost', new THREE.BoxGeometry(.22, 3.2, .22), M.bronze);
      for (const xx of [px0 + .6, (px0 + px1) / 2, px1 - .6]) for (const zz of [pz0 + .5, pz1 - .5]) kit.put('pgpost', xx, H1, zz);
      for (const zz of [pz0 + .5, pz1 - .5]) box(G2, px1 - px0, .22, .2, M.wood, (px0 + px1) / 2, H1 + 3.24, zz, 0, true);
      for (const xx of [px0 + .6, (px0 + px1) / 2, px1 - .6]) box(G2, .2, .2, pz1 - pz0, M.wood, xx, H1 + 3.1, 0, 0, true);
      kit.def('pslat', new THREE.BoxGeometry(.14, .09, pz1 - pz0 + .6), M.wood);
      for (let xx = px0 + .8; xx < px1 - .4; xx += .75) kit.put('pslat', xx, H1 + 3.38, 0);
      for (let xx = px0 + 1.2; xx < px1 - .5; xx += 1.1) for (const zz of [-3, 0, 3]) kit.put('bulb', xx, H1 + 2.9, zz);
    }
    // outdoor terrace tables west half
    for (const [x, z] of [[-A - 4, -3], [-A - 1, 4], [-A + 3, -5], [-A - 4.5, 3.5], [-A + 6, 5], [-10, -5.5], [-6, 5.5], [-4, -5]]) {
      if (Math.hypot(Math.max(0, Math.abs(x) - A), z) > r0 - 1.6) continue;
      table4(x, H1, z, rnd() * 3, 'chair2');
    }
    // terrace bar near the cut wall
    box(G2, 3.6, 1.1, .8, M.wood, -3.5, H1 + .55, 7.6);
    box(G2, 3.8, .06, 1.0, M.marble, -3.5, H1 + 1.13, 7.6, 0, false);
    for (let i = 0; i < 3; i++) kit.put('stool', -4.4 + i * .95, H1, 6.6);
    // planters on the terrace
    for (const [x, z] of [[-A - 3, -7.5], [-A + 2, 7.8], [-2, -8.2], [-8, 8.2]]) {
      kit.put('pl2', x, H1, z); kit.put('shrub', x, H1 + .3, z);
    }
    // stairwell opening railing stays
    railing(G2, [[
      new THREE.Vector3(STW.x0, H1, STW.z1), new THREE.Vector3(STW.x1, H1, STW.z1),
      new THREE.Vector3(STW.x1, H1, STW.z0), new THREE.Vector3(STW.x0, H1, STW.z0),
      new THREE.Vector3(STW.x0, H1, STW.z1),
    ]], 1.05);
  }

  // ================= FLOOR-2 ROOF + FLOOR 3 (north half of east half) =================
  {
    kit.g = G3;
    // --- floor-2 roof plate: EAST half only; south half = terrace at H2, north half carries floor 3 ---
    const r2shape = new THREE.Shape();
    r2shape.moveTo(.3, -(r0 + .4));
    r2shape.lineTo(A, -(r0 + .4));
    r2shape.absarc(A, 0, r0 + .4, -PI / 2, PI / 2, false);
    r2shape.lineTo(.3, r0 + .4);
    r2shape.closePath();
    // spiral stair hatch
    r2shape.holes.push(new THREE.Path(
      ellipse(0, 0, 1.35, 1.35, 20).map(([ex, ez]) => new THREE.Vector2(SPX + 1.1 + ex, -(4.5 + ez)))
    ));
    const r2slab = extrude(r2shape, .9, M.conc);
    r2slab.position.y = H2 - .9; r2slab.castShadow = r2slab.receiveShadow = true; G3.add(r2slab);
    // south terrace surface at H2 (timber)
    {
      const tshape = new THREE.Shape();
      tshape.moveTo(1, .8);
      tshape.lineTo(A, .8);
      tshape.absarc(A, 0, r0 - .5, 0, PI / 2 - .15, false);
      tshape.lineTo(1, r0 - .8);
      tshape.closePath();
      const td = extrude(tshape, .05, M.deck);
      td.position.y = H2 + .01; td.receiveShadow = true; G3.add(td);
    }

    // --- FLOOR 3: glazed pavilion on the north half (x 1..A+2, z -9.4..-.4), roof at H3 ---
    const PZ0 = -9.4, PZ1 = -.4, PX0 = 1.2, PX1 = A + 2;
    // floor finish
    box(G3, PX1 - PX0, .06, PZ1 - PZ0, M.wood, (PX0 + PX1) / 2, H2 + .03, (PZ0 + PZ1) / 2, 0, false);
    // columns + glazing perimeter
    const pPer = [];
    for (let x = PX0; x <= PX1; x += 2.7) pPer.push([x, PZ0]);
    for (let z = PZ0 + 2.7; z < PZ1; z += 2.7) pPer.push([PX1, z]);
    for (let x = PX1; x >= PX0; x -= 2.7) pPer.push([x, PZ1]);
    for (let z = PZ1 - 2.7; z > PZ0; z -= 2.7) pPer.push([PX0, z]);
    const gh3 = H3 - H2 - .9;
    const gl3 = strip(pPer.map(p => new THREE.Vector3(p[0], H2, p[1])), gh3, M.glass, true);
    gl3.castShadow = false; G3.add(gl3);
    kit.def('pcol3', new THREE.BoxGeometry(.4, gh3 + .9, .45), M.conc);
    pPer.forEach((p, i) => {
      const q = pPer[(i + 1) % pPer.length], pr = pPer[(i - 1 + pPer.length) % pPer.length];
      kit.put('pcol3', p[0], H2 + (gh3 + .9) / 2 - .45, p[1], -Math.atan2(q[1] - pr[1], q[0] - pr[0]));
    });
    // doors into the pavilion from the south terrace
    makeDoor(G3, 6, H2, PZ1 + .02, 0, 2.0, 2.5, 2);
    makeDoor(G3, 13, H2, PZ1 + .02, 0, 2.0, 2.5, 2);
    // pavilion interior: premium restaurant level
    for (const [x, z] of [[4, -7], [4, -3], [8, -7], [8, -3], [12, -7], [12, -3], [15.5, -5]]) table4(x, H2, z, rnd() * 2, 'chair');
    box(G3, 3.4, 1.1, .8, M.wood, 15, H2 + .55, -8.2);
    box(G3, 3.6, .06, 1.0, M.marble, 15, H2 + 1.13, -8.2, 0, false);
    for (let i = 0; i < 3; i++) kit.put('stool', 14.1 + i * .95, H2, -7.2);
    for (let x = 3; x < PX1 - 1; x += 3.4) kit.put('pend', x, H3 - 2.0, -5);
    // floor-3 roof plate + parapet
    const r3 = box(G3, PX1 - PX0 + 1.2, .8, PZ1 - PZ0 + 1.2, M.conc, (PX0 + PX1) / 2, H3 - .4, (PZ0 + PZ1) / 2);
    r3.castShadow = true;
    {
      const cxp = (PX0 + PX1) / 2, czp = (PZ0 + PZ1) / 2, lx = PX1 - PX0 + 1.2, lz = PZ1 - PZ0 + 1.2;
      for (const zz of [czp - lz / 2 + .15, czp + lz / 2 - .15]) box(G3, lx, .5, .3, M.conc, cxp, H3 + .25, zz);
      for (const xx of [cxp - lx / 2 + .15, cxp + lx / 2 - .15]) box(G3, .3, .5, lz - .6, M.conc, xx, H3 + .25, czp);
    }

    // --- south terrace at H2: outdoor dining + railings + roofscape ---
    for (const [x, z] of [[4, 3.5], [8, 6], [12, 3], [15, 6.5], [18, 3.5], [6, 7.5]]) {
      if (Math.hypot(x - SPX - 1.1, z - 4.5) < 2.3) continue;
      table4(x, H2, z, rnd() * 3, 'chair2');
    }
    for (const [x, z] of [[3, 8.6], [10, 8.8], [17, 8.4]]) { kit.put('pl2', x, H2, z); kit.put('shrub', x, H2 + .3, z); }
    // edge railing along the terrace outer arc + south edge at H2
    {
      const arc = [];
      for (let a = -PI / 2 + .2; a <= PI / 2 - .1; a += PI / 14) arc.push([A + Math.cos(a) * (r0 + .2), Math.sin(a) * (r0 + .2)]);
      railing(G3, railPts(arc, H2, pp2 => pp2[1] > -1.5), 1.05);
      railing(G3, railPts([[.5, r0 + .2], [A, r0 + .2]], H2, () => true), 1.05);
    }
    // roofscape: hvac + stair bulkhead near east cap
    box(G3, 1.8, .8, 1.2, M.inox, A + 3, H2 + .4, 6.2);
    box(G3, 1.8, .8, 1.2, M.inox, A + 6, H2 + .4, 2.5);
    // spiral stair floor2 -> H2 terrace (through the hatch at z=4.5)
    const rise = H2 - H1, n = 30;
    kit.def('spstep', new THREE.BoxGeometry(1.25, .06, .42).translate(.75, 0, 0), M.wood);
    kit.def('spPole', new THREE.CylinderGeometry(.1, .1, rise + 2.2, 12).translate(0, (rise + 2.2) / 2, 0), M.steel);
    kit.put('spPole', SPX, H1, 4.5);
    const hel = [];
    for (let i = 0; i < n; i++) {
      const a = PI * .1 + i / n * PI * 1.9;
      kit.put('spstep', SPX, H1 + (i + 1) * rise / n, 4.5, -a);
      hel.push(new THREE.Vector3(SPX + Math.cos(a) * 1.4, H1 + (i + 1) * rise / n + .95, 4.5 + Math.sin(a) * 1.4));
    }
    G3.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hel), 100, .03, 6), M.brass));
    const spRail = strip(hel.map(pp => new THREE.Vector3(pp.x, pp.y - .95, pp.z)), .9, M.rail);
    spRail.castShadow = false; G3.add(spRail);
    // note: spiral steps/pole belong visually to floor2-3 connection; grouped in G3 for the explode
  }

  // ---- concrete end caps: west = floor-1 height only (tall open cap like the videos),
  //      east = full height to floor-2 roof, both with vertical slit openings ----
  {
    kit.g = G1;
    const capZone = (sign) => stad(L, W, .8).filter(pp => sign > 0 ? pp[0] > A - .1 : pp[0] < -A + .1);
    for (const sign of [1, -1]) {
      const pts = capZone(sign);
      const cover = (y0, hgt, grp) => {
        let run = [];
        const flush = () => { if (run.length > 1) { const w = strip(run.map(pp => new THREE.Vector3(pp[0], y0, pp[1])), hgt, M.conc); w.castShadow = true; grp.add(w); } run = []; };
        let d2 = 0;
        for (let i = 1; i < pts.length; i++) {
          const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
          d2 += d;
          const inSlit = (d2 % 3.0) > 2.3;
          if (inSlit) { flush(); } else { if (!run.length) run.push(pts[i - 1]); run.push(pts[i]); }
        }
        flush();
      };
      cover(H0, H1 - H0 - .9, G1);   // both caps: ground floor blade
      if (sign > 0) {
        cover(H1, H2 - H1 - .9, G2);   // east cap continues through floor 2
        // blade head accent above the floor-2 roof (the vertical fin from the videos)
        const head = strip(pts.filter((_, i2) => i2 % 2 === 0).map(pp => new THREE.Vector3(pp[0], H2 + .0, pp[1])), .9, M.conc);
        head.castShadow = true; G3.add(head);
      }
    }
  }

  // ================= TSUM entrance pair + covered gallery =================
  // Per the annotated photo: on TSUM's north face two adjacent portals — LEFT into TSUM, RIGHT into the restaurant gallery.
  {
    const grp = new THREE.Group(); scene.add(grp);
    const tD = 18.6, gT = 15.0;   // viewer-facing: TSUM left (east), restaurant gallery right (west)
    // shared canopy over both portals: alu deck + dark fascia edge + warm underlight
    {
      const [x0, z0] = F2W(13.2, 0);
      const [x1, z1] = F2W(19.8, 0);
      const cx0 = (x0 + x1) / 2, cz0 = (z0 + z1) / 2;
      const canL = Math.hypot(x1 - x0, z1 - z0) + .6;
      const cg2 = new THREE.Group();
      cg2.position.set(cx0, 0, cz0);
      cg2.rotation.y = T_ANGLE;
      grp.add(cg2);
      box(cg2, canL, .12, 2.6, M.alu, 0, 3.82, -1.3);
      box(cg2, canL, .38, .08, M.fascia, 0, 3.72, -2.55);
      box(cg2, .08, .38, 2.6, M.fascia, -canL / 2 + .04, 3.72, -1.3);
      box(cg2, .08, .38, 2.6, M.fascia, canL / 2 - .04, 3.72, -1.3);
      box(cg2, canL - .5, .05, .08, M.warm, 0, 3.74, -2.2, 0, false);
      box(cg2, canL - .5, .05, .08, M.warm, 0, 3.74, -.6, 0, false);
    }
    // TSUM entrance (left door): protruding dark steel portal frame + recessed glass doors
    {
      const [x, z] = F2W(tD, 0.15);
      const portal = new THREE.Group();
      portal.position.set(x, 0, z);
      portal.rotation.y = T_ANGLE + PI;   // faces +n (towards avenue)
      grp.add(portal);
      // protruding portal frame: two blades + header, dark bronze steel
      box(portal, .35, 3.6, .55, M.fascia, -1.55, 1.8, .28);
      box(portal, .35, 3.6, .55, M.fascia, 1.55, 1.8, .28);
      box(portal, 3.45, .45, .55, M.fascia, 0, 3.42, .28);
      // recessed dark glass plane behind the doors (interior shadow)
      box(portal, 2.9, 3.2, .1, M.dark, 0, 1.6, -.35, 0, false);
      makeDoor(portal, 0, .12, .12, 0, 2.2, 2.6, 2);
      const tsT = textTex([{ t: 'ЦУМ', f: '700 120px "Segoe UI", sans-serif', c: '#ff4646', y: 120 }], 512, 220);
      box(portal, 1.75, .74, .07, M.dark, 0, 3.42, .55);
      const sgn = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .68), signMat(tsT, 0xffffff));
      sgn.position.set(0, 3.42, .6); portal.add(sgn);
      // steps
      box(portal, 3.6, .1, 1.5, M.stone, 0, .05, .9, 0, false);
    }
    // restaurant gallery entrance (right portal): silver frame matching the restaurant
    {
      const [x, z] = F2W(gT, 0.15);
      const portal = new THREE.Group();
      portal.position.set(x, 0, z);
      portal.rotation.y = T_ANGLE + PI;
      grp.add(portal);
      box(portal, .3, 3.6, .5, M.alu, -1.6, 1.8, .25);
      box(portal, .3, 3.6, .5, M.alu, 1.6, 1.8, .25);
      box(portal, 3.5, .45, .5, M.alu, 0, 3.42, .25);
      box(portal, 3.0, 3.2, .1, M.dark, 0, 1.6, -.35, 0, false);
      makeDoor(portal, 0, .12, .12, 0, 2.2, 2.6, 2);
      const rsT = textTex([{ t: 'РЕСТОРАН', f: '700 92px "Segoe UI", sans-serif', c: '#f3dcae', y: 110 }], 640, 220);
      box(portal, 2.7, .78, .07, M.fascia, 0, 3.42, .5);
      const sgn = new THREE.Mesh(new THREE.PlaneGeometry(2.6, .72), signMat(rsT, 0xffcf8a));
      sgn.position.set(0, 3.42, .55); portal.add(sgn);
    }
    // junction court: restaurant is tight to TSUM — the 1 m gap over the entrance pair
    // is roofed in glass so the pair (TSUM door + restaurant passage) works weathertight
    {
      const grp2 = new THREE.Group(); scene.add(grp2);
      const [ax, az] = F2W(12.6, .6), [bx, bz] = F2W(21.4, .6);
      const cx0 = (ax + bx) / 2, cz0 = (az + bz) / 2;
      const len = Math.hypot(bx - ax, bz - az) + .4;
      const cg = new THREE.Group(); cg.position.set(cx0, 0, cz0); cg.rotation.y = T_ANGLE; grp2.add(cg);
      const rf = box(cg, len, .08, 1.6, M.glass, 0, 4.05, .55, 0, false); rf.castShadow = false;
      box(cg, len, .12, .12, M.bronze, 0, 4.12, -.18);
      box(cg, len, .12, .12, M.bronze, 0, 4.12, 1.28);
      for (const ex of [-len / 2 + .06, len / 2 - .06]) { const gg = box(cg, .08, 4.05, 1.6, M.glass, ex, 2.0, .55, 0, false); gg.castShadow = false; }
    }
  }

  // ---- people: diners, staff, terrace guests ----
  {
    kit.def('person', new THREE.CapsuleGeometry(.19, 1.05, 4, 8).translate(0, .72, 0), new THREE.MeshStandardMaterial({ roughness: .8 }));
    kit.def('head', new THREE.SphereGeometry(.12, 10, 8).translate(0, 1.55, 0), new THREE.MeshStandardMaterial({ color: 0xc59a78, roughness: .7 }));
    const putP = (x, y, z) => { const s = .95 + rnd() * .1; kit.put('person', x, y, z, rnd() * 6, s); kit.put('head', x, y, z, 0, s); };
    kit.g = G1;
    for (let i = 0; i < 12; i++) {
      const x = -11 + rnd() * 33, z = -9.5 + rnd() * 10;
      if (x > STW.x0 - .5 && x < STW.x1 + .5 && z > STW.z0 - .5 && z < STW.z1 + .5) continue;
      if (x > -8.2 && x < 2.6 && z > .3) continue;
      putP(x, H0, z);
    }
    putP(-8, H0, -4.1);  // host
    putP(-3.5, H0, 2.7); // bartender
    kit.g = G2;
    for (let i = 0; i < 16; i++) {
      const x = -A - 3 + rnd() * (L - 8), z = (rnd() - .5) * 13;
      if (x > STW.x0 - .5 && x < STW.x1 + .5 && z > STW.z0 - .6 && z < STW.z1 + .6) continue;
      if (Math.hypot(x - SPX, z - 4.5) < 2.6) continue;
      if (Math.hypot(Math.max(0, Math.abs(x) - A), z) > r0 - 1.5) continue;
      putP(x, H1, z);
    }
    kit.g = G3;
    for (let i = 0; i < 9; i++) {
      const x = 2 + rnd() * (A + 2), z = -8 + rnd() * 16;
      if (Math.hypot(x - SPX - 1.1, z - 4.5) < 2.3) continue;
      if (Math.hypot(Math.max(0, x - A), z) > r0 - 1.8) continue;
      putP(x, H2, z);
    }
  }

  // interior lights anchors (positions in restaurant-local space)
  out.interiorLights = [
    { x: -12, y: H1 - 1.9, z: 0, i: 18 }, { x: 0, y: H1 - 1.9, z: 0, i: 18 }, { x: 7, y: H1 - 1.9, z: 0, i: 18 },
    { x: 8, y: H1 + 2.9, z: 0, i: 20 }, { x: 9, y: H2 + 2.2, z: -5, i: 20 },
  ];
  return out;
}
