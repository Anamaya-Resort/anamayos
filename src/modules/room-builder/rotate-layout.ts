/**
 * Turn the WHOLE layout 90° about the centre of its rooms (Geoff, 2026-Dec-07: Shift+Ctrl+[ / ]).
 * Rooms, beds, furniture, walls, doors, windows, arrows and text all move together.
 * Rooms are boxes, so they turn in 90° steps (width and depth swap). Text stays upright.
 * Semicircle rooms can't face sideways, so they move with everything but keep facing the same way.
 */
import { BED_PRESETS, type LayoutShape, type LayoutBedPlacement, type LayoutFurniture, type LayoutLabel, type LayoutOpening, type LayoutArrow, type LayoutWall } from './types';

export interface RotatableLayout {
  shapes: LayoutShape[];
  bedPlacements: LayoutBedPlacement[];
  furniture: LayoutFurniture[];
  labels: LayoutLabel[];
  openings: LayoutOpening[];
  arrows: LayoutArrow[];
  walls: LayoutWall[];
}

const CORNER_CW: Record<string, string> = { bl: 'tl', tl: 'tr', tr: 'br', br: 'bl' };
const CORNER_CCW: Record<string, string> = { tl: 'bl', tr: 'tl', br: 'tr', bl: 'br' };
const SIDE_CW: Record<string, string> = { top: 'right', right: 'bottom', bottom: 'left', left: 'top' };
const SIDE_CCW: Record<string, string> = { right: 'top', bottom: 'right', left: 'bottom', top: 'left' };

/** dir 1 = clockwise, -1 = counter-clockwise. bedTypeOf gives each placed bed's type (for its size). */
export function rotateLayout(l: RotatableLayout, dir: 1 | -1, bedTypeOf: (bedId: string) => string | undefined): RotatableLayout {
  if (l.shapes.length === 0 && l.bedPlacements.length === 0 && l.walls.length === 0) return l;
  // Pivot: centre of everything with a box (rooms, else walls)
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const grow = (x: number, y: number) => { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); };
  for (const s of l.shapes) { grow(s.x, s.y); grow(s.x + s.width, s.y + s.depth); }
  if (l.shapes.length === 0) for (const w of l.walls) { grow(w.x1, w.y1); grow(w.x2, w.y2); }
  if (!isFinite(minX)) return l;
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;

  // Screen y points down, so clockwise is (dx, dy) -> (-dy, dx)
  const pt = (x: number, y: number) => {
    const dx = x - cx, dy = y - cy;
    return dir === 1 ? { x: cx - dy, y: cy + dx } : { x: cx + dy, y: cy - dx };
  };
  const rot = (deg: number) => (((deg + dir * 90) % 360) + 360) % 360;
  const corners = dir === 1 ? CORNER_CW : CORNER_CCW;
  const sides = dir === 1 ? SIDE_CW : SIDE_CCW;

  const shapes = l.shapes.map((s) => {
    const c = pt(s.x + s.width / 2, s.y + s.depth / 2);
    if (s.geometry === 'semicircle') return { ...s, x: c.x - s.width / 2, y: c.y - s.depth / 2 };
    const ox = s.titleOffsetX ?? 0, oy = s.titleOffsetY ?? 0;
    const wallCurves = s.wallCurves
      ? Object.fromEntries(Object.entries(s.wallCurves).map(([k, v]) => [sides[k] ?? k, v]))
      : s.wallCurves;
    return {
      ...s,
      x: c.x - s.depth / 2, y: c.y - s.width / 2, width: s.depth, depth: s.width,
      titleOffsetX: dir === 1 ? -oy : oy, titleOffsetY: dir === 1 ? ox : -ox,
      quarterCorner: s.quarterCorner || s.geometry === 'quarter' ? corners[s.quarterCorner ?? 'bl'] as LayoutShape['quarterCorner'] : s.quarterCorner,
      removedWalls: s.removedWalls?.map((w) => sides[w]) as LayoutShape['removedWalls'],
      wallCurves,
    };
  });

  // Beds turn about their own centre
  const bedPlacements = l.bedPlacements.map((bp) => {
    const preset = BED_PRESETS.find((p) => p.type === bedTypeOf(bp.bedId));
    const w = preset?.width ?? 1, len = preset?.length ?? 2;
    const c = pt(bp.x + w / 2, bp.y + len / 2);
    return { ...bp, x: c.x - w / 2, y: c.y - len / 2, rotation: rot(bp.rotation) };
  });

  // Furniture turns about its top-left corner (how it's drawn)
  const furniture = l.furniture.map((f) => { const p = pt(f.x, f.y); return { ...f, x: p.x, y: p.y, rotation: rot(f.rotation ?? 0) }; });
  const labels = l.labels.map((t) => { const p = pt(t.x, t.y); return { ...t, x: p.x, y: p.y }; });
  const seg = <T extends { x1: number; y1: number; x2: number; y2: number }>(o: T): T => {
    const a = pt(o.x1, o.y1), b = pt(o.x2, o.y2);
    return { ...o, x1: a.x, y1: a.y, x2: b.x, y2: b.y };
  };
  const openings = l.openings.map((o) => {
    const out = seg(o);
    if (o.wallX1 !== undefined && o.wallY1 !== undefined && o.wallX2 !== undefined && o.wallY2 !== undefined) {
      const a = pt(o.wallX1, o.wallY1), b = pt(o.wallX2, o.wallY2);
      Object.assign(out, { wallX1: a.x, wallY1: a.y, wallX2: b.x, wallY2: b.y });
    }
    if (o.arcCx !== undefined && o.arcCy !== undefined) { const c = pt(o.arcCx, o.arcCy); Object.assign(out, { arcCx: c.x, arcCy: c.y }); }
    return out;
  });
  return { shapes, bedPlacements, furniture, labels, openings, arrows: l.arrows.map(seg), walls: l.walls.map(seg) };
}
