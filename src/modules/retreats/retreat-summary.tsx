import { Badge } from '@/components/ui/badge';
import { decodeHtml } from '@/lib/decode-html';
import { formatDateLong } from '@/lib/format-date';
import { halfOf } from './retreat-slots';
import { retreatClass, CLASS_TAGS, teacherNames, bookedCount, spotsLeft, type RoomOcc } from './retreat-class';
import type { TranslationKeys } from '@/i18n/en';
import type { Locale } from '@/config/app';

const statusColors: Record<string, string> = {
  confirmed: 'text-status-success',
  draft: 'text-status-info',
  tentative: 'text-status-warning',
  cancelled: 'text-status-destructive',
  completed: 'text-muted-foreground',
};

/** The retreat's main picture (same order of choice as the current-retreat cards). */
export function retreatImage(r: Record<string, unknown>): string | null {
  const img = r.images as Record<string, { url?: string }> | null;
  return (r.feature_image_url as string | null) || img?.medium?.url || img?.large?.url || img?.full?.url || null;
}

/**
 * One retreat's summary: picture (100x80, 5:4), name, bold dates, tags, then Class, Teachers,
 * Rooms Group, Booked and Avail. Shared by the retreats list rows and the retreat page's top
 * panel (Geoff, 2026-Dec-07) so both always show the same facts.
 * The retreat needs retreat_teachers, persons (leader) and bookings(room_id) loaded.
 */
export function RetreatSummary({ r, rooms, dict, locale }: { r: Record<string, unknown>; rooms: RoomOcc[]; dict: TranslationKeys; locale: Locale }) {
  const t = dict.retreats;
  const dates = r.start_date
    ? `${formatDateLong(r.start_date as string, locale)}${r.end_date ? ` – ${formatDateLong(r.end_date as string, locale)}` : ''}`
    : '';
  const status = r.status as string;
  const statusLabel = (t[`status_${status}` as keyof typeof t] as string) ?? status;
  const cls = retreatClass(r);
  const tags = ((r.categories as string[]) ?? []).filter((c) => !CLASS_TAGS.has(c.toLowerCase()));
  const teachers = teacherNames(r);
  const booked = bookedCount(r);
  const avail = spotsLeft(r, rooms);
  const rental = cls === 'private' || cls === 'independent';
  const img = retreatImage(r);
  // Rooms Group: the saved Rooms Allotment first, then particular rooms held, then the half (Upper / Lower / All)
  const allotted = ((r.retreat_room_allotments as Array<{ room_id: string }> | null) ?? []).map((a) => a.room_id);
  const held = ((r.rooms_held as string[] | null) ?? []).map((id) => rooms.find((rm) => rm.id === id)?.name).filter(Boolean) as string[];
  const roomsGroup = allotted.length ? allotmentLabel(allotted, rooms, t) : held.length ? held.join(', ') : t[`roomsGroup_${halfOf(r)}`];

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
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
}

/** Whole resort / Upper / Lower when the allotment is exactly one of those, otherwise Custom with the room count. */
function allotmentLabel(ids: string[], rooms: RoomOcc[], t: TranslationKeys['retreats']): string {
  const mine = new Set(ids);
  const same = (list: RoomOcc[]) => list.length === mine.size && list.every((rm) => mine.has(rm.id));
  if (same(rooms)) return t.roomsGroup_whole;
  if (same(rooms.filter((rm) => rm.room_group === 'upper'))) return t.roomsGroup_upper;
  if (same(rooms.filter((rm) => rm.room_group === 'lower'))) return t.roomsGroup_lower;
  return t.roomsGroup_custom.replace('{n}', String(mine.size));
}
