'use client';

import { useState } from 'react';
import { RoomsMasterTable } from './rooms-master-table';
import { RoomGrid } from './room-grid';
import type { RoomData } from './types';
import type { TranslationKeys } from '@/i18n/en';

/** /rooms: the master list and the room cards share one copy of the data, so edits show on both at once. */
export function RoomsPageBody({ rooms: initial, dict }: { rooms: RoomData[]; dict: TranslationKeys }) {
  const [rooms, setRooms] = useState(initial);
  return (
    <>
      <RoomsMasterTable rooms={initial} dict={dict} onRoomsChange={setRooms} />
      <RoomGrid rooms={rooms} mode="display" largeLabels dict={dict} />
    </>
  );
}
