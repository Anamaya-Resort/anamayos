/**
 * Bed snapping — constrains bed placement to inside room walls.
 * Supports rectangle, circle, and semicircle room geometries.
 */

import { WALL_THICKNESS_M } from './colors';
import type { LayoutShape } from './types';

/** Snap a bed (top-left corner) to the nearest valid position inside a room shape */
export function snapBedInsideWalls(
  shapes: LayoutShape[],
  bedX: number, bedY: number, bedW: number, bedH: number,
): { x: number; y: number } {
  if (shapes.length === 0) return { x: bedX, y: bedY };

  // The room under the bed's centre wins (Geoff, 2026-Dec-06: beds couldn't go into a separate loft).
  // Keep the bed inside that room on each side it fits; if it's bigger than the room one way, let it
  // sit where it was dropped on that axis instead of throwing it into another room.
  const bcx = bedX + bedW / 2, bcy = bedY + bedH / 2;
  const under = [...shapes].reverse().find((s) =>
    bcx >= s.x && bcx <= s.x + s.width && bcy >= s.y && bcy <= s.y + s.depth);
  if (under && under.geometry !== 'circle' && under.geometry !== 'semicircle') {
    const x = under.width >= bedW ? Math.max(under.x, Math.min(bedX, under.x + under.width - bedW)) : bedX;
    const y = under.depth >= bedH ? Math.max(under.y, Math.min(bedY, under.y + under.depth - bedH)) : bedY;
    return { x, y };
  }

  let bx = bedX, by = bedY, bd = Infinity;

  for (const s of shapes) {
    const geo = s.geometry;

    if (geo === 'circle') {
      const cx = s.x + s.width / 2, cy = s.y + s.depth / 2;
      const innerR = Math.min(s.width, s.depth) / 2 - WALL_THICKNESS_M;
      if (innerR < Math.max(bedW, bedH) / 2) continue;

      let bCx = bedX + bedW / 2, bCy = bedY + bedH / 2;
      for (let iter = 0; iter < 5; iter++) {
        let maxOvershoot = 0, worstDx = 0, worstDy = 0;
        for (const [ox, oy] of [[0, 0], [bedW, 0], [0, bedH], [bedW, bedH]]) {
          const px = bCx - bedW / 2 + ox, py = bCy - bedH / 2 + oy;
          const dx = px - cx, dy = py - cy;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist > innerR) {
            const overshoot = dist - innerR;
            if (overshoot > maxOvershoot) { maxOvershoot = overshoot; worstDx = dx / dist; worstDy = dy / dist; }
          }
        }
        if (maxOvershoot <= 0.001) break;
        bCx -= worstDx * maxOvershoot;
        bCy -= worstDy * maxOvershoot;
      }
      const sx = bCx - bedW / 2, sy = bCy - bedH / 2;
      const d = (sx - bedX) ** 2 + (sy - bedY) ** 2;
      if (d < bd) { bd = d; bx = sx; by = sy; }

    } else if (geo === 'semicircle') {
      const cx = s.x + s.width / 2, cy = s.y + s.depth;
      const innerR = Math.min(s.width / 2, s.depth) - WALL_THICKNESS_M;
      if (innerR < Math.max(bedW, bedH) / 2) continue;

      let bCx = bedX + bedW / 2, bCy = bedY + bedH / 2;
      for (let iter = 0; iter < 5; iter++) {
        let maxOvershoot = 0, worstDx = 0, worstDy = 0;
        for (const [ox, oy] of [[0, 0], [bedW, 0], [0, bedH], [bedW, bedH]]) {
          const px = bCx - bedW / 2 + ox, py = bCy - bedH / 2 + oy;
          const dx = px - cx, dy = py - cy;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist > innerR) {
            const overshoot = dist - innerR;
            if (overshoot > maxOvershoot) { maxOvershoot = overshoot; worstDx = dx / dist; worstDy = dy / dist; }
          }
          const bottomWall = cy - WALL_THICKNESS_M;
          if (py > bottomWall) {
            const ov = py - bottomWall;
            if (ov > maxOvershoot) { maxOvershoot = ov; worstDx = 0; worstDy = 1; }
          }
        }
        if (maxOvershoot <= 0.001) break;
        bCx -= worstDx * maxOvershoot;
        bCy -= worstDy * maxOvershoot;
      }
      const sx = bCx - bedW / 2, sy = bCy - bedH / 2;
      const d = (sx - bedX) ** 2 + (sy - bedY) ** 2;
      if (d < bd) { bd = d; bx = sx; by = sy; }

    } else {
      // Rectangle
      if (s.width < bedW || s.depth < bedH) continue;
      const cx = Math.max(s.x, Math.min(bedX, s.x + s.width - bedW));
      const cy = Math.max(s.y, Math.min(bedY, s.y + s.depth - bedH));
      const d = (cx - bedX) ** 2 + (cy - bedY) ** 2;
      if (d < bd) { bd = d; bx = cx; by = cy; }
    }
  }

  // Fits nowhere: leave it where it was dropped (never force it into the first room)
  return bd === Infinity ? { x: bedX, y: bedY } : { x: bx, y: by };
}
