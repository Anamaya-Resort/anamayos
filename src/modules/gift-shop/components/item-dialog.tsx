'use client';

import { useState } from 'react';
import { ChevronDown, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Chip } from '@/components/shared/chip';
import { ToggleSwitch } from '@/components/shared/toggle-switch';
import type { GiftItem, GiftMaker, Ownership } from '../types';
import type { ShopLabels } from './labels';

const NONE = 'none';
const toText = (n: number | null) => (n == null ? '' : String(n));
const toNum = (s: string) => (s.trim() === '' ? null : Number(s));
const money = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: n % 1 ? 2 : 0 }).format(n);

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

/** Add or edit one gift shop item: price, cost, owner and maker. */
export function ItemDialog({ item, makers, labels, onClose, onSaved }: {
  item: GiftItem | null;
  makers: GiftMaker[];
  labels: ShopLabels;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(item?.name ?? '');
  const [sku, setSku] = useState(item?.sku ?? '');
  const [price, setPrice] = useState(toText(item?.price ?? null));
  const [cost, setCost] = useState(toText(item?.cost ?? null));
  const [ownership, setOwnership] = useState<Ownership | null>(item?.ownership ?? null);
  const [makerId, setMakerId] = useState<string | null>(item?.makerId ?? null);
  const [active, setActive] = useState(item?.isActive ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const p = toNum(price);
  const c = toNum(cost);
  const maker = makers.find((m) => m.id === makerId) ?? null;
  const decimal = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => set(e.target.value.replace(/[^\d.]/g, ''));

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/gift-shop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item?.id ?? null, name: name.trim(), sku: sku.trim() || null, price: p, cost: c, ownership, makerId, isActive: active }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error((body as { error?: string }).error ?? 'failed');
      onSaved();
    } catch (e) {
      setError((e as Error).message === 'duplicate_sku' ? labels.errDuplicateSku : labels.errGeneric);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{item ? labels.editItem : labels.addItem}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <Field label={labels.name}>
            <Input value={name} onChange={(e) => setName(e.target.value)} className="h-11 text-base md:text-sm" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={labels.sku}>
              <Input value={sku} onChange={(e) => setSku(e.target.value)} className="h-11 text-base md:text-sm" />
            </Field>
            <Field label={labels.price}>
              <Input inputMode="decimal" value={price} onChange={decimal(setPrice)} className="h-11 text-base tabular-nums md:text-sm" />
            </Field>
            <Field label={labels.cost}>
              <Input inputMode="decimal" value={cost} onChange={decimal(setCost)} className="h-11 text-base tabular-nums md:text-sm" />
            </Field>
          </div>
          {p != null && c != null && (
            <p className="text-sm tabular-nums text-muted-foreground">{labels.profit}: <span className="font-medium text-foreground">{money(p - c)}</span></p>
          )}

          <div className="space-y-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{labels.owner}</span>
            <div className="grid grid-cols-2 gap-2">
              <Chip selected={ownership === 'house'} onClick={() => setOwnership('house')}>{labels.house}</Chip>
              <Chip selected={ownership === 'consignment'} onClick={() => setOwnership('consignment')}>{labels.consignment}</Chip>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{labels.maker}</span>
            <DropdownMenu>
              <DropdownMenuTrigger className="flex h-11 w-full items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 text-left text-base outline-none transition-colors hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm">
                <span className="truncate">{maker?.name ?? labels.noMaker}</span>
                <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
              </DropdownMenuTrigger>
              <DropdownMenuContent className="max-h-72 min-w-64 overflow-y-auto">
                <DropdownMenuRadioGroup value={makerId ?? NONE} onValueChange={(v) => setMakerId(v === NONE ? null : String(v))}>
                  <DropdownMenuRadioItem value={NONE}>{labels.noMaker}</DropdownMenuRadioItem>
                  {makers.map((m) => (
                    <DropdownMenuRadioItem key={m.id} value={m.id}>{m.name}</DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <ToggleSwitch checked={active} onChange={setActive} offLabel={labels.inactive} onLabel={labels.active} onTone="success" ariaLabel={labels.active} />

          {item && item.soldQty > 0 && (
            <p className="text-sm tabular-nums text-muted-foreground">{labels.sold}: {item.soldQty} · {money(item.soldGross)}</p>
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{labels.cancel}</Button>
          <Button disabled={busy || !name.trim()} onClick={save}>
            {busy && <Loader2 className="size-4 animate-spin" />}
            {labels.save}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
