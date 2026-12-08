'use client';

import { RoomGrid } from './room-grid';
import type { RoomData, Occupant } from './types';
import type { TranslationKeys } from '@/i18n/en';

/** Retreat page: every room card with this retreat's guests in their beds (Geoff, 2026-Dec-07). */
export function RetreatRoomsSection({ rooms, occupants, dict }: {
  rooms: RoomData[];
  occupants: Record<string, Occupant[]>;
  dict: TranslationKeys;
}) {
  const total = Object.values(occupants).reduce((n, list) => n + list.length, 0);
  const estimated = Object.values(occupants).some((list) => list.some((o) => o.estimated));
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold">{dict.rooms.retreatRoomsTitle}</h2>
      <p className="text-sm text-muted-foreground">
        {dict.rooms.retreatRoomsCount.replace('{n}', String(total))}
        {estimated ? ` ${dict.rooms.retreatRoomsEstimated}` : ''}
      </p>
      <RoomGrid rooms={rooms} mode="display" largeLabels dict={dict} occupants={new Map(Object.entries(occupants))} />
    </section>
  );
}
