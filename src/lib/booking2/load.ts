/**
 * Everything the public booking page (/booking2) needs for one retreat, built from
 * AnamayOS only. No guest names or booking details leave this file: occupancy is
 * reduced to "this bed is taken".
 */
import { createServiceClient } from '@/lib/supabase/server';
// Direct imports, not the rooms barrel: the barrel also exports client components.
import { fetchRoomData } from '@/modules/rooms/fetch-rooms';
import { fetchRetreatOccupancy } from '@/modules/rooms/retreat-occupancy';
import { placesOf, bedSummary } from '@/modules/rooms/places';
import { BOOKING_ADDON_SLUGS, BOOKING_ADDON_COMPARE, DEFAULT_DEPOSIT_PCT, PLAN_PARTS, PLAN_FINAL_DAYS_BEFORE, type BookingType } from '@/config/booking';
import {
  roomOptions, anyDoubleFree, roomKind, allowedPlans, earlyBird, crToday, retreatPremium, ratesFor, season,
  type RoomShape, type Rates, type Party, type Option, type RoomKind, type Plan,
} from './pricing';
import { roomSnapshotSvg, type LayoutLite } from './snapshot';
import { stripHtml, paragraphs, splitName } from './text';

export interface BookingRoom {
  id: string; name: string; kind: RoomKind; description: string; details: string; tags: string[];
  photo: string | null; gallery: string[]; features: string[]; bedsTotal: number; bedsFree: number; bedSummary: string; snapshot: string | null;
  options: Record<Party, Option>;
}
export interface BookingFeed {
  retreat: {
    id: string; rgId: number | null; name: string; title: string; leader: string | null;
    start: string; end: string; nights: number; paras: string[]; photo: string | null; leaderPhoto: string | null;
    info: string | null; currency: string; depositPct: number; suggestedType: BookingType; categories: string[];
  };
  /** Card prices for this retreat, per person (premium included); null = no rates yet. */
  rates: Rates | null;
  premium: number | null;
  season: 'low' | 'high';
  rooms: BookingRoom[];
  addons: Array<{ slug: string; name: string; description: string; details: string; image: string | null; price: number; compare: { each: number; qty: number } | null }>;
  plans: Plan[];
  planRules: { parts: number; finalDaysBefore: number };
  earlyBird: { pct: number; label: string } | null;
  today: string;
}

const RETREAT_COLS = 'id, rg_id, name, description, excerpt, start_date, end_date, categories, retreat_type, leader_person_id, feature_image_url, deposit_percentage, currency, rooms_held, resort_half, is_private_retreat, is_public, is_active, external_link, website_slug, pricing_options';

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
  const { data } = await sb.from('retreats').select(RETREAT_COLS).not('pricing_options', 'is', null)
    .gt('start_date', crToday()).eq('is_active', true).eq('is_public', true).eq('is_private_retreat', false)
    .order('start_date').limit(1);
  return data?.[0] ?? null;
}

/** The same thing bought one at a time, e.g. 10 drop-in classes vs the 10-pack. */
function compareOf(slug: string, rows: Array<{ slug: unknown; base_price: unknown }>) {
  const c = BOOKING_ADDON_COMPARE[slug];
  const each = c ? Number(rows.find((r) => r.slug === c.slug)?.base_price) : 0;
  return c && each > 0 ? { each, qty: c.qty } : null;
}

export async function loadBookingFeed(key: { id?: string; rg?: number }): Promise<BookingFeed | null> {
  const r = await findRetreat(key);
  if (!r || !r.is_active || r.is_private_retreat || r.is_public === false) return null;
  const sb = createServiceClient();

  const [leaderRes, rooms, occ, addonRes] = await Promise.all([
    r.leader_person_id
      ? sb.from('retreat_leader_profiles').select('photo_url').eq('person_id', r.leader_person_id).maybeSingle()
      : Promise.resolve({ data: null }),
    fetchRoomData(),
    fetchRetreatOccupancy(r.id),
    sb.from('products').select('slug, name, short_description, description, base_price, images').in('slug', [...BOOKING_ADDON_SLUGS, ...Object.values(BOOKING_ADDON_COMPARE).map((c) => c.slug)]).eq('is_active', true),
  ]);
  const start = r.start_date as string, end = (r.end_date as string) ?? start;
  // Retreat Guru's room prices for this retreat, synced into AnamayOS: only used to read its premium.
  const rg = Object.values((r.pricing_options as Record<string, { name?: string; price?: number }> | null) ?? {})
    .map((o) => ({ name: String(o.name ?? ''), price: Number(o.price) || 0 }));
  const premium = retreatPremium(rg, start);
  const rates = premium == null ? null : ratesFor(start, premium);

  // Rooms this retreat sells: its held rooms, else its half of the resort, else all.
  const held = (r.rooms_held as string[] | null) ?? [];
  const half = r.resort_half as string | null;
  const mine = rooms.filter((x) => (held.length ? held.includes(x.id) : half === 'upper' || half === 'lower' ? x.roomGroup === half : true));

  // Sold by place: a whole queen is one place, taken if either half has someone in it.
  const placeList = mine.map((x) => placesOf(x));
  const shapes: RoomShape[] = mine.map((x, i) => {
    const takenBeds = new Set((occ.get(x.id) ?? []).map((o) => o.bedId));
    return {
      id: x.id, name: x.name,
      beds: placeList[i].map((p) => ({ id: p.id, bedType: p.bedType })),
      occupied: new Set(placeList[i].filter((p) => p.bedIds.some((b) => takenBeds.has(b))).map((p) => p.id)),
    };
  });
  const doublesLeft = anyDoubleFree(shapes);

  const out: BookingRoom[] = mine.map((x, i) => {
    const s = shapes[i], places = placeList[i];
    return {
      id: x.id, name: x.name, kind: roomKind(x.name),
      description: stripHtml(x.description), details: stripHtml(x.longDescription), tags: x.tags,
      photo: x.heroImage, gallery: [...new Set([x.heroImage, ...x.galleryImages].filter(Boolean) as string[])], features: x.features ?? [],
      bedsTotal: places.length, bedsFree: places.filter((p) => !s.occupied.has(p.id)).length,
      bedSummary: bedSummary(x),
      snapshot: roomSnapshotSvg(x.layoutJson as LayoutLite | null, places, s.occupied),
      options: roomOptions(s, rates, doublesLeft),
    };
  });

  const { title, leader } = splitName(r.name as string);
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
    rates, premium, season: season(start), rooms: out,
    addons: (addonRes.data ?? []).filter((a) => BOOKING_ADDON_SLUGS.includes(a.slug as string) && Number(a.base_price) > 0).map((a) => ({
      slug: a.slug as string, name: a.name as string,
      description: stripHtml((a.short_description as string) || (a.description as string)),
      details: a.short_description ? stripHtml(a.description as string) : '',
      image: ((a.images as { url?: string } | null)?.url) ?? null, price: Number(a.base_price),
      compare: compareOf(a.slug as string, addonRes.data ?? []),
    })),
    plans: allowedPlans(start),
    planRules: { parts: PLAN_PARTS, finalDaysBefore: PLAN_FINAL_DAYS_BEFORE },
    earlyBird: eb ? { pct: eb.pct, label: eb.label } : null,
    today: crToday(),
  };
}
