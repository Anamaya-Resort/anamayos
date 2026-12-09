/**
 * Everything the public booking page (/booking2) needs for one retreat, built from
 * AnamayOS only. No guest names or booking details leave this file: occupancy is
 * reduced to "this bed is taken".
 */
import { createServiceClient } from '@/lib/supabase/server';
// Direct imports, not the rooms barrel: the barrel also exports client components.
import { fetchRoomData } from '@/modules/rooms/fetch-rooms';
import { fetchRetreatOccupancy } from '@/modules/rooms/retreat-occupancy';
import { BOOKING_ADDON_SLUGS, DEFAULT_DEPOSIT_PCT, PLAN_PARTS, PLAN_FINAL_DAYS_BEFORE, type BookingType } from '@/config/booking';
import {
  roomOptions, anyDoubleFree, hasRoomTiers, roomKind, allowedPlans, earlyBird, crToday,
  type RoomShape, type Tier, type Party, type Option, type RoomKind, type Plan,
} from './pricing';
import { roomSnapshotSvg, type LayoutLite } from './snapshot';
import { stripHtml, paragraphs, splitName } from './text';

export interface BookingRoom {
  id: string; name: string; kind: RoomKind; description: string; details: string; tags: string[];
  photo: string | null; bedsTotal: number; bedsFree: number; snapshot: string | null;
  options: Record<Party, Option>;
}
export interface BookingFeed {
  retreat: {
    id: string; rgId: number | null; name: string; title: string; leader: string | null;
    start: string; end: string; nights: number; paras: string[]; photo: string | null; leaderPhoto: string | null;
    info: string | null; currency: string; depositPct: number; suggestedType: BookingType; categories: string[];
  };
  tiers: Tier[];
  byRoom: boolean;
  rooms: BookingRoom[];
  addons: Array<{ slug: string; name: string; description: string; price: number }>;
  plans: Plan[];
  planRules: { parts: number; finalDaysBefore: number };
  earlyBird: { pct: number; label: string } | null;
  today: string;
}

const RETREAT_COLS = 'id, rg_id, name, description, excerpt, start_date, end_date, categories, retreat_type, leader_person_id, feature_image_url, deposit_percentage, currency, rooms_held, resort_half, is_private_retreat, is_public, is_active, external_link, website_slug';

function suggestType(name: string, cats: string[], hasLeader: boolean): BookingType {
  const s = `${name} ${cats.join(' ')}`.toLowerCase();
  if (/couple/.test(s)) return 'couples';
  if (/surf/.test(s)) return 'surf';
  if (/gluten/.test(s)) return 'gluten-free';
  if (/wellness|longevity/.test(s)) return 'wellness';
  return hasLeader ? 'leader' : 'yoga';
}

/** Find the retreat: by id, by Retreat Guru id, or the next public one with rates. */
async function findRetreat(key: { id?: string; rg?: number }) {
  const sb = createServiceClient();
  if (key.id) return (await sb.from('retreats').select(RETREAT_COLS).eq('id', key.id).maybeSingle()).data;
  if (key.rg) return (await sb.from('retreats').select(RETREAT_COLS).eq('rg_id', key.rg).maybeSingle()).data;
  const { data } = await sb.from('retreats').select(`${RETREAT_COLS}, retreat_pricing_tiers!inner(id)`)
    .gt('start_date', crToday()).eq('is_active', true).eq('is_public', true).eq('is_private_retreat', false)
    .order('start_date').limit(1);
  return data?.[0] ?? null;
}

export async function loadBookingFeed(key: { id?: string; rg?: number }): Promise<BookingFeed | null> {
  const r = await findRetreat(key);
  if (!r || !r.is_active || r.is_private_retreat || r.is_public === false) return null;
  const sb = createServiceClient();

  const [tierRes, leaderRes, rooms, occ, addonRes] = await Promise.all([
    sb.from('retreat_pricing_tiers').select('name, price').eq('retreat_id', r.id).eq('is_active', true).order('tier_order'),
    r.leader_person_id
      ? sb.from('retreat_leader_profiles').select('photo_url').eq('person_id', r.leader_person_id).maybeSingle()
      : Promise.resolve({ data: null }),
    fetchRoomData(),
    fetchRetreatOccupancy(r.id),
    sb.from('products').select('slug, name, short_description, description, base_price').in('slug', BOOKING_ADDON_SLUGS).eq('is_active', true),
  ]);
  const tiers: Tier[] = (tierRes.data ?? []).map((t) => ({ name: t.name as string, price: Number(t.price) }));

  // Rooms this retreat sells: its held rooms, else its half of the resort, else all.
  const held = (r.rooms_held as string[] | null) ?? [];
  const half = r.resort_half as string | null;
  const mine = rooms.filter((x) => (held.length ? held.includes(x.id) : half === 'upper' || half === 'lower' ? x.roomGroup === half : true));

  const shapes: RoomShape[] = mine.map((x) => {
    const sell = x.beds.filter((b) => !b.isExtra);
    return {
      id: x.id, name: x.name, isShared: x.isShared,
      beds: sell.map((b) => ({ id: b.id, bedType: b.bedType })),
      pairs: (x.pairs ?? []).filter((p) => sell.some((b) => b.id === p.bedA) && sell.some((b) => b.id === p.bedB)),
      occupied: new Set((occ.get(x.id) ?? []).map((o) => o.bedId)),
    };
  });
  const byRoom = hasRoomTiers(tiers, mine);
  const doublesLeft = anyDoubleFree(shapes);

  const out: BookingRoom[] = mine.map((x, i) => {
    const s = shapes[i];
    const sell = x.beds.filter((b) => !b.isExtra);
    return {
      id: x.id, name: x.name, kind: roomKind(s),
      description: stripHtml(x.description), details: stripHtml(x.longDescription), tags: x.tags,
      photo: x.heroImage, bedsTotal: sell.length, bedsFree: sell.filter((b) => !s.occupied.has(b.id)).length,
      snapshot: roomSnapshotSvg(x.layoutJson as LayoutLite | null, sell, s.occupied),
      options: roomOptions(s, tiers, byRoom, doublesLeft),
    };
  });

  const { title, leader } = splitName(r.name as string);
  const start = r.start_date as string, end = (r.end_date as string) ?? start;
  const cats = (r.categories as string[] | null) ?? [];
  const leaderPhoto = (leaderRes.data as { photo_url?: string | null } | null)?.photo_url ?? null;
  const eb = earlyBird(start);
  return {
    retreat: {
      id: r.id as string, rgId: (r.rg_id as number | null) ?? null, name: stripHtml(r.name as string), title, leader,
      start, end, nights: Math.max(0, Math.round((Date.parse(end) - Date.parse(start)) / 86400000)),
      paras: paragraphs(stripHtml((r.description as string) || (r.excerpt as string))),
      photo: (r.feature_image_url as string | null) ?? leaderPhoto, leaderPhoto,
      info: (r.external_link as string | null) ?? null,
      currency: (r.currency as string) || 'USD', depositPct: (r.deposit_percentage as number) || DEFAULT_DEPOSIT_PCT,
      suggestedType: suggestType(r.name as string, cats, !!leader), categories: cats,
    },
    tiers, byRoom, rooms: out,
    addons: (addonRes.data ?? []).filter((a) => Number(a.base_price) > 0).map((a) => ({
      slug: a.slug as string, name: a.name as string,
      description: stripHtml((a.short_description as string) || (a.description as string)), price: Number(a.base_price),
    })),
    plans: allowedPlans(start),
    planRules: { parts: PLAN_PARTS, finalDaysBefore: PLAN_FINAL_DAYS_BEFORE },
    earlyBird: eb ? { pct: eb.pct, label: eb.label } : null,
    today: crToday(),
  };
}
