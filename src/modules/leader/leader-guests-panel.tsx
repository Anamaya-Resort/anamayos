'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ChevronDown, Copy, Plus, Trash2, Wallet } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { DatePicker } from '@/components/shared/date-picker';
import { formatDate } from '@/lib/format-date';
import type { BedOption, LeaderGuest, LeaderPayment } from '@/lib/leader-guests';
import type { TranslationKeys } from '@/i18n/en';
import type { Locale } from '@/config/app';

const fmt = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
const noSpin = '[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none';
const field = 'flex w-full items-center justify-between gap-2 rounded border border-border bg-background px-3 py-2 text-left text-sm hover:bg-muted';
// The browser's own date (Costa Rica for staff), not the UTC date, which is already tomorrow in the evening
const today = () => new Date().toLocaleDateString('en-CA');

/** Free beds grouped by room, for the bed pickers. The guest's own bed counts as free for them. */
function BedPicker({ beds, value, own, onPick, placeholder }: { beds: BedOption[]; value: string | null; own?: string | null; onPick: (id: string) => void; placeholder: string }) {
  const rooms = [...new Set(beds.map((b) => b.room))];
  const cur = beds.find((b) => b.id === value);
  const [open, setOpen] = useState(false);
  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger className={field}>
        <span className="truncate">{cur ? `${cur.room} · ${cur.code ?? cur.label}` : placeholder}</span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="max-h-80 min-w-64 overflow-y-auto">
        <DropdownMenuRadioGroup value={value ?? ''} onValueChange={(v) => { setOpen(false); onPick(String(v)); }}>
          {rooms.map((room) => (
            <DropdownMenuGroup key={room}>
              <DropdownMenuLabel>{room}</DropdownMenuLabel>
              {beds.filter((b) => b.room === room).map((b) => (
                <DropdownMenuRadioItem key={b.id} value={b.id} disabled={b.taken && b.id !== own}>
                  {b.code ?? b.label}{b.label && b.code ? ` · ${b.label}` : ''}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuGroup>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Leader portal guest list (Geoff, 2026-Dec-07): the leader registers every
 * guest with a bed (so Anamaya knows who each guest is, can give them a
 * waiver, and can open a folio for extras paid at the end), and keeps their
 * own record of each guest's price and payments to them.
 */
export function LeaderGuestsPanel({ retreatId, guests, payments, beds, dict, locale }: { retreatId: string; guests: LeaderGuest[]; payments: LeaderPayment[]; beds: BedOption[]; dict: TranslationKeys; locale: Locale }) {
  const t = dict.leader;
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [g, setG] = useState({ fullName: '', email: '', phone: '', bedId: null as string | null, price: '' });
  const [payFor, setPayFor] = useState<LeaderGuest | null>(null);
  const [pay, setPay] = useState({ amount: '', paidOn: today(), kind: 'deposit' as 'deposit' | 'balance' | 'other', note: '' });
  const [removing, setRemoving] = useState<LeaderGuest | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  async function act(body: object): Promise<boolean> {
    setBusy(true);
    setError(null);
    const res = await fetch('/api/leader', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ retreatId, ...body }) });
    const out = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setError(out.error ?? t.failed); return false; }
    router.refresh();
    return true;
  }

  async function copyWaiver(guest: LeaderGuest) {
    if (!guest.waiver_token) return;
    await navigator.clipboard.writeText(`${window.location.origin}/waiver/${guest.waiver_token}`);
    setCopied(guest.booking_id);
  }

  const totalPrice = guests.reduce((s, x) => s + (x.price ?? 0), 0);
  const totalPaid = guests.reduce((s, x) => s + x.paid, 0);
  const signed = guests.filter((x) => x.waiver_signed_at).length;
  const free = beds.filter((b) => !b.taken).length;
  const nameOf = new Map(guests.map((x) => [x.booking_id, x.full_name]));
  const kindLabel = (k: string) => (k === 'deposit' ? t.kind_deposit : k === 'balance' ? t.kind_balance : t.kind_other);
  const stat = (label: string, value: string) => (
    <div><div className="text-sm text-muted-foreground">{label}</div><div className="text-lg font-semibold tabular-nums">{value}</div></div>
  );

  return (
    <div className="space-y-6">
      {error && <p className="text-sm text-status-destructive">{error}</p>}

      <Card>
        <CardContent className="space-y-4 py-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">{t.guests}</h2>
            <Button className="gap-1.5" disabled={free === 0} onClick={() => { setG({ fullName: '', email: '', phone: '', bedId: null, price: '' }); setAdding(true); }}>
              <Plus className="size-4" /> {t.addGuest}
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {stat(t.guests, String(guests.length))}
            {stat(t.bedsFree, String(free))}
            {stat(t.waiversSigned, `${signed} / ${guests.length}`)}
            {stat(t.totalPrice, fmt(totalPrice))}
            {stat(t.paidToYou, fmt(totalPaid))}
            {stat(t.stillOwed, fmt(Math.max(0, totalPrice - totalPaid)))}
          </div>

          {guests.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t.noGuests}</p>
          ) : (
            <div className="divide-y divide-border rounded-lg border border-border">
              {guests.map((x) => {
                const owed = (x.price ?? 0) - x.paid;
                return (
                  <div key={x.booking_id} className="flex flex-col gap-3 p-3 lg:flex-row lg:items-center lg:gap-4">
                    <div className="min-w-0 lg:w-56">
                      <div className="text-xs text-muted-foreground">{x.reference_code}</div>
                      <div className="truncate font-medium">{x.full_name}</div>
                      <div className="truncate text-sm text-muted-foreground">{x.email}</div>
                    </div>
                    <div className="lg:w-56">
                      <BedPicker beds={beds} value={x.bed_id} own={x.bed_id} placeholder={t.pickBed}
                        onPick={(bedId) => bedId !== x.bed_id && act({ action: 'moveGuest', bookingId: x.booking_id, bedId })} />
                    </div>
                    <div className="lg:w-40">
                      {x.waiver_signed_at ? (
                        <Badge variant="outline" className="gap-1"><Check className="size-3" /> {t.signed} {formatDate(x.waiver_signed_at, locale)}</Badge>
                      ) : (
                        <button type="button" onClick={() => copyWaiver(x)} className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline">
                          <Copy className="size-3.5" /> {copied === x.booking_id ? t.copied : t.copyWaiver}
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-2 lg:w-36">
                      <Input type="number" min={0} step="0.01" inputMode="decimal" aria-label={t.price} placeholder={t.price}
                        defaultValue={x.price ?? ''} className={`tabular-nums ${noSpin}`}
                        onBlur={(e) => {
                          const v = e.currentTarget.value.trim();
                          const n = v === '' ? null : Number(v);
                          if (n !== x.price && (n == null || Number.isFinite(n))) act({ action: 'setPrice', bookingId: x.booking_id, price: n });
                        }} />
                    </div>
                    <div className="grid grid-cols-2 gap-x-3 text-sm tabular-nums lg:w-44">
                      <span className="text-muted-foreground">{t.paid}</span><span className="text-right">{fmt(x.paid)}</span>
                      <span className="text-muted-foreground">{t.owed}</span>
                      <span className={`text-right ${owed > 0 ? 'text-status-destructive' : ''}`}>{fmt(Math.max(0, owed))}</span>
                    </div>
                    <div className="flex items-center gap-2 lg:ml-auto">
                      <Button variant="outline" size="sm" className="gap-1.5" onClick={() => { setPay({ amount: '', paidOn: today(), kind: x.paid > 0 ? 'balance' : 'deposit', note: '' }); setPayFor(x); }}>
                        <Wallet className="size-3.5" /> {t.addPayment}
                      </Button>
                      <Button variant="ghost" size="sm" aria-label={t.remove} onClick={() => setRemoving(x)}><Trash2 className="size-4" /></Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 py-5">
          <h2 className="text-lg font-semibold">{t.guestPayments}</h2>
          {payments.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t.noPayments}</p>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {payments.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-0.5 py-1.5">
                  <span className="w-28 shrink-0 text-muted-foreground">{formatDate(p.paid_on, locale)}</span>
                  <span className="min-w-0 flex-1 truncate">{nameOf.get(p.booking_id) ?? ''}</span>
                  <span className="w-24 shrink-0 text-muted-foreground">{kindLabel(p.kind)}</span>
                  <span className="min-w-0 flex-1 truncate text-muted-foreground">{p.note ?? ''}</span>
                  <span className="w-28 shrink-0 text-right font-medium tabular-nums">{fmt(p.amount)}</span>
                  <button type="button" aria-label={t.remove} disabled={busy} onClick={() => act({ action: 'deletePayment', paymentId: p.id })} className="text-muted-foreground hover:text-status-destructive">
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Add guest */}
      <Dialog open={adding} onOpenChange={(o) => !o && setAdding(false)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{t.addGuest}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input placeholder={t.fullName} value={g.fullName} onChange={(e) => setG({ ...g, fullName: e.target.value })} />
            <Input type="email" placeholder={t.email} value={g.email} onChange={(e) => setG({ ...g, email: e.target.value })} />
            <Input type="tel" placeholder={t.phone} value={g.phone} onChange={(e) => setG({ ...g, phone: e.target.value })} />
            <BedPicker beds={beds} value={g.bedId} placeholder={t.pickBed} onPick={(bedId) => setG({ ...g, bedId })} />
            <Input type="number" min={0} step="0.01" inputMode="decimal" className={noSpin} placeholder={t.priceOptional} value={g.price} onChange={(e) => setG({ ...g, price: e.target.value })} />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setAdding(false)}>{t.cancel}</Button>
            <Button disabled={busy || !g.fullName.trim() || !g.email.trim() || !g.bedId}
              onClick={async () => {
                const ok = await act({ action: 'addGuest', fullName: g.fullName, email: g.email, phone: g.phone || null, bedId: g.bedId, price: g.price === '' ? null : Number(g.price) });
                if (ok) setAdding(false);
              }}>{t.save}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Record a payment the guest made to the leader */}
      <Dialog open={!!payFor} onOpenChange={(o) => !o && setPayFor(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{t.addPayment}: {payFor?.full_name}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input type="number" step="0.01" inputMode="decimal" className={noSpin} placeholder={t.amount} value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} />
            <DatePicker value={pay.paidOn} onChange={(d) => setPay({ ...pay, paidOn: d })} locale={locale} label={t.paidOn} prevLabel={t.prevMonth} nextLabel={t.nextMonth} />
            <DropdownMenu>
              <DropdownMenuTrigger className={field}><span>{kindLabel(pay.kind)}</span><ChevronDown className="size-4 text-muted-foreground" /></DropdownMenuTrigger>
              <DropdownMenuContent className="min-w-48">
                <DropdownMenuRadioGroup value={pay.kind} onValueChange={(v) => setPay({ ...pay, kind: v as typeof pay.kind })}>
                  <DropdownMenuRadioItem value="deposit">{t.kind_deposit}</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="balance">{t.kind_balance}</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="other">{t.kind_other}</DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
            <Input placeholder={t.note} value={pay.note} onChange={(e) => setPay({ ...pay, note: e.target.value })} />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setPayFor(null)}>{t.cancel}</Button>
            <Button disabled={busy || !pay.amount || Number(pay.amount) === 0 || !Number.isFinite(Number(pay.amount))}
              onClick={async () => {
                const ok = await act({ action: 'addPayment', bookingId: payFor!.booking_id, amount: Number(pay.amount), paidOn: pay.paidOn, kind: pay.kind, note: pay.note || null });
                if (ok) setPayFor(null);
              }}>{t.save}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Remove a guest: confirm first */}
      <Dialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{t.removeTitle}</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">{t.removeBody.replace('{name}', removing?.full_name ?? '')}</p>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setRemoving(null)}>{t.cancel}</Button>
            <Button variant="destructive" disabled={busy} onClick={async () => { const ok = await act({ action: 'removeGuest', bookingId: removing!.booking_id }); if (ok) setRemoving(null); }}>
              {t.remove}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
