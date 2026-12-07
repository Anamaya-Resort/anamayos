'use client';

import { LayoutViewer } from '@/modules/room-builder';
import { occTypeLabel } from './bed-field-editors';
import type { RoomData } from './types';
import type { TranslationKeys } from '@/i18n/en';

/** Snapshot box: 50% taller than the old 144 px picture (Geoff, 2026-Dec-07) */
export const CARD_SNAPSHOT_W = 150;
export const CARD_SNAPSHOT_H = 216;

/**
 * Room card footer (Geoff, 2026-Dec-07): the same facts as the Rooms list, from the same rows.
 * Beds read "[code]-[name]". Pass occupiedBedIds (for one retreat) and occupied beds turn terra cotta,
 * both as buttons and in the live room snapshot; otherwise everything shows as available.
 */
export function RoomCardFooter({ room, dict, occupiedBedIds, hideExtra }: {
  room: RoomData;
  dict: TranslationKeys;
  occupiedBedIds?: string[];
  /** Booking pages: leave out Extra beds (not normally sold) */
  hideExtra?: boolean;
}) {
  const t = dict.rooms;
  const label = (k: string) => (t as unknown as Record<string, string | undefined>)[k];
  const occupied = new Set(occupiedBedIds ?? []);
  const beds = hideExtra ? room.beds.filter((b) => !b.isExtra) : room.beds;
  const code = (bedId: string) => room.beds.find((b) => b.id === bedId)?.code ?? '?';
  const pairs = room.pairs ?? [];
  const queenPairs = pairs.filter((p) => p.kind === 'queen_shared').map((p) => [p.bedA, p.bedB] as [string, string]);
  // A Queen Shared pair is drawn as one queen (its first bed): busy if either half is taken
  const snapshotBusy = [...occupied].map((id) => queenPairs.find(([, b]) => b === id)?.[0] ?? id);
  const hasLayout = !!room.layoutJson && ((room.layoutJson.shapes?.length ?? 0) > 0 || (room.layoutJson.beds?.length ?? 0) > 0);

  const facts = [
    label(`group_${room.roomGroup}`) ?? room.roomGroup,
    room.sheetType ? occTypeLabel(t as unknown as Record<string, unknown>, room.sheetType) : null,
    `${t.regular} ${room.regularOccupancy} · ${t.max} ${room.maxOccupancy}`,
  ].filter(Boolean);

  return (
    <div className="flex flex-1 flex-row" style={{ minHeight: CARD_SNAPSHOT_H + 12 }}>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-2.5 text-xs">
        <p className="text-muted-foreground">{facts.join(' · ')}</p>

        {beds.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {beds.map((b) => {
              const busy = occupied.has(b.id);
              return (
                <span
                  key={b.id}
                  data-bed-id={b.id}
                  data-occupied={busy || undefined}
                  className={`inline-flex flex-col rounded-sm border px-1.5 py-0.5 leading-tight ${
                    busy ? 'border-brand-btn bg-brand-btn text-brand-btn-text'
                      : b.isExtra ? 'border-dashed border-warning text-foreground'
                      : 'border-primary/30 bg-primary/10 text-primary'
                  }`}
                >
                  <span className="font-medium">{b.code ? `${b.code}-${b.label}` : b.label}</span>
                  <span className={`text-[10px] ${busy ? '' : 'text-muted-foreground'}`}>
                    {label(`bedType_${b.bedType}`) ?? b.bedType}{b.isExtra ? ` · ${t.bedExtra}` : ''}
                  </span>
                </span>
              );
            })}
          </div>
        )}

        {pairs.length > 0 && (
          <div className="flex flex-wrap gap-x-3 gap-y-0.5">
            {pairs.map((p) => (
              <span key={p.id}>
                <span className="text-muted-foreground">{p.kind === 'queen_shared' ? t.queenShared : t.splitKing}</span>{' '}
                <span className="font-mono">{code(p.bedA)}+{code(p.bedB)}</span>
              </span>
            ))}
          </div>
        )}

        {room.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {room.tags.map((tag) => (
              <span key={tag} className="rounded-full border px-1.5 text-[10px] text-muted-foreground">{tag}</span>
            ))}
          </div>
        )}

        {room.description && <p className="line-clamp-2 leading-snug text-muted-foreground">{room.description}</p>}
      </div>

      {/* Live snapshot: same diagram as the layout editor, occupied beds terra cotta */}
      {(hasLayout || room.layoutThumbnail) && (
        <div className="flex shrink-0 items-center justify-center p-1.5" style={{ width: CARD_SNAPSHOT_W }}>
          {hasLayout ? (
            <div className="w-full overflow-hidden rounded">
              <LayoutViewer
                layoutJson={room.layoutJson!}
                unit="meters"
                beds={room.beds.map((b) => ({ id: b.id, label: b.label, bedType: b.bedType, capacity: b.capacity, code: b.code }))}
                queenPairs={queenPairs}
                occupancy={snapshotBusy.map((bedId) => ({ bedId }))}
                occupiedTone="brand"
                aspectRatio={CARD_SNAPSHOT_H / (CARD_SNAPSHOT_W - 12)}
                minHeight={CARD_SNAPSHOT_H}
                maxHeight={CARD_SNAPSHOT_H}
              />
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={room.layoutThumbnail!} alt={room.name} className="max-h-full max-w-full rounded object-contain" />
          )}
        </div>
      )}
    </div>
  );
}
