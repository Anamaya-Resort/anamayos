'use client';

import { ChevronDown, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { ExperienceCard, SiteCardScope, type Experience, type ExperienceSection, type WebFields } from '@/modules/experiences';
import type { ItemLabels } from './labels';
import { MediaEditor } from './media-editor';

export type WebDraft = Omit<WebFields, 'code'>;
export const emptyWeb = (): WebDraft => ({
  label: null, note: null, short: null, description: null, schedule: null, includes: null, meetingPoint: null,
  whatToBring: null, priceUnit: 'person', priceTiers: [], media: [], mediaMode: 'image',
});

const caption = 'text-xs font-semibold uppercase tracking-wide text-muted-foreground';
const box = 'w-full rounded-lg border border-input bg-background px-3 py-2 text-base outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm';
const UNITS = ['person', 'group', 'boat', 'vehicle', 'item', 'class'] as const;
const NONE = 'none';

function TextField({ label, value, onChange, rows }: { label: string; value: string | null; onChange: (v: string | null) => void; rows?: number }) {
  const set = (v: string) => onChange(v === '' ? null : v);
  return (
    <label className="flex flex-col gap-1.5">
      <span className={caption}>{label}</span>
      {rows ? (
        <textarea value={value ?? ''} rows={rows} onChange={(e) => set(e.target.value)} className={`${box} resize-y`} />
      ) : (
        <Input value={value ?? ''} onChange={(e) => set(e.target.value)} className="h-11 text-base md:text-sm" />
      )}
    </label>
  );
}

/** Website card fields for one item, with a live preview of the card as it looks on anamaya.com. */
export function WebsiteTab({ section, itemId, code, name, price, minutes, onMinutes, showLength, web, onWeb, labels }: {
  section: ExperienceSection;
  itemId: string | null;
  code: string | null;
  name: string;
  price: number | null;
  minutes: string;
  onMinutes: (v: string) => void;
  showLength: boolean;
  web: WebDraft;
  onWeb: (w: WebDraft) => void;
  labels: ItemLabels;
}) {
  const set = <K extends keyof WebDraft>(k: K) => (v: WebDraft[K]) => onWeb({ ...web, [k]: v });
  const unitLabel: Record<string, string> = {
    [NONE]: labels.unitNone, person: labels.unitPerson, group: labels.unitGroup, boat: labels.unitBoat,
    vehicle: labels.unitVehicle, item: labels.unitItem, class: labels.unitClass,
  };
  const tiers = web.priceTiers;
  const setTier = (i: number, patch: Partial<WebDraft['priceTiers'][number]>) =>
    set('priceTiers')(tiers.map((t, n) => (n === i ? { ...t, ...patch } : t)));
  const preview: Experience = {
    ...web, code: code ?? '', section, name: name || '-', price, minutes: minutes ? Number(minutes) : null,
    priceTiers: tiers.filter((t) => t.label.trim()),
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-4">
        <p className="text-sm">
          <span className={caption}>{labels.webCode}: </span>
          {code ? <span className="font-mono font-semibold">{code}</span> : <span className="text-muted-foreground">{labels.webCodeNew}</span>}
        </p>
        <MediaEditor itemId={itemId} media={web.media} mode={web.mediaMode} onChange={set('media')} onMode={set('mediaMode')} labels={labels} />
        <div className="grid grid-cols-2 gap-4">
          <TextField label={labels.webLabel} value={web.label} onChange={set('label')} />
          <TextField label={labels.webNote} value={web.note} onChange={set('note')} />
        </div>
        <TextField label={labels.webShort} value={web.short} onChange={set('short')} rows={2} />
        <TextField label={labels.webDescription} value={web.description} onChange={set('description')} rows={4} />
        <div className="grid grid-cols-2 gap-4">
          {showLength && (
            <label className="flex flex-col gap-1.5">
              <span className={caption}>{labels.webLength}</span>
              <Input inputMode="numeric" value={minutes} onChange={(e) => onMinutes(e.target.value.replace(/\D/g, ''))} className="h-11 text-base tabular-nums md:text-sm" />
            </label>
          )}
          <div className="space-y-1.5">
            <span className={caption}>{labels.webUnit}</span>
            <DropdownMenu>
              <DropdownMenuTrigger className="flex h-11 w-full items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 text-left text-base outline-none transition-colors hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm">
                <span className="truncate">{unitLabel[web.priceUnit ?? NONE] ?? web.priceUnit}</span>
                <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
              </DropdownMenuTrigger>
              <DropdownMenuContent className="min-w-48">
                <DropdownMenuRadioGroup value={web.priceUnit ?? NONE} onValueChange={(v) => set('priceUnit')(v === NONE ? null : String(v))}>
                  {[NONE, ...UNITS].map((u) => <DropdownMenuRadioItem key={u} value={u}>{unitLabel[u]}</DropdownMenuRadioItem>)}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <div className="space-y-2">
          <span className={caption}>{labels.webTiers}</span>
          {tiers.map((t, i) => (
            <div key={i} className="grid grid-cols-[minmax(0,1fr)_90px_minmax(0,0.8fr)_auto] gap-2">
              <Input value={t.label} placeholder={labels.webTierLabel} aria-label={labels.webTierLabel} onChange={(e) => setTier(i, { label: e.target.value })} className="h-11 text-base md:text-sm" />
              <Input inputMode="decimal" value={String(t.price)} aria-label={labels.price}
                onChange={(e) => setTier(i, { price: Number(e.target.value.replace(/[^\d.]/g, '')) || 0 })} className="h-11 text-base tabular-nums md:text-sm" />
              <Input value={t.note ?? ''} placeholder={labels.webTierNote} aria-label={labels.webTierNote} onChange={(e) => setTier(i, { note: e.target.value || null })} className="h-11 text-base md:text-sm" />
              <Button type="button" variant="ghost" size="icon" className="size-11" aria-label={labels.webRemove} onClick={() => set('priceTiers')(tiers.filter((_, n) => n !== i))}>
                <X className="size-4" />
              </Button>
            </div>
          ))}
          <Button type="button" variant="outline" className="h-11" onClick={() => set('priceTiers')([...tiers, { label: '', price: price ?? 0, note: null }])}>
            <Plus className="size-4" />{labels.webAddTier}
          </Button>
        </div>
        <TextField label={labels.webSchedule} value={web.schedule} onChange={set('schedule')} />
        <TextField label={labels.webIncludes} value={web.includes} onChange={set('includes')} rows={2} />
        <TextField label={labels.webMeeting} value={web.meetingPoint} onChange={set('meetingPoint')} rows={2} />
        <TextField label={labels.webBring} value={web.whatToBring} onChange={set('whatToBring')} />
      </div>
      <div className="space-y-2 lg:sticky lg:top-0 lg:self-start">
        <span className={caption}>{labels.webPreview}</span>
        <SiteCardScope><ExperienceCard e={preview} /></SiteCardScope>
      </div>
    </div>
  );
}
