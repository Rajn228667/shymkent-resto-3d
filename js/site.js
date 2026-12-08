// site.js — urban environment: measured Tauke Khan Avenue, OSM buildings, TSUM & MEGA detail,
// fountain square, sidewalks, crossings, streetlights, trees, cars, people
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  scene, M, nightMats, rnd, PI, Kit, ctex, noise, laneTex, facadeTex, megaTex, tsumTex,
  flatShape, extrude, shapeOf, ribbon, offsetLine, inPoly, resample, strip, box, cyl,
  label, textTex, signMat, W2S,
} from './core.js';
import { F2W, W2F, fLine, ROAD, FOUNTAIN, RESTO, KUNAEV_T, SERVICE_T, T_ANGLE, DIR, NRML } from './geo.js';

const S = window.SITE;
const MOBILE = matchMedia('(pointer:coarse)').matches || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

export function buildSite() {
  const G = new THREE.Group(); scene.add(G);
  const out = {};

  // ---------- ground: the actual 2GIS map, 1:1 ----------
  // Georeferenced mosaics of real 2GIS tiles (z18 near / z16 far, mercator rows resampled
  // to the scene's equirectangular metre grid). Bounds in scene metres, origin at
  // lat 42.317881 / lon 69.595242 (see mapskin.py).
  const MAPB = {
    near: { x0: -419.22, x1: 372.05, z0: -455.43, z1: 330.29 },
    far: { x0: -1549.61, x1: 1163.32, z0: -1353.29, z1: 1340.63 },
  };
  const texLoader = new THREE.TextureLoader();
  function mapPlane(b, url, y, seg = 48) {
    const pos = [], uv = [], idx = [];
    for (let j = 0; j <= seg; j++) for (let i = 0; i <= seg; i++) {
      const x = b.x0 + (b.x1 - b.x0) * i / seg, z = b.z0 + (b.z1 - b.z0) * j / seg;
      pos.push(x, 0, z);
      uv.push(i / seg, 1 - j / seg);
    }
    for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) {
      const a = j * (seg + 1) + i, b2 = a + 1, c = a + seg + 1, d = c + 1;
      idx.push(a, c, b2, b2, c, d);
    }
    const g2 = new THREE.BufferGeometry();
    g2.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g2.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g2.setIndex(idx);
    g2.computeVertexNormals();
    const tx = texLoader.load(url);
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = 8;
    const m = new THREE.Mesh(g2, new THREE.MeshStandardMaterial({ map: tx, roughness: .96 }));
    m.position.y = y; m.receiveShadow = true;
    G.add(m);
    return m;
  }
  mapPlane(MAPB.far, 'data/map_far.jpg', -0.04);
  mapPlane(MAPB.near, 'data/map_near.jpg', 0.0);
  // backdrop beyond the far mosaic, tinted to the 2GIS base colour
  const far = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshStandardMaterial({ color: 0xe6e2d5, roughness: 1 }));
  far.rotation.x = -PI / 2; far.position.y = -0.09; G.add(far);

  // ---------- Tauke Khan Avenue: measured 1:1 cross-section inside the core, OSM ribbons outside ----------
  const [ct0, ct1] = ROAD.coreT;
  // clip a frame-space polyline, keep parts OUTSIDE [t0,t1]
  function trimOutside(line, t0, t1) {
    const fp = line.map(p => W2F(p[0], p[1]));
    const pieces = []; let cur = [];
    const nAt = (i, tc) => { const [ta, na] = fp[i], [tb, nb] = fp[i + 1]; const f = (tc - ta) / (tb - ta); return na + (nb - na) * f; };
    for (let i = 0; i < fp.length - 1; i++) {
      const [ta, na] = fp[i], [tb, nb] = fp[i + 1];
      const insideA = ta > t0 && ta < t1, insideB = tb > t0 && tb < t1;
      // walk the segment, splitting at boundaries
      let pts = [[ta, na]];
      for (const tc of [t0, t1]) if ((ta - tc) * (tb - tc) < 0) pts.push([tc, nAt(i, tc)]);
      pts.push([tb, nb]);
      for (let k = 0; k < pts.length - 1; k++) {
        const midT = (pts[k][0] + pts[k + 1][0]) / 2;
        const segPts = [F2W(...pts[k]), F2W(...pts[k + 1])];
        if (midT > t0 && midT < t1) { if (cur.length > 1) pieces.push(cur); cur = []; }
        else cur.push(...(cur.length ? [segPts[1]] : segPts));
      }
    }
    if (cur.length > 1) pieces.push(cur);
    return pieces;
  }
  const mid = (p) => p.reduce((s, q) => s + q[1], 0) / p.length;
  const shiftAway = (pts, d, south) => { const a = offsetLine(pts, d), b = offsetLine(pts, -d); return (mid(a) > mid(b)) === south ? a : b; };
  // the carriageway itself is drawn by the 2GIS ground map (1:1); 3D elements sit on top
  // curbs as thin raised boxes sampled along t
  {
    const curbGeo = new THREE.BoxGeometry(3.9, 0.14, 0.16);
    const curbMat = M.curbM;
    const positions = [];
    for (const n of [ROAD.southCurb, ROAD.medianS, ROAD.medianN, ROAD.northCurb])
      for (let t = ct0; t < ct1; t += 4) positions.push([t + 2, n]);
    const im = new THREE.InstancedMesh(curbGeo, curbMat, positions.length);
    const o = new THREE.Object3D();
    positions.forEach(([t, n], i) => {
      const [x, z] = F2W(t, n);
      o.position.set(x, 0.16, z); o.rotation.y = T_ANGLE; o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
    });
    im.receiveShadow = true; G.add(im);
  }
  // zebra crossings: stripes parallel to traffic, across both carriageways
  function zebra(tc, halfW = 2.2) {
    const bars = [];
    for (let n = ROAD.southCurb + 0.6; n < ROAD.northCurb - 0.4; n += 0.95) bars.push(n);
    const geo = new THREE.BoxGeometry(halfW * 2 - .8, .015, .5);
    const im = new THREE.InstancedMesh(geo, M.marking, bars.length);
    const o = new THREE.Object3D();
    bars.forEach((n, i) => {
      const [x, z] = F2W(tc, n + .2);
      o.position.set(x, 0.145, z); o.rotation.y = T_ANGLE; o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
    });
    G.add(im);
    // pedestrian crossing signs on both sides
    for (const [n, flip] of [[ROAD.southCurb - 1.2, 0], [ROAD.northCurb + 1.2, 1]]) {
      const [x, z] = F2W(tc + (flip ? -halfW - .8 : halfW + .8), n);
      cyl(G, .04, .04, 3.0, M.steel, x, 1.5, z, 8);
      const cv = ctex(128, 128, (g) => {
        g.fillStyle = '#1c5fc4'; g.fillRect(0, 0, 128, 128);
        g.fillStyle = '#fff'; g.beginPath(); g.moveTo(64, 18); g.lineTo(112, 106); g.lineTo(16, 106); g.closePath(); g.fill();
        g.fillStyle = '#1c5fc4'; g.beginPath(); g.moveTo(64, 34); g.lineTo(100, 100); g.lineTo(28, 100); g.closePath(); g.fill();
        g.fillStyle = '#111'; g.beginPath(); g.arc(64, 56, 7, 0, 7); g.fill(); g.fillRect(60, 62, 8, 26); g.fillRect(48, 66, 32, 5);
        g.fillStyle = '#fff'; for (let k = 0; k < 3; k++) g.fillRect(42 + k * 16, 92, 10, 8);
      });
      const sm = new THREE.Mesh(new THREE.BoxGeometry(.62, .62, .03), new THREE.MeshStandardMaterial({ map: cv, roughness: .5 }));
      sm.position.set(x, 2.7, z); sm.rotation.y = T_ANGLE + PI / 2 + (flip ? PI : 0); G.add(sm);
    }
  }
  zebra(-20);                    // uncontrolled crossing west of the restaurant, by the block entrance
  zebra(KUNAEV_T - 9, 2.6);      // Kunaev junction, west leg
  zebra(KUNAEV_T + 9, 2.6);      // east leg

  // traffic lights at the Kunaev junction
  {
    const housing = mergeGeometries([
      new THREE.BoxGeometry(.32, .95, .28).translate(0, 3.4, 0),
      new THREE.CylinderGeometry(.11, .11, .16, 10).rotateX(PI / 2).translate(0, 3.72, .16),
      new THREE.CylinderGeometry(.11, .11, .16, 10).rotateX(PI / 2).translate(0, 3.4, .16),
      new THREE.CylinderGeometry(.11, .11, .16, 10).rotateX(PI / 2).translate(0, 3.08, .16),
    ]);
    const lampGeo = mergeGeometries([
      new THREE.SphereGeometry(.075, 8, 6).translate(0, 3.72, .24),
    ]);
    for (const [t, n, ry] of [[KUNAEV_T - 13, ROAD.southCurb - 1, 0], [KUNAEV_T + 13, ROAD.northCurb + 1, PI], [KUNAEV_T + 13, (ROAD.medianS + ROAD.medianN) / 2, 0]]) {
      const [x, z] = F2W(t, n);
      cyl(G, .07, .09, 4.6, M.steel, x, 2.3, z, 8);
      const hm = new THREE.Mesh(housing, M.dark); hm.position.set(x, 1.2, z); hm.rotation.y = T_ANGLE + ry + PI / 2; hm.castShadow = true; G.add(hm);
      const rl = new THREE.Mesh(lampGeo, new THREE.MeshStandardMaterial({ color: 0x551111, emissive: 0xff2020, emissiveIntensity: .4 }));
      rl.position.set(x, 1.2, z); rl.rotation.y = T_ANGLE + ry + PI / 2; G.add(rl);
    }
  }

  // the two forecourt pools are demolished by the restaurant development (building footprint covers them);
  // exclusion bbox kept so OSM greenery/parking sprites do not spawn inside the site works
  const fountainPoly = fLine([[2, 1], [54, 1], [54, 23], [2, 23]]);

  // ---------- OSM buildings, with detailed TSUM & MEGA ----------
  const facCache = {};
  function facMat(kind, variant = 0) {
    const key = kind + variant; if (facCache[key]) return facCache[key];
    const pal = {
      apartments: [['#cdbfa9', '#3a4a58', 3], ['#d9cdb7', '#33424e', 3], ['#bfae96', '#2f3d48', 3]],
      retail: [['#d9d6d0', '#2e3c48', 2], ['#cfc6b8', '#30404a', 2]],
      university: [['#c9a48e', '#34434c', 3], ['#d4b8a0', '#2f3d47', 3]],
      yes: [['#c8c2b6', '#41505c', 3], ['#d2c8b4', '#3c4a54', 3], ['#b9a994', '#38454f', 3], ['#cfb9a5', '#3a4650', 3]],
    };
    const list = pal[kind] || pal.yes, c = list[variant % list.length];
    const key2 = kind + (variant % list.length);
    if (facCache[key2]) return facCache[key2];
    const day = facadeTex(c[0], c[1], c[2]), nt = facadeTex('#000', '#000', c[2], true);
    [day, nt].forEach(t => t.repeat.set(1 / 4.2, 1 / 3.2));
    const side = new THREE.MeshStandardMaterial({ map: day, roughness: .8, emissive: 0xffffff, emissiveMap: nt, emissiveIntensity: 0 });
    nightMats.push(side);
    return facCache[key2] = [new THREE.MeshStandardMaterial({ color: 0x77736b, roughness: .95 }), side];
  }
  function special(dayT, nightT, rx, ry, roof = 0x6f6a63) {
    [dayT, nightT].forEach(t => t.repeat.set(rx, ry));
    const side = new THREE.MeshStandardMaterial({ map: dayT, roughness: .55, metalness: .1, emissive: 0xffffff, emissiveMap: nightT, emissiveIntensity: 0 });
    nightMats.push(side);
    return [new THREE.MeshStandardMaterial({ color: roof, roughness: .95 }), side];
  }
  const shapeW = (b) => { const s = new THREE.Shape(b.p.map(W2S)); for (const h of b.h || []) s.holes.push(new THREE.Path(h.map(W2S))); return s; };
  let MEGA = null, TSUM = null;
  // ---- performance: ordinary buildings are merged into a handful of draw calls ----
  // each ExtrudeGeometry is non-indexed with two groups (0 = caps, 1 = walls);
  // slicing the groups apart lets us concatenate all caps and all walls per material bucket.
  const buckets = {};
  const kindOf = (b, i) => (b.t === 'apartments' ? 'apartments' : b.t === 'retail' ? 'retail' : b.t === 'university' ? 'university' : 'yes') + (i % 3);
  const addToBucket = (key, mats, geo) => {
    const bk = buckets[key] || (buckets[key] = { caps: { p: [], n: [], u: [] }, walls: { p: [], n: [], u: [] }, mats });
    const pos = geo.attributes.position.array, nor = geo.attributes.normal.array, uv = geo.attributes.uv.array;
    for (const grp of geo.groups) {
      const dst = grp.materialIndex === 0 ? bk.caps : bk.walls;
      for (let v = grp.start; v < grp.start + grp.count; v++) {
        dst.p.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
        dst.n.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]);
        dst.u.push(uv[v * 2], uv[v * 2 + 1]);
      }
    }
  };
  S.b.forEach((b, i) => {
    const isMega = b.n === 'Мега Планет', isTsum = b.n === 'ЦУМ';
    let h = Math.max(3.2, b.lv * 3.2), mats;
    if (isMega) { h = 22; mats = special(megaTex(false), megaTex(true), 1 / 16, 1 / 5.5); MEGA = b; }
    else if (isTsum) { h = 19; mats = special(tsumTex(false), tsumTex(true), 1 / 7, 1 / 4.75, 0x8a7d70); TSUM = b; }
    else mats = facMat(b.t === 'apartments' ? 'apartments' : b.t === 'retail' ? 'retail' : b.t === 'university' ? 'university' : 'yes', i);
    if (!isMega && !isTsum) {
      const g = new THREE.ExtrudeGeometry(shapeW(b), { depth: h, bevelEnabled: false, curveSegments: 24 });
      g.rotateX(-PI / 2);
      addToBucket(mats[1].uuid, mats, g);
      g.dispose();
      return;
    }
    const m = extrude(shapeW(b), h, mats); m.castShadow = m.receiveShadow = true; G.add(m);
    if (isMega) {
      const cx = b.p.reduce((s, p) => s + p[0], 0) / b.p.length, cz = b.p.reduce((s, p) => s + p[1], 0) / b.p.length;
      const big = b.p.map(p => [cx + (p[0] - cx) * 1.06, cz + (p[1] - cz) * 1.06]);
      const roof = extrude(new THREE.Shape(big.map(W2S)), .8, M.alu); roof.position.y = h + 1.6; roof.castShadow = true; G.add(roof);
      const gap = extrude(new THREE.Shape(b.p.map(p => [cx + (p[0] - cx) * .97, cz + (p[1] - cz) * .97]).map(W2S)), 1.6, [M.dark, M.dark]); gap.position.y = h; G.add(gap);
      const plinth = extrude(new THREE.Shape(b.p.map(p => [cx + (p[0] - cx) * 1.005, cz + (p[1] - cz) * 1.005]).map(W2S)), 4.5, [M.dark, new THREE.MeshPhysicalMaterial({ color: 0x5f8590, roughness: .08, metalness: .3, envMapIntensity: 1.5 })]); G.add(plinth);
    }
    if (isTsum) {
      const par = extrude(shapeW(b), 1.2, [new THREE.MeshStandardMaterial({ color: 0x8a7d70 }), new THREE.MeshStandardMaterial({ color: 0xc89a86, roughness: .7 })]);
      par.position.y = h; G.add(par);
    }
  });
  // emit merged city geometry: 2 draw calls per material bucket instead of ~740
  for (const key of Object.keys(buckets)) {
    const bk = buckets[key];
    for (const [part, mat] of [['caps', bk.mats[0]], ['walls', bk.mats[1]]]) {
      const d = bk[part];
      if (!d.p.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(d.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(d.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(d.u, 2));
      const m = new THREE.Mesh(g, mat);
      m.castShadow = m.receiveShadow = true;
      G.add(m);
    }
  }
  out.MEGA = MEGA; out.TSUM = TSUM;

  // roof signage: TSUM + MEGA
  {
    const tsT = textTex([{ t: 'ШЫМКЕНТ', f: '700 150px Georgia, serif', c: '#d8262a', y: 160, s: 'rgba(255,40,40,.6)' }, { t: 'САУДА ҮЙІ · ЦУМ', f: '600 64px "Segoe UI", sans-serif', c: '#1c3f8f', y: 50 }], 1024, 256);
    const ts = new THREE.Mesh(new THREE.PlaneGeometry(22, 5.5), signMat(tsT, 0xffffff));
    const [x, z] = F2W(20, .6);
    ts.position.set(x, 19 + 1.2 + 2.6, z);
    ts.rotation.y = Math.atan2(NRML[0], NRML[1]);
    G.add(ts);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(22.4, .15, .15), M.steel);
    fr.position.set(x, 20.3, z); fr.rotation.y = ts.rotation.y; G.add(fr);
    if (MEGA) {
      const nearW = F2W(31, 84);
      const mt = textTex([{ t: 'MEGA', f: '800 150px "Segoe UI", sans-serif', c: '#d8262a', y: 120, x: 330 }, { t: 'PLANET', f: '800 150px "Segoe UI", sans-serif', c: '#1d3d8f', y: 120, x: 760 }], 1100, 230);
      edgeSign(MEGA.p, [nearW[0] - 14, nearW[1] - 2], signMat(mt, 0xffffff), 19, 4, 16.5, .6);
      const kp = textTex([{ t: 'KINOPARK 5', f: '800 120px "Segoe UI", sans-serif', c: '#e23b6d', y: 110 }], 900, 220);
      edgeSign(MEGA.p, [nearW[0] + 26, nearW[1] + 8], signMat(kp, 0xffffff), 14, 3.4, 9.5, .6);
    }
  }
  function edgeSign(poly, near, mat, w, h, y, outD = .25) {
    let best = null;
    const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cz = poly.reduce((s, p) => s + p[1], 0) / poly.length;
    for (let i = 0; i < poly.length - 1; i++) {
      const a = poly[i], b = poly[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < w * .4) continue;
      let t = ((near[0] - a[0]) * (b[0] - a[0]) + (near[1] - a[1]) * (b[1] - a[1])) / (l * l);
      t = Math.min(1 - w / 2 / l, Math.max(w / 2 / l, t));
      const px = a[0] + (b[0] - a[0]) * t, pz = a[1] + (b[1] - a[1]) * t;
      const d = Math.hypot(px - near[0], pz - near[1]);
      if (!best || d < best.d) best = { d, px, pz, a, b, l };
    }
    if (!best) return;
    let nx = -(best.b[1] - best.a[1]) / best.l, nz = (best.b[0] - best.a[0]) / best.l;
    if ((best.px - cx) * nx + (best.pz - cz) * nz < 0) { nx = -nx; nz = -nz; }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(best.px + nx * outD, y, best.pz + nz * outD);
    m.rotation.y = Math.atan2(nx, nz); G.add(m);
    return m;
  }

  // ---------- trees, lamps, benches, bins ----------
  const tk = new Kit(G);
  tk.def('trunk', new THREE.CylinderGeometry(.13, .2, 3.2, 7).translate(0, 1.6, 0), M.trunk);
  tk.def('crown', (() => {
    const gs = [];
    for (let i = 0; i < 4; i++) { const s = new THREE.IcosahedronGeometry(1.5 + rnd() * .7, MOBILE ? 2 : 3); s.translate((rnd() - .5) * 1.6, 4.1 + rnd() * 1.2, (rnd() - .5) * 1.6); gs.push(s); }
    return mergeGeometries(gs);
  })(), new THREE.MeshStandardMaterial({ color: 0x4d6e2c, roughness: .95 }));
  tk.def('lamp', mergeGeometries([
    new THREE.CylinderGeometry(.08, .12, 9, 8).translate(0, 4.5, 0),
    new THREE.BoxGeometry(2.2, .08, .1).translate(1.1, 9, 0),
  ]), M.steel);
  tk.def('lhead', new THREE.BoxGeometry(.7, .14, .3).translate(2.0, 8.9, 0), M.warm, false);
  tk.def('bench', mergeGeometries([
    new THREE.BoxGeometry(1.9, .07, .55).translate(0, .45, 0),
    new THREE.BoxGeometry(1.9, .5, .06).translate(0, .75, -.26),
    new THREE.BoxGeometry(.06, .45, .5).translate(-.8, .22, 0),
    new THREE.BoxGeometry(.06, .45, .5).translate(.8, .22, 0),
  ]), M.wood);
  tk.def('bin', new THREE.CylinderGeometry(.26, .22, .7, 10).translate(0, .35, 0), M.dark);
  tk.def('shrubB', (() => { const s = new THREE.IcosahedronGeometry(.55, 1); s.scale(1.4, .7, .9); s.translate(0, .45, 0); return s; })(), M.plant);

  // exclusion zones: restaurant footprint+margin, fountain, buildings, bridge corridor
  const resPoly = (() => {
    const p = [];
    for (let i = 0; i < 40; i++) {
      const a = i / 40 * 2 * PI;
      p.push(F2W(RESTO.t + Math.cos(a) * (RESTO.L / 2 + 4), RESTO.n + Math.sin(a) * (RESTO.W / 2 + 3) * -1));
    }
    return p;
  })();
  const blocked = (x, z) => inPoly(x, z, resPoly) || inPoly(x, z, fountainPoly) || S.b.some(b => inPoly(x, z, b.p));
  const bridgeLine = (x, z) => { const [t, n] = W2F(x, z); return n > 30 && n < 100 && Math.abs(t - 31) < 5; };
  const tree = (x, z, sc) => { tk.put('trunk', x, 0, z, rnd() * 6, sc); tk.put('crown', x, 0, z, rnd() * 6, sc); };

  // rows along both sidewalks of the avenue core (tree pits at kerb edge)
  for (const [nRow, flip] of [[ROAD.southCurb - .7, 0], [ROAD.northCurb + .7, 1]]) {
    for (let t = ct0 + 6; t < ct1; t += 12) {
      if (Math.abs(t - (-20)) < 4 || Math.abs(t - (KUNAEV_T - 9)) < 4 || Math.abs(t - (KUNAEV_T + 9)) < 4) continue; // crossings
      if (!flip && t > 13 && t < 26) continue;   // restaurant main entrance frontage
      if (!flip && t > 38 && t < 48) continue;   // gallery frontage
      if (Math.abs(t - SERVICE_T) < 4 && !flip) continue;
      const [x, z] = F2W(t + (flip ? 5 : 0), nRow);
      if (blocked(x, z) || bridgeLine(x, z)) continue;
      tree(x, z, .8 + rnd() * .35);
    }
    for (let t = ct0 + 20; t < ct1; t += 32) {
      const [x, z] = F2W(t, nRow + (flip ? .8 : -.8));
      if (bridgeLine(x, z)) continue;
      const ry = T_ANGLE + (flip ? -PI / 2 : PI / 2);
      tk.put('lamp', x, 0, z, ry); tk.put('lhead', x, 0, z, ry);
    }
  }
  // median shrubs + small trees
  const nM = (ROAD.medianS + ROAD.medianN) / 2;
  for (let t = ct0 + 4; t < ct1; t += 3.2) {
    if (Math.abs(t - KUNAEV_T) < 12 || Math.abs(t - (-20)) < 3 || Math.abs(t - (KUNAEV_T - 9)) < 3 || Math.abs(t - (KUNAEV_T + 9)) < 3) continue;
    if (Math.abs(t - 31) < 3.4) continue; // bridge pier zone
    const [x, z] = F2W(t, nM);
    tk.put('shrubB', x, .2, z, rnd() * 6, .9 + rnd() * .3);
  }
  for (let t = ct0 + 15; t < ct1; t += 27) {
    if (Math.abs(t - KUNAEV_T) < 13) continue;
    const [x, z] = F2W(t, nM);
    tree(x, z, .55 + rnd() * .2);
  }
  // double-arm median lamps
  for (let t = ct0 + 10; t < ct1; t += 36) {
    const [x, z] = F2W(t, nM);
    tk.put('lamp', x, .2, z, T_ANGLE + PI / 2);
    tk.put('lamp', x, .2, z, T_ANGLE - PI / 2);
    tk.put('lhead', x, .2, z, T_ANGLE + PI / 2);
    tk.put('lhead', x, .2, z, T_ANGLE - PI / 2);
  }
  // OSM grass/park trees beyond the core
  for (const a of S.a) if (a.t.landuse === 'grass' || a.t.natural === 'wood' || a.t.leisure === 'park' || a.t.landuse === 'forest') {
    const xs = a.p.map(p => p[0]), zs = a.p.map(p => p[1]);
    const area = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...zs) - Math.min(...zs));
    const n = Math.min(MOBILE ? 90 : 220, Math.round(area / (a.t.leisure === 'park' || a.t.natural === 'wood' ? 70 : 160)));
    for (let i = 0; i < n * 2; i++) {
      const x = Math.min(...xs) + rnd() * (Math.max(...xs) - Math.min(...xs)), z = Math.min(...zs) + rnd() * (Math.max(...zs) - Math.min(...zs));
      const [ft, fn] = W2F(x, z);
      if (fn > ROAD.southWalk[0] - 1.5 && fn < ROAD.northWalk[1] + 1.5 && ft > ct0 && ft < ct1) continue; // keep off road/sidewalks in core
      if (inPoly(x, z, a.p) && !blocked(x, z) && !bridgeLine(x, z)) tree(x, z, .8 + rnd() * .5);
    }
  }
  // benches + bins along south sidewalk facing the avenue, and around the fountain square
  for (let t = -8; t < 60; t += 16) {
    if (Math.abs(t - 20) < 5 || Math.abs(t - 43) < 4) continue; // keep entrance + gallery clear
    const [x, z] = F2W(t, ROAD.southWalk[0] + .7);
    tk.put('bench', x, 0, z, T_ANGLE + PI, 1);
    const [bx, bz] = F2W(t + 2.2, ROAD.southWalk[0] + .7);
    tk.put('bin', bx, 0, bz, 0, 1);
  }
  for (let t = FOUNTAIN.t0 + 2; t < FOUNTAIN.t1 - 1; t += 9) {
    const [x, z] = F2W(t, FOUNTAIN.n1 + 1.6);
    if (blocked(x, z)) continue;
    tk.put('bench', x, 0, z, T_ANGLE, 1);
  }
  tk.build();
  { const c = new THREE.Color(); if (tk.parts.crown.meshes) for (const im of tk.parts.crown.meshes) for (let i = 0; i < im.count; i++) { c.setHSL(.24 + rnd() * .06, .45 + rnd() * .15, .26 + rnd() * .1); im.setColorAt(i, c); } }

  // ---------- parked cars along the service entrance + Mega forecourt ----------
  // (static, simple boxes instanced with the moving-car geometry below)

  // ---------- moving cars on the measured lanes ----------
  const carGeo = mergeGeometries([
    new THREE.BoxGeometry(4.4, .62, 1.82).translate(0, .6, 0),
    new THREE.BoxGeometry(2.3, .1, 1.6).translate(-.25, 1.47, 0),
  ]);
  const cabGeo = new THREE.CylinderGeometry(.8, 1.15, .55, 4, 1).rotateY(PI / 4).scale(1.45, 1, .95).translate(-.25, 1.18, 0);
  const wheelGeo = mergeGeometries([[-1.35, .82], [1.35, .82], [-1.35, -.82], [1.35, -.82]].map(([x, z]) => new THREE.CylinderGeometry(.34, .34, .24, 14).rotateX(PI / 2).translate(x, .34, z)));
  function laneStraight(n, dirSign) {
    const a = F2W(ct0, n), b = F2W(ct1, n);
    const pts = dirSign > 0 ? [a, b] : [b, a];
    const l = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
    return { seg: [{ a: pts[0], b: pts[1], l, s: 0 }], tot: l };
  }
  const lanes = [];
  for (const n of [41.75, 45.25, 48.75]) lanes.push(laneStraight(n, +1));   // south carriageway, eastbound
  for (const n of [55.25, 58.75, 62.25]) lanes.push(laneStraight(n, -1));  // north carriageway, westbound
  const cars = [];
  lanes.forEach(ln => { for (let i = 0; i < (MOBILE ? 9 : 15); i++) cars.push({ ln, s: rnd() * ln.tot, v: 10 + rnd() * 6 }); });
  const carIM = new THREE.InstancedMesh(carGeo, new THREE.MeshStandardMaterial({ metalness: .6, roughness: .3 }), cars.length);
  carIM.castShadow = true; G.add(carIM);
  const cabIM = new THREE.InstancedMesh(cabGeo, new THREE.MeshStandardMaterial({ color: 0x0d1116, metalness: .9, roughness: .08 }), cars.length);
  G.add(cabIM);
  const whIM = new THREE.InstancedMesh(wheelGeo, new THREE.MeshStandardMaterial({ color: 0x111111, roughness: .8 }), cars.length);
  G.add(whIM);
  { const c = new THREE.Color(); const pal = [0xffffff, 0x111111, 0xb9bcc0, 0x24324a, 0x6b6e72, 0x7a1d1d, 0xe9e6dd, 0x2d3d2f]; cars.forEach((_, i) => { c.set(pal[i % pal.length]); carIM.setColorAt(i, c); }); }
  const dummy = new THREE.Object3D();
  function updCars(dt) {
    cars.forEach((c, i) => {
      c.s = (c.s + c.v * dt) % c.ln.tot;
      const sg = c.ln.seg[0], t = c.s / sg.l;
      dummy.position.set(sg.a[0] + (sg.b[0] - sg.a[0]) * t, .12, sg.a[1] + (sg.b[1] - sg.a[1]) * t);
      dummy.rotation.y = -Math.atan2(sg.b[1] - sg.a[1], sg.b[0] - sg.a[0]);
      dummy.updateMatrix();
      carIM.setMatrixAt(i, dummy.matrix); cabIM.setMatrixAt(i, dummy.matrix); whIM.setMatrixAt(i, dummy.matrix);
    });
    carIM.instanceMatrix.needsUpdate = cabIM.instanceMatrix.needsUpdate = whIM.instanceMatrix.needsUpdate = true;
  }
  updCars(0);
  out.updCars = updCars;

  // ---------- people on sidewalks, crossing, forecourt ----------
  const pk = new Kit(G);
  pk.def('person', new THREE.CapsuleGeometry(.19, 1.05, 4, 8).translate(0, .72, 0), new THREE.MeshStandardMaterial({ roughness: .8 }));
  pk.def('head', new THREE.SphereGeometry(.12, 10, 8).translate(0, 1.55, 0), M.skin);
  const putP = (x, y, z) => { const s = .95 + rnd() * .1; pk.put('person', x, y, z, rnd() * 6, s); pk.put('head', x, y, z, 0, s); };
  for (let i = 0; i < 22; i++) { const t = ct0 + 30 + rnd() * (ct1 - ct0 - 60); const n = rnd() > .5 ? ROAD.southWalk[0] + rnd() * 3 : ROAD.northWalk[0] + rnd() * 3; const [x, z] = F2W(t, n); putP(x, .1, z); }
  for (let i = 0; i < 6; i++) { const [x, z] = F2W(-20 + (rnd() - .5) * 3, ROAD.southCurb + 2 + rnd() * 20); putP(x, .15, z); }   // on the zebra
  for (let i = 0; i < 10; i++) { const [x, z] = F2W(FOUNTAIN.t0 + rnd() * (FOUNTAIN.t1 - FOUNTAIN.t0), FOUNTAIN.n1 + 1 + rnd() * 5); if (!blocked(x, z)) putP(x, .1, z); }
  for (let i = 0; i < 8; i++) { const [x, z] = F2W(26 + rnd() * 12, 69 + rnd() * 12); putP(x, .1, z); }  // mega forecourt
  pk.build();
  {
    const c = new THREE.Color(); const pal = [0x2b2f3a, 0x8c2f2f, 0xe8e2d4, 0x3d5a80, 0x5b4a3a, 0x1f1f1f, 0xb8a07a];
    if (pk.parts.person.meshes) for (const im of pk.parts.person.meshes) for (let i = 0; i < im.count; i++) { c.set(pal[(i * 3 + im.count) % pal.length]); im.setColorAt(i, c); }
  }

  // ---------- labels ----------
  const [rcx, rcz] = F2W(RESTO.t, RESTO.n);
  label(G, 'Ресторан · 52 м', rcx, 27, rcz, 1.1, '#f1dfb8');
  if (MEGA) { const cx = MEGA.p.reduce((s, p) => s + p[0], 0) / MEGA.p.length, cz = MEGA.p.reduce((s, p) => s + p[1], 0) / MEGA.p.length; label(G, 'ТРЦ «Мега Планет»', cx, 34, cz, 1.2); }
  if (TSUM) { const cx = TSUM.p.reduce((s, p) => s + p[0], 0) / TSUM.p.length, cz = TSUM.p.reduce((s, p) => s + p[1], 0) / TSUM.p.length; label(G, 'ЦУМ', cx - 25, 34, cz + 10, 1.2); }
  { const [x, z] = F2W(-60, 52); label(G, 'проспект Тауке хана', x, 3, z, .8, '#ddd'); }

  return out;
}
