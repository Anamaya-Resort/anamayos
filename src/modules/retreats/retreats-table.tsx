'use client';

import { useRouter } from 'next/navigation';
import { formatDateLong } from '@/lib/format-date';
import { availableSlots } from './retreat-slots';
import { retreatClass, isLong } from './retreat-class';
import { RetreatSummary } from './retreat-summary';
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
    const cls = retreatClass(r);
    const shaded = cls === 'ytt' || isLong(r);

    return (
      <div key={r.id as string}
        role="link" tabIndex={0}
        onClick={() => router.push(`/dashboard/retreats/${r.id}`)}
        onKeyDown={(e) => { if (e.key === 'Enter') router.push(`/dashboard/retreats/${r.id}`); }}
        className={`cursor-pointer rounded border border-border p-2 transition-colors ${shaded ? 'bg-foreground/5 hover:bg-foreground/10' : 'bg-background hover:bg-muted/50'}`}>
        <RetreatSummary r={r} rooms={rooms} dict={dict} locale={locale} />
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
