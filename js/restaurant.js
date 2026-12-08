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
    const kf = box(G1, 25.5, .03, 3.4, M.kitchenFloor, 0.25, H0 + .015, 5.0, 0, false); kf.receiveShadow = true;
    box(G1, 4.6, .035, 3.0, M.marbleFloor, -8, H0 + .015, -5.4, 0, false);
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
    // fascia slab (floor-2 structure) — belongs visually to floor 1 edge, drawn here, lifted with G2 in explode
    const ceil = extrude(shapeOf(stad(L - .3, Wd0(W - .3), .5)), .05, M.wood);
    ceil.position.y = H1 - .98; G1.add(ceil);
    function Wd0(v) { return v; }
    // interior structural columns
    kit.def('col', new THREE.CylinderGeometry(.28, .3, gh, 20), M.white);
    for (const x of [-12, -4, 4, 12]) for (const z of [-3, 0]) {
      if (x === -12 && z === -3) continue;   // stairwell edge
      kit.put('col', x, H0 + gh / 2, z);
    }
  }

  // ---- floor-1 interior: back-of-house band (south), corridor, bar ----
  {
    kit.g = G1;
    const y0 = H0, wH = 3.1;   // interior wall height (suspended ceiling below)
    // south band outer wall lining z=6.55 (inside the glass) — service rooms get a solid back wall
    wallPlain(G1, 0.25, y0, 6.55, 0, 25.5, wH, .14, M.wallIn);
    // division walls perpendicular (along z 3.4..6.55): x = -12.5, -10.25, -8, 3, 6.5, 10, 13
    for (const x of [-12.5, -10.25, -8, 3, 6.5, 10, 13]) wallPlain(G1, x, y0, 4.97, 0, .14, wH, 3.16, M.wallIn).rotation.y = PI / 2;
    // corridor south wall z=3.4 with doors: WC1 x-11.4, WC2 x-9, kitchen x-6.5 & x1.5, dish x4.7, storage x8, staff x11.5
    // build as segments: between divisions, each with its door
    const roomDoors = [
      [-12.5, -10.25, -11.4], [-10.25, -8, -9], [-8, 3, -6.5], [-8, 3, 1.5], [3, 6.5, 4.7], [6.5, 10, 8], [10, 13, 11.5],
    ];
    // wall z=3.4 spans x -12.5..13 with door openings at the positions above
    {
      const x0 = -12.5, x1 = 13, z = 3.4;
      const doors = [-11.4, -9, -6.5, 1.5, 4.7, 8, 11.5].sort((a, b) => a - b);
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
    wallPlain(G1, (2 + 12.9) / 2, y0, 2.2, 0, 10.9, wH, .12, M.wallIn);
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

  // ---- dining hall furniture (floor 1) ----
  {
    kit.g = G1;
    const y0 = H0;
    const inStair = (x, z) => x > STW.x0 - .6 && x < STW.x1 + .6 && z > STW.z0 - .6 && z < STW.z1 + .6;
    const inBar = (x, z) => x > -8.2 && x < 2.6 && z > .4 && z < 3.4;
    // round 4-seat tables in the main hall
    for (let x = -11.5; x <= 7; x += 2.9) for (const z of [-4.6, -1.6]) {
      if (inStair(x, z) || inBar(x, z)) continue;
      table4(x, y0, z, PI / 4, (Math.round(x) & 1) ? 'chair' : 'chair2');
    }
    for (let x = -12.5; x <= 5; x += 3.4) {
      if (inStair(x, 1.1) || inBar(x, 1.1)) continue;
      table4(x, y0, 1.1, 0, 'chair');
    }
    // two-seat squares along the panoramic north glass
    for (let x = -6; x <= 11; x += 3.1) {
      if (x > -10.5 && x < -5.5) continue;   // entrance zone
      table2(x, y0, -5.6, 0);
    }
    // east cap: VIP rounds + banquette curve
    table4(14.8, y0, -2.5, .4, 'chair'); table4(15.8, y0, 1.8, .9, 'chair2'); table4(13.5, y0, 4.2, .2, 'chair');
    // curved banquette along east glass
    kit.def('banq', new THREE.BoxGeometry(1.5, .5, .6).translate(0, .25, 0), M.fabric);
    kit.def('banqB', new THREE.BoxGeometry(1.5, .8, .18).translate(0, .75, 0), M.fabric);
    for (let i = 0; i < 5; i++) {
      const a = -1.1 + i * .55;
      const bx = 13 + Math.cos(a) * 5.2, bz = Math.sin(a) * 5.2;
      kit.put('banq', bx, y0, bz, -a + PI / 2); kit.put('banqB', bx + Math.cos(a) * .32, y0, bz + Math.sin(a) * .32, -a + PI / 2);
    }
    // host desk at entrance
    box(G1, 1.5, 1.05, .55, M.marble, -8, y0 + .52, -4.7);
    box(G1, .5, .32, .35, M.dark, -8.3, y0 + 1.2, -4.7, 0, false);
    // pendant lights over tables
    for (let x = -11.5; x <= 7; x += 2.9) for (const z of [-4.6, -1.6]) kit.put('pend', x, H1 - 2.3, z);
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
    // MAIN entrance (street, north): protruding glass vestibule x -9.4..-6.6, z -7..-8.7
    const vx = -8;
    box(G1, 3.0, .14, 1.9, M.alu, vx, 3.3, -7.85);                        // vestibule roof
    for (const sx of [-9.35, -6.65]) {
      const gl = box(G1, .05, 3.0, 1.8, M.glass, sx, 1.85, -7.85, 0, false); gl.castShadow = false;
    }
    makeDoor(G1, vx, .12, -8.72, 0, 2.0, 2.6, 2);                          // outer double door, faces street
    makeDoor(G1, vx, y0, -7.02, 0, 2.0, 2.5, 2);                           // inner double door
    box(G1, 2.2, .02, 1.1, M.fascia, vx, y0 + .02, -7.9, 0, false);        // mat well
    // canopy + slim columns
    const can = box(G1, 6.4, .18, 3.0, M.alu, vx, 4.35, -8.6);
    for (const sx of [-10.6, -5.4]) cyl(G1, .06, .06, 4.3, M.alu, sx, 2.2, -9.9, 10);
    // signage over main entrance
    // TSUM-side vestibule x 15.1..17.3 protruding z 6.3..8.3, doors face the gallery (+z)
    box(G1, 2.4, .14, 2.0, M.alu, -13.0, 3.2, 7.3);
    for (const sx of [-14.05, -11.95]) {
      const gl = box(G1, .05, 2.9, 1.9, M.glass, sx, 1.8, 7.3, 0, false); gl.castShadow = false;
    }
    makeDoor(G1, -13.0, .12, 8.24, 0, 1.9, 2.5, 2);                        // outer door towards gallery
    makeDoor(G1, -13.0, y0, 6.32, PI, 1.9, 2.5, 2);                        // inner door into dining
    // emergency exits: west cap + dishwashing service door
    makeDoor(G1, -19.55, y0, .8, -PI / 2, 1.1, 2.3, 1);
    makeDoor(G1, 4.75, y0, 6.5, PI, 1.0, 2.2, 1);
    // EXIT signs
    const exT = textTex([{ t: 'ВЫХОД', f: '700 90px "Segoe UI", sans-serif', c: '#30ff70', y: 120 }], 512, 220);
    const exM = signMat(exT, 0x30ff70);
    for (const [x, z, ry] of [[-19.4, .8, PI / 2], [4.75, 6.3, 0], [-8, -6.9, PI]]) {
      const sgn = new THREE.Mesh(new THREE.PlaneGeometry(.8, .34), exM);
      sgn.position.set(x, 2.75, z); sgn.rotation.y = ry; G1.add(sgn);
    }
  }

  // ================= FLOOR 2 (open dining deck) =================
  const BRX = 3;   // bridge gate x (frame t = RESTO.t + 3 = 31)
  {
    kit.g = G2;
    // structural slab + deck — with stairwell opening: build deck as ringShape minus hole
    const deckShape = shapeOf(stad(L + 1.5, W + 1.5, .4));
    deckShape.holes.push(new THREE.Path([
      new THREE.Vector2(STW.x0, -STW.z0), new THREE.Vector2(STW.x1, -STW.z0),
      new THREE.Vector2(STW.x1, -STW.z1), new THREE.Vector2(STW.x0, -STW.z1),
    ]));
    const slab = extrude(deckShape, .9, M.alu);
    slab.position.y = H1 - .9; slab.castShadow = slab.receiveShadow = true; G2.add(slab);
    const deckShape2 = shapeOf(stad(L + 1.4, W + 1.4, .4));
    deckShape2.holes.push(new THREE.Path([
      new THREE.Vector2(STW.x0, -STW.z0), new THREE.Vector2(STW.x1, -STW.z0),
      new THREE.Vector2(STW.x1, -STW.z1), new THREE.Vector2(STW.x0, -STW.z1),
    ]));
    const deck = extrude(deckShape2, .03, M.deck);
    deck.position.y = H1; deck.receiveShadow = true; G2.add(deck);
    // warm light strip under slab edge
    const stripMesh = strip(stad(L + 1.2, W + 1.2, .5).map(p => new THREE.Vector3(p[0], H1 - .92, p[1])), .03, M.warm, true);
    G2.add(stripMesh);
    // lamella fins (reference building, simplified)
    for (const [y, o] of [[H1 - 1.35, 2.6], [H1 - 1.75, 2.0]]) {
      const fin = extrude(ringShape(stad(L + o, W + o, .4), stad(L + .2, W + .2, .4)), .1, M.alu);
      fin.position.y = y; fin.castShadow = true; G2.add(fin);
    }
    // perimeter glass railing with gaps: bridge gate (north x 1..5), exterior stair arrival (west cap)
    const STAIR_A1 = PI - .6;
    const deckEdge = stad(L + 1.3, W + 1.3, 1.2);
    railing(G2, railPts(deckEdge, H1, (p) => {
      if (p[0] > BRX - 1.6 && p[0] < BRX + 1.6 && p[1] < -5) return false;
      if (p[0] < -A) { const a = Math.atan2(p[1], p[0] + A); const aa = a < 0 ? a + 2 * PI : a; if (Math.abs(aa - STAIR_A1) < .3) return false; }
      return true;
    }));
    // railing around stairwell opening
    railing(G2, [[
      new THREE.Vector3(STW.x0, H1, STW.z1), new THREE.Vector3(STW.x1, H1, STW.z1),
      new THREE.Vector3(STW.x1, H1, STW.z0), new THREE.Vector3(STW.x0, H1, STW.z0),
      new THREE.Vector3(STW.x0, H1, STW.z1),
    ]], 1.05);
    // dining zones: tables avoiding drum / spiral / stairwell / bridge gate
    const cols3 = [...Array(6)].map((_, i) => { const a = i / 6 * 2 * PI + PI / 6; return [T3.cx + Math.cos(a) * (T3.rx - 1.3), Math.sin(a) * (T3.rz - 1.3)]; });
    for (let x = -A - 3; x <= A + 2; x += 3.1) for (const z of [-3.9, 0, 3.9]) {
      if (Math.abs(x - BRX) < 2.4 && z < -1) continue;
      if (Math.hypot(x - SPX, z) < 2.9) continue;
      if (cols3.some(c => Math.hypot(x - c[0], z - c[1]) < 1.5)) continue;
      if (x > STW.x0 - 1 && x < STW.x1 + 1 && z > STW.z0 - 1.2 && z < STW.z1 + 1.2) continue;
      if (Math.hypot(Math.max(0, Math.abs(x) - A), z) > r0 - 1.3) continue;
      table4(x, H1, z, 0, (Math.round(x) & 1) ? 'chair' : 'chair2');
    }
    // sofa lounge zone (west-centre)
    kit.def('sofa', mergeGeometries([
      new THREE.BoxGeometry(1.9, .35, .8).translate(0, .35, 0),
      new THREE.BoxGeometry(1.9, .55, .2).translate(0, .75, .3),
      new THREE.BoxGeometry(.2, .55, .8).translate(-.85, .7, 0),
      new THREE.BoxGeometry(.2, .55, .8).translate(.85, .7, 0),
    ]), M.fabric2);
    for (const [x, z, ry] of [[-8, 2.2, PI], [-5.4, 2.2, PI], [-6.7, 4.6, 0]]) kit.put('sofa', x, H1, z, ry);
    box(G2, 1.2, .4, .6, M.wood, -6.7, H1 + .2, 3.4);
    // outdoor bar near drum
    box(G2, 4.2, 1.1, .8, M.wood, 6, H1 + .55, 4.9);
    box(G2, 4.4, .06, 1.0, M.marble, 6, H1 + 1.13, 4.9, 0, false);
    for (let i = 0; i < 4; i++) kit.put('stool', 4.6 + i * .95, H1, 3.9);
    // planters + shrubs along edges
    for (let x = -A + 1; x < A - 12; x += 4.2) for (const z of [-r0 - .15, r0 + .15]) {
      if (Math.abs(x - BRX) < 3 && z < 0) continue;
      kit.put('planter', x, H1, z * .97); kit.put('shrub', x, H1, z * .97);
    }
    // string lights
    for (let x = -A - 4; x <= SPX - 2; x += .7) for (const z of [-2, 2]) kit.put('bulb', x, H1 + 3.3 - .25 * Math.sin((x + A) / 3.1 * PI) ** 2, z);
    kit.def('lpost', new THREE.CylinderGeometry(.05, .05, 3.4, 8).translate(0, 1.7, 0), M.steel);
    for (let x = -A - 4; x <= SPX - 2; x += 6.2) for (const z of [-2, 2]) kit.put('lpost', x, H1, z);
  }

  // ---- wave roof over floor 2 (ROOF group; lifts in exploded view / hides in roof view) ----
  const wingX0 = -L / 2 - 1.2, wingX1 = SPX - 1.9;
  const wingHW = (x) => { const r = r0 + 1.1; const ax = Math.abs(x); return ax <= A ? r : Math.sqrt(Math.max(0, r * r - (ax - A) ** 2)); };
  const wingY = (x, z) => { const u = (x - wingX0) / (wingX1 - wingX0); return H1 + 4.0 + 1.0 * Math.sin(u * PI * 1.15 + .25) + .35 * u - .06 * z; };
  {
    kit.g = ROOF;
    const nx = 60, nzg = 16, pos = [], uv = [], idx = [];
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nzg; j++) {
      const x = wingX0 + (wingX1 - wingX0) * i / nx, hw = Math.max(.3, wingHW(x)), z = (-1 + 2 * j / nzg) * hw;
      pos.push(x, wingY(x, z), z); uv.push(x / 6, z / 1.6);
    }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nzg; j++) { const a = i * (nzg + 1) + j, b = a + nzg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    wg.setIndex(idx); wg.computeVertexNormals();
    const wing = new THREE.Mesh(wg, M.louvre); wing.castShadow = wing.receiveShadow = true; ROOF.add(wing);
    const edgeN = [], edgeS = [];
    for (let i = 0; i <= nx; i++) { const x = wingX0 + (wingX1 - wingX0) * i / nx, hw = Math.max(.3, wingHW(x)); edgeN.push(new THREE.Vector3(x, wingY(x, -hw), -hw)); edgeS.push(new THREE.Vector3(x, wingY(x, hw), hw)); }
    for (const e of [edgeN, edgeS]) {
      ROOF.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(e), 120, .09, 6), M.alu));
      ROOF.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(e.map(p => p.clone().setY(p.y - .14))), 120, .03, 4), M.warm));
    }
    kit.def('wcol', new THREE.CylinderGeometry(.11, .14, 1, 12).translate(0, .5, 0), M.alu);
    for (const x of [-15, -9, -3.5]) for (const z of [-r0 + .2, r0 - .2]) {
      const o = new THREE.Object3D(); o.position.set(x, H1, z); o.scale.set(1, wingY(x, z) - H1, 1); o.updateMatrix();
      kit.add('wcol', o.matrix.clone());
    }
  }

  // ================= FLOOR 3 (premium terrace on glass drum) =================
  {
    kit.g = G3;
    const oval = ellipse(T3.cx, 0, T3.rx, T3.rz, 72);
    const sl = extrude(shapeOf(oval), .5, M.alu);
    sl.position.y = H2 - .5; sl.castShadow = sl.receiveShadow = true; G3.add(sl);
    const dk = extrude(shapeOf(ellipse(T3.cx, 0, T3.rx - .05, T3.rz - .05, 72)), .03, M.deck);
    dk.position.y = H2; dk.receiveShadow = true; G3.add(dk);
    G3.add(strip(ellipse(T3.cx, 0, T3.rx - .3, T3.rz - .3, 64).map(p => new THREE.Vector3(p[0], H2 - .52, p[1])), .03, M.warm, true));
    // glass drum + silver rings (the reference-building cylinder)
    const drum = ellipse(T3.cx, 0, T3.rx - .9, T3.rz - .9, 72);
    const drumGlass = strip(drum.map(p => new THREE.Vector3(p[0], H1, p[1])), H2 - H1 - .5, M.glass, true);
    drumGlass.castShadow = false; G3.add(drumGlass);
    for (let y = H1 + 1.15; y < H2 - .6; y += 1.15) G3.add(strip(ellipse(T3.cx, 0, T3.rx - .85, T3.rz - .85, 72).map(p => new THREE.Vector3(p[0], y, p[1])), .12, M.alu, true));
    // drum interior: feature stair visible through glass + green wall
    box(G3, 3.4, 3.4, .3, M.plant, T3.cx + 1.5, H1 + 1.9, 1.8, .4, false);
    // structural columns ring
    kit.def('col3', new THREE.CylinderGeometry(.22, .22, H2 - H1, 16).translate(0, (H2 - H1) / 2, 0), M.white);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI + PI / 6; kit.put('col3', T3.cx + Math.cos(a) * (T3.rx - 1.3), H1, Math.sin(a) * (T3.rz - 1.3)); }
    // panoramic railing
    railing(G3, railPts(ellipse(T3.cx, 0, T3.rx - .15, T3.rz - .15, 56), H2, p => !(p[0] < T3.cx - T3.rx + 1.8 && Math.abs(p[1]) < 1.1)));
    // seating: covered zone under canopy + open-air high tables at the rim
    for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; table4(T3.cx + Math.cos(a) * 4.3, H2, Math.sin(a) * 3.3, a); }
    table4(T3.cx + .3, H2, 0, PI / 4, 'chair2');
    // premium bar on the terrace
    box(G3, 3.6, 1.1, .8, M.wood, T3.cx + 4.6, H2 + .55, -3.4, .5);
    box(G3, 3.8, .06, 1.0, M.marble, T3.cx + 4.6, H2 + 1.13, -3.4, .5, false);
    for (let i = 0; i < 3; i++) kit.put('stool', T3.cx + 3.5 + i * 1.0, H2, -4.4);
    // canopy dome + posts + festoon
    const cg = new THREE.SphereGeometry(1, 48, 12, 0, 2 * PI, 0, PI * .22);
    cg.scale(T3.rx * 1.45, 2.2, T3.rz * 1.45);
    const can = new THREE.Mesh(cg, M.canvas); can.position.set(T3.cx, H2 + 1.4, 0); can.castShadow = true; G3.add(can);
    kit.def('cpost', new THREE.CylinderGeometry(.06, .06, 3.6, 8).translate(0, 1.8, 0), M.alu);
    for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * PI; kit.put('cpost', T3.cx + Math.cos(a) * (T3.rx - .6), H2, Math.sin(a) * (T3.rz - .6)); }
    for (let i = 0; i < 40; i++) { const a = i / 40 * 2 * PI; kit.put('bulb', T3.cx + Math.cos(a) * (T3.rx - .7), H2 + 3.2, Math.sin(a) * (T3.rz - .7)); }
    // planters + drainage channel ring
    kit.def('pl2', new THREE.BoxGeometry(.9, .5, .9).translate(0, .25, 0), M.fascia);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * 2 * PI + PI / 6;
      kit.put('pl2', T3.cx + Math.cos(a) * (T3.rx - 1.1), H2, Math.sin(a) * (T3.rz - 1.1));
      kit.put('shrub', T3.cx + Math.cos(a) * (T3.rx - 1.1), H2 + .3, Math.sin(a) * (T3.rz - 1.1));
    }
    const drain = strip(ellipse(T3.cx, 0, T3.rx - .45, T3.rz - .45, 64).map(p => new THREE.Vector3(p[0], H2 + .005, p[1])), .012, M.dark, true);
    drain.scale.y = 1; G3.add(drain);
    // spiral stair 2 -> 3
    const rise = H2 - H1, n = 30;
    kit.def('spstep', new THREE.BoxGeometry(1.25, .06, .42).translate(.75, 0, 0), M.wood);
    kit.def('spPole', new THREE.CylinderGeometry(.1, .1, rise + 1.1, 12).translate(0, (rise + 1.1) / 2, 0), M.steel);
    kit.put('spPole', SPX, H1, 0);
    const hel = [];
    for (let i = 0; i < n; i++) {
      const a = PI * .1 + i / n * PI * 1.9;
      kit.put('spstep', SPX, H1 + (i + 1) * rise / n, 0, -a);
      hel.push(new THREE.Vector3(SPX + Math.cos(a) * 1.4, H1 + (i + 1) * rise / n + .95, Math.sin(a) * 1.4));
    }
    G3.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hel), 100, .03, 6), M.brass));
    const spRail = strip(hel.map(p => new THREE.Vector3(p.x, p.y - .95, p.z)), .9, M.rail);
    spRail.castShadow = false; G3.add(spRail);
    const land = new THREE.Mesh(new THREE.BoxGeometry(1.6, .1, 2.2), M.deck);
    land.position.set(SPX + 1.3, H2 - .05, 0); land.castShadow = true; G3.add(land);
  }

  // ---- exterior curved stair: street -> floor 2 (west end) ----
  const STAIR_A0 = 3 * PI / 2 - .15, STAIR_A1 = PI - .6;
  {
    kit.g = G2;
    const Rin = r0 + .9, Rout = Rin + 1.7, n = 40, cxr = -A;
    kit.def('cstep', new THREE.BoxGeometry(Rout - Rin, .1, 1).translate((Rin + Rout) / 2, 0, 0), M.stone);
    const outer = [], arc = Math.abs(STAIR_A1 - STAIR_A0) / n * (Rin + Rout) / 2;
    for (let i = 0; i < n; i++) {
      const a = STAIR_A0 + (i + .5) / n * (STAIR_A1 - STAIR_A0), y = H0 + (i + 1) * (H1 - H0) / n;
      const o = new THREE.Object3D(); o.position.set(cxr, y, 0); o.rotation.y = -a; o.scale.set(1, 1, arc * 1.05); o.updateMatrix();
      kit.add('cstep', o.matrix.clone());
      outer.push(new THREE.Vector3(cxr + Math.cos(a) * (Rout - .05), y, Math.sin(a) * (Rout - .05)));
    }
    const stRail = strip(outer, 1.0, M.rail); stRail.castShadow = false; G2.add(stRail);
    G2.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(outer.map(p => p.clone().setY(p.y + 1.0))), 100, .03, 6), M.brass));
    const str = [];
    for (let i = 0; i <= 50; i++) { const a = STAIR_A0 + i / 50 * (STAIR_A1 - STAIR_A0); str.push(new THREE.Vector3(cxr + Math.cos(a) * (Rout + .02), H0 + i / 50 * (H1 - H0) - .5, Math.sin(a) * (Rout + .02))); }
    G2.add(strip(str, .55, M.alu));
    kit.def('scol', new THREE.CylinderGeometry(.12, .12, 1, 10).translate(0, .5, 0), M.alu);
    for (let k = 1; k < 5; k++) {
      const a = STAIR_A0 + k / 5 * (STAIR_A1 - STAIR_A0), y = H0 + k / 5 * (H1 - H0);
      const o = new THREE.Object3D();
      o.position.set(cxr + Math.cos(a) * (Rin + Rout) / 2, 0, Math.sin(a) * (Rin + Rout) / 2);
      o.scale.set(1, y - .1, 1); o.updateMatrix();
      kit.add('scol', o.matrix.clone());
    }
    const la = STAIR_A1;
    const land = new THREE.Mesh(new THREE.BoxGeometry(2.4, .12, 2.2), M.stone);
    land.position.set(cxr + Math.cos(la) * (Rin + .5), H1 - .04, Math.sin(la) * (Rin + .5)); land.rotation.y = -la;
    land.castShadow = true; G2.add(land);
    // planters along the street frontage
    for (let i = 0; i < 8; i++) { kit.put('planter', -6 + i * 3.4, 0, -r0 - 3.2, 0); kit.put('shrub', -6 + i * 3.4, 0, -r0 - 3.2, rnd() * 3); }
  }

  // ---- fronton pylon + red sphere (sign tower, stays with floor 1) ----
  {
    kit.g = G1;
    const py = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 19, 40), M.louvre);
    py.scale.z = .55; py.position.set(A + r0 + .9, 9.5, 0); py.castShadow = true; G1.add(py);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(1.9, 48, 32), M.red);
    ball.position.set(A + r0 + .9, 20.6, 0); ball.castShadow = true; G1.add(ball);
    nightMats.push(M.red);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.25, .08, 8, 64), M.alu);
    ring.rotation.x = PI / 2.3; ring.position.copy(ball.position); G1.add(ring);
  }

  // ---- signage ----
  const wideT = textTex([{ t: NAME + '  ·  RESTAURANT', f: '400 84px Georgia, serif', c: '#f3dcae', y: 68 }], 2048, 128);
  const signW = signMat(wideT, 0xffcf8a);
  const pyT = textTex([{ t: NAME, f: '300 118px Georgia, serif', c: '#2a2420', y: 110 }, { t: 'RESTAURANT · ШЫМКЕНТ', f: '400 34px "Segoe UI", sans-serif', c: '#2a2420', y: 200 }], 1024, 256);
  const signP = signMat(pyT, 0x000000);
  {
    const s1 = new THREE.Mesh(new THREE.PlaneGeometry(11, .7), signW);
    s1.position.set(-3, H1 - .45, -(r0 + .82)); s1.rotation.y = PI; G1.add(s1);
    const pv = new THREE.Mesh(new THREE.PlaneGeometry(11, 2.75), signP);
    pv.rotation.set(0, 0, PI / 2); pv.position.set(A + r0 + .9, 10.5, .8); G1.add(pv);
    const pv2 = pv.clone(); pv2.rotation.set(0, PI, PI / 2); pv2.position.z = -.8; G1.add(pv2);
    out.signW = signW;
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
    // covered gallery: frame line t = gT, from TSUM face (n 0.4) to restaurant vestibule (n 20.2)
    {
      const nA = 0.5, nB = 23.0, len = nB - nA;
      const [ax, az] = F2W(gT, nA), [bx, bz] = F2W(gT, nB);
      const gx = (ax + bx) / 2, gz = (az + bz) / 2;
      const gw = GALLERY.w;
      // floor
      const fl = box(grp, gw + .6, .14, len, M.stone, gx, .07, gz);
      fl.rotation.y = T_ANGLE + PI / 2;
      // roof: flat alu + warm strip
      const rf = box(grp, gw + .8, .14, len, M.alu, gx, 3.3, gz);
      rf.rotation.y = T_ANGLE + PI / 2; rf.castShadow = true;
      const wm = box(grp, .1, .05, len - .4, M.warm, gx, 3.2, gz, 0, false);
      wm.rotation.y = T_ANGLE + PI / 2;
      for (const s of [-1, 1]) {
        const [ex, ez] = F2W(gT + s * (gw / 2 + .4), (nA + nB) / 2);
        const fb = box(grp, .07, .34, len, M.fascia, ex, 3.2, ez, 0, false);
        fb.rotation.y = T_ANGLE + PI / 2;
      }
      // posts + glass windscreens every other bay
      const gk = new Kit(grp);
      gk.def('gpost', new THREE.CylinderGeometry(.07, .07, 3.3, 10).translate(0, 1.65, 0), M.alu);
      for (let n = nA + .8; n < nB; n += 3.3) {
        for (const s of [-1, 1]) {
          const [px, pz] = F2W(gT + s * (gw / 2 + .15), n);
          gk.put('gpost', px, .1, pz);
        }
      }
      gk.build();
      for (let n = nA + 2.4; n < nB - 1; n += 6.6) {
        for (const s of [-1, 1]) {
          const [px, pz] = F2W(gT + s * (gw / 2 + .15), n);
          const gl = box(grp, .04, 1.9, 3.1, M.glass, px, 1.35, pz, 0, false);
          gl.rotation.y = T_ANGLE + PI / 2; gl.castShadow = false;
        }
      }
    }
  }

  // ---- people: diners, staff, terrace guests ----
  {
    kit.def('person', new THREE.CapsuleGeometry(.19, 1.05, 4, 8).translate(0, .72, 0), new THREE.MeshStandardMaterial({ roughness: .8 }));
    kit.def('head', new THREE.SphereGeometry(.12, 10, 8).translate(0, 1.55, 0), new THREE.MeshStandardMaterial({ color: 0xc59a78, roughness: .7 }));
    const putP = (x, y, z) => { const s = .95 + rnd() * .1; kit.put('person', x, y, z, rnd() * 6, s); kit.put('head', x, y, z, 0, s); };
    kit.g = G1;
    for (let i = 0; i < 12; i++) {
      const x = -11 + rnd() * 20, z = -5.5 + rnd() * 7;
      if (x > STW.x0 - .5 && x < STW.x1 + .5 && z > STW.z0 - .5 && z < STW.z1 + .5) continue;
      if (x > -8.2 && x < 2.6 && z > .3) continue;
      putP(x, H0, z);
    }
    putP(-8, H0, -4.1);  // host
    putP(-3.5, H0, 2.7); // bartender
    kit.g = G2;
    for (let i = 0; i < 16; i++) {
      const x = -A - 3 + rnd() * (L - 14), z = (rnd() - .5) * 9;
      if (x > STW.x0 - .5 && x < STW.x1 + .5 && z > STW.z0 - .6 && z < STW.z1 + .6) continue;
      if (Math.hypot(x - SPX, z) < 2.6) continue;
      putP(x, H1, z);
    }
    kit.g = G3;
    for (let i = 0; i < 9; i++) { const a = rnd() * 2 * PI; putP(T3.cx + Math.cos(a) * 5.4, H2, Math.sin(a) * 4.4); }
  }

  // interior lights anchors (positions in restaurant-local space)
  out.interiorLights = [
    { x: -12, y: H1 - 1.9, z: 0, i: 18 }, { x: 0, y: H1 - 1.9, z: 0, i: 18 }, { x: 7, y: H1 - 1.9, z: 0, i: 18 },
    { x: -6, y: H1 + 2.9, z: 0, i: 20 }, { x: T3.cx, y: H2 + 2.4, z: 0, i: 20 },
  ];
  return out;
}
