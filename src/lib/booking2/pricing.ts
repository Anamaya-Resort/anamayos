/**
 * Booking flow prices (/booking2). Pure functions, used by the public data feed
 * AND re-run by the checkout, so the price a guest pays is always computed on the
 * server, never taken from the browser.
 *
 * Source of prices: the rate card in src/config/booking.ts (anamaya.com/rates-new),
 * plus the retreat's own premium (holiday weeks, special retreats). The premium is
 * read from the retreat's Retreat Guru room prices, which follow the same card.
 */
import {
  EARLY_BIRD, PLAN_PARTS, PLAN_FINAL_DAYS_BEFORE, RATE_CARD, LOW_SEASON_MONTHS, ROOM_RATES, WOMEN_ONLY,
  type RateCategory,
} from '@/config/booking';

export type Party = '1' | '2' | '3' | 'couple';
export const PARTIES: Party[] = ['1', '2', '3', 'couple'];

export type ChoiceKey = 'dorm' | 'triple' | 'double' | 'single';
export interface Choice {
  key: ChoiceKey;
  category: RateCategory;
  each: number;
  total: number;
  /** Other guests may take the room's remaining beds. */
  shared: boolean;
  womenOnly: boolean;
}
export type Unavailable = 'full' | 'too_small' | 'no_single' | 'not_offered' | 'no_rates' | 'hidden';
export type Option = { choices: Choice[] } | { unavailable: Unavailable };

export interface RoomShape {
  id: string;
  name: string;
  /** Non-extra beds (the ones the booking page sells). */
  beds: Array<{ id: string; bedType: string }>;
  /** Every bed id with someone in it this retreat, extra beds included. */
  occupied: Set<string>;
}

export type Rates = Record<RateCategory, number>;

const firstWord = (s: string) => (s.toLowerCase().match(/[a-z]+/)?.[0] ?? '');
export const roomRates = (name: string) => ROOM_RATES[firstWord(name)] ?? null;

export const season = (start: string) => (LOW_SEASON_MONTHS.includes(Number(start.slice(5, 7))) ? 'low' : 'high');

/** What one guest pays alone in this room on the card (how Retreat Guru lists room prices). */
function soloCategory(name: string): RateCategory | null {
  const c = roomRates(name);
  return c?.dorm ? 'Dorm' : c?.single ?? null;
}

/**
 * The retreat's premium over the card, per person: the most common gap between its
 * Retreat Guru room prices and the card (0 on a normal week, +300 on holiday weeks).
 * null when Retreat Guru lists no comparable room.
 */
export function retreatPremium(rg: Array<{ name: string; price: number }>, start: string): number | null {
  const card = RATE_CARD[season(start)];
  const count = new Map<number, number>();
  for (const r of rg) {
    const cat = soloCategory(r.name);
    if (!cat || !(r.price > 0)) continue;
    const gap = Math.round(r.price - card[cat]);
    count.set(gap, (count.get(gap) ?? 0) + 1);
  }
  if (!count.size) return null;
  return [...count.entries()].sort((x, y) => y[1] - x[1] || x[0] - y[0])[0][0];
}

/** The six card prices for this retreat, premium included. */
export function ratesFor(start: string, premium: number): Rates {
  const card = RATE_CARD[season(start)];
  return Object.fromEntries(Object.entries(card).map(([k, v]) => [k, v + premium])) as Rates;
}

export type RoomKind = 'dorm' | 'triple' | 'private';
export function roomKind(name: string): RoomKind {
  const c = roomRates(name);
  return c?.dorm ? 'dorm' : c?.triple ? 'triple' : 'private';
}

const choice = (key: ChoiceKey, category: RateCategory, rates: Rates, n: number, shared: boolean): Choice => ({
  key, category, each: rates[category], total: rates[category] * n, shared, womenOnly: WOMEN_ONLY.includes(category),
});

/**
 * Every party option for one room. Private choices come first, then shared beds.
 * `doublesLeft` = whether any double room is still free this week: couples only see
 * the triple rooms (at the king double rate) when none is.
 */
export function roomOptions(r: RoomShape, rates: Rates | null, doublesLeft: boolean): Record<Party, Option> {
  const c = roomRates(r.name);
  const out = {} as Record<Party, Option>;
  // Rooms the rate card does not sell (e.g. Temple 2) are left off the page entirely.
  if (!c) { for (const p of PARTIES) out[p] = { unavailable: 'hidden' }; return out; }
  if (!rates) { for (const p of PARTIES) out[p] = { unavailable: p === 'couple' ? 'hidden' : 'no_rates' }; return out; }
  const total = r.beds.length;
  const free = r.beds.filter((b) => !r.occupied.has(b.id)).length;
  const empty = r.occupied.size === 0;

  for (const n of [1, 2, 3] as const) {
    const list: Choice[] = [];
    if (c.dorm && free >= n) list.push(choice('dorm', 'Dorm', rates, n, total > n));
    if (n === 1 && c.single && empty) list.push(choice('single', c.single, rates, 1, false));
    if (n === 2 && c.double && empty) list.push(choice('double', c.double, rates, 2, false));
    if (c.triple && free >= n) list.push(choice('triple', 'Triple', rates, n, total > n));
    let why: Unavailable = 'full';
    if (!list.length) {
      if (n === 1 && !c.single && !c.triple && !c.dorm) why = 'no_single';
      else if ((n === 3 && !c.triple && !c.dorm) || total < n) why = 'too_small';
    }
    out[String(n) as Party] = list.length ? { choices: list } : { unavailable: why };
  }
  // Couples: two-person rooms only; the triple rooms only once no double is left.
  const coupleOk = !!c.double && empty && (!c.triple || !doublesLeft);
  out.couple = coupleOk ? { choices: [choice('double', c.double!, rates, 2, false)] } : { unavailable: 'hidden' };
  return out;
}

/** Is any two-person room (not a triple room) completely free? */
export function anyDoubleFree(rooms: RoomShape[]): boolean {
  return rooms.some((r) => { const c = roomRates(r.name); return !!c?.double && !c.triple && r.occupied.size === 0; });
}

/** The guest's chosen option in a room, or null if it is not on offer. */
export function pickChoice(o: Option | undefined, key: ChoiceKey | undefined): Choice | null {
  if (!o || 'unavailable' in o) return null;
  return (key ? o.choices.find((c) => c.key === key) : o.choices[0]) ?? null;
}

// ---------- payment plans ----------

export type Plan = 'full' | 'deposit' | 'parts';
export interface Installment { amount: number; dueDate: string; daysBefore: number }
export interface Quote {
  plan: Plan;
  subtotal: number;
  discount: { pct: number; amount: number; label: string } | null;
  total: number;
  dueNow: number;
  later: Installment[];
}

const DAY = 86400000;
const iso = (d: Date) => d.toISOString().slice(0, 10);
/** Costa Rica date (UTC-6, no daylight saving). */
export const crToday = () => iso(new Date(Date.now() - 6 * 3600 * 1000));
export const daysUntil = (start: string, today = crToday()) =>
  Math.round((Date.parse(start) - Date.parse(today)) / DAY);

/** Plans the guest may choose for a retreat starting on `start`. */
export function allowedPlans(start: string, today = crToday()): Plan[] {
  const d = daysUntil(start, today);
  if (d <= PLAN_FINAL_DAYS_BEFORE) return ['full'];
  if (d <= PLAN_FINAL_DAYS_BEFORE + 30) return ['full', 'deposit'];
  return ['full', 'deposit', 'parts'];
}

export function earlyBird(start: string, today = crToday()) {
  const d = daysUntil(start, today);
  return EARLY_BIRD.find((e) => d >= e.minDays) ?? null;
}

/**
 * `lodging` gets the early-bird discount (pay in full only); `extras` (optional items) never do.
 * Amounts are whole dollars; rounding is absorbed by the final part.
 */
export function quote(lodging: number, extras: number, start: string, plan: Plan, depositPct: number, today = crToday()): Quote {
  const subtotal = lodging + extras;
  const finalDue = new Date(Date.parse(start) - PLAN_FINAL_DAYS_BEFORE * DAY);
  const inst = (amount: number, due: Date): Installment => ({
    amount, dueDate: iso(due), daysBefore: Math.round((Date.parse(start) - due.getTime()) / DAY),
  });
  if (plan === 'full') {
    const eb = earlyBird(start, today);
    const amount = eb ? Math.round((lodging * eb.pct) / 100) : 0;
    const total = subtotal - amount;
    return { plan, subtotal, discount: eb ? { pct: eb.pct, amount, label: eb.label } : null, total, dueNow: total, later: [] };
  }
  if (plan === 'deposit') {
    const dueNow = Math.round((subtotal * depositPct) / 100);
    return { plan, subtotal, discount: null, total: subtotal, dueNow, later: [inst(subtotal - dueNow, finalDue)] };
  }
  const part = Math.round(subtotal / PLAN_PARTS);
  const now = Date.parse(today);
  const later: Installment[] = [];
  for (let i = 1; i < PLAN_PARTS; i++) {
    const due = new Date(now + ((finalDue.getTime() - now) * i) / (PLAN_PARTS - 1));
    later.push(inst(i === PLAN_PARTS - 1 ? subtotal - part * (PLAN_PARTS - 1) : part, due));
  }
  return { plan, subtotal, discount: null, total: subtotal, dueNow: part, later };
}
