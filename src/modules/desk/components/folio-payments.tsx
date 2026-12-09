'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { DeskPayment, PaymentMethod } from '../types';
import { Chip } from './chip';
import { clock, deskApi, money } from './api';
import { errorText, type DeskLabels } from './labels';

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Cash / card payments against the folio (walk-ins pay on the spot; staying
 * guests usually settle at checkout). Shows what's paid and the balance.
 */
export function FolioPayments({ bookingId, total, labels, locale, currency, onChange }: {
  bookingId: string;
  /** Called after a payment is taken. */
  onChange?: () => void;
  total: number;
  labels: DeskLabels;
  locale: string;
  currency: string;
}) {
  const [payments, setPayments] = useState<DeskPayment[] | null>(null);
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('card');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    deskApi.payments(bookingId).then(setPayments).catch(() => setPayments([]));
  }, [bookingId]);
  useEffect(() => { setPayments(null); load(); }, [load]);

  const paid = round2((payments ?? []).reduce((n, p) => n + p.amount, 0));
  const balance = round2(total - paid);
  if (!payments || (total <= 0 && !payments.length)) return null;

  const start = () => {
    setAmount(balance > 0 ? String(balance) : '');
    setMethod('card');
    setError(null);
    setOpen(true);
  };

  const save = async () => {
    const n = Number(amount);
    if (!(n > 0)) return;
    setBusy(true);
    setError(null);
    try {
      await deskApi.pay({ bookingId, amount: round2(n), method });
      setOpen(false);
      load();
      onChange?.();
    } catch (e) {
      setError(errorText(labels, (e as { code?: string }).code));
    } finally {
      setBusy(false);
    }
  };

  const methodLabel = (m: PaymentMethod) => (m === 'card' ? labels.payCard : labels.payCash);

  return (
    <section className="rounded-lg border border-border bg-card">
      <h3 className="border-b border-border px-4 py-3 text-sm font-semibold">{labels.payments}</h3>
      {payments.length > 0 && (
        <ul className="divide-y divide-border px-4">
          {payments.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-2.5 text-sm">
              <span className="flex-1">{methodLabel(p.method)}</span>
              <span className="text-xs text-muted-foreground">{clock(new Date(p.at).toTimeString().slice(0, 5), locale)}</span>
              <span className="tabular-nums">{money(p.amount, currency)}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-3 border-t border-border px-4 py-3">
        <dl className="min-w-0 flex-1 space-y-1 text-sm tabular-nums">
          <div className="flex justify-between gap-4 text-muted-foreground"><dt>{labels.paid}</dt><dd>{money(paid, currency)}</dd></div>
          <div className="flex justify-between gap-4 text-base font-semibold"><dt>{labels.balance}</dt><dd>{money(balance, currency)}</dd></div>
        </dl>
        <Button size="lg" onClick={start} className="h-11 w-full sm:w-auto">{labels.takePayment}</Button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{labels.takePayment}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {(['card', 'cash_usd'] as const).map((m) => (
                <Chip key={m} selected={method === m} onClick={() => setMethod(m)}>{methodLabel(m)}</Chip>
              ))}
            </div>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{labels.amount}</span>
              <Input
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))}
                className="h-11 text-base tabular-nums"
              />
            </label>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>{labels.cancel}</Button>
            <Button disabled={busy || !(Number(amount) > 0)} onClick={save}>
              {busy && <Loader2 className="size-4 animate-spin" />}
              {labels.takePayment}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
