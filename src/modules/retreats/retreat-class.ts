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
