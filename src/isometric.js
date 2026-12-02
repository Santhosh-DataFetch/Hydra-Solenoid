import { ISO_METRICS } from './config.js';

/**
 * Converts 3D isometric world coordinates (wx, wy, wz) into 2D logical diorama coordinates.
 * Uses exact 2:1 isometric diamond projection.
 */
export function worldToIso(wx, wy, wz = 0) {
  const x = (wx - wy) * ISO_METRICS.HALF_W;
  const y = (wx + wy) * ISO_METRICS.HALF_H - wz;
  return { x, y };
}

/**
 * Converts logical diorama coordinates (ix, iy) back to ground-plane world coordinates (wz = 0).
 */
export function isoToWorld(ix, iy) {
  const a = ix / ISO_METRICS.HALF_W;
  const b = iy / ISO_METRICS.HALF_H;
  return {
    wx: (a + b) * 0.5,
    wy: (b - a) * 0.5,
  };
}

/**
 * Computes deterministic depth-sort key for painter's algorithm ordering.
 */
export function getDepthKey(wx, wy, layerOffset = 0) {
  return wx + wy + layerOffset;
}
