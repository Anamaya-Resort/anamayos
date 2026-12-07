'use client';

import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { decodeHtml } from '@/lib/decode-html';
import { formatDateLong } from '@/lib/format-date';
import { availableSlots, halfOf } from './retreat-slots';
import { retreatClass, isLong, CLASS_TAGS, teacherNames, bookedCount, spotsLeft } from './retreat-class';
import { groupByWeek } from './retreat-weeks';
import type { TranslationKeys } from '@/i18n/en';
import type { Locale } from '@/config/app';
import type { RoomOcc } from './retreat-class';

interface Props {
  retreats: Array<Record<string, unknown>>;
  rooms: RoomOcc[];
  dict: TranslationKeys;
  locale: Locale;
  today: string;
}

const statusColors: Record<string, string> = {
  confirmed: 'text-status-success',
  draft: 'text-status-info',
  tentative: 'text-status-warning',
  cancelled: 'text-status-destructive',
  completed: 'text-muted-foreground',
};

/** The retreat's main picture (same order of choice as the current-retreat cards). */
function imageOf(r: Record<string, unknown>): string | null {
  const img = r.images as Record<string, { url?: string }> | null;
  return (r.feature_image_url as string | null) || img?.medium?.url || img?.large?.url || img?.full?.url || null;
}

/**
 * Retreats by week (Geoff, 2026-Dec-07): one full-width panel per Saturday-to-Saturday week,
 * holding a smaller panel for each retreat that week, picture on the far left (100x80, 5:4).
 * Teacher trainings and anything spanning several weeks show in every week they cover, last.
 * Upcoming weeks first (soonest at the top), then past weeks (most recent first).
 */
export function RetreatsTable({ retreats, rooms, dict, locale, today }: Props) {
  const router = useRouter();
  const { upcoming, past, undated } = groupByWeek([...retreats, ...availableSlots(retreats, today)], today);
  const t = dict.retreats;

  const row = (r: Record<string, unknown>) => {
    const slot = r.__slot as 'upper' | 'lower' | 'whole' | undefined;
    const dates = r.start_date
      ? `${formatDateLong(r.start_date as string, locale)}${r.end_date ? ` – ${formatDateLong(r.end_date as string, locale)}` : ''}`
      : '';
    if (slot) {
      return (
        <div key={r.id as string} className="flex items-center gap-4 rounded border border-dashed border-border bg-background p-2">
          <div className="h-20 w-[100px] shrink-0 rounded bg-muted" aria-hidden />
          <div className="min-w-0 flex-1">
            <div className="font-medium text-status-warning">{t.available}</div>
            <div className="text-xs text-muted-foreground">{t[`deck_${slot}`]}</div>
          </div>
        </div>
      );
    }
    const status = r.status as string;
    const statusLabel = (t[`status_${status}` as keyof typeof t] as string) ?? status;
    const cls = retreatClass(r);
    const tags = ((r.categories as string[]) ?? []).filter((c) => !CLASS_TAGS.has(c.toLowerCase()));
    const shaded = cls === 'ytt' || isLong(r);
    const teachers = teacherNames(r);
    const booked = bookedCount(r);
    const avail = spotsLeft(r, rooms);
    const rental = cls === 'private' || cls === 'independent';
    const img = imageOf(r);
    // Rooms Group: particular rooms if set, otherwise the half (Upper / Lower / All)
    const held = ((r.rooms_held as string[] | null) ?? []).map((id) => rooms.find((rm) => rm.id === id)?.name).filter(Boolean) as string[];
    const roomsGroup = held.length ? held.join(', ') : t[`roomsGroup_${halfOf(r)}`];

    return (
      <div key={r.id as string}
        role="link" tabIndex={0}
        onClick={() => router.push(`/dashboard/retreats/${r.id}`)}
        onKeyDown={(e) => { if (e.key === 'Enter') router.push(`/dashboard/retreats/${r.id}`); }}
        className={`flex cursor-pointer flex-col gap-3 rounded border border-border p-2 transition-colors sm:flex-row sm:items-center sm:gap-4 ${shaded ? 'bg-foreground/5 hover:bg-foreground/10' : 'bg-background hover:bg-muted/50'}`}>
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={img} alt={decodeHtml(r.name as string)} className="h-20 w-[100px] shrink-0 rounded object-cover" />
        ) : (
          <div className="h-20 w-[100px] shrink-0 rounded bg-muted" aria-hidden />
        )}
        <div className="min-w-0 sm:w-80 sm:shrink-0">
          <div className="text-base font-medium text-primary">{decodeHtml(r.name as string)}</div>
          <div className="text-sm font-semibold text-muted-foreground">{dates}</div>
          {status !== 'confirmed' && (
            <div className={`text-xs ${statusColors[status] ?? 'text-muted-foreground'}`}>{statusLabel}</div>
          )}
          {tags.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1">
              {tags.slice(0, 3).map((cat) => <Badge key={cat} variant="outline" className="text-xs">{cat}</Badge>)}
            </div>
          )}
        </div>
        {/* Info columns sit next to the name; the right side stays empty */}
        <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-base sm:flex sm:shrink-0 sm:items-start sm:gap-6">
          <div className="sm:w-44">
            <div className="text-sm text-muted-foreground">{t.retreatClass}</div>
            <div className="whitespace-nowrap">{t[`class_${cls}` as keyof typeof t] as string}</div>
          </div>
          <div className="sm:w-44">
            <div className="text-sm text-muted-foreground">{t.teachers}</div>
            {teachers.length ? teachers.map((n) => <div key={n}>{n}</div>) : '—'}
          </div>
          <div className="sm:w-40">
            <div className="text-sm text-muted-foreground">{t.roomsGroup}</div>
            <div>{roomsGroup}</div>
          </div>
          <div className="sm:w-20 sm:text-center">
            <div className="text-sm text-muted-foreground">{t.booked}</div>
            <div className="tabular-nums">{rental && booked === 0 ? '—' : booked}</div>
          </div>
          <div className="sm:w-20 sm:text-center">
            <div className="text-sm text-muted-foreground">{t.avail}</div>
            <div className="tabular-nums">{avail ?? '—'}</div>
          </div>
        </div>
      </div>
    );
  };

  const weekPanel = (w: { start: string; end: string; items: Array<Record<string, unknown>> }) => (
    <section key={w.start} className="rounded-lg border border-border bg-card p-3 sm:p-4">
      <h4 className="mb-3 text-sm font-semibold text-foreground">
        {formatDateLong(w.start, locale)} – {formatDateLong(w.end, locale)}
      </h4>
      <div className="space-y-2">{w.items.map(row)}</div>
    </section>
  );

  return (
    <div className="space-y-4">
      {upcoming.map(weekPanel)}
      {past.length > 0 && (
        <h3 className="pt-4 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t.pastRetreats}</h3>
      )}
      {past.map(weekPanel)}
      {undated.length > 0 && (
        <section className="rounded-lg border border-border bg-card p-3 sm:p-4">
          <div className="space-y-2">{undated.map(row)}</div>
        </section>
      )}
    </div>
  );
}
