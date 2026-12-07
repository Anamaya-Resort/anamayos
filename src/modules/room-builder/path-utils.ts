/**
 * Shared path-tracing utilities for room rendering.
 * Used by both the builder-canvas (editor) and room-base-renderer (viewer).
 */

// Canvas context interface for path tracing
export type PathCtx = {
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  bezierCurveTo(cp1x: number, cp1y: number, cp2x: number, cp2y: number, x: number, y: number): void;
  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void;
  arc(x: number, y: number, radius: number, startAngle: number, endAngle: number, ccw?: boolean): void;
  closePath(): void;
};
export type PathCtxNoBegin = Omit<PathCtx, 'beginPath'>;

/** Parse a wallCurves entry (supports old number format and new {offset, along} format) */
export function parseWallCurve(val: number | { offset: number; along: number } | undefined): { offset: number; along: number } {
  if (val === undefined || val === 0) return { offset: 0, along: 0.5 };
  if (typeof val === 'number') return { offset: val, along: 0.5 };
  return val;
}

/** Trace the INNER wall path (inset by wall thickness).
 *  Counter-clockwise winding so evenodd fill creates a hole when combined with the outer path.
 *  Does NOT call beginPath() — must be called after traceShapePath on the same context. */
export function traceInnerPath(ctx: PathCtxNoBegin, sw: number, sh: number, curves: Record<string, { offset: number; along: number } | number> | undefined, scale: number, wallPx: number, geometry?: string) {
  const w = wallPx;
  if (geometry?.startsWith('quarter')) { traceQuarter(ctx, sw, sh, geometry.slice(8) || 'bl', w, false); return; }

  if (geometry === 'circle') {
    const cx = sw / 2, cy = sh / 2;
    const r = Math.min(sw, sh) / 2 - w;
    if (r > 0) { ctx.moveTo(cx + r, cy); ctx.arc(cx, cy, r, 0, Math.PI * 2, true); }
    ctx.closePath();
    return;
  }

  if (geometry === 'semicircle') {
    const cx = sw / 2, cy = sh;
    const r = Math.min(sw / 2, sh) - w;
    if (r > 0) { ctx.moveTo(cx - r, cy - w); ctx.arc(cx, cy, r, Math.PI, 0, true); ctx.lineTo(cx + r, cy - w); }
    ctx.closePath();
    return;
  }

  const top = parseWallCurve(curves?.top);
  const right = parseWallCurve(curves?.right);
  const bottom = parseWallCurve(curves?.bottom);
  const left = parseWallCurve(curves?.left);

  ctx.moveTo(w, w);
  if (left.offset) { ctx.quadraticCurveTo(-left.offset * scale + w, (sh - 2 * w) * (1 - left.along) + w, w, sh - w); } else { ctx.lineTo(w, sh - w); }
  if (bottom.offset) { ctx.quadraticCurveTo((sw - 2 * w) * (1 - bottom.along) + w, sh + bottom.offset * scale - w, sw - w, sh - w); } else { ctx.lineTo(sw - w, sh - w); }
  if (right.offset) { ctx.quadraticCurveTo(sw + right.offset * scale - w, (sh - 2 * w) * right.along + w, sw - w, w); } else { ctx.lineTo(sw - w, w); }
  if (top.offset) { ctx.quadraticCurveTo((sw - 2 * w) * top.along + w, -top.offset * scale + w, w, w); } else { ctx.lineTo(w, w); }
  ctx.closePath();
}

/** Trace just the inner path as a standalone path (with beginPath). Used for grid clipping. */
export function traceInnerPathStandalone(ctx: PathCtx, sw: number, sh: number, curves: Record<string, { offset: number; along: number } | number> | undefined, scale: number, wallPx: number, geometry?: string) {
  const w = wallPx;
  ctx.beginPath();
  if (geometry?.startsWith('quarter')) { traceQuarter(ctx, sw, sh, geometry.slice(8) || 'bl', w, true); return; }

  if (geometry === 'circle') {
    const cx = sw / 2, cy = sh / 2;
    const r = Math.min(sw, sh) / 2 - w;
    if (r > 0) { ctx.moveTo(cx + r, cy); ctx.arc(cx, cy, r, 0, Math.PI * 2); }
    ctx.closePath();
    return;
  }

  if (geometry === 'semicircle') {
    const cx = sw / 2, cy = sh;
    const r = Math.min(sw / 2, sh) - w;
    if (r > 0) { ctx.moveTo(cx + r, cy - w); ctx.arc(cx, cy, r, 0, Math.PI); ctx.lineTo(cx - r, cy - w); }
    ctx.closePath();
    return;
  }

  const top = parseWallCurve(curves?.top);
  const right = parseWallCurve(curves?.right);
  const bottom = parseWallCurve(curves?.bottom);
  const left = parseWallCurve(curves?.left);

  ctx.moveTo(w, w);
  if (top.offset) { ctx.quadraticCurveTo((sw - 2 * w) * top.along + w, -top.offset * scale + w, sw - w, w); } else { ctx.lineTo(sw - w, w); }
  if (right.offset) { ctx.quadraticCurveTo(sw + right.offset * scale - w, (sh - 2 * w) * right.along + w, sw - w, sh - w); } else { ctx.lineTo(sw - w, sh - w); }
  if (bottom.offset) { ctx.quadraticCurveTo((sw - 2 * w) * (1 - bottom.along) + w, sh + bottom.offset * scale - w, w, sh - w); } else { ctx.lineTo(w, sh - w); }
  if (left.offset) { ctx.quadraticCurveTo(-left.offset * scale + w, (sh - 2 * w) * (1 - left.along) + w, w, w); } else { ctx.lineTo(w, w); }
  ctx.closePath();
}

/** Build the shape path on a canvas context. Used for both clipFunc and border sceneFunc. */
export function traceShapePath(ctx: PathCtx, sw: number, sh: number, curves: Record<string, { offset: number; along: number } | number> | undefined, scale: number, geometry?: string) {
  ctx.beginPath();
  if (geometry?.startsWith('quarter')) { traceQuarter(ctx, sw, sh, geometry.slice(8) || 'bl', 0, true); return; }

  if (geometry === 'circle') {
    const cx = sw / 2, cy = sh / 2, r = Math.min(sw, sh) / 2;
    ctx.moveTo(cx + r, cy); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.closePath();
    return;
  }

  if (geometry === 'semicircle') {
    const cx = sw / 2, cy = sh, r = Math.min(sw / 2, sh);
    ctx.moveTo(cx + r, cy); ctx.arc(cx, cy, r, 0, Math.PI); ctx.closePath();
    return;
  }

  const top = parseWallCurve(curves?.top);
  const right = parseWallCurve(curves?.right);
  const bottom = parseWallCurve(curves?.bottom);
  const left = parseWallCurve(curves?.left);

  ctx.moveTo(0, 0);
  if (top.offset) { ctx.quadraticCurveTo(sw * top.along, -top.offset * scale, sw, 0); } else { ctx.lineTo(sw, 0); }
  if (right.offset) { ctx.quadraticCurveTo(sw + right.offset * scale, sh * right.along, sw, sh); } else { ctx.lineTo(sw, sh); }
  if (bottom.offset) { ctx.quadraticCurveTo(sw * (1 - bottom.along), sh + bottom.offset * scale, 0, sh); } else { ctx.lineTo(0, sh); }
  if (left.offset) { ctx.quadraticCurveTo(-left.offset * scale, sh * (1 - left.along), 0, 0); } else { ctx.lineTo(0, 0); }
  ctx.closePath();
}

// ── Removed walls (Wall Remover) ──

/** The strip a removed wall occupies, in shape-local px: it runs between the inner lines of the
 *  two walls next to it, so the corner pieces stay. Returns null for a curved wall (not removable). */
function removedWallStrip(side: string, sw: number, sh: number, w: number, curves: Record<string, { offset: number; along: number } | number> | undefined): [number, number, number, number] | null {
  if (parseWallCurve(curves?.[side]).offset) return null;
  if (side === 'top') return [w, 0, sw - w, w];
  if (side === 'bottom') return [w, sh - w, sw - w, sh];
  if (side === 'left') return [0, w, w, sh - w];
  if (side === 'right') return [sw - w, w, sw, sh - w];
  return null;
}

/** Add each removed wall's strip as a clockwise sub-path (no beginPath).
 *  After the outer+inner wall ring this cuts the strip out of an evenodd fill;
 *  after the inner floor path it widens a nonzero clip so the floor shows there. */
export function traceRemovedWalls(ctx: PathCtxNoBegin, sw: number, sh: number, wallPx: number, removed: string[] | undefined, curves?: Record<string, { offset: number; along: number } | number>, geometry?: string) {
  if (!removed?.length) return;
  const isQuarter = geometry?.startsWith('quarter');
  if (geometry && geometry !== 'rectangle' && !isQuarter) return;
  const allowed = isQuarter ? quarterStraightSides(geometry!.slice(8)) : null;
  for (const side of removed) {
    if (allowed && !allowed.includes(side)) continue; // the curved wall can't be removed
    const r = removedWallStrip(side, sw, sh, wallPx, curves);
    if (!r) continue;
    const [x0, y0, x1, y1] = r;
    ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y1); ctx.lineTo(x0, y1); ctx.closePath();
  }
}

/** Outer outline of a rectangle shape drawn side by side, leaving out removed walls (with beginPath).
 *  Used for the viewer's thin outline stroke. */
export function traceOutlineSkipping(ctx: PathCtx, sw: number, sh: number, curves: Record<string, { offset: number; along: number } | number> | undefined, scale: number, removed: string[]) {
  ctx.beginPath();
  const top = parseWallCurve(curves?.top), right = parseWallCurve(curves?.right);
  const bottom = parseWallCurve(curves?.bottom), left = parseWallCurve(curves?.left);
  if (!removed.includes('top')) { ctx.moveTo(0, 0); if (top.offset) ctx.quadraticCurveTo(sw * top.along, -top.offset * scale, sw, 0); else ctx.lineTo(sw, 0); }
  if (!removed.includes('right')) { ctx.moveTo(sw, 0); if (right.offset) ctx.quadraticCurveTo(sw + right.offset * scale, sh * right.along, sw, sh); else ctx.lineTo(sw, sh); }
  if (!removed.includes('bottom')) { ctx.moveTo(sw, sh); if (bottom.offset) ctx.quadraticCurveTo(sw * (1 - bottom.along), sh + bottom.offset * scale, 0, sh); else ctx.lineTo(0, sh); }
  if (!removed.includes('left')) { ctx.moveTo(0, sh); if (left.offset) ctx.quadraticCurveTo(-left.offset * scale, sh * (1 - left.along), 0, 0); else ctx.lineTo(0, 0); }
}

// ── C-Room (quarter) ──
// Geometry is passed as 'quarter-<corner>' (see geoKey) so the trace functions know the corner.

/** The geometry string the trace functions expect for a shape. */
export function geoKey(shape: { geometry?: string; quarterCorner?: string }): string | undefined {
  return shape.geometry === 'quarter' ? `quarter-${shape.quarterCorner ?? 'bl'}` : shape.geometry;
}

/** The two straight walls of a C-Room with this corner. */
export function quarterStraightSides(corner: string | undefined): string[] {
  switch (corner ?? 'bl') {
    case 'tl': return ['top', 'left'];
    case 'tr': return ['top', 'right'];
    case 'br': return ['right', 'bottom'];
    default: return ['left', 'bottom'];
  }
}

const K = 0.5523; // cubic bezier constant for a quarter ellipse

/** Trace a C-Room outline drawn with its corner at bottom-left of a W x D box, inset by `inset`,
 *  then mirrored to the real corner. `cw` picks the screen winding (true = clockwise). */
function traceQuarter(ctx: PathCtxNoBegin, sw: number, sh: number, corner: string, inset: number, cw: boolean) {
  const mx = corner === 'br' || corner === 'tr', my = corner === 'tl' || corner === 'tr';
  const P = (u: number, v: number): [number, number] => [mx ? sw - u : u, my ? sh - v : v];
  const t = inset;
  const a = sw - t, b = sh - t; // ellipse radii about the corner (0, sh)
  // Canonical points (corner bottom-left): A top end of the left wall, C the corner, B right end of the bottom wall
  const A = P(t, sh - b), C = P(t, sh - t), B = P(a, sh - t);
  const c1 = P(a, sh - K * b), c2 = P(K * a, sh - b); // arc controls from B to A
  const d1 = P(K * a, sh - b), d2 = P(a, sh - K * b); // arc controls from A to B
  // Canonical order A -> C -> B -> arc -> A runs counter-clockwise on screen; a single mirror flips it.
  const ccwCanon = !(mx !== my);
  if (cw !== ccwCanon) {
    ctx.moveTo(...A); ctx.lineTo(...C); ctx.lineTo(...B); ctxBez(ctx, c1, c2, A);
  } else {
    ctx.moveTo(...A); ctxBez(ctx, d1, d2, B); ctx.lineTo(...C); ctx.lineTo(...A);
  }
  ctx.closePath();
}
function ctxBez(ctx: PathCtxNoBegin, c1: [number, number], c2: [number, number], e: [number, number]) {
  ctx.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], e[0], e[1]);
}

/** A room's outer edges in meters, including any wall bulged outward with a curve
 *  (Geoff, 2026-Dec-07: snapshots cut off Ananda's bulging wall). Generous by design. */
export function shapeBounds(s: { x: number; y: number; width: number; depth: number; wallCurves?: Record<string, { offset: number; along: number } | number> }): { x: number; y: number; r: number; b: number } {
  let x = s.x, y = s.y, r = s.x + s.width, b = s.y + s.depth;
  for (const [side, raw] of Object.entries(s.wallCurves ?? {})) {
    const off = Math.abs(parseWallCurve(raw).offset);
    if (!off) continue;
    if (side === 'top') y = Math.min(y, s.y - off);
    else if (side === 'bottom') b = Math.max(b, s.y + s.depth + off);
    else if (side === 'left') x = Math.min(x, s.x - off);
    else if (side === 'right') r = Math.max(r, s.x + s.width + off);
  }
  return { x, y, r, b };
}
