export type PlanKind = 'stay' | 'space_fee' | 'meal_plan' | 'extras' | 'security_deposit' | 'other';
export type PlanStatus = 'pending' | 'open' | 'paid' | 'cancelled';
export type PlanSource = 'booking' | 'booking2' | 'manual';
export type PartLabel = 'deposit' | 'balance' | 'part' | 'full';
export type PartState = 'paid' | 'partly' | 'upcoming' | 'due' | 'overdue';
export type Channel = 'email' | 'whatsapp';
export type ReminderStage = 'upcoming' | 'due' | 'overdue';
export type MatchMethod = 'booking' | 'code' | 'payer' | 'manual';

export const PLAN_KINDS: PlanKind[] = ['stay', 'space_fee', 'meal_plan', 'extras', 'security_deposit', 'other'];

/** One part of a plan as stored. */
export interface Part {
  id?: string;
  seq: number;
  label: PartLabel;
  amount: number;
  due_date: string;
  auto?: boolean;
}

/** A part after the money received has been laid over it, oldest part first. */
export interface PartStatus extends Part {
  paid: number;
  remaining: number;
  state: PartState;
}

export interface PlanPayment {
  id: string;
  date: string | null;
  amount: number;
  source: string;
  method: MatchMethod;
}

export interface PlanReminder {
  channel: Channel;
  stage: ReminderStage;
  send_on: string;
  status: 'preview' | 'sent' | 'skipped' | 'failed';
  detail: string | null;
}

/** Everything the financial section shows for one plan. */
export interface PlanView {
  id: string;
  code: string;
  kind: PlanKind;
  title: string | null;
  status: PlanStatus;
  source: PlanSource;
  currency: string;
  total: number;
  paid: number;
  balance: number;
  payer: { id: string; name: string | null; email: string | null; whatsapp: boolean } | null;
  room: string | null;
  bed: string | null;
  payUrl: string | null;
  remindersPaused: boolean;
  parts: PartStatus[];
  next: PartStatus | null;
  payments: PlanPayment[];
  lastReminder: PlanReminder | null;
}

export interface FinanceTotals {
  expected: number;
  received: number;
  outstanding: number;
  overdue: number;
  nextDue: { date: string; amount: number } | null;
}

export interface RetreatFinance {
  currency: string;
  totals: FinanceTotals;
  plans: PlanView[];
  /** Money that came in for this retreat but isn't tied to any plan yet. */
  unmatched: Array<{ id: string; date: string | null; amount: number; source: string; payer: string | null; description: string | null }>;
  pendingCount: number;
}
