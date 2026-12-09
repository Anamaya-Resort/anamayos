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
