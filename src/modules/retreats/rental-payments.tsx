import { Card, CardContent } from '@/components/ui/card';
import { formatDate } from '@/lib/format-date';
import type { TranslationKeys } from '@/i18n/en';
import type { Locale } from '@/config/app';

/** One payment from the payments_received view, with the payer's name. */
export interface RentalPayment {
  id: string;
  trans_date: string | null;
  amount: number;
  currency: string | null;
  payment_kind: string | null;
  payment_stage: string | null;
  payer: string | null;
  description: string | null;
}

const fmt = (n: number, c: string) => new Intl.NumberFormat('en-US', { style: 'currency', currency: c }).format(n);

/** Space fee / meal plan / everything else, in that order. */
export function rentalGroups(payments: RentalPayment[]) {
  const space = payments.filter((p) => p.payment_kind === 'space_fee');
  const meal = payments.filter((p) => p.payment_kind === 'meal_plan');
  const other = payments.filter((p) => p.payment_kind !== 'space_fee' && p.payment_kind !== 'meal_plan');
  const sum = (l: RentalPayment[]) => l.reduce((s, p) => s + p.amount, 0);
  return { space, meal, other, spaceTotal: sum(space), mealTotal: sum(meal), otherTotal: sum(other) };
}

/**
 * Private / Independent retreats (Geoff, 2026-Dec-07): what the leader has paid
 * Anamaya for the rental, listed separately as Retreat Space Fee and Meal Plan,
 * plus extras and security deposits. Comes from WeTravel through the WeTravel
 * trips link, read from the payments_received view like every other money figure.
 */
export function RentalPayments({ payments, dict, locale, currency }: { payments: RentalPayment[]; dict: TranslationKeys; locale: Locale; currency: string }) {
  const t = dict.retreats;
  const g = rentalGroups(payments);
  const stage = (p: RentalPayment) => (p.payment_stage === 'deposit' ? t.stageDeposit : p.payment_stage === 'balance' ? t.stageBalance : '');
  const kindLabel = (p: RentalPayment) => {
    const k = p.payment_kind ?? 'other';
    return (t[`kind_${k}` as keyof typeof t] as string | undefined) ?? t.kind_other;
  };

  const section = (title: string, list: RentalPayment[], total: number, showKind = false) => (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between border-b border-border pb-1">
        <h3 className="text-base font-semibold">{title}</h3>
        <span className="text-base font-semibold tabular-nums">{fmt(total, currency)}</span>
      </div>
      {list.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.noRentalPayments}</p>
      ) : (
        <ul className="divide-y divide-border text-sm">
          {list.map((p) => (
            <li key={p.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5 py-1.5">
              <span className="w-28 shrink-0 text-muted-foreground">{formatDate(p.trans_date, locale)}</span>
              <span className="min-w-0 flex-1 truncate">{p.payer ?? ''}</span>
              <span className="w-28 shrink-0 text-muted-foreground">{showKind ? kindLabel(p) : stage(p)}</span>
              <span className="w-28 shrink-0 text-right font-medium tabular-nums">{fmt(p.amount, p.currency ?? currency)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  return (
    <Card>
      <CardContent className="space-y-5 py-5">
        <h2 className="text-lg font-semibold">{t.rentalPayments}</h2>
        <div className="grid gap-6 lg:grid-cols-2">
          {section(t.spaceFee, g.space, g.spaceTotal)}
          {section(t.mealPlan, g.meal, g.mealTotal)}
        </div>
        {g.other.length > 0 && section(t.extrasOther, g.other, g.otherTotal, true)}
      </CardContent>
    </Card>
  );
}
