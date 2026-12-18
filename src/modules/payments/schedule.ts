/**
 * Pure money logic for payment plans: building the parts of a plan and laying
 * the money received over them. No database here, so it can be tested and
 * reused by the retreat page, reminders and the leader portal alike.
 */
import { PAID_TOLERANCE } from '@/config/payments';
import type { Part, PartStatus, FinanceTotals, PlanView } from './types';

const DAY = 86_400_000;
export const isoDay = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (iso: string, n: number) => isoDay(new Date(Date.parse(iso) + n * DAY));
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);
const cents = (n: number) => Math.round(n * 100) / 100;

/**
 * Deposit + balance, the usual shape for a stay. The deposit is due the day the
 * booking was made, the balance `balanceDays` before the start. Booked inside that
 * window (or no deposit): one part, all due on booking.
 */
export function depositAndBalance(total: number, depositPct: number, bookedOn: string, start: string, balanceDays: number): Part[] {
  const balanceDue = addDays(start, -balanceDays);
  if (depositPct <= 0 || depositPct >= 100 || balanceDue <= bookedOn) {
    return [{ seq: 1, label: 'full', amount: cents(total), due_date: bookedOn }];
  }
  const deposit = cents((total * depositPct) / 100);
  return [
    { seq: 1, label: 'deposit', amount: deposit, due_date: bookedOn },
    { seq: 2, label: 'balance', amount: cents(total - deposit), due_date: balanceDue },
  ];
}

/** Lay `paid` over the parts, oldest first, and say where each part stands today. */
export function allocate(parts: Part[], paid: number, today: string): PartStatus[] {
  let left = paid;
  return [...parts].sort((a, b) => a.seq - b.seq).map((p) => {
    const covered = Math.max(0, Math.min(p.amount, left));
    left -= covered;
    const remaining = cents(p.amount - covered);
    const state: PartStatus['state'] =
      remaining <= PAID_TOLERANCE ? 'paid'
      : p.due_date < today ? 'overdue'
      : p.due_date === today ? 'due'
      : covered > 0 ? 'partly' : 'upcoming';
    return { ...p, paid: cents(covered), remaining: remaining <= PAID_TOLERANCE ? 0 : remaining, state };
  });
}

/** The first part still owing, if any. */
export const nextPart = (parts: PartStatus[]) => parts.find((p) => p.state !== 'paid') ?? null;

/** Retreat totals over the plans that count (open and paid; not pending or cancelled). */
export function totalsOf(plans: PlanView[]): FinanceTotals {
  const live = plans.filter((p) => p.status === 'open' || p.status === 'paid');
  const expected = cents(live.reduce((s, p) => s + p.total, 0));
  const received = cents(live.reduce((s, p) => s + p.paid, 0));
  const overdue = cents(live.reduce((s, p) => s + p.parts.filter((x) => x.state === 'overdue').reduce((a, x) => a + x.remaining, 0), 0));
  const owing = live.flatMap((p) => p.parts.filter((x) => x.state !== 'paid' && x.state !== 'overdue'));
  const first = owing.map((x) => x.due_date).sort()[0];
  const nextDue = first
    ? { date: first, amount: cents(owing.filter((x) => x.due_date === first).reduce((s, x) => s + x.remaining, 0)) }
    : null;
  return { expected, received, outstanding: cents(Math.max(0, expected - received)), overdue, nextDue };
}
