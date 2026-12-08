// geo.js — site frame anchored exactly on TSUM's north facade (OSM survey), measured dimensions
// Frame: origin P1 = west end of TSUM north facade; +t along facade (length 56.23 m to NE corner);
// +n across Tauke Khan Avenue towards MEGA Planet. All units metres.
export const P1 = [-8.98, -52.86];          // OSM local metres
export const DIR = [0.9571, 0.2899];        // +t in world
export const NRML = [0.2899, -0.9571];      // +n in world (towards the avenue)

export const F2W = (t, n) => [P1[0] + DIR[0] * t + NRML[0] * n, P1[1] + DIR[1] * t + NRML[1] * n];
export const W2F = (x, z) => {
  const dx = x - P1[0], dz = z - P1[1];
  return [dx * DIR[0] + dz * DIR[1], dx * NRML[0] + dz * NRML[1]];
};
export const fLine = arr => arr.map(([t, n]) => F2W(t, n));

// rotation.y for objects modelled in "facade space" (local +x = +t, local +z = towards TSUM)
export const T_ANGLE = Math.atan2(-DIR[1], DIR[0]);  // cos=ux, -sin=uz

// ---- measured / verified site dimensions (see SITE_MEASUREMENTS.md) ----
// OSM 26/2 plot footprint in frame: t 16.2-45.3, n 31.4-38.5, centre (27.8, 35.6)  [VERIFIED OSM]
// Avenue: tkS/tkN centre-lines are compressed in OSM; carriageway layout below is the
// satellite measurement (Esri z17, +-3 m): 2 x 3 lanes x 3.5 m + 3 m median = 24 m curb-to-curb.
export const ROAD = {
  southCurb: 40, medianS: 50.5, medianN: 53.5, northCurb: 64,
  southWalk: [36, 40], northWalk: [64, 68],
  lanesS: [43.5, 47], lanesN: [57, 60.5],   // dashed divider positions
  coreT: [-170, 220],                        // straightened/measured segment; OSM ribbons beyond
};
// Restaurant placement: 40 x 14 m, centre on the 26/2 plot centroid axis, tight towards TSUM
export const RESTO = {
  t: 28, n: 29,          // centre in frame
  L: 40, W: 14,          // footprint
  A: 13, B: 7,           // stadium-curve params: straight half-length A, radius B (L = 2A + 2B)
  northFace: 36, southFace: 22,
  H0: 0.35, H1: 6.8, H2: 12.4, fasciaH: 5.6,
};
// Fountain arc-square on TSUM forecourt (2GIS screenshot, estimate +-4 m; trimmed east for gallery)
export const FOUNTAIN = { t0: 12, t1: 38, n0: 8, n1: 14.5 };
// Covered gallery: restaurant south door -> TSUM NE entrance pavilion (design decision)
export const GALLERY = { t: 43, w: 3 };
// Bridge axis: perpendicular to facade at t=31, hits MEGA face ~n 84 (measured: nearest MEGA corner (35.1, 83.9))
export const BRIDGE = { t: 31, nFrom: 36.2, nTo: 83.0, deckY: 7.6, width: 4 };
// Kunaev junction centre (frame t), block service entrance
export const KUNAEV_T = 148;
export const SERVICE_T = -16.5;
