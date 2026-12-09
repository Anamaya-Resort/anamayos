/**
 * Booking flow prices (/booking2). Pure functions, used by the public data feed
 * AND re-run by the checkout, so the price a guest pays is always computed on the
 * server from AnamayOS data, never taken from the browser.
 *
 * Source of prices: the retreat's own pricing tiers in AnamayOS (Dorm / Triple /
 * Double / Single, per person). A tier named after a room ("Lotus Cabina") prices
 * that room alone, and rooms without one are not offered that week.
 */
import { EARLY_BIRD, PLAN_PARTS, PLAN_FINAL_DAYS_BEFORE } from '@/config/booking';

export type Party = '1' | '2' | '3' | 'couple';
export const PARTIES: Party[] = ['1', '2', '3', 'couple'];

export type Unavailable = 'full' | 'too_small' | 'min_2' | 'not_offered' | 'no_rates' | 'hidden';
export type Option = { total: number; each: number; asDouble?: boolean } | { unavailable: Unavailable };

export interface RoomShape {
  id: string;
  name: string;
  isShared: boolean;
  /** Non-extra beds (the ones the booking page sells). */
  beds: Array<{ id: string; bedType: string }>;
  pairs: Array<{ bedA: string; bedB: string }>;
  /** Every bed id with someone in it this retreat, extra beds included. */
  occupied: Set<string>;
}

export interface Tier { name: string; price: number }

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');
const firstWord = (s: string) => norm(s.split(/\s|,/)[0] ?? '');

/** Tier price by standard name (dorm/triple/double/single), or null. */
function std(tiers: Tier[], key: string): number | null {
  const t = tiers.find((x) => norm(x.name).startsWith(key));
  return t ? Number(t.price) : null;
}

/** A tier named after this room (by first word, so "Bali Cabina" matches room "Bali"). */
function roomTier(tiers: Tier[], room: string): number | null {
  const w = firstWord(room);
  const t = tiers.find((x) => firstWord(x.name) === w && !/^(dorm|triple|double|single)/.test(norm(x.name)));
  return t ? Number(t.price) : null;
}

export function hasRoomTiers(tiers: Tier[], rooms: Array<{ name: string }>): boolean {
  return rooms.some((r) => roomTier(tiers, r.name) != null);
}

export type RoomKind = 'dorm' | 'triple' | 'private';

export function roomKind(r: RoomShape): RoomKind {
  if (r.isShared) return 'dorm';
  return r.beds.length >= 3 ? 'triple' : 'private';
}

/** Two people can share it: a queen or split-king pair, a whole-bed queen/king, or 2+ beds. */
export function sleepsTwo(r: RoomShape): boolean {
  return r.pairs.length > 0 || r.beds.length >= 2 || r.beds.some((b) => /queen$|king|double/.test(b.bedType));
}

const opt = (each: number | null, n: number, asDouble = false): Option =>
  each == null || !(each > 0) ? { unavailable: 'no_rates' } : { total: Math.round(each * n), each, asDouble };

/**
 * Every party option for one room. `doublesLeft` = whether any double room is still
 * free this week, which decides if couples are offered an empty triple at the double rate.
 */
export function roomOptions(r: RoomShape, tiers: Tier[], byRoom: boolean, doublesLeft: boolean): Record<Party, Option> {
  const kind = roomKind(r);
  const free = r.beds.filter((b) => !r.occupied.has(b.id)).length;
  const empty = r.occupied.size === 0;
  const own = roomTier(tiers, r.name);
  const out = {} as Record<Party, Option>;

  if (!tiers.length) { for (const p of PARTIES) out[p] = { unavailable: 'no_rates' }; return out; }
  if (byRoom && own == null) {
    for (const p of PARTIES) out[p] = { unavailable: p === 'couple' ? 'hidden' : 'not_offered' };
    return out;
  }
  const price = (key: string) => (byRoom ? own : std(tiers, key));

  if (kind === 'dorm') {
    for (const n of [1, 2, 3] as const) out[String(n) as Party] = free >= n ? opt(price('dorm'), n) : { unavailable: 'full' };
    out.couple = { unavailable: 'hidden' };
    return out;
  }
  if (!empty) {
    for (const p of PARTIES) out[p] = { unavailable: p === 'couple' ? 'hidden' : 'full' };
    return out;
  }
  if (kind === 'triple') {
    out['1'] = { unavailable: 'min_2' };
    out['2'] = opt(price('double'), 2);
    out['3'] = opt(price('triple'), 3);
    // Couples: an empty triple only when no double is left, charged at the double rate.
    out.couple = doublesLeft ? { unavailable: 'hidden' } : opt(price('double'), 2, true);
    return out;
  }
  out['1'] = opt(price('single'), 1);
  out['2'] = sleepsTwo(r) ? opt(price('double'), 2) : { unavailable: 'too_small' };
  out['3'] = { unavailable: 'too_small' };
  out.couple = sleepsTwo(r) ? opt(price('double'), 2) : { unavailable: 'hidden' };
  return out;
}

/** Is any 2-person private (non-triple) room completely free? */
export function anyDoubleFree(rooms: RoomShape[]): boolean {
  return rooms.some((r) => roomKind(r) === 'private' && sleepsTwo(r) && r.occupied.size === 0);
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
