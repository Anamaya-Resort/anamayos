'use client';

import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { DeskCharge, FolioSummary } from '../types';
import { deskApi, money } from './api';
import { FolioList } from './folio-list';
import { FolioPayments } from './folio-payments';
import { GuestAvatar } from './guest-list';
import type { DeskLabels } from './labels';
import { MiscItemButton } from './misc-item-dialog';
import { stayRange, stayYears } from './stay-dates';

const CURRENCY = 'USD';

/** One guest's folio: a full-width bar that opens to show the charges and payments. */
function FolioPanel({ folio, labels, locale, onChanged }: { folio: FolioSummary; labels: DeskLabels; locale: string; onChanged: () => void }) {
  const { guest } = folio;
  const [open, setOpen] = useState(false);
  const [charges, setCharges] = useState<DeskCharge[] | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);

  const load = useCallback(() => {
    deskApi.charges(guest.bookingId).then(setCharges).catch(() => setCharges([]));
  }, [guest.bookingId]);

  const toggle = () => {
    if (!open && !charges) load();
    setOpen((o) => !o);
  };
  const changed = (id?: string) => { if (id) setHighlight(id); load(); onChanged(); };
  const balance = folio.total - folio.paid;

  return (
    <li className="overflow-hidden rounded-lg border border-border bg-card">
      <button
        type="button"
        aria-expanded={open}
        onClick={toggle}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <GuestAvatar guest={guest} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{guest.name}{guest.plusOneOf && <span className="font-normal text-muted-foreground"> ({labels.plusOneOf} {guest.plusOneOf})</span>}</span>
          <span className="block truncate text-xs text-muted-foreground">{[guest.room, guest.retreat].filter(Boolean).join(' · ')}</span>
        </span>
        <span className="hidden shrink-0 text-right text-xs text-muted-foreground sm:block">
          <span className="block font-medium text-foreground">{stayRange(guest.checkIn, guest.checkOut, locale)}</span>
          {stayYears(guest.checkIn, guest.checkOut)}
        </span>
        <span className="w-24 shrink-0 text-right text-sm tabular-nums sm:w-32">
          <span className="block font-medium">{money(folio.total, CURRENCY)}</span>
          <span className={cn('block text-xs', balance > 0.005 ? 'text-foreground' : 'text-muted-foreground')}>
            {labels.balance} {money(balance, CURRENCY)}
          </span>
        </span>
        <ChevronDown className={cn('size-5 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="@container space-y-3 border-t border-border bg-background/40 p-3 sm:p-4">
          <FolioList
            charges={charges}
            labels={labels}
            locale={locale}
            currency={CURRENCY}
            highlightId={highlight}
            onCancel={async (id) => { await deskApi.cancel(id); changed(); }}
            headerAction={<MiscItemButton bookingId={guest.bookingId} labels={labels} onDone={changed} />}
          />
          {charges && (
            <FolioPayments
              bookingId={guest.bookingId}
              total={charges.reduce((n, c) => n + c.net + c.tip + c.tax, 0)}
              labels={labels}
              locale={locale}
              currency={CURRENCY}
              onChange={onChanged}
            />
          )}
        </div>
      )}
    </li>
  );
}

/** Every current guest A-Z, each folio in its own collapsible panel. */
export function FoliosView({ folios, labels, locale }: { folios: FolioSummary[]; labels: DeskLabels; locale: string }) {
  const router = useRouter();
  if (!folios.length) {
    return <p className="rounded-lg border border-dashed border-border py-12 text-center text-muted-foreground">{labels.noGuests}</p>;
  }
  return (
    <ul className="space-y-2">
      {folios.map((f) => (
        <FolioPanel key={f.guest.bookingId} folio={f} labels={labels} locale={locale} onChanged={() => router.refresh()} />
      ))}
    </ul>
  );
}
