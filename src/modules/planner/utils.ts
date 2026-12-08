import type { PlannerEvent, BookingType } from './types';

/** Geometry constants for the time grid. */
export const ROW_MIN = 15; // one grid row = 15 minutes
export const DAY_MINUTES = 24 * 60;
/**
 * The grid runs 5:00 AM to 1:00 AM the next night (Geoff, 2026-Dec-08): nothing is scheduled before 5 AM,
 * so those hours aren't drawn. Minutes past midnight go above 1440 (1:00 AM = 1500).
 */
export const GRID_START_MIN = 5 * 60;
export const GRID_END_MIN = 25 * 60;
export const GRID_MINUTES = GRID_END_MIN - GRID_START_MIN;
export const ROWS_PER_DAY = GRID_MINUTES / ROW_MIN; // 80
/** A card can never be shorter than one grid row. */
export const MIN_DURATION = ROW_MIN;

/**
 * Vertical density (pixels per minute), threaded per view so different
 * views can breathe differently. Base = 0.8 (12px per 15-min row).
 * Week is 30% taller, Day view 50% taller for more activity-text room.
 */
export const PX_PER_MIN = 0.8; // base: 12px per 15-min row
export const WEEK_PX_PER_MIN = PX_PER_MIN * 1.3; // 1.04 → 15.6px per 15-min row
export const DAY_PX_PER_MIN = PX_PER_MIN * 1.5; // 1.2 → 18px per 15-min row

/** Bright working window: 5:00 AM to 10:00 PM. Outside = darkened band. */
export const WORK_START_MIN = 5 * 60;
export const WORK_END_MIN = 22 * 60;

/** A length in minutes as pixels, at the given density. */
export const minToPx = (min: number, pxPerMin: number = PX_PER_MIN) =>
  min * pxPerMin;

/** A clock time (minutes from midnight) as its pixel position on the grid. */
export const timeToPx = (min: number, pxPerMin: number = PX_PER_MIN) =>
  (min - GRID_START_MIN) * pxPerMin;

/** A pixel position on the grid as a clock time (minutes from midnight). */
export const pxToTime = (px: number, pxPerMin: number = PX_PER_MIN) =>
  px / pxPerMin + GRID_START_MIN;

/** Full-day grid height at the given density. */
export const gridHeight = (pxPerMin: number = PX_PER_MIN) =>
  GRID_MINUTES * pxPerMin;

/** One 15-min row height at the given density. */
export const rowHeight = (pxPerMin: number = PX_PER_MIN) => ROW_MIN * pxPerMin;

/** Date helpers (all string-based, local, YYYY-MM-DD). */
export function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayStr(): string {
  return toDateStr(new Date());
}

export function parseDate(dateStr: string): Date {
  return new Date(dateStr + 'T12:00:00');
}

export function addDays(dateStr: string, n: number): string {
  const d = parseDate(dateStr);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
}

export function addMonths(dateStr: string, n: number): string {
  const d = parseDate(dateStr);
  d.setMonth(d.getMonth() + n);
  return toDateStr(d);
}

/**
 * The most recent Saturday (weekday 6) on/before dateStr. Anamaya retreats
 * run Saturday → Saturday, so this Saturday opens the retreat week.
 */
export function startOfWeek(dateStr: string): string {
  const d = parseDate(dateStr);
  // getDay(): 0=Sun..6=Sat. Days back to the previous Saturday: (day+1)%7.
  d.setDate(d.getDate() - ((d.getDay() + 1) % 7));
  return toDateStr(d);
}

/**
 * The 8 dates (Sat..Sat) of the retreat week containing dateStr — the opening
 * Saturday plus 7 more days, ending on the next (turnover) Saturday.
 */
export function weekDates(dateStr: string): string[] {
  const start = startOfWeek(dateStr);
  return Array.from({ length: 8 }, (_, i) => addDays(start, i));
}

/**
 * The grid of dates for a month view: full weeks (Sun-start) covering the
 * month containing dateStr, so 5-6 rows of 7.
 */
export function monthGridDates(dateStr: string): string[] {
  const d = parseDate(dateStr);
  const first = new Date(d.getFullYear(), d.getMonth(), 1);
  const gridStart = new Date(first);
  gridStart.setDate(1 - first.getDay());
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  const totalDays = first.getDay() + last.getDate();
  const weeks = Math.ceil(totalDays / 7);
  return Array.from({ length: weeks * 7 }, (_, i) => {
    const dd = new Date(gridStart);
    dd.setDate(gridStart.getDate() + i);
    return toDateStr(dd);
  });
}

export function monthOf(dateStr: string): number {
  return parseDate(dateStr).getMonth();
}

export function dayOfMonth(dateStr: string): number {
  return parseDate(dateStr).getDate();
}

export function weekdayIndex(dateStr: string): number {
  return parseDate(dateStr).getDay();
}

/** Current minutes-from-midnight, or null when dateStr is not today. */
export function nowMinutesIfToday(dateStr: string): number | null {
  if (dateStr !== todayStr()) return null;
  const n = new Date();
  const m = n.getHours() * 60 + n.getMinutes();
  return m < GRID_START_MIN ? null : m;
}

/** Round a raw minute value to the nearest 15-min grid row. */
export function snapToRow(min: number): number {
  return Math.round(min / ROW_MIN) * ROW_MIN;
}

/** Clamp a start minute so the whole card stays inside the day. */
export function clampStart(startMin: number, durationMin: number): number {
  return Math.max(GRID_START_MIN, Math.min(startMin, GRID_END_MIN - durationMin));
}

/** Clamp a duration to [MIN_DURATION, remaining space in the day]. */
export function clampDuration(startMin: number, durationMin: number): number {
  const maxDur = GRID_END_MIN - startMin;
  return Math.max(MIN_DURATION, Math.min(durationMin, maxDur));
}

/**
 * Lay overlapping events into side-by-side lanes so none are hidden.
 * Returns per-event { lane, lanes } for width/left calculation.
 */
export function computeLanes(
  events: PlannerEvent[],
): Map<string, { lane: number; lanes: number }> {
  const result = new Map<string, { lane: number; lanes: number }>();
  const sorted = [...events].sort(
    (a, b) => a.startMin - b.startMin || b.durationMin - a.durationMin,
  );

  let cluster: PlannerEvent[] = [];
  let clusterEnd = -1;

  const flush = () => {
    if (cluster.length === 0) return;
    const laneEnds: number[] = [];
    const laneOf = new Map<string, number>();
    for (const ev of cluster) {
      let placed = -1;
      for (let i = 0; i < laneEnds.length; i++) {
        if (laneEnds[i] <= ev.startMin) {
          placed = i;
          break;
        }
      }
      if (placed === -1) {
        placed = laneEnds.length;
        laneEnds.push(0);
      }
      laneEnds[placed] = ev.startMin + ev.durationMin;
      laneOf.set(ev.id, placed);
    }
    const lanes = laneEnds.length;
    for (const ev of cluster) {
      result.set(ev.id, { lane: laneOf.get(ev.id) ?? 0, lanes });
    }
    cluster = [];
    clusterEnd = -1;
  };

  for (const ev of sorted) {
    if (cluster.length > 0 && ev.startMin >= clusterEnd) flush();
    cluster.push(ev);
    clusterEnd = Math.max(clusterEnd, ev.startMin + ev.durationMin);
  }
  flush();

  return result;
}

/** Solid-card colour per booking type (CSS var strings). */
export function bookingColor(type: BookingType): { bg: string; border: string } {
  switch (type) {
    case 'spa':
      return { bg: 'var(--brand-btn)', border: 'var(--brand-btn-hover)' };
    case 'excursion':
      return { bg: 'var(--brand-highlight)', border: '#7d9a3a' };
    case 'meal':
      return { bg: 'var(--info)', border: '#2563eb' };
    case 'yoga':
      return { bg: '#8b5cf6', border: '#6d28d9' };
    case 'custom':
      return { bg: 'var(--brand-muted)', border: '#5f5f5f' };
    default:
      return { bg: '#0d9488', border: '#0f766e' };
  }
}

/**
 * Card colour for an event. Program meals/yoga keep the ambient programme
 * tints (green / blue) they had as bands; bookings use the vivid palette.
 */
export function eventColor(ev: PlannerEvent): { bg: string; border: string } {
  if (ev.layer === 'program') {
    return ev.type === 'yoga'
      ? { bg: 'var(--brand-highlight)', border: '#7d9a3a' }
      : { bg: 'var(--info)', border: '#2563eb' };
  }
  return bookingColor(ev.type);
}

/**
 * A 50%-opaque version of a colour so gridlines and any card behind show
 * through. Keeps text/border opaque (unlike opacity on the element).
 */
export function translucent(color: string, pct = 50): string {
  return `color-mix(in srgb, ${color} ${pct}%, transparent)`;
}
