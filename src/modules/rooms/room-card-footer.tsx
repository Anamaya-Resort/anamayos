'use client';

import { LayoutViewer } from '@/modules/room-builder';
import { RoomFacts, queenPairsOf, diagramOccupancy } from './room-facts';
import type { RoomData, Occupant, GuestInfo } from './types';
import type { TranslationKeys } from '@/i18n/en';

/** Snapshot box: 50% taller than the old 144 px picture (Geoff, 2026-Dec-07) */
export const CARD_SNAPSHOT_W = 150;
export const CARD_SNAPSHOT_H = 216;

/**
 * Room card footer (Geoff, 2026-Dec-07): the Rooms list's facts + a live snapshot of the room.
 * With occupants (one retreat), taken beds are terra cotta in both. The small snapshot shows no bed text.
 */
export function RoomCardFooter({ room, dict, occupants, hideExtra, onGuestClick }: {
  room: RoomData;
  dict: TranslationKeys;
  occupants?: Occupant[];
  hideExtra?: boolean;
  onGuestClick?: (g: GuestInfo) => void;
}) {
  const hasLayout = !!room.layoutJson && ((room.layoutJson.shapes?.length ?? 0) > 0 || (room.layoutJson.beds?.length ?? 0) > 0);
  return (
    <div className="flex flex-1 flex-row" style={{ minHeight: CARD_SNAPSHOT_H + 12 }}>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-2.5">
        <RoomFacts room={room} dict={dict} occupants={occupants} hideExtra={hideExtra} onGuestClick={onGuestClick} />
        {room.description && <p className="line-clamp-2 text-xs leading-snug text-muted-foreground">{room.description}</p>}
      </div>
      {(hasLayout || room.layoutThumbnail) && (
        <div className="flex shrink-0 items-center justify-center p-1.5" style={{ width: CARD_SNAPSHOT_W }}>
          {hasLayout ? (
            <div className="w-full overflow-hidden rounded">
              <LayoutViewer
                layoutJson={room.layoutJson!}
                unit="meters"
                beds={room.beds.map((b) => ({ id: b.id, label: b.label, bedType: b.bedType, capacity: b.capacity, code: b.code }))}
                queenPairs={queenPairsOf(room)}
                occupancy={diagramOccupancy(room, occupants)}
                occupiedTone="brand"
                showBedLabels={false}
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
