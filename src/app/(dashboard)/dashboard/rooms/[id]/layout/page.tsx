import { getDictionary } from '@/i18n';
import { getSessionLocale } from '@/lib/session';
import { createServiceClient } from '@/lib/supabase/server';
import { getOrgBranding } from '@/lib/branding';
import { RoomBuilderShell } from '@/modules/room-builder';
import type { Locale } from '@/config/app';

export const metadata = { title: 'Room Layout Builder — AO Platform' };

export default async function RoomLayoutPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: roomId } = await params;
  const locale = (await getSessionLocale()) as Locale;
  const dict = getDictionary(locale);
  const supabase = createServiceClient();

  // Fetch room with beds
  const { data: room } = await supabase
    .from('rooms')
    .select('id, name, max_occupancy, is_shared, room_group, beds(id, label, code, bed_type, capacity, width_m, length_m, is_active, sort_order)')
    .eq('id', roomId)
    .single();

  if (!room) {
    return <div className="p-8 text-center text-muted-foreground">Room not found.</div>;
  }

  const bedsRaw = (room.beds as Array<Record<string, unknown>>) ?? [];
  // Split King pairs from the Rooms list: only these beds can be joined in the diagram
  const { data: pairRows } = await supabase.from('bed_pairs').select('kind, bed_a, bed_b').eq('room_id', roomId);
  const partner = new Map<string, string>();
  const queenWith = new Map<string, string>();
  for (const p of pairRows ?? []) {
    if (p.kind === 'split_king') { partner.set(p.bed_a as string, p.bed_b as string); partner.set(p.bed_b as string, p.bed_a as string); }
    else queenWith.set(p.bed_a as string, p.bed_b as string);
  }
  const beds = bedsRaw
    .filter((b) => b.is_active !== false)
    .sort((a, b) => ((a.sort_order as number) ?? 0) - ((b.sort_order as number) ?? 0))
    .map((b) => ({
      id: b.id as string,
      label: b.label as string,
      code: (b.code as string) ?? null,
      splitKingWith: partner.get(b.id as string) ?? null,
      queenWith: queenWith.get(b.id as string) ?? null,
      bedType: b.bed_type as string,
      capacity: (b.capacity as number) ?? 1,
      widthM: (b.width_m as number) ?? null,
      lengthM: (b.length_m as number) ?? null,
    }));

  // Fetch existing layout
  const { data: layoutRow } = await supabase
    .from('room_layouts')
    .select('*')
    .eq('room_id', roomId)
    .maybeSingle();

  const initialLayout = layoutRow
    ? {
        layout_json: layoutRow.layout_json as Record<string, unknown>,
        unit: (layoutRow.unit as string) ?? 'meters',
      }
    : {
        layout_json: { shapes: [], beds: [], labels: [] },
        unit: 'meters',
      };

  // Fetch org branding fonts for resort config defaults
  const { branding } = await getOrgBranding();
  const brandingFonts = {
    heading: branding.fontHeading ?? 'Inter',
    body: branding.fontBody ?? 'Inter',
  };

  // Fetch global resort config (shared across all rooms)
  const { data: globalConfigRow } = await supabase.from('resort_config').select('config').eq('id', 'default').single();
  const globalResortConfig = globalConfigRow?.config as Record<string, unknown> | null;

  return (
    <RoomBuilderShell
      roomId={roomId}
      roomName={room.name as string}
      beds={beds}
      initialLayout={initialLayout}
      brandingFonts={brandingFonts}
      globalResortConfig={globalResortConfig}
      dict={dict}
    />
  );
}
