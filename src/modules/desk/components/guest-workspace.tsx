'use client';

import { ArrowLeft, Bus, Coffee, Gift, Leaf, Mountain, Sun } from 'lucide-react';
import { formatDay } from '@/components/shared/date-picker';
import { cn } from '@/lib/utils';
import type { DeskTile } from '../config';
import type { DeskCatalog, DeskGuest } from '../types';
import { GuestAvatar } from './guest-list';
import type { DeskLabels } from './labels';

/** Same order as Seven Suite's sales points (01 Restaurant ... 06 In House Activities). */
export const TILES: { key: DeskTile; icon: typeof Leaf; label: keyof DeskLabels }[] = [
  { key: 'snacks', icon: Coffee, label: 'tileSnacks' },
  { key: 'shop', icon: Gift, label: 'tileShop' },
  { key: 'transport', icon: Bus, label: 'tileTransport' },
  { key: 'spa', icon: Leaf, label: 'tileSpa' },
  { key: 'excursions', icon: Mountain, label: 'tileExcursions' },
  { key: 'activities', icon: Sun, label: 'tileActivities' },
];

export function GuestHeader({ guest, labels, locale, onBack }: { guest: DeskGuest; labels: DeskLabels; locale: string; onBack: () => void }) {
  const range = `${formatDay(guest.checkIn, locale, { day: 'numeric', month: 'short' })} – ${formatDay(guest.checkOut, locale, { day: 'numeric', month: 'short' })}`;
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={onBack}
        aria-label={labels.back}
        className="flex size-10 shrink-0 items-center justify-center rounded-md border border-border hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
      >
        <ArrowLeft className="size-5" />
      </button>
      <GuestAvatar guest={guest} size="lg" />
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-lg font-semibold">{guest.name}</h2>
        <p className="truncate text-sm text-muted-foreground">{[guest.room, range].filter(Boolean).join(' · ')}</p>
        {guest.retreat && <p className="truncate text-xs text-muted-foreground">{guest.retreat}</p>}
      </div>
    </div>
  );
}

/** Two rows of three. Greyed out (still visible) until a guest is chosen. */
export function TileGrid({ labels, catalog, disabled, onPick }: { labels: DeskLabels; catalog: DeskCatalog | null; disabled?: boolean; onPick: (t: DeskTile) => void }) {
  const count = (t: DeskTile) =>
    !catalog ? null : t === 'spa' ? catalog.treatments.length : catalog.items.filter((i) => i.tile === t).length;
  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-3">
      {TILES.map(({ key, icon: Icon, label }) => {
        const n = count(key);
        return (
          <button
            key={key}
            type="button"
            disabled={disabled}
            onClick={() => onPick(key)}
            className={cn(
              'group flex aspect-[4/3] flex-col items-center justify-center gap-1.5 rounded-lg border border-border bg-card p-2 text-center transition-colors sm:gap-2 sm:p-3',
              'hover:border-brand-btn hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              'disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-border disabled:hover:bg-card',
              n === 0 && !disabled && 'opacity-60',
            )}
          >
            <Icon className="size-6 text-brand-btn transition-transform group-hover:scale-110 group-disabled:scale-100 sm:size-8" strokeWidth={1.5} />
            <span className="text-sm font-medium leading-tight sm:text-base">{labels[label]}</span>
            {n != null && <span className="text-xs tabular-nums text-muted-foreground">{n}</span>}
          </button>
        );
      })}
    </div>
  );
}
