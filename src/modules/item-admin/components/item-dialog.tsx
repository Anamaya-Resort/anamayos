'use client';

import { useState } from 'react';
import { ChevronDown, Loader2, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Chip } from '@/components/shared/chip';
import { ToggleSwitch } from '@/components/shared/toggle-switch';
import { isExperienceSection } from '@/modules/experiences';
import { ITEM_SECTIONS, type SectionSlug } from '../config';
import type { AdminItem, AdminOption, AdminVariant, Commission, Ownership } from '../types';
import { CommissionField } from './commission-field';
import type { ItemLabels } from './labels';
import { emptyWeb, WebsiteTab, type WebDraft } from './website-tab';

const NONE = 'none';
const toText = (n: number | null) => (n == null ? '' : String(n));
const toNum = (s: string) => (s.trim() === '' ? null : Number(s));
const money = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: n % 1 ? 2 : 0 }).format(n);
const caption = 'text-xs font-semibold uppercase tracking-wide text-muted-foreground';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className={caption}>{label}</span>
      {children}
    </label>
  );
}

/** Styled single-choice dropdown (supplier, category). */
function Picker({ label, value, options, noneLabel, onChange }: {
  label: string; value: string | null; options: AdminOption[]; noneLabel?: string; onChange: (id: string | null) => void;
}) {
  const current = options.find((o) => o.id === value);
  return (
    <div className="space-y-1.5">
      <span className={caption}>{label}</span>
      <DropdownMenu>
        <DropdownMenuTrigger className="flex h-11 w-full items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 text-left text-base outline-none transition-colors hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm">
          <span className="truncate">{current?.name ?? noneLabel ?? options[0]?.name}</span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent className="max-h-72 min-w-64 overflow-y-auto">
          <DropdownMenuRadioGroup value={value ?? NONE} onValueChange={(v) => onChange(v === NONE ? null : String(v))}>
            {noneLabel && <DropdownMenuRadioItem value={NONE}>{noneLabel}</DropdownMenuRadioItem>}
            {options.map((o) => <DropdownMenuRadioItem key={o.id} value={o.id}>{o.name}</DropdownMenuRadioItem>)}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/** Wording of the "cost" field: what Anamaya pays out per unit. */
export const costLabel = (section: SectionSlug, labels: ItemLabels) =>
  section === 'spa' ? labels.therapistShare : section === 'giftshop' || section === 'restaurant' ? labels.cost : labels.providerPrice;

/** Add or edit one item: price, cost, supplier, category and receptionist commission. */
export function ItemDialog({ section, item, suppliers, categories, labels, onClose, onSaved }: {
  section: SectionSlug;
  item: AdminItem | null;
  suppliers: AdminOption[];
  categories: AdminOption[];
  labels: ItemLabels;
  onClose: () => void;
  onSaved: () => void;
}) {
  const cfg = ITEM_SECTIONS[section];
  const spa = section === 'spa';
  const [name, setName] = useState(item?.name ?? '');
  const [sku, setSku] = useState(item?.sku ?? '');
  const [price, setPrice] = useState(toText(item?.price ?? null));
  const [cost, setCost] = useState(toText(item?.cost ?? null));
  const [minutes, setMinutes] = useState(toText(item?.minutes ?? (spa ? 60 : null)));
  const [ownership, setOwnership] = useState<Ownership | null>(item?.ownership ?? null);
  const [supplierId, setSupplierId] = useState<string | null>(item?.supplierId ?? null);
  const [categoryId, setCategoryId] = useState<string | null>(item?.categoryId ?? categories[0]?.id ?? null);
  const [commission, setCommission] = useState<Commission | null>(item?.commission ?? null);
  const [active, setActive] = useState(item?.isActive ?? true);
  const [web, setWeb] = useState<WebDraft>(() => {
    if (!item?.web) return emptyWeb();
    const { code: _code, ...rest } = item.web; // eslint-disable-line @typescript-eslint/no-unused-vars
    return rest;
  });
  const hasWeb = isExperienceSection(section);
  const [variants, setVariants] = useState<AdminVariant[]>(item?.variants ?? []);
  const setVariant = (i: number, patch: Partial<AdminVariant>) => setVariants((l) => l.map((v, n) => (n === i ? { ...v, ...patch } : v)));
  const cleanVariants = variants.filter((v) => v.name.trim()).map((v) => ({ ...v, name: v.name.trim() }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const p = toNum(price);
  const c = toNum(cost);
  const decimal = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => set(e.target.value.replace(/[^\d.]/g, ''));

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          section,
          item: {
            id: item?.id ?? null, name: name.trim(), sku: sku.trim() || null, price: p, cost: c,
            minutes: spa || hasWeb ? toNum(minutes) : null, ownership, supplierId, categoryId, isActive: active, commission,
            web: hasWeb ? web : null, variants: spa ? [] : cleanVariants,
          },
        }),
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

  const salesForm = (
    <div className="space-y-4">
      <Field label={labels.name}>
        <Input value={name} onChange={(e) => setName(e.target.value)} className="h-11 text-base md:text-sm" />
      </Field>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {spa ? (
          <Field label={labels.minutes}>
            <Input inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value.replace(/\D/g, ''))} className="h-11 text-base tabular-nums md:text-sm" />
          </Field>
        ) : (
          <Field label={labels.sku}>
            <Input value={sku} onChange={(e) => setSku(e.target.value)} className="h-11 text-base md:text-sm" />
          </Field>
        )}
        <Field label={labels.price}>
          <Input inputMode="decimal" value={price} onChange={decimal(setPrice)} className="h-11 text-base tabular-nums md:text-sm" />
        </Field>
        <Field label={costLabel(section, labels)}>
          <Input inputMode="decimal" value={cost} onChange={decimal(setCost)} className="h-11 text-base tabular-nums md:text-sm" />
        </Field>
      </div>
      {p != null && c != null && (
        <p className="text-sm tabular-nums text-muted-foreground">
          {section === 'giftshop' ? labels.profit : labels.anamayaKeeps}: <span className="font-medium text-foreground">{money(p - c)}</span>
        </p>
      )}

      {!spa && (
        <div className="space-y-2">
          <span className={caption}>{labels.webTiers}</span>
          {variants.map((v, i) => (
            <div key={v.id ?? `new-${i}`} className="grid grid-cols-[minmax(0,1fr)_100px_auto] gap-2">
              <Input value={v.name} placeholder={labels.webTierLabel} aria-label={labels.webTierLabel} onChange={(e) => setVariant(i, { name: e.target.value })} className="h-11 text-base md:text-sm" />
              <Input inputMode="decimal" value={String(v.price)} aria-label={labels.price}
                onChange={(e) => setVariant(i, { price: Number(e.target.value.replace(/[^\d.]/g, '')) || 0 })} className="h-11 text-base tabular-nums md:text-sm" />
              <Button type="button" variant="ghost" size="icon" className="size-11" aria-label={labels.webRemove} onClick={() => setVariants((l) => l.filter((_, n) => n !== i))}>
                <X className="size-4" />
              </Button>
            </div>
          ))}
          <Button type="button" variant="outline" className="h-11" onClick={() => setVariants((l) => [...l, { id: null, name: '', price: p ?? 0 }])}>
            <Plus className="size-4" />{labels.webAddTier}
          </Button>
        </div>
      )}

      {cfg.ownership && (
        <div className="space-y-1.5">
          <span className={caption}>{labels.owner}</span>
          <div className="grid grid-cols-2 gap-2">
            <Chip selected={ownership === 'house'} onClick={() => setOwnership('house')}>{labels.house}</Chip>
            <Chip selected={ownership === 'consignment'} onClick={() => setOwnership('consignment')}>{labels.consignment}</Chip>
          </div>
        </div>
      )}

      {cfg.supplierKind !== false && (
        <Picker
          label={section === 'giftshop' ? labels.maker : labels.supplier}
          value={supplierId}
          options={suppliers}
          noneLabel={section === 'giftshop' ? labels.noMaker : labels.noSupplier}
          onChange={setSupplierId}
        />
      )}
      {categories.length > 1 && <Picker label={labels.category} value={categoryId} options={categories} onChange={setCategoryId} />}

      {cfg.commission && (
        <div className="space-y-1.5">
          <span className={caption}>{labels.commission}</span>
          <CommissionField value={commission} onChange={setCommission} inheritLabel={labels.commissionSection} labels={labels} />
        </div>
      )}

      <ToggleSwitch checked={active} onChange={setActive} offLabel={labels.inactive} onLabel={labels.active} onTone="success" ariaLabel={labels.active} />

      {item && item.soldQty > 0 && (
        <p className="text-sm tabular-nums text-muted-foreground">{labels.sold}: {item.soldQty} · {money(item.soldGross)}</p>
      )}
    </div>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={hasWeb ? 'max-h-[92dvh] overflow-y-auto sm:max-w-5xl' : 'max-h-[90dvh] overflow-y-auto sm:max-w-lg'}>
        <DialogHeader>
          <DialogTitle>{item ? labels.editItem : labels.addItem}</DialogTitle>
        </DialogHeader>
        {hasWeb ? (
          <Tabs defaultValue="sales" orientation="horizontal">
            <TabsList>
              <TabsTrigger value="sales">{labels.tabSales}</TabsTrigger>
              <TabsTrigger value="web">{labels.tabWebsite}</TabsTrigger>
            </TabsList>
            <TabsContent value="sales" className="max-w-lg pt-2">{salesForm}</TabsContent>
            <TabsContent value="web" className="pt-2">
              <WebsiteTab
                section={section as Parameters<typeof WebsiteTab>[0]['section']} itemId={item?.id ?? null} code={item?.web?.code ?? null}
                name={name.trim()} price={p} priceOptions={cleanVariants.map((v) => ({ label: v.name, price: v.price }))} minutes={minutes} onMinutes={setMinutes} showLength={!spa}
                web={web} onWeb={setWeb} labels={labels}
              />
            </TabsContent>
          </Tabs>
        ) : salesForm}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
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
