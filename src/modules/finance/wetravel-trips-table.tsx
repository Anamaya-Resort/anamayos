'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronDown } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatDate, formatDateRange } from '@/lib/format-date';
import type { TranslationKeys } from '@/i18n/en';
import type { Locale } from '@/config/app';

export interface TripRowView {
  trip_uuid: string;
  title: string;
  start_date: string | null;
  end_date: string | null;
  retreat_id: string | null;
  match_method: 'none' | 'auto' | 'manual' | 'not_retreat';
  payers: string;
  total: number;
  lastPaid: string | null;
}
export interface RetreatOption { id: string; name: string; start_date: string | null; end_date: string | null }

const DAY = 86_400_000;
const NOT = '__not_retreat__';
const NONE = '__none__';
const fmt = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);

/**
 * WeTravel trips screen (admins): every WeTravel payment-link trip, which
 * retreat it belongs to, and how that was decided. Trips the sync couldn't
 * match come first. A pick here is saved as a manual link that the sync
 * never overwrites, and is copied onto every payment of the trip.
 */
export function WeTravelTripsTable({ trips, retreats, dict, locale }: { trips: TripRowView[]; retreats: RetreatOption[]; dict: TranslationKeys; locale: Locale }) {
  const t = dict.wetravelTrips;
  const router = useRouter();
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const byId = new Map(retreats.map((r) => [r.id, r]));

  async function pick(trip: TripRowView, value: string) {
    setSaving(trip.trip_uuid);
    setError(null);
    const res = await fetch('/api/admin/wetravel-trips', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tripUuid: trip.trip_uuid, retreatId: value === NOT || value === NONE ? null : value, notRetreat: value === NOT }),
    });
    setSaving(null);
    if (!res.ok) { setError(t.saveFailed); return; }
    router.refresh();
  }

  /** Retreats within two weeks of the trip, nearest first. */
  function nearby(trip: TripRowView): RetreatOption[] {
    if (!trip.start_date) return [];
    const s = Date.parse(trip.start_date);
    return retreats
      .filter((r) => r.start_date && Math.abs(Date.parse(r.start_date) - s) <= 14 * DAY)
      .sort((a, b) => Math.abs(Date.parse(a.start_date!) - s) - Math.abs(Date.parse(b.start_date!) - s));
  }

  const methodBadge = (m: TripRowView['match_method']) => {
    if (m === 'none') return <Badge variant="destructive">{t.method_none}</Badge>;
    if (m === 'auto') return <Badge variant="secondary">{t.method_auto}</Badge>;
    if (m === 'manual') return <Badge variant="outline">{t.method_manual}</Badge>;
    return <Badge variant="outline">{t.method_not_retreat}</Badge>;
  };

  return (
    <div className="space-y-2">
      {error && <p className="text-sm text-status-destructive">{error}</p>}
      <div className="divide-y divide-border rounded-lg border border-border bg-card">
        {trips.map((trip) => {
          const linked = trip.retreat_id ? byId.get(trip.retreat_id) : null;
          const value = trip.match_method === 'not_retreat' ? NOT : trip.retreat_id ?? NONE;
          const options = nearby(trip);
          if (linked && !options.some((o) => o.id === linked.id)) options.unshift(linked);
          return (
            <div key={trip.trip_uuid} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:gap-4">
              <div className="min-w-0 flex-1">
                <div className="truncate text-base font-medium">{trip.title}</div>
                <div className="text-sm text-muted-foreground">
                  {formatDateRange(trip.start_date, trip.end_date, locale)} · {trip.payers}
                  {trip.lastPaid ? ` · ${t.lastPaid} ${formatDate(trip.lastPaid, locale)}` : ''}
                </div>
              </div>
              <div className="w-28 shrink-0 text-right text-base font-semibold tabular-nums">{fmt(trip.total)}</div>
              <div className="w-24 shrink-0">{methodBadge(trip.match_method)}</div>
              <div className="w-full shrink-0 sm:w-72">
                <DropdownMenu>
                  <DropdownMenuTrigger disabled={saving === trip.trip_uuid}
                    className="flex w-full items-center justify-between gap-2 rounded border border-border bg-background px-3 py-2 text-left text-sm hover:bg-muted disabled:opacity-50">
                    <span className="truncate">
                      {trip.match_method === 'not_retreat' ? t.notRetreat : linked ? linked.name : t.pickRetreat}
                    </span>
                    <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="max-h-80 min-w-72 overflow-y-auto">
                    <DropdownMenuRadioGroup value={value} onValueChange={(v) => pick(trip, String(v))}>
                      {options.map((o) => (
                        <DropdownMenuRadioItem key={o.id} value={o.id}>
                          <span className="flex flex-col">
                            <span>{o.name}</span>
                            <span className="text-xs text-muted-foreground">{formatDateRange(o.start_date, o.end_date, locale)}</span>
                          </span>
                        </DropdownMenuRadioItem>
                      ))}
                      {options.length > 0 && <DropdownMenuSeparator />}
                      <DropdownMenuRadioItem value={NOT}>{t.notRetreat}</DropdownMenuRadioItem>
                      <DropdownMenuRadioItem value={NONE}>{t.unlinked}</DropdownMenuRadioItem>
                    </DropdownMenuRadioGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              {/* fixed slot so every row's picker lines up, linked or not */}
              <div className="w-12 shrink-0">
                {linked && <Link href={`/dashboard/retreats/${linked.id}`} className="text-sm text-primary hover:underline">{t.open}</Link>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
