'use client';

import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatDay } from '@/components/shared/date-picker';
import { cn } from '@/lib/utils';
import type { DeskCharge } from '../types';
import { clock, money } from './api';
import { TILES } from './guest-workspace';
import type { DeskLabels } from './labels';

export function FolioList({ charges, labels, locale, currency, highlightId, onCancel, headerAction }: {
  charges: DeskCharge[] | null;
  labels: DeskLabels;
  locale: string;
  currency: string;
  highlightId: string | null;
  onCancel: (id: string) => Promise<void>;
  /** Right side of the Folio header (the + Misc item button). */
  headerAction?: React.ReactNode;
}) {
  const [confirm, setConfirm] = useState<DeskCharge | null>(null);
  const [busy, setBusy] = useState(false);
  const list = charges ?? [];
  const parents = list.filter((c) => !c.parentId);
  const childrenOf = (id: string) => list.filter((c) => c.parentId === id);

  const sum = (f: (c: DeskCharge) => number) => list.reduce((n, c) => n + f(c), 0);
  const subtotal = sum((c) => c.net);
  const tips = sum((c) => c.tip);
  const tax = sum((c) => c.tax);

  const kindLabel = (c: DeskCharge) => {
    if (c.kind === 'misc') return labels.miscItem;
    const t = TILES.find((x) => x.key === c.kind);
    return t ? labels[t.label] : '';
  };

  // Columns: type of item | name (+ note / time) | price | trash. All vertically centred.
  const row = (c: DeskCharge, child = false) => (
    <div className={cn('flex items-center gap-3 py-2.5', child && 'py-1.5 text-sm text-muted-foreground')}>
      <span className="w-24 shrink-0 text-xs font-medium uppercase tracking-wide text-muted-foreground sm:w-36">
        {!child && kindLabel(c)}
      </span>
      <div className={cn('min-w-0 flex-1', child && 'pl-4')}>
        <p className={cn('truncate', !child && 'font-medium')}>
          {c.name}{c.quantity > 1 && ` x ${c.quantity}`}
        </p>
        {!child && c.note && <p className="truncate text-xs text-muted-foreground">{c.note}</p>}
        {!child && (c.start || c.providerName) && (
          <p className="truncate text-xs text-muted-foreground">
            {[c.date && formatDay(c.date, locale), c.start && clock(c.start, locale), c.providerName].filter(Boolean).join(' · ')}
          </p>
        )}
      </div>
      <div className="shrink-0 text-right tabular-nums">
        <p>{money(c.net, currency)}</p>
        {c.tip > 0 && <p className="text-xs text-muted-foreground">+ {money(c.tip, currency)} {labels.tip.toLowerCase()}</p>}
      </div>
      {child ? <span aria-hidden className="-mr-1 size-9 shrink-0" /> : (
        <button
          type="button"
          aria-label={labels.cancelCharge}
          onClick={() => setConfirm(c)}
          className="-mr-1 flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Trash2 className="size-4" />
        </button>
      )}
    </div>
  );

  return (
    <section className="rounded-lg border border-border bg-card">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-2.5">
        <h3 className="text-sm font-semibold">{labels.folio}</h3>
        {headerAction}
      </div>
      {charges && !parents.length && (
        <p className="px-4 py-6 text-center text-sm text-muted-foreground">{labels.noCharges}</p>
      )}
      {parents.length > 0 && (
        <>
          <ul className="divide-y divide-border px-4">
            {parents.map((c) => (
              <li key={c.id} className={cn('transition-colors', highlightId === c.id && '-mx-4 bg-accent px-4')}>
                {row(c)}
                {childrenOf(c.id).map((k) => <div key={k.id}>{row(k, true)}</div>)}
              </li>
            ))}
          </ul>
          <dl className="space-y-1 border-t border-border px-4 py-3 text-sm tabular-nums">
            <div className="flex justify-between text-muted-foreground"><dt>{labels.subtotal}</dt><dd>{money(subtotal, currency)}</dd></div>
            {tips > 0 && <div className="flex justify-between text-muted-foreground"><dt>{labels.tips}</dt><dd>{money(tips, currency)}</dd></div>}
            {tax > 0 && <div className="flex justify-between text-muted-foreground"><dt>{labels.iva}</dt><dd>{money(tax, currency)}</dd></div>}
            <div className="flex justify-between pt-1 text-base font-semibold"><dt>{labels.total}</dt><dd>{money(subtotal + tips + tax, currency)}</dd></div>
          </dl>
        </>
      )}

      <Dialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{labels.cancelTitle}</DialogTitle>
          </DialogHeader>
          {confirm && (
            <p className="text-sm">
              {confirm.name} · <span className="tabular-nums">{money(confirm.net, currency)}</span>
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(null)}>{labels.keep}</Button>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={async () => {
                if (!confirm) return;
                setBusy(true);
                try { await onCancel(confirm.id); setConfirm(null); } finally { setBusy(false); }
              }}
            >
              {labels.cancelCharge}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
