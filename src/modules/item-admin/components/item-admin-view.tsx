'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Chip } from '@/components/shared/chip';
import { cn } from '@/lib/utils';
import { ITEM_SECTIONS } from '../config';
import type { AdminItem, ItemAdminData } from '../types';
import { commissionText } from './commission-field';
import { costLabel, ItemDialog } from './item-dialog';
import type { ItemLabels } from './labels';
import { SectionCommission } from './section-commission';

const ALL = 'all';
const money = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: n % 1 ? 2 : 0 }).format(n);

/**
 * One Incidentals section (Restaurant, Gift Shop, Tours...): search, filter,
 * items grouped by supplier (or category) A-Z, tap to edit. What's saved here
 * is what the Sales App sells.
 */
export function ItemAdminView({ data, labels }: { data: ItemAdminData; labels: ItemLabels }) {
  const router = useRouter();
  const cfg = ITEM_SECTIONS[data.section];
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<string>(ALL);
  const [editing, setEditing] = useState<AdminItem | 'new' | null>(null);
  const supplierName = useMemo(() => new Map(data.suppliers.map((s) => [s.id, s.name])), [data.suppliers]);
  const categoryName = useMemo(() => new Map(data.categories.map((c) => [c.id, c.name])), [data.categories]);

  // Gift shop filters by owner; other sections by category.
  const keyOf = (i: AdminItem) => (cfg.ownership ? i.ownership ?? 'unset' : i.categoryId ?? '');
  const filters = cfg.ownership
    ? [{ key: 'house', label: labels.house }, { key: 'consignment', label: labels.consignment }, { key: 'unset', label: labels.notSet }]
    : data.categories.map((c) => ({ key: c.id, label: c.name }));
  const count = (k: string) => (k === ALL ? data.items.length : data.items.filter((i) => keyOf(i) === k).length);
  const shownFilters = filters.filter((f) => count(f.key) > 0);

  const groupOf = (i: AdminItem) => (cfg.supplierKind !== false
    ? (i.supplierId && supplierName.get(i.supplierId)) || 'Anamaya'
    : (i.categoryId && categoryName.get(i.categoryId)) || '');
  const needle = q.trim().toLowerCase();
  const shown = data.items
    .filter((i) => (filter === ALL || keyOf(i) === filter)
      && (!needle || [i.name, i.sku, groupOf(i)].some((s) => s?.toLowerCase().includes(needle))))
    .sort((a, b) => groupOf(a).localeCompare(groupOf(b)) || a.name.localeCompare(b.name));
  const groups = [...new Set(shown.map(groupOf))];

  return (
    <div className="space-y-4">
      {cfg.commission && <SectionCommission section={data.section} value={data.sectionCommission} labels={labels} />}

      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={labels.search} aria-label={labels.search} className="h-11 pl-9 text-base md:text-sm" />
        </div>
        <Button size="lg" onClick={() => setEditing('new')} className="h-11">
          <Plus className="size-4" />
          {labels.addItem}
        </Button>
      </div>

      {shownFilters.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {[{ key: ALL, label: labels.all }, ...shownFilters].map((f) => (
            <Chip key={f.key} selected={filter === f.key} onClick={() => setFilter(f.key)}>
              {f.label} <span className="font-normal tabular-nums opacity-80">· {count(f.key)}</span>
            </Chip>
          ))}
        </div>
      )}

      {shown.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">{labels.noItems}</p>
      ) : groups.map((g) => (
        <section key={g} className="space-y-2">
          <h3 className="pt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{g}</h3>
          <ul className="grid gap-2 lg:grid-cols-2">
            {shown.filter((i) => groupOf(i) === g).map((i) => (
              <li key={i.id}>
                <button
                  type="button"
                  onClick={() => setEditing(i)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5 text-left transition-colors',
                    'hover:border-brand-divider hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    !i.isActive && 'opacity-60',
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{i.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {[
                        i.web?.code,
                        i.minutes ? `${i.minutes} min` : i.sku,
                        cfg.commission && commissionText(i.commission) && `${labels.commission}: ${commissionText(i.commission)}`,
                        !i.isActive && labels.inactive,
                      ].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-sm tabular-nums">
                    <span className="block font-medium">{i.price != null ? money(i.price) : '-'}</span>
                    <span className="block text-xs text-muted-foreground">
                      {i.cost != null ? `${costLabel(data.section, labels)} ${money(i.cost)}` : i.soldQty > 0 ? `${labels.sold} ${i.soldQty}` : ''}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {editing && (
        <ItemDialog
          section={data.section}
          item={editing === 'new' ? null : editing}
          suppliers={data.suppliers}
          categories={data.categories}
          labels={labels}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); router.refresh(); }}
        />
      )}
    </div>
  );
}
