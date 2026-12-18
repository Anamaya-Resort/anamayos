'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown, Plus } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ToggleSwitch } from '@/components/shared/toggle-switch';
import { formatDate } from '@/lib/format-date';
import { REMIND_SOURCES } from '@/config/payments';
import type { Locale } from '@/config/app';
import type { TranslationKeys } from '@/i18n/en';
import { PlanDialog } from './plan-dialog';
import { Pick } from './pick';
import type { PartState, PlanView, RetreatFinance } from '../types';

type Labels = TranslationKeys['payments'];
const money = (n: number, c: string) => new Intl.NumberFormat('en-US', { style: 'currency', currency: c }).format(n);
const STATE_TONE: Record<PartState, string> = {
  paid: 'bg-success/15 text-success', partly: 'bg-info/15 text-info', upcoming: 'bg-muted text-muted-foreground',
  due: 'bg-warning/15 text-warning', overdue: 'bg-destructive/15 text-destructive',
};

function Badge({ state, labels }: { state: PartState; labels: Labels }) {
  return <span className={`inline-flex rounded px-1.5 py-0.5 text-xs font-medium ${STATE_TONE[state]}`}>{labels[`state_${state}`]}</span>;
}

/**
 * The financial section every retreat has, whatever its type (docs/payments.md): what we
 * expect in, what has come in, what is still owed and when, per payer with room and bed,
 * reminders, and any money that isn't tied to a plan yet.
 */
export function PaymentsSection({ retreatId, finance, labels, locale }: { retreatId: string; finance: RetreatFinance; labels: Labels; locale: Locale }) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<PlanView | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const { totals, plans, unmatched, currency } = finance;

  const call = async (method: 'PATCH' | 'PUT', body: Record<string, unknown>) => {
    const res = await fetch('/api/admin/payment-plans', { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (res.ok) router.refresh();
  };

  const tiles: Array<[string, string, string?]> = [
    [labels.expected, money(totals.expected, currency)],
    [labels.received, money(totals.received, currency)],
    [labels.outstanding, money(totals.outstanding, currency)],
    [labels.overdue, money(totals.overdue, currency), totals.overdue > 0 ? 'text-destructive' : undefined],
    [labels.nextDue, totals.nextDue ? `${formatDate(totals.nextDue.date, locale)} · ${money(totals.nextDue.amount, currency)}` : '—'],
  ];

  return (
    <Card>
      <CardContent className="space-y-5 py-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{labels.title}</h2>
          <Button type="button" size="sm" className="bg-brand-btn text-white hover:bg-brand-btn/90" onClick={() => setAdding(true)}>
            <Plus className="size-4" /> {labels.add}
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {tiles.map(([k, v, tone]) => (
            <div key={k} className="rounded-lg border border-border bg-muted/30 px-3 py-2">
              <div className="text-xs text-muted-foreground">{k}</div>
              <div className={`text-base font-semibold tabular-nums ${tone ?? ''}`}>{v}</div>
            </div>
          ))}
        </div>
        {finance.pendingCount > 0 && <p className="text-sm text-muted-foreground">{labels.pending.replace('{n}', String(finance.pendingCount))}</p>}

        {plans.length === 0 ? (
          <p className="text-sm text-muted-foreground">{labels.none}</p>
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border">
            <li className="hidden gap-3 bg-muted/40 px-3 py-2 text-xs font-medium text-muted-foreground lg:grid lg:grid-cols-[2fr_1.2fr_1.2fr_1fr_1fr_1.6fr_auto]">
              <span>{labels.payer}</span><span>{labels.forWhat}</span><span>{labels.roomBed}</span>
              <span className="text-right">{labels.paid}</span><span className="text-right">{labels.balance}</span><span>{labels.next}</span><span />
            </li>
            {plans.map((p) => {
              const open = openId === p.id;
              return (
                <li key={p.id} className="px-3 py-2.5 text-sm">
                  <div className="grid grid-cols-2 items-center gap-x-3 gap-y-1 lg:grid-cols-[2fr_1.2fr_1.2fr_1fr_1fr_1.6fr_auto]">
                    <button type="button" className="col-span-2 flex min-w-0 items-center gap-1.5 text-left lg:col-span-1" onClick={() => setOpenId(open ? null : p.id)}>
                      <ChevronDown className={`size-4 shrink-0 text-muted-foreground transition-transform ${open ? '' : '-rotate-90'}`} />
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{p.payer?.name ?? p.payer?.email ?? labels.noPayer}</span>
                        <span className="block truncate font-mono text-xs text-muted-foreground">{p.code}</span>
                      </span>
                    </button>
                    <span className="truncate">{p.title && p.kind !== 'stay' ? p.title : labels[`kind_${p.kind}`]}</span>
                    <span className="truncate text-muted-foreground">{[p.room, p.bed].filter(Boolean).join(' · ') || '—'}</span>
                    <span className="tabular-nums lg:text-right">{money(p.paid, p.currency)} <span className="text-muted-foreground">/ {money(p.total, p.currency)}</span></span>
                    <span className="font-medium tabular-nums lg:text-right">{money(p.balance, p.currency)}</span>
                    <span className="flex flex-wrap items-center gap-1.5">
                      {p.next ? <>{formatDate(p.next.due_date, locale)} <Badge state={p.next.state} labels={labels} /></> : <Badge state="paid" labels={labels} />}
                    </span>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(p)}>{labels.edit}</Button>
                  </div>

                  {open && (
                    <div className="mt-3 grid gap-4 rounded-lg bg-muted/30 p-3 md:grid-cols-2">
                      <div className="space-y-1.5">
                        {p.parts.map((x) => (
                          <div key={x.seq} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span className="w-24">{labels[`part_${x.label}`]}</span>
                            <span className="w-28 text-muted-foreground">{formatDate(x.due_date, locale)}</span>
                            <span className="w-24 text-right tabular-nums">{money(x.amount, p.currency)}</span>
                            <Badge state={x.state} labels={labels} />
                          </div>
                        ))}
                      </div>
                      <div className="space-y-2">
                        <div className="text-xs font-medium text-muted-foreground">{labels.payments}</div>
                        {p.payments.map((x) => (
                          <div key={x.id} className="flex gap-3">
                            <span className="w-28 text-muted-foreground">{formatDate(x.date, locale)}</span>
                            <span className="flex-1">{x.source}</span>
                            <span className="tabular-nums">{money(x.amount, p.currency)}</span>
                          </div>
                        ))}
                        {REMIND_SOURCES.includes(p.source as never) && <div className="flex flex-wrap items-center gap-3 pt-1">
                          <span className="text-xs font-medium text-muted-foreground">{labels.reminders}</span>
                          <ToggleSwitch checked={!p.remindersPaused} onChange={(on) => call('PATCH', { id: p.id, remindersPaused: !on })}
                            offLabel={labels.remindPaused} onLabel={labels.remindOn} onTone="success" ariaLabel={labels.reminders} />
                          {p.lastReminder && (
                            <span className="text-xs text-muted-foreground">
                              {labels[`rem_${p.lastReminder.status}`]} · {labels[`ch_${p.lastReminder.channel}`]} · {formatDate(p.lastReminder.send_on, locale)}
                            </span>
                          )}
                        </div>}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {unmatched.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-base font-semibold">{labels.unmatched}</h3>
            <ul className="divide-y divide-border text-sm">
              {unmatched.map((u) => (
                <li key={u.id} className="grid grid-cols-2 items-center gap-x-3 gap-y-1 py-2 md:grid-cols-[7rem_1fr_7rem_14rem]">
                  <span className="text-muted-foreground">{formatDate(u.date, locale)}</span>
                  <span className="min-w-0 truncate">{u.payer ?? u.description ?? u.source}</span>
                  <span className="text-right tabular-nums">{money(u.amount, currency)}</span>
                  {plans.length > 0 && (
                    <Pick value="" onChange={(planId) => call('PUT', { transactionId: u.id, planId })}
                      options={[{ value: '', label: labels.tieTo }, ...plans.map((p) => ({ value: p.id, label: `${p.payer?.name ?? labels.noPayer} · ${labels[`kind_${p.kind}`]}` }))]} />
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>

      {adding && <PlanDialog open onOpenChange={setAdding} retreatId={retreatId} labels={labels} locale={locale} />}
      {editing && <PlanDialog open onOpenChange={(o) => !o && setEditing(null)} retreatId={retreatId} plan={editing} labels={labels} locale={locale} />}
    </Card>
  );
}
