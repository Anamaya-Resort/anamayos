'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { PageHeader, EmptyState } from '@/components/shared';
import { ActiveRetreatCard } from '@/components/shared/active-retreat-card';
import type { ActiveRetreatData } from '@/components/shared/active-retreat-card';
import { decodeHtml } from '@/lib/decode-html';
import { RetreatsTable } from './retreats-table';
import type { RoomOcc } from './retreat-class';
import { retreatClass } from './retreat-class';
import { formatDateRange } from '@/lib/format-date';
import { Plus, ChevronDown, Trash2, Loader2 } from 'lucide-react';
import Link from 'next/link';
import type { TranslationKeys } from '@/i18n/en';
import type { Locale } from '@/config/app';

interface Props {
  retreats: Array<Record<string, unknown>>;
  rooms: RoomOcc[];
  dict: TranslationKeys;
  locale: Locale;
}

export function RetreatsListClient({ retreats, rooms, dict, locale }: Props) {
  const router = useRouter();
  const [showTrash, setShowTrash] = useState(false);
  const [permanentDeleteId, setPermanentDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const now = new Date().toISOString().split('T')[0];

  // Split retreats by category
  const active = retreats.filter((r) =>
    r.status === 'confirmed' && r.start_date && r.end_date &&
    (r.start_date as string) <= now && (r.end_date as string) >= now
  );
  const regular = retreats.filter((r) => (r.status as string) !== 'deleted' && !active.includes(r));
  const deleted = retreats.filter((r) => (r.status as string) === 'deleted');
  // Upcoming = not finished yet (the table below also lists past retreats further down)
  const upcomingCount = regular.filter((r) => r.start_date && ((r.end_date as string | null) ?? (r.start_date as string)) >= now).length;
  const classLabels: Record<ReturnType<typeof retreatClass>, string> = {
    independent: dict.retreats.headClass_independent, private: dict.retreats.headClass_private,
    special: dict.retreats.headClass_special, anamaya: dict.retreats.headClass_anamaya, ytt: dict.retreats.headClass_ytt,
  };

  // For active retreats, determine check-in/check-out status
  // Saturday is check-in/check-out day
  const today = new Date();
  const isSaturday = today.getDay() === 6;


  const handlePermanentDelete = async () => {
    if (!permanentDeleteId) return;
    setDeleting(true);
    await fetch(`/api/admin/retreats/${permanentDeleteId}?permanent=true`, { method: 'DELETE' });
    setDeleting(false);
    setPermanentDeleteId(null);
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={dict.retreats.title}
        description={`${regular.length + active.length} retreats`}
        actions={
          <Link href="/dashboard/retreats/new"
            className="inline-flex items-center gap-2 rounded bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
            <Plus className="h-3.5 w-3.5" /> New Retreat
          </Link>
        }
      />

      {/* Active retreats — full-width panels */}
      {active.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-2xl font-semibold text-muted-foreground uppercase tracking-wider">
            {dict.retreats.currentlyRunning} ({active.length})
            {isSaturday && <span className="ml-2 text-primary">Check-in / Check-out Day</span>}
          </h3>
          {/* Two per row on wide screens; a third wraps to the next row at half width */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {active.map((r) => {
            const leader = r.persons as Record<string, unknown> | null;
            const isCheckInDay = isSaturday && (r.start_date as string) === now;
            const isCheckOutDay = isSaturday && (r.end_date as string) === now;
            const label = isCheckOutDay ? 'CHECKING OUT TODAY' : isCheckInDay ? 'CHECK IN TODAY' : 'CURRENT RETREAT';
            const labelColor = isCheckOutDay ? 'var(--retreat-upcoming-soon)' : isCheckInDay ? 'var(--retreat-upcoming-far)' : undefined;

            const retreatData: ActiveRetreatData = {
              id: r.id as string, name: r.name as string,
              start_date: r.start_date as string | null, end_date: r.end_date as string | null,
              status: r.status as string, max_capacity: r.max_capacity as number | null,
              available_spaces: r.available_spaces as number | null,
              categories: (r.categories as string[]) ?? [], images: r.images,
              feature_image_url: r.feature_image_url as string | null,
              leader_name: (leader?.full_name as string) ?? null,
            };

            return (
              <ActiveRetreatCard key={r.id as string} retreat={retreatData}
                label={label} labelColor={labelColor} locale={locale} dateStyle="long"
                classLabel={classLabels[retreatClass(r)]}
                onClick={() => router.push(`/dashboard/retreats/${r.id}`)} />
            );
          })}
          </div>
        </div>
      )}

      {upcomingCount > 0 && (
        <h3 className="text-2xl font-semibold text-muted-foreground uppercase tracking-wider">
          {dict.retreats.upcomingList} ({upcomingCount})
        </h3>
      )}

      {/* Regular retreats table */}
      {regular.length === 0 && active.length === 0 ? (
        <EmptyState title={dict.retreats.noRetreats} description={dict.retreats.noRetreatsDesc} />
      ) : regular.length > 0 && (
        <Card>
          <CardContent className="pt-6">
            <RetreatsTable retreats={regular} rooms={rooms} dict={dict} locale={locale} today={now} />
          </CardContent>
        </Card>
      )}

      {/* Trash bin — at the very bottom */}
      {deleted.length > 0 && (
        <div className="pt-6 border-t">
          <button onClick={() => setShowTrash(!showTrash)}
            className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground">
            <Trash2 className="h-3.5 w-3.5" />
            Trash ({deleted.length})
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showTrash ? 'rotate-180' : ''}`} />
          </button>
          {showTrash && (
            <div className="mt-3 space-y-2">
              {deleted.map((r) => (
                <div key={r.id as string} className="flex items-center justify-between rounded border border-dashed border-destructive/30 px-4 py-2.5 bg-destructive/5">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground line-through">{decodeHtml(r.name as string)}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {r.start_date ? formatDateRange(r.start_date as string, r.end_date as string | null, locale) : 'No dates'}
                    </p>
                  </div>
                  <Button variant="destructive" size="sm" className="text-xs h-7"
                    onClick={() => setPermanentDeleteId(r.id as string)}>
                    Permanently Delete
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Permanent delete confirmation */}
      <Dialog open={!!permanentDeleteId} onOpenChange={(open) => { if (!open) setPermanentDeleteId(null); }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>Permanently Delete Retreat</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">
            This will permanently delete this retreat and all its associated data. This cannot be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPermanentDeleteId(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handlePermanentDelete} disabled={deleting}>
              {deleting && <Loader2 className="h-4 w-4 animate-spin mr-1.5" />} Permanently Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
