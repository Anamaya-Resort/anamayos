import { retreatClass } from './retreat-class';

/**
 * Open slots (Geoff, 2026-Dec-03): every Saturday-to-Saturday week has two
 * halves, each with its own rooms and yoga deck. A slot nobody has taken is
 * shown on the list as "Available" so it isn't forgotten.
 *
 * Who takes what: a Private week takes the whole resort; an Independent
 * takes the lower half unless marked otherwise (resort_half); Anamaya and
 * Special retreats take the upper half, or the lower one if the upper is
 * already taken. Teacher trainings run on their own track (the team sheet
 * keeps them on separate tabs), so they don't fill a half.
 */
export type Half = 'upper' | 'lower' | 'whole';

const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

export function halfOf(r: Record<string, unknown>): Half {
  const set = r.resort_half as Half | null;
  if (set) return set;
  const c = retreatClass(r);
  return c === 'private' ? 'whole' : c === 'independent' ? 'lower' : 'upper';
}

/** Virtual "Available" rows from the first Saturday on/after today to the end of next year. */
export function availableSlots(rows: Array<Record<string, unknown>>, today: string): Array<Record<string, unknown>> {
  const t0 = Date.parse(`${today}T00:00:00Z`);
  const first = t0 + ((6 - new Date(t0).getUTCDay() + 7) % 7) * DAY;
  const last = Date.parse(`${Number(today.slice(0, 4)) + 1}-12-31T00:00:00Z`);
  const live = rows.filter((r) =>
    r.start_date && r.end_date && !['deleted', 'cancelled'].includes(r.status as string) && retreatClass(r) !== 'ytt');

  const out: Array<Record<string, unknown>> = [];
  for (let s = first; s <= last; s += 7 * DAY) {
    const ws = iso(s);
    const we = iso(s + 7 * DAY);
    const on = live.filter((r) => (r.start_date as string) < we && (r.end_date as string) > ws);
    // Fixed placements first (whole resort, then a chosen half), flexible ones last.
    const rank = (r: Record<string, unknown>) => (halfOf(r) === 'whole' ? 0 : r.resort_half ? 1 : retreatClass(r) === 'independent' ? 2 : 3);
    const used = { upper: false, lower: false };
    for (const r of on.sort((a, b) => rank(a) - rank(b))) {
      const h = halfOf(r);
      if (h === 'whole') { used.upper = used.lower = true; continue; }
      if (!used[h]) used[h] = true;
      else if (!r.resort_half) used[h === 'upper' ? 'lower' : 'upper'] = true;
    }
    const free: Half[] = used.upper && used.lower ? [] : !used.upper && !used.lower ? ['whole'] : [used.upper ? 'lower' : 'upper'];
    for (const h of free) {
      out.push({ id: `slot-${ws}-${h}`, name: '', start_date: ws, end_date: we, status: 'available', __slot: h });
    }
  }
  return out;
}
