/**
 * Public booking flow (/booking2 on anamaya.com). Every rule the page and the
 * checkout share lives here so one change updates both. See docs/booking2.md.
 */

/** Sites allowed to call the public booking API from a browser. */
export const BOOKING_ORIGINS = ['https://www.anamaya.com', 'https://anamaya.com'];

/**
 * Early-bird discount for paying IN FULL well ahead (Geoff, 2026-Dec-09).
 * Checked biggest first; only shown on the page when one applies.
 */
export const EARLY_BIRD = [
  { minDays: 182, pct: 10, label: 'Early bird, paid in full 6+ months ahead' },
  { minDays: 91, pct: 5, label: 'Early bird, paid in full 3+ months ahead' },
] as const;

/** "Pay in 3 parts": the last part is due this many days before the retreat starts. */
export const PLAN_PARTS = 3;
export const PLAN_FINAL_DAYS_BEFORE = 30;

/** Fallback deposit if a retreat has none set. */
export const DEFAULT_DEPOSIT_PCT = 50;

/** Products offered in step 3 (Optional Items), by product slug. Price comes from the product row. */
export const BOOKING_ADDON_SLUGS = ['yoga-10-pack'];
/** Add-ons shown against buying the same thing one at a time (prices both come live from products). */
export const BOOKING_ADDON_COMPARE: Record<string, { slug: string; qty: number }> = {
  'yoga-10-pack': { slug: 'yoga-drop-in', qty: 10 },
};

/**
 * Real WeTravel payment links are only created when this env var is "live".
 * Anything else returns the full quote and booking code without charging anyone,
 * so the page can be tested end to end safely.
 */
export const PAYMENTS_ENV = 'BOOKING2_PAYMENTS';

/** Retreat looks the page can take (CSS theme + header image). Keys match the page's ?type=. */
export const BOOKING_TYPES = ['basic', 'yoga', 'surf', 'gluten-free', 'wellness', 'couples', 'leader'] as const;
export type BookingType = (typeof BOOKING_TYPES)[number];

/** Short codes used inside the booking code. */
export const TYPE_CODES: Record<BookingType, string> = {
  basic: 'BAS', yoga: 'YOG', surf: 'SRF', 'gluten-free': 'GF', wellness: 'WEL', couples: 'CPL', leader: 'LDR',
};

/** Which WeTravel fees the guest pays on a payment link (WeTravel's own default is "all"). */
export const WT_PARTICIPANT_FEES = 'all';

/**
 * The rate card (anamaya.com/rates-new, Geoff 2026-Dec-09: "the rate card is correct").
 * Per person, per week, before tax. Low season = retreats starting May to October.
 * A retreat's own premium (holiday weeks, special retreats) is added on top of these;
 * see retreatPremium() in src/lib/booking2/pricing.ts.
 */
export const RATE_CATEGORIES = ['Dorm', 'Triple', 'Queen Double', 'King Double', 'Queen Single', 'King Single'] as const;
export type RateCategory = (typeof RATE_CATEGORIES)[number];
export const RATE_CARD: Record<'low' | 'high', Record<RateCategory, number>> = {
  low: { Dorm: 1095, Triple: 1345, 'Queen Double': 1395, 'King Double': 1695, 'Queen Single': 2095, 'King Single': 2395 },
  high: { Dorm: 1295, Triple: 1545, 'Queen Double': 1595, 'King Double': 1895, 'Queen Single': 2295, 'King Single': 2595 },
};
export const LOW_SEASON_MONTHS = [5, 6, 7, 8, 9, 10];

/** Dorm and triple beds are sold one bed at a time and are for women only (rate card). */
export const WOMEN_ONLY: RateCategory[] = ['Dorm', 'Triple'];

/**
 * How each room can be sold, from the rate card. Keyed by the room name's first word.
 * dorm/triple = by the bed; double = two guests take the whole room; single = one guest takes it.
 * A room missing here is not sold on the booking page.
 */
export const ROOM_RATES: Record<string, { dorm?: true; triple?: true; double?: RateCategory; single?: RateCategory }> = {
  gaia: { dorm: true },
  casita: { dorm: true },
  garuda: { triple: true, double: 'King Double' },
  hanuman: { triple: true, double: 'King Double' },
  anahata: { triple: true, double: 'King Double', single: 'King Single' },
  ananda: { double: 'King Double' },
  bali: { double: 'King Double', single: 'King Single' },
  lotus: { double: 'King Double', single: 'King Single' },
  jungle: { double: 'King Double', single: 'King Single' },
  prana: { double: 'Queen Double', single: 'Queen Single' },
  ganesh: { double: 'Queen Double', single: 'Queen Single' },
  mantra: { double: 'Queen Double', single: 'Queen Single' },
  dharma: { double: 'Queen Double', single: 'Queen Single' },
  shiva: { double: 'Queen Double', single: 'Queen Single' },
};

/** Signed-in AnamayOS staff (this access level or higher) may make a small real test payment. */
export const TEST_PAYMENT_ACCESS = 3;
export const TEST_PAYMENT_MAX = 10;
