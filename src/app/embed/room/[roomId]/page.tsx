import { notFound } from 'next/navigation';
import { createServiceClient } from '@/lib/supabase/server';
import { fetchRoomData } from '@/modules/rooms/fetch-rooms';
import { fetchRetreatOccupancy } from '@/modules/rooms/retreat-occupancy';
import { placesOf } from '@/modules/rooms/places';
import { RoomDiagramEmbed } from './room-diagram-embed';

/**
 * PUBLIC page: one room's full diagram (walls, view arrows, labels) for the room details
 * modal on anamaya.com/booking2, which shows it in a frame. With ?retreat=<id> the beds are
 * marked free or taken for that retreat; guest names never leave the server. Clicking a free
 * bed tells the booking page which bed the guest wants (postMessage).
 */
export const dynamic = 'force-dynamic';
// Only ever seen inside the booking page's frame: keep it out of search results.
export const metadata = { title: 'Room', robots: { index: false, follow: false } };

export default async function Page({ params, searchParams }: {
  params: Promise<{ roomId: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { roomId } = await params;
  const { retreat, bed } = await searchParams;
  const room = (await fetchRoomData()).find((r) => r.id === roomId);
  if (!room?.layoutJson) notFound();

  let taken = new Set<string>();
  if (retreat) {
    const { data: r } = await createServiceClient().from('retreats')
      .select('is_active, is_public, is_private_retreat').eq('id', retreat).maybeSingle();
    if (r && r.is_active && r.is_public !== false && !r.is_private_retreat) {
      taken = new Set(((await fetchRetreatOccupancy(retreat)).get(roomId) ?? []).map((o) => o.bedId));
    }
  }
  // Bookable places only (a queen is one place, standalone Extra beds are hidden).
  const places = placesOf(room);
  const placeBeds = new Set(places.flatMap((p) => p.bedIds));
  const beds = room.beds.filter((b) => placeBeds.has(b.id))
    .map((b) => ({ id: b.id, label: b.label, bedType: b.bedType, capacity: b.capacity, code: b.code }));
  const occupied = places.filter((p) => p.bedIds.some((b) => taken.has(b))).map((p) => p.id);

  return (
    <RoomDiagramEmbed
      roomId={roomId}
      layoutJson={room.layoutJson}
      beds={beds}
      queenPairs={(room.pairs ?? []).filter((q) => q.kind === 'queen_shared').map((q) => [q.bedA, q.bedB] as [string, string])}
      occupied={occupied}
      selected={bed && places.some((p) => p.id === bed) ? bed : null}
    />
  );
}
