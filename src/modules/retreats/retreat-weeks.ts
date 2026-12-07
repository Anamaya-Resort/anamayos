import { retreatClass, isLong } from './retreat-class';

/**
 * Group retreats into Saturday-to-Saturday weeks for the retreats list (Geoff, 2026-Dec-07).
 * A retreat sits in every week it covers (checkout Saturday doesn't count as a week), so a
 * teacher training or a long retreat repeats in each of its weeks, and is placed last there.
 */
const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

/** The Saturday on or before a date (YYYY-MM-DD). */
export function weekStartOf(date: string): string {
  const t = Date.parse(`${date}T00:00:00Z`);
  return iso(t - ((new Date(t).getUTCDay() + 1) % 7) * DAY);
}

export interface RetreatWeek { start: string; end: string; items: Array<Record<string, unknown>> }

export function groupByWeek(rows: Array<Record<string, unknown>>, today: string) {
  const weeks = new Map<string, Array<Record<string, unknown>>>();
  const undated: Array<Record<string, unknown>> = [];
  for (const r of rows) {
    const s = r.start_date as string | null;
    if (!s) { undated.push(r); continue; }
    const e = (r.end_date as string | null) ?? s;
    let ws = weekStartOf(s);
    do {
      if (!weeks.has(ws)) weeks.set(ws, []);
      weeks.get(ws)!.push(r);
      ws = iso(Date.parse(`${ws}T00:00:00Z`) + 7 * DAY);
    } while (ws < e);
  }

  // Within a week: normal retreats by start date, then open "Available" halves, then multi-week ones last
  const rank = (r: Record<string, unknown>) => (r.__slot ? 1 : retreatClass(r) === 'ytt' || isLong(r) ? 2 : 0);
  const list: RetreatWeek[] = [...weeks.entries()].map(([start, items]) => ({
    start,
    end: iso(Date.parse(`${start}T00:00:00Z`) + 7 * DAY),
    items: items.sort((a, b) => rank(a) - rank(b) || String(a.start_date).localeCompare(String(b.start_date))),
  }));
  const upcoming = list.filter((w) => w.end > today).sort((a, b) => a.start.localeCompare(b.start));
  const past = list.filter((w) => w.end <= today).sort((a, b) => b.start.localeCompare(a.start));
  return { upcoming, past, undated };
}
