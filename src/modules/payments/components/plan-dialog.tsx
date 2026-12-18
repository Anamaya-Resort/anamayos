'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trash2 } from 'lucide-react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/shared/date-picker';
import type { TranslationKeys } from '@/i18n/en';
import { Pick } from './pick';
import { PLAN_KINDS, type PartLabel, type PlanKind, type PlanView } from '../types';

type Labels = TranslationKeys['payments'];
type Draft = { label: PartLabel; amount: string; due_date: string | null };
type Person = { id: string; full_name: string | null; email: string | null };
const PART_LABELS: PartLabel[] = ['deposit', 'part', 'balance', 'full'];

/** Add a plan by hand, or change one: payer, what it's for, pay link, and each part with its due date. */
export function PlanDialog({ open, onOpenChange, retreatId, plan, labels, locale }: {
  open: boolean; onOpenChange: (o: boolean) => void; retreatId: string; plan?: PlanView; labels: Labels; locale: string;
}) {
  const router = useRouter();
  const [kind, setKind] = useState<PlanKind>(plan?.kind ?? 'space_fee');
  const [title, setTitle] = useState(plan?.title ?? '');
  const [payUrl, setPayUrl] = useState(plan?.payUrl ?? '');
  const [payer, setPayer] = useState<Person | null>(plan?.payer ? { id: plan.payer.id, full_name: plan.payer.name, email: plan.payer.email } : null);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<Person[]>([]);
  const [parts, setParts] = useState<Draft[]>(plan?.parts.map((p) => ({ label: p.label, amount: String(p.amount), due_date: p.due_date }))
    ?? [{ label: 'deposit', amount: '', due_date: null }, { label: 'balance', amount: '', due_date: null }]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (query.trim().length < 2) return;
    const t = setTimeout(async () => {
      const res = await fetch('/api/admin/persons/search?q=' + encodeURIComponent(query.trim()));
      setFound(res.ok ? ((await res.json()).results ?? []) : []);
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  const setPart = (i: number, patch: Partial<Draft>) => setParts(parts.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  const valid = parts.length > 0 && parts.every((p) => Number(p.amount) > 0 && p.due_date);

  async function send(body: Record<string, unknown>, method: 'POST' | 'PATCH') {
    setBusy(true); setError('');
    const res = await fetch('/api/admin/payment-plans', { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    setBusy(false);
    if (!res.ok) { setError(labels.errSave); return; }
    onOpenChange(false);
    router.refresh();
  }
  const save = () => {
    const common = {
      title, personId: payer?.id ?? null, payUrl: payUrl.trim() || null,
      parts: parts.map((p) => ({ label: p.label, amount: Number(p.amount), due_date: p.due_date })),
    };
    return plan ? send({ id: plan.id, ...common }, 'PATCH') : send({ retreatId, kind, ...common }, 'POST');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader><DialogTitle>{plan ? `${labels.edit} · ${plan.code}` : labels.add}</DialogTitle></DialogHeader>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 sm:col-span-2">
            <span className="text-xs text-muted-foreground">{labels.payer}</span>
            {payer ? (
              <div className="flex h-9 items-center justify-between rounded-lg border border-input px-3">
                <span className="truncate">{payer.full_name ?? payer.email}</span>
                <button type="button" className="text-xs text-primary hover:underline" onClick={() => setPayer(null)}>{labels.edit}</button>
              </div>
            ) : (
              <div className="relative">
                <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={labels.payerSearch} />
                {found.length > 0 && query.trim().length >= 2 && (
                  <ul className="absolute z-10 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-border bg-popover shadow-md">
                    {found.map((p) => (
                      <li key={p.id}>
                        <button type="button" className="w-full px-3 py-2 text-left hover:bg-muted" onClick={() => { setPayer(p); setQuery(''); setFound([]); }}>
                          <span className="block truncate">{p.full_name ?? p.email}</span>
                          <span className="block truncate text-xs text-muted-foreground">{p.email}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </label>
          {!plan && (
            <label className="space-y-1">
              <span className="text-xs text-muted-foreground">{labels.forWhat}</span>
              <Pick value={kind} onChange={setKind} options={PLAN_KINDS.map((k) => ({ value: k, label: labels[`kind_${k}`] }))} />
            </label>
          )}
          <label className="space-y-1">
            <span className="text-xs text-muted-foreground">{labels.description}</span>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="text-xs text-muted-foreground">{labels.payLink}</span>
            <Input value={payUrl} onChange={(e) => setPayUrl(e.target.value)} inputMode="url" />
          </label>
        </div>

        <div className="space-y-2">
          {parts.map((p, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_1.3fr_auto] items-end gap-2">
              <label className="space-y-1">
                {i === 0 && <span className="text-xs text-muted-foreground">{labels.part}</span>}
                <Pick value={p.label} onChange={(v) => setPart(i, { label: v })} options={PART_LABELS.map((l) => ({ value: l, label: labels[`part_${l}`] }))} />
              </label>
              <label className="space-y-1">
                {i === 0 && <span className="text-xs text-muted-foreground">{labels.amount}</span>}
                <Input value={p.amount} inputMode="decimal" onChange={(e) => setPart(i, { amount: e.target.value.replace(/[^\d.]/g, '') })} />
              </label>
              <div className="space-y-1">
                {i === 0 && <span className="text-xs text-muted-foreground">{labels.dueDate}</span>}
                <DatePicker value={p.due_date} onChange={(d) => setPart(i, { due_date: d })} locale={locale} label={labels.dueDate} prevLabel={labels.prevMonth} nextLabel={labels.nextMonth} />
              </div>
              <Button type="button" variant="ghost" size="icon" aria-label={labels.removePart} disabled={parts.length === 1} onClick={() => setParts(parts.filter((_, j) => j !== i))}>
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={() => setParts([...parts, { label: 'part', amount: '', due_date: null }])}>
            <Plus className="size-4" /> {labels.addPart}
          </Button>
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter className="gap-2 sm:justify-between">
          {plan ? <Button type="button" variant="ghost" className="text-destructive" disabled={busy} onClick={() => send({ id: plan.id, cancel: true }, 'PATCH')}>{labels.cancelPlan}</Button> : <span />}
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{labels.cancel}</Button>
            <Button type="button" className="bg-brand-btn text-white hover:bg-brand-btn/90" disabled={!valid || busy} onClick={save}>{labels.save}</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
