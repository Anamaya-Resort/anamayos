'use client';

import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { decodeHtml } from '@/lib/decode-html';
import { formatDateLong } from '@/lib/format-date';
import { availableSlots } from './retreat-slots';
import { retreatClass, isLong, orderByDate, CLASS_TAGS, teacherNames, bookedCount, spotsLeft } from './retreat-class';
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

/**
 * Retreats by date: dates first, soonest upcoming at the top, then past.
 * Retreats that share dates sit between double lines; teacher trainings
 * and anything longer than a week get a slightly darker row.
 */
export function RetreatsTable({ retreats, rooms, dict, locale, today }: Props) {
  const router = useRouter();
  const rows = orderByDate([...retreats, ...availableSlots(retreats, today)], today);

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left">
            <th className="pb-3 pr-4 pl-2 font-medium w-36">{dict.retreats.dates}</th>
            <th className="pb-3 pr-4 font-medium w-80">{dict.retreats.name}</th>
            <th className="pb-3 pr-4 font-medium">{dict.retreats.retreatClass}</th>
            <th className="pb-3 pr-4 font-medium">{dict.retreats.teachers}</th>
            <th className="pb-3 pr-4 font-medium text-right">{dict.retreats.booked}</th>
            <th className="pb-3 pr-2 font-medium text-right">{dict.retreats.avail}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ r, groupStart, groupEnd, firstPast }) => {
            const slot = r.__slot as 'upper' | 'lower' | 'whole' | undefined;
            const edge = `${groupStart ? 'border-t-4 border-double' : ''} ${groupEnd ? 'border-b-4 border-double' : 'border-b'} border-border`;
            if (slot) {
              return (
                <tr key={r.id as string} className={edge}>
                  <td className="py-3 pr-4 pl-2 w-36 whitespace-nowrap align-top text-muted-foreground">
                    <div>{formatDateLong(r.start_date as string, locale)}</div>
                    <div>{formatDateLong(r.end_date as string, locale)}</div>
                  </td>
                  <td className="py-3 pr-4 w-80 align-top font-medium text-status-warning">{dict.retreats.available}</td>
                  <td className="py-3 pr-4 whitespace-nowrap align-top">{dict.retreats[`deck_${slot}`]}</td>
                  <td className="py-3 pr-4 align-top">—</td>
                  <td className="py-3 pr-4 text-right align-top">—</td>
                  <td className="py-3 pr-2 text-right align-top">—</td>
                </tr>
              );
            }
            const status = r.status as string;
            const statusLabel = (dict.retreats[`status_${status}` as keyof typeof dict.retreats] as string) ?? status;
            const cls = retreatClass(r);
            const tags = ((r.categories as string[]) ?? []).filter((c) => !CLASS_TAGS.has(c.toLowerCase()));
            const shaded = cls === 'ytt' || isLong(r);
            const teachers = teacherNames(r);
            const booked = bookedCount(r);
            const avail = spotsLeft(r, rooms);
            const rental = cls === 'private' || cls === 'independent';

            return [
              firstPast && (
                <tr key={`past-${r.id}`}>
                  <td colSpan={6} className="pt-6 pb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {dict.retreats.pastRetreats}
                  </td>
                </tr>
              ),
              <tr key={r.id as string}
                className={`${edge} last:border-b-0 cursor-pointer ${shaded ? 'bg-foreground/5 hover:bg-foreground/10' : 'hover:bg-muted/50'}`}
                onClick={() => router.push(`/dashboard/retreats/${r.id}`)}>
                <td className="py-3 pr-4 pl-2 w-36 whitespace-nowrap align-top text-muted-foreground">
                  <div>{formatDateLong(r.start_date as string | null, locale)}</div>
                  {r.end_date ? <div>{formatDateLong(r.end_date as string, locale)}</div> : null}
                </td>
                <td className="py-3 pr-4 w-80 align-top">
                  <span className="font-medium text-primary">{decodeHtml(r.name as string)}</span>
                  {status !== 'confirmed' && (
                    <div className={`text-xs ${statusColors[status] ?? 'text-muted-foreground'}`}>{statusLabel}</div>
                  )}
                  {tags.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {tags.slice(0, 3).map((cat) => (
                        <Badge key={cat} variant="outline" className="text-xs">{cat}</Badge>
                      ))}
                    </div>
                  )}
                </td>
                <td className="py-3 pr-4 whitespace-nowrap align-top">
                  {dict.retreats[`class_${cls}` as keyof typeof dict.retreats] as string}
                  {r.resort_half ? (
                    <div className="text-xs text-muted-foreground">{dict.retreats[`deck_${r.resort_half as 'upper' | 'lower' | 'whole'}`]}</div>
                  ) : null}
                </td>
                <td className="py-3 pr-4 align-top">
                  {teachers.length ? teachers.map((n) => <div key={n}>{n}</div>) : '—'}
                </td>
                <td className="py-3 pr-4 text-right align-top tabular-nums">{rental && booked === 0 ? '—' : booked}</td>
                <td className="py-3 pr-2 text-right align-top whitespace-nowrap tabular-nums">
                  {avail ?? '—'}
                </td>
              </tr>,
            ];
          })}
        </tbody>
      </table>
    </div>
  );
}
