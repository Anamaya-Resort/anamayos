/**
 * Retreat class shown on the retreats list. Order of checks matters:
 * a teacher training is always YTT; a Private/Independent tag (set in
 * retreat_type_custom) beats Retreat Guru's "special" category, because
 * "we help them book" weeks such as Mystic Rapture sit on the Specials page
 * but are really a Private or Independent rental. Everything else is an
 * in-house retreat, which the owners call "Anamaya".
 */
export type RetreatClass = 'ytt' | 'private' | 'independent' | 'special' | 'anamaya';

export function retreatClass(r: Record<string, unknown>): RetreatClass {
  const cats = ((r.categories as string[] | null) ?? []).map((c) => c.toLowerCase());
  const name = String(r.name ?? '');
  if (cats.includes('ytt') || /teacher training|\bytt\b/i.test(name)) return 'ytt';
  const custom = String(r.retreat_type_custom ?? '').toLowerCase();
  if (custom === 'private') return 'private';
  if (custom === 'independent') return 'independent';
  if (cats.includes('special')) return 'special';
  return 'anamaya';
}

/** Category tags already expressed by the Class column, so not repeated as badges. */
export const CLASS_TAGS = new Set(['ytt', 'special', 'private', 'independent']);

const DAY = 86_400_000;

/** Longer than one week (a normal retreat is 7 nights, Saturday to Saturday). */
export function isLong(r: Record<string, unknown>): boolean {
  const s = r.start_date as string | null;
  const e = r.end_date as string | null;
  if (!s || !e) return false;
  return (Date.parse(e) - Date.parse(s)) / DAY > 8;
}

/**
 * Order rows by date and mark runs of retreats whose dates overlap.
 * Upcoming retreats come first, soonest at the top; past ones follow,
 * most recent first; undated ones last. Two retreats overlap when one
 * starts before the other ends (a Saturday checkout and checkin is not
 * an overlap). Returns each row with its overlap-group position.
 */
export interface OrderedRow {
  r: Record<string, unknown>;
  groupStart: boolean;
  groupEnd: boolean;
  inGroup: boolean;
  firstPast: boolean;
}

export function orderByDate(rows: Array<Record<string, unknown>>, today: string): OrderedRow[] {
  const start = (r: Record<string, unknown>) => (r.start_date as string | null) ?? '';
  const end = (r: Record<string, unknown>) => (r.end_date as string | null) ?? start(r);
  const upcoming = rows.filter((r) => start(r) && end(r) >= today).sort((a, b) => start(a).localeCompare(start(b)) || end(a).localeCompare(end(b)));
  const past = rows.filter((r) => start(r) && end(r) < today).sort((a, b) => start(b).localeCompare(start(a)) || end(b).localeCompare(end(a)));
  const undated = rows.filter((r) => !start(r));

  const mark = (list: Array<Record<string, unknown>>): OrderedRow[] => {
    // Build overlap groups on an ascending copy, then map back.
    const asc = [...list].sort((a, b) => start(a).localeCompare(start(b)));
    const groupOf = new Map<Record<string, unknown>, number>();
    let g = -1;
    let maxEnd = '';
    for (const r of asc) {
      if (g < 0 || start(r) >= maxEnd) { g++; maxEnd = end(r); } else if (end(r) > maxEnd) maxEnd = end(r);
      groupOf.set(r, g);
    }
    const size = new Map<number, number>();
    for (const v of groupOf.values()) size.set(v, (size.get(v) ?? 0) + 1);
    return list.map((r, i) => {
      const gi = groupOf.get(r) ?? -1;
      const inGroup = (size.get(gi) ?? 0) > 1;
      return {
        r, inGroup, firstPast: false,
        groupStart: inGroup && (i === 0 || groupOf.get(list[i - 1]) !== gi),
        groupEnd: inGroup && (i === list.length - 1 || groupOf.get(list[i + 1]) !== gi),
      };
    });
  };

  const pastRows = mark(past);
  if (pastRows.length) pastRows[0].firstPast = true;
  return [...mark(upcoming), ...pastRows, ...undated.map((r) => ({ r, groupStart: false, groupEnd: false, inGroup: false, firstPast: false }))];
}

/**
 * Teacher names for the list, one per line. Linked teachers first (lead,
 * then co-leaders in order). A Private or Independent week named
 * "Private - Kate Hunt" shows the name(s) from its title, because the
 * linked contact is often whoever paid in WeTravel (sometimes a company).
 */
export function teacherNames(r: Record<string, unknown>): string[] {
  const cls = retreatClass(r);
  const title = String(r.name ?? '');
  const m = title.match(/^(private|independent)\s*-\s*(.+)$/i);
  if ((cls === 'private' || cls === 'independent') && m) {
    return m[2].split(/\s+&(?:amp;)?\s+|\s+and\s+/i).map((s) => s.trim()).filter(Boolean);
  }
  type T = { role?: string; sort_order?: number | null; persons?: { full_name?: string } | null };
  const linked = ((r.retreat_teachers as T[] | null) ?? [])
    .slice()
    .sort((a, b) => (a.role === 'lead' ? 0 : 1) - (b.role === 'lead' ? 0 : 1) || (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .map((t) => t.persons?.full_name)
    .filter((n): n is string => !!n);
  if (linked.length) return Array.from(new Set(linked));
  const leader = (r.persons as { full_name?: string } | null)?.full_name;
  return leader ? [leader] : [];
}

/** Confirmed bookings (guests) on the retreat. The page query only embeds confirmed ones. */
export function bookedCount(r: Record<string, unknown>): number {
  return ((r.bookings as Array<{ room_id: string | null }> | null) ?? []).length;
}

export interface RoomOcc { id: string; name: string; regular_occupancy: number | null; max_occupancy: number | null; room_group?: string | null }

/**
 * Guest spots still for sale at each room's REGULAR occupancy (Geoff,
 * 2026-Dec-03), so it counts people like the Booked column does.
 * Uses the live Retreat Guru check for which rooms are still open: an open
 * room offers its regular occupancy minus guests already in it (Casita and
 * Gaia sell by the bed); a room Retreat Guru shows as taken offers 0.
 * Retreat Guru room names ("Casita, by the bed") are matched to ours by
 * their first word, which is unique per room. Null when there's no live data.
 */
export function spotsLeft(r: Record<string, unknown>, rooms: RoomOcc[]): number | null {
  const l = r.lodging_availability as Array<{ name?: string; available?: boolean }> | null;
  if (!Array.isArray(l) || l.length === 0) return null;
  const first = (s: string) => s.trim().split(/[\s,]+/)[0].toLowerCase();
  const byWord = new Map(rooms.map((rm) => [first(rm.name), rm]));
  const inRoom = new Map<string, number>();
  for (const b of (r.bookings as Array<{ room_id: string | null }> | null) ?? []) {
    if (b.room_id) inRoom.set(b.room_id, (inRoom.get(b.room_id) ?? 0) + 1);
  }
  let spots = 0;
  for (const lodging of l) {
    if (!lodging.available) continue;
    const rm = byWord.get(first(lodging.name ?? ''));
    const regular = rm?.regular_occupancy ?? rm?.max_occupancy ?? 1;
    spots += Math.max(0, regular - (rm ? inRoom.get(rm.id) ?? 0 : 0));
  }
  return spots;
}

/**
 * Rooms a class gets by default in the Rooms Allotment panel (Geoff, 2026-Dec-08):
 * Private = the whole resort, Independent = the Lower rooms, everything else = the Upper rooms.
 */
export function defaultRoomGroup(c: RetreatClass): 'all' | 'lower' | 'upper' {
  return c === 'private' ? 'all' : c === 'independent' ? 'lower' : 'upper';
}
