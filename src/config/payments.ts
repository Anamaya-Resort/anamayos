/**
 * Payments module settings (docs/payments.md). One place for every number the
 * payment plans and reminders use.
 */

/** Retreat Guru bookings: balance due this many days before the retreat starts (same as /booking2). */
export { PLAN_FINAL_DAYS_BEFORE as BALANCE_DUE_DAYS, DEFAULT_DEPOSIT_PCT } from '@/config/booking';

/** Bookings from this check-in date on get a payment plan (older ones are history). */
export const PLANS_FROM = '2026-01-01';

/** A plan counts as paid once the money in is within this much of the total (rounding, fees). */
export const PAID_TOLERANCE = 1;

/** "Started on /booking2 but never paid" plans are left out of totals, and dropped after this many days. */
export const PENDING_EXPIRE_DAYS = 14;

/** Reminder before a part is due, on these days before its due date. */
export const REMIND_DAYS_BEFORE = [14, 3];
/** After a part is overdue: a reminder every this many days, at most this many times. */
export const OVERDUE_EVERY_DAYS = 7;
export const OVERDUE_MAX = 4;

/**
 * Which plans get reminders. Retreat Guru bookings are left out for now because
 * Retreat Guru sends its own balance reminders to those guests (Geoff to confirm).
 */
export const REMIND_SOURCES = ['booking2', 'manual'] as const;

/**
 * Env switch. Anything but "live" = nothing is sent; each reminder that WOULD go is
 * recorded as a preview so staff can see exactly who would get what, and when.
 */
export const REMINDERS_ENV = 'PAYMENT_REMINDERS';

/** WhatsApp (Meta Cloud API). Reminders go on WhatsApp only when all three are set and the person opted in. */
export const WHATSAPP_ENV = {
  token: 'WHATSAPP_TOKEN',
  phoneId: 'WHATSAPP_PHONE_NUMBER_ID',
  template: 'WHATSAPP_PAYMENT_TEMPLATE',
} as const;

/** Where the "questions? reply here" line points in reminder emails. */
export const RESERVATIONS_EMAIL = 'reservations@anamaya.com';
