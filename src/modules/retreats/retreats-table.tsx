'use client';

import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { decodeHtml } from '@/lib/decode-html';
import { formatDateRange } from '@/lib/format-date';
import { retreatClass, isLong, orderByDate, CLASS_TAGS } from './retreat-class';
import type { TranslationKeys } from '@/i18n/en';
import type { Locale } from '@/config/app';

interface Props {
  retreats: Array<Record<string, unknown>>;
  dict: TranslationKeys;
  locale: Locale;
  today: string;
}

const statusColors: Record<string, string> = {
  confirmed: 'text-status-success',
  draft: 'text-status-info',
  cancelled: 'text-status-destructive',
  completed: 'text-muted-foreground',
};

/**
 * Retreats by date: dates first, soonest upcoming at the top, then past.
 * Retreats that share dates sit between double lines; teacher trainings
 * and anything longer than a week get a slightly darker row.
 */
export function RetreatsTable({ retreats, dict, locale, today }: Props) {
  const router = useRouter();
  const rows = orderByDate(retreats, today);

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left">
            <th className="pb-3 pr-4 font-medium">{dict.retreats.dates}</th>
            <th className="pb-3 pr-4 font-medium">{dict.retreats.name}</th>
            <th className="pb-3 pr-4 font-medium">{dict.retreats.retreatClass}</th>
            <th className="pb-3 pr-4 font-medium">{dict.retreats.leader}</th>
            <th className="pb-3 pr-4 font-medium">{dict.retreats.status}</th>
            <th className="pb-3 font-medium">{dict.retreats.capacity}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ r, groupStart, groupEnd, firstPast }) => {
            const leader = r.persons as Record<string, unknown> | null;
            const status = r.status as string;
            const statusLabel = (dict.retreats[`status_${status}` as keyof typeof dict.retreats] as string) ?? status;
            const cls = retreatClass(r);
            const tags = ((r.categories as string[]) ?? []).filter((c) => !CLASS_TAGS.has(c.toLowerCase()));
            const shaded = cls === 'ytt' || isLong(r);
            const border = [
              groupStart ? 'border-t-4 border-double' : '',
              groupEnd ? 'border-b-4 border-double' : 'border-b',
            ].join(' ');

            return [
              firstPast && (
                <tr key={`past-${r.id}`}>
                  <td colSpan={6} className="pt-6 pb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {dict.retreats.pastRetreats}
                  </td>
                </tr>
              ),
              <tr key={r.id as string}
                className={`${border} border-border last:border-b-0 cursor-pointer ${shaded ? 'bg-foreground/5 hover:bg-foreground/10' : 'hover:bg-muted/50'}`}
                onClick={() => router.push(`/dashboard/retreats/${r.id}`)}>
                <td className="py-3 pr-4 pl-2 whitespace-nowrap text-muted-foreground">
                  {formatDateRange(r.start_date as string | null, r.end_date as string | null, locale)}
                </td>
                <td className="py-3 pr-4">
                  <span className="font-medium text-primary">{decodeHtml(r.name as string)}</span>
                  {tags.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {tags.slice(0, 3).map((cat) => (
                        <Badge key={cat} variant="outline" className="text-xs">{cat}</Badge>
                      ))}
                    </div>
                  )}
                </td>
                <td className="py-3 pr-4 whitespace-nowrap">{dict.retreats[`class_${cls}` as keyof typeof dict.retreats] as string}</td>
                <td className="py-3 pr-4">{(leader?.full_name as string) ?? '—'}</td>
                <td className="py-3 pr-4"><span className={statusColors[status] ?? ''}>{statusLabel}</span></td>
                <td className="py-3">
                  {r.max_capacity != null ? `${r.available_spaces ?? '?'}/${r.max_capacity}` : '—'}
                </td>
              </tr>,
            ];
          })}
        </tbody>
      </table>
    </div>
  );
}
