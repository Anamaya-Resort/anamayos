/**
 * Wall geometry utilities — wall segment generation, projection, nearest-wall search.
 * Used by builder-canvas for door/window snapping and bed constraints.
 */

import { WALL_THICKNESS_M } from './colors';
import type { LayoutShape } from './types';
import { quarterStraightSides } from './path-utils';

/** A wall segment defined by two points */
export interface WallSegment {
  x1: number; y1: number; x2: number; y2: number;
  /** Part of a curved wall (C-Room arc): no windows there */
  curved?: boolean;
}

/** Number of arc segments to approximate a circle wall */
const CIRCLE_WALL_SEGMENTS = 24;

/** Get wall segments of a shape (in meters), offset inward by half wall thickness */
export function getShapeWalls(shape: LayoutShape): WallSegment[] {
  const { x, y, width, depth } = shape;
  const hw = (shape.type === 'deck' ? WALL_THICKNESS_M / 2 : WALL_THICKNESS_M) / 2;
  const geo = shape.geometry;

  if (geo === 'circle') {
    const cx = x + width / 2, cy = y + depth / 2;
    const r = Math.min(width, depth) / 2 - hw;
    const segs: WallSegment[] = [];
    for (let i = 0; i < CIRCLE_WALL_SEGMENTS; i++) {
      const a1 = (i / CIRCLE_WALL_SEGMENTS) * Math.PI * 2;
      const a2 = ((i + 1) / CIRCLE_WALL_SEGMENTS) * Math.PI * 2;
      segs.push({ x1: cx + r * Math.cos(a1), y1: cy + r * Math.sin(a1), x2: cx + r * Math.cos(a2), y2: cy + r * Math.sin(a2) });
    }
    return segs;
  }

  if (geo === 'quarter') {
    // C-Room: two straight walls at the corner + the curved wall, as short pieces
    const corner = shape.quarterCorner ?? 'bl';
    const mx = corner === 'br' || corner === 'tr', my = corner === 'tl' || corner === 'tr';
    const P = (u: number, v: number) => ({ x: x + (mx ? width - u : u), y: y + (my ? depth - v : v) });
    const segs: WallSegment[] = [];
    const removed = shape.removedWalls ?? [];
    const straight = quarterStraightSides(corner);
    const vert = straight.find((s) => s === 'left' || s === 'right')!;
    const horiz = straight.find((s) => s === 'top' || s === 'bottom')!;
    const c = P(hw, depth - hw), a = P(hw, 0), b = P(width, depth - hw);
    if (!removed.includes(vert as never)) segs.push({ x1: a.x, y1: a.y, x2: c.x, y2: c.y });
    if (!removed.includes(horiz as never)) segs.push({ x1: c.x, y1: c.y, x2: b.x, y2: b.y });
    const rx = width - hw, ry = depth - hw, n = Math.ceil(CIRCLE_WALL_SEGMENTS / 4);
    for (let i = 0; i < n; i++) {
      const t1 = (i / n) * Math.PI / 2, t2 = ((i + 1) / n) * Math.PI / 2;
      const p1 = P(rx * Math.cos(t1), depth - ry * Math.sin(t1)), p2 = P(rx * Math.cos(t2), depth - ry * Math.sin(t2));
      segs.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, curved: true });
    }
    return segs;
  }

  if (geo === 'semicircle') {
    const cx = x + width / 2, cy = y + depth;
    const r = Math.min(width / 2, depth) - hw;
    const segs: WallSegment[] = [];
    const halfSegs = Math.ceil(CIRCLE_WALL_SEGMENTS / 2);
    for (let i = 0; i < halfSegs; i++) {
      const a1 = Math.PI + (i / halfSegs) * Math.PI;
      const a2 = Math.PI + ((i + 1) / halfSegs) * Math.PI;
      segs.push({ x1: cx + r * Math.cos(a1), y1: cy + r * Math.sin(a1), x2: cx + r * Math.cos(a2), y2: cy + r * Math.sin(a2) });
    }
    segs.push({ x1: x + width - hw, y1: y + depth - hw, x2: x + hw, y2: y + depth - hw });
    return segs;
  }

  const sides: WallSegment[] = [
    { x1: x, y1: y + hw, x2: x + width, y2: y + hw },
    { x1: x + width - hw, y1: y, x2: x + width - hw, y2: y + depth },
    { x1: x + width, y1: y + depth - hw, x2: x, y2: y + depth - hw },
    { x1: x + hw, y1: y + depth, x2: x + hw, y2: y },
  ];
  // Walls taken away with the Wall Remover don't exist for doors, windows or bed snapping.
  const order = ['top', 'right', 'bottom', 'left'];
  return sides.filter((_, i) => !shape.removedWalls?.includes(order[i] as never));
}

/** Project point onto a line segment, return projected point and distance */
export function projectOntoSegment(px: number, py: number, seg: WallSegment): { x: number; y: number; dist: number; t: number } {
  const dx = seg.x2 - seg.x1, dy = seg.y2 - seg.y1;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return { x: seg.x1, y: seg.y1, dist: Math.sqrt((px - seg.x1) ** 2 + (py - seg.y1) ** 2), t: 0 };
  const t = Math.max(0, Math.min(1, ((px - seg.x1) * dx + (py - seg.y1) * dy) / len2));
  const projX = seg.x1 + t * dx, projY = seg.y1 + t * dy;
  const dist = Math.sqrt((px - projX) ** 2 + (py - projY) ** 2);
  return { x: projX, y: projY, dist, t };
}

/** Find the nearest wall segment to a point across all shapes, within maxDist (meters) */
export function findNearestWall(px: number, py: number, shapes: LayoutShape[], maxDist: number, straightOnly = false): { seg: WallSegment; proj: { x: number; y: number; t: number } } | null {
  let best: { seg: WallSegment; proj: { x: number; y: number; t: number }; dist: number } | null = null;
  for (const shape of shapes) {
    for (const seg of getShapeWalls(shape)) {
      if (straightOnly && seg.curved) continue;
      const proj = projectOntoSegment(px, py, seg);
      if (proj.dist < maxDist && (!best || proj.dist < best.dist)) {
        best = { seg, proj: { x: proj.x, y: proj.y, t: proj.t }, dist: proj.dist };
      }
    }
  }
  return best ? { seg: best.seg, proj: best.proj } : null;
}

/** Which straight wall of a rectangle shape a point (meters) is on, within `tolerance` meters
 *  of the wall band; null if none, or the shape isn't a rectangle. Used by the Wall Remover. */
export function wallSideAt(shape: LayoutShape, px: number, py: number, tolerance: number): 'top' | 'right' | 'bottom' | 'left' | null {
  if (shape.geometry && shape.geometry !== 'rectangle' && shape.geometry !== 'quarter') return null;
  // C-Room: only its two straight walls can be removed
  const allowed = shape.geometry === 'quarter' ? quarterStraightSides(shape.quarterCorner) : null;
  const t = shape.type === 'deck' ? WALL_THICKNESS_M / 2 : WALL_THICKNESS_M;
  const lx = px - shape.x, ly = py - shape.y;
  const { width: w, depth: d } = shape;
  if (lx < -tolerance || ly < -tolerance || lx > w + tolerance || ly > d + tolerance) return null;
  // Distance from the point to the middle line of each wall band
  const cands: Array<['top' | 'right' | 'bottom' | 'left', number, boolean]> = [
    ['top', Math.abs(ly - t / 2), lx >= t && lx <= w - t],
    ['bottom', Math.abs(ly - (d - t / 2)), lx >= t && lx <= w - t],
    ['left', Math.abs(lx - t / 2), ly >= t && ly <= d - t],
    ['right', Math.abs(lx - (w - t / 2)), ly >= t && ly <= d - t],
  ];
  let best: ['top' | 'right' | 'bottom' | 'left', number] | null = null;
  for (const [side, dist, along] of cands) {
    if (allowed && !allowed.includes(side)) continue;
    if (along && dist <= t / 2 + tolerance && (!best || dist < best[1])) best = [side, dist];
  }
  return best ? best[0] : null;
}
