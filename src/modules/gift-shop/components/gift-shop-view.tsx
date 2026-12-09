'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Chip } from '@/components/shared/chip';
import { cn } from '@/lib/utils';
import type { GiftItem, GiftShopData } from '../types';
import { ItemDialog } from './item-dialog';
import type { ShopLabels } from './labels';

type Filter = 'all' | 'house' | 'consignment' | 'unset';
const money = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: n % 1 ? 2 : 0 }).format(n);

/** Gift shop items: search, filter by owner, tap to edit price / cost / maker. */
export function GiftShopView({ data, labels }: { data: GiftShopData; labels: ShopLabels }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [editing, setEditing] = useState<GiftItem | 'new' | null>(null);
  const makerName = useMemo(() => new Map(data.makers.map((m) => [m.id, m.name])), [data.makers]);

  const ownerOf = (i: GiftItem): Filter => i.ownership ?? 'unset';
  const count = (f: Filter) => (f === 'all' ? data.items.length : data.items.filter((i) => ownerOf(i) === f).length);
  const needle = q.trim().toLowerCase();
  const shown = data.items.filter((i) =>
    (filter === 'all' || ownerOf(i) === filter)
    && (!needle || [i.name, i.sku, i.makerId && makerName.get(i.makerId)].some((s) => s?.toLowerCase().includes(needle))));

  const filters: { key: Filter; label: string }[] = [
    { key: 'all', label: labels.all },
    { key: 'house', label: labels.house },
    { key: 'consignment', label: labels.consignment },
    { key: 'unset', label: labels.notSet },
  ];

  return (
    <div className="space-y-4">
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

      <div className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <Chip key={f.key} selected={filter === f.key} onClick={() => setFilter(f.key)}>
            {f.label} <span className="font-normal tabular-nums opacity-80">· {count(f.key)}</span>
          </Chip>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">{labels.noItems}</p>
      ) : (
        <ul className="grid gap-2 lg:grid-cols-2">
          {shown.map((i) => (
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
                    {[i.makerId ? makerName.get(i.makerId) : labels.house, i.sku, !i.isActive && labels.inactive].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <span className="shrink-0 text-right text-sm tabular-nums">
                  <span className="block font-medium">{i.price != null ? money(i.price) : '—'}</span>
                  <span className="block text-xs text-muted-foreground">
                    {i.cost != null ? `${labels.cost} ${money(i.cost)}` : i.soldQty > 0 ? `${labels.sold} ${i.soldQty}` : ''}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <ItemDialog
          item={editing === 'new' ? null : editing}
          makers={data.makers}
          labels={labels}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); router.refresh(); }}
        />
      )}
    </div>
  );
}
