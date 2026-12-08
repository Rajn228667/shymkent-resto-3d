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
// Restaurant placement: 40 x 14 m on the real 26/2 strip (OSM t 16.2-45.3 x n 31.4-38.5),
// centred on its axis and fronting Tauke Khan Avenue (north face flush with the existing line)
export const RESTO = {
  t: 28, n: 31.5,        // centre in frame
  L: 52, W: 14,          // footprint — occupies the full 26/2 strip frontage (frame t 2-54)
  A: 13, B: 7,           // stadium-curve params: straight half-length A, radius B (L = 2A + 2B)
  northFace: 38.5, southFace: 24.5,
  H0: 0.35, H1: 6.8, H2: 12.4, fasciaH: 5.6,
};
// TSUM forecourt fountains — measured from the real 2GIS z18 map by pixel scan (see SITE_MEASUREMENTS)
export const FOUNTAIN = { pools: [
  { t0: 18.4, t1: 27.6, n0: 9.2, n1: 18.9 },   // ~9 x 10 m
  { t0: 28.2, t1: 44.8, n0: 9.5, n1: 19.5 },   // ~17 x 10 m
] };
// Covered gallery: restaurant south door -> TSUM NE entrance pavilion (design decision)
export const GALLERY = { t: 43, w: 3 };
// Bridge axis: perpendicular to facade at t=31, hits MEGA face ~n 84 (measured: nearest MEGA corner (35.1, 83.9))
export const BRIDGE = { t: 31, nFrom: 38.7, nTo: 83.0, deckY: 7.6, width: 4 };
// Kunaev junction centre (frame t), block service entrance
export const KUNAEV_T = 148;
export const SERVICE_T = -16.5;
