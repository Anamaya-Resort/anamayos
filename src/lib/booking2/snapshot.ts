/**
 * Small SVG floor plan for a room card on the public booking page: room outlines
 * plus every bookable place, each marked free or taken for that retreat. A queen is drawn as
 * ONE bed with two pillows (never two halves), taken if either half is (src/modules/rooms/places.ts).
 * Built from the same saved layout the Room Builder draws (room_layouts.layout_json),
 * simplified: straight walls only, no text, arrows or furniture.
 * Colours are NOT set here: elements carry classes (bk-area, bk-deck, bk-bed,
 * is-free, is-taken) that the booking page styles from its own theme.
 */
import { BED_PRESETS } from '@/modules/room-builder/types';

interface LShape { x: number; y: number; width: number; depth: number; rotation?: number; type?: string }
interface LBed { x: number; y: number; rotation?: number; bedId?: string }
export interface LayoutLite { shapes?: LShape[]; beds?: LBed[] }

const size = (t: string, w?: number | null, l?: number | null) => {
  const p = BED_PRESETS.find((b) => b.type === t) ?? BED_PRESETS[0];
  return { w: w || p.width, l: l || p.length };
};

const f = (n: number) => Number(n.toFixed(3));

function corners(x: number, y: number, w: number, h: number, deg: number): Array<[number, number]> {
  const cx = x + w / 2, cy = y + h / 2, r = (deg * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  return ([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]] as Array<[number, number]>)
    .map(([dx, dy]) => [cx + dx * c - dy * s, cy + dx * s + dy * c]);
}

export function roomSnapshotSvg(
  layout: LayoutLite | null | undefined,
  beds: Array<{ id: string; bedType: string; widthM?: number | null; lengthM?: number | null }>,
  occupied: Set<string>,
): string | null {
  if (!layout) return null;
  const byId = new Map(beds.map((b) => [b.id, b]));
  const placed = (layout.beds ?? []).filter((p) => p.bedId && byId.has(p.bedId));
  if (!placed.length) return null;

  const pts: Array<[number, number]> = [];
  const shapeEls = (layout.shapes ?? []).filter((s) => s.width > 0 && s.depth > 0).map((s) => {
    corners(s.x, s.y, s.width, s.depth, s.rotation ?? 0).forEach((p) => pts.push(p));
    const cls = s.type === 'deck' ? 'bk-deck' : 'bk-area';
    const rot = s.rotation ? ` transform="rotate(${s.rotation} ${f(s.x + s.width / 2)} ${f(s.y + s.depth / 2)})"` : '';
    return `<rect class="${cls}" x="${f(s.x)}" y="${f(s.y)}" width="${f(s.width)}" height="${f(s.depth)}" rx="0.08"${rot}/>`;
  });

  const bedEls = placed.map((p) => {
    const b = byId.get(p.bedId!)!;
    const { w, l } = size(b.bedType, b.widthM, b.lengthM);
    corners(p.x, p.y, w, l, p.rotation ?? 0).forEach((q) => pts.push(q));
    const cx = f(p.x + w / 2), cy = f(p.y + l / 2);
    const state = occupied.has(b.id) ? 'is-taken' : 'is-free';
    const n = BED_PRESETS.find((x) => x.type === b.bedType)?.pillows ?? 1;
    const gap = 0.08, pw = n > 1 ? (w - gap * (n + 1)) / n : w * 0.7, ph = Math.min(0.32, l * 0.16);
    const pillows = Array.from({ length: n }, (_, i) => {
      const px = n > 1 ? p.x + gap + i * (pw + gap) : p.x + (w - pw) / 2;
      return `<rect class="bk-pillow" x="${f(px)}" y="${f(p.y + 0.1)}" width="${f(pw)}" height="${f(ph)}" rx="0.06"/>`;
    }).join('');
    return `<g class="bk-bed ${state}" transform="rotate(${p.rotation ?? 0} ${cx} ${cy})">`
      + `<rect x="${f(p.x)}" y="${f(p.y)}" width="${f(w)}" height="${f(l)}" rx="0.1"/>${pillows}</g>`;
  });

  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const pad = 0.3;
  const x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad;
  const w = Math.max(...xs) - x0 + pad, h = Math.max(...ys) - y0 + pad;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(x0)} ${f(y0)} ${f(w)} ${f(h)}" preserveAspectRatio="xMidYMid meet" role="img" aria-hidden="true">`
    + shapeEls.join('') + bedEls.join('') + '</svg>';
}
