import type { RoomData } from './types';

/**
 * The places you can actually book in a room (Geoff, 2026-Dec-09): a single bed, a day bed, or a
 * WHOLE queen. A queen is stored as two Queen Half beds (so a couple can each be recorded on a side)
 * but is never sold or shown as half a bed: it is taken if either half has someone in it.
 * Extra beds (including the Extra half of a queen, used by hand e.g. four friends) are not places.
 * Split King beds stay two places: they are real separate beds that can be pushed together.
 */
export interface Place {
  /** The bed that stands for the place (a queen's first half). */
  id: string;
  bedType: string;
  /** Every bed record inside the place (a queen: both halves). */
  bedIds: string[];
  widthM: number | null;
  lengthM: number | null;
}

export function placesOf(room: Pick<RoomData, 'beds' | 'pairs'>): Place[] {
  const queens = (room.pairs ?? []).filter((p) => p.kind === 'queen_shared');
  const inQueen = new Map<string, [string, string]>();
  for (const q of queens) { inQueen.set(q.bedA, [q.bedA, q.bedB]); inQueen.set(q.bedB, [q.bedA, q.bedB]); }
  const out: Place[] = [];
  const seen = new Set<string>();
  for (const b of room.beds) {
    if (seen.has(b.id)) continue;
    const q = inQueen.get(b.id);
    if (q) {
      q.forEach((id) => seen.add(id));
      const halves = q.map((id) => room.beds.find((x) => x.id === id)).filter(Boolean);
      if (halves.every((h) => h!.isExtra)) continue;
      const first = room.beds.find((x) => x.id === q[0]) ?? b;
      out.push({ id: first.id, bedType: 'queen', bedIds: [...q], widthM: null, lengthM: null });
      continue;
    }
    seen.add(b.id);
    if (b.isExtra) continue;
    out.push({ id: b.id, bedType: b.bedType, bedIds: [b.id], widthM: b.widthM, lengthM: b.lengthM });
  }
  return out;
}

/** Plain words for a room's beds, e.g. "1 queen bed", "King or 2 singles", "2 singles + 1 queen". */
export function bedSummary(room: Pick<RoomData, 'beds' | 'pairs'>): string {
  const places = placesOf(room);
  const kings = (room.pairs ?? []).filter((p) => p.kind === 'split_king'
    && places.some((x) => x.id === p.bedA) && places.some((x) => x.id === p.bedB));
  const n = (t: string) => places.filter((p) => p.bedType === t).length;
  const queens = n('queen'), singles = n('single_long') + n('single') + n('twin'), day = n('bali_sofa');
  const parts: string[] = [];
  if (kings.length === 1 && singles === 2 && !queens && !day) return 'King or 2 singles';
  if (singles) parts.push(`${singles} single${singles > 1 ? 's' : ''}`);
  if (queens) parts.push(`${queens} queen`);
  if (day) parts.push(`${day} day bed`);
  const other = places.length - singles - queens - day;
  if (other > 0) parts.push(`${other} bed${other > 1 ? 's' : ''}`);
  if (parts.length === 1 && queens === 1) return '1 queen bed';
  return parts.join(' + ');
}
