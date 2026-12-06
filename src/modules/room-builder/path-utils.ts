/**
 * Shared path-tracing utilities for room rendering.
 * Used by both the builder-canvas (editor) and room-base-renderer (viewer).
 */

// Canvas context interface for path tracing
export type PathCtx = {
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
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
  if (!removed?.length || (geometry && geometry !== 'rectangle')) return;
  for (const side of removed) {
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
