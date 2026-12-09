import 'server-only';
import { createServiceClient } from '@/lib/supabase/server';
import { calculateLineItemPrice } from '@/lib/pricing';
import type { TaxRate } from '@/types';
import { DESK_CONFIG } from '../config';
import { findConflict, freeRoom } from '../conflicts';
import { fromMinutes, todayIn, toMinutes } from '../time';
import type { DeskCharge } from '../types';
import { daySessions, listRooms, listTherapists } from './day';
import { effectivePrices } from './prices';
import { deskCommission } from './commission';
import { categoryTileMap } from './tiles';

export class DeskError extends Error {
  constructor(public code: 'not_found' | 'provider_busy' | 'guest_busy' | 'room_busy' | 'outside_hours' | 'not_offered' | 'invalid', message?: string) {
    super(message ?? code);
  }
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Placeholder product for free-typed folio charges (migration 00100). */
const MISC_SLUG = 'desk-misc-item';

export async function listCharges(bookingId: string): Promise<DeskCharge[]> {
  const tileOf = await categoryTileMap();
  const { data, error } = await createServiceClient()
    .from('booking_line_items')
    .select(`id, quantity, unit_price, discount_amount, tax_amount, total_amount, tip_amount, status,
      scheduled_date, scheduled_start, scheduled_end, parent_line_item_id, created_at, notes, staff_notes,
      products:product_id ( name, slug, service_catalog_id, product_category_map ( category_id ) ), provider:provider_id ( full_name )`)
    .eq('booking_id', bookingId)
    .neq('status', 'cancelled')
    .order('scheduled_date', { ascending: true, nullsFirst: false })
    .order('scheduled_start', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => {
    const prod = r.products as unknown as { name: string; slug: string; service_catalog_id: string | null; product_category_map: { category_id: string }[] } | null;
    const misc = prod?.slug === MISC_SLUG;
    const kind: DeskCharge['kind'] = misc ? 'misc' : prod?.service_catalog_id ? 'spa'
      : (prod?.product_category_map ?? []).map((m) => tileOf(m.category_id)).find(Boolean) ?? null;
    const prov = r.provider as unknown as { full_name: string | null } | null;
    return {
      id: r.id, kind, name: (misc && r.notes) || prod?.name || '', note: misc ? r.staff_notes : null, date: r.scheduled_date,
      start: r.scheduled_start?.slice(0, 5) ?? null, end: r.scheduled_end?.slice(0, 5) ?? null,
      providerName: prov?.full_name ?? null, quantity: r.quantity,
      net: round2(Number(r.total_amount) - Number(r.tax_amount)), tax: Number(r.tax_amount),
      tip: Number(r.tip_amount ?? 0), status: r.status, parentId: r.parent_line_item_id,
    };
  });
}

async function taxContext(productId: string) {
  const supabase = createServiceClient();
  const [{ data: rates }, { data: maps }] = await Promise.all([
    supabase.from('tax_rates').select('*').eq('is_active', true).order('sort_order'),
    supabase.from('product_category_map').select('product_categories:category_id ( slug )').eq('product_id', productId),
  ]);
  const slugs = (maps ?? []).map((m) => (m.product_categories as unknown as { slug: string } | null)?.slug).filter(Boolean) as string[];
  return { rates: (rates ?? []) as TaxRate[], slugs };
}

interface LineInput {
  bookingId: string; personId: string; productId: string; variantId?: string | null; providerId: string | null; facilityId?: string | null;
  unitPrice: number; quantity: number; tip: number; commission: number | null;
  /** Supplier cost per unit (excursions, transport, consignment). */
  netPrice?: number | null;
  date: string | null; start: string | null; end: string | null;
  parentId: string | null; bookedBy: string | null; status: 'scheduled' | 'completed';
  notes?: string | null; staffNotes?: string | null;
}

async function insertLine(v: LineInput): Promise<string> {
  const supabase = createServiceClient();
  const { rates, slugs } = await taxContext(v.productId);
  const pricing = calculateLineItemPrice({ unitPrice: v.unitPrice, quantity: v.quantity, taxRates: rates, productCategorySlugs: slugs });
  // What Anamaya keeps on this line: price minus practitioner payout or supplier cost.
  const gross = v.unitPrice * v.quantity;
  const house = v.commission != null ? gross - v.commission * v.quantity : v.netPrice != null ? gross - v.netPrice * v.quantity : null;
  const deskCommissionAmount = v.bookedBy ? await deskCommission(v.productId, v.quantity, house) : null;
  const { data, error } = await supabase.from('booking_line_items').insert({
    booking_id: v.bookingId, product_id: v.productId, variant_id: v.variantId ?? null, person_id: v.personId, provider_id: v.providerId, facility_id: v.facilityId ?? null,
    quantity: v.quantity, unit_price: v.unitPrice, discount_amount: 0, discount_percent: 0,
    tax_amount: pricing.totalTax, total_amount: pricing.total, tip_amount: round2(v.tip),
    commission_amount: v.commission == null ? null : round2(v.commission * v.quantity),
    currency: 'USD', status: v.status, scheduled_date: v.date, scheduled_start: v.start, scheduled_end: v.end,
    parent_line_item_id: v.parentId, booked_by_person_id: v.bookedBy, desk_commission_amount: deskCommissionAmount,
    notes: v.notes ?? null, staff_notes: v.staffNotes ?? null,
  }).select('id').single();
  if (error || !data) throw new Error(error?.message ?? 'insert failed');
  if (pricing.taxes.length) {
    const { error: taxErr } = await supabase.from('line_item_taxes').insert(pricing.taxes.map((t) => ({
      line_item_id: data.id, tax_rate_id: t.taxRateId, tax_name: t.name, tax_rate: t.rate, tax_amount: t.amount,
    })));
    if (taxErr) {
      await supabase.from('booking_line_items').delete().eq('id', data.id);
      throw new Error(taxErr.message);
    }
  }
  return data.id;
}

async function loadBooking(bookingId: string) {
  const { data } = await createServiceClient().from('bookings').select('id, person_id, status').eq('id', bookingId).maybeSingle();
  if (!data?.person_id || data.status === 'cancelled') throw new DeskError('not_found');
  return { id: data.id as string, personId: data.person_id as string };
}

export async function bookSpa(input: {
  bookingId: string; serviceId: string; providerId: string | null; roomId: string | null; date: string; start: string;
  addonServiceIds: string[]; tip: number; bookedBy: string | null;
  /** Typed prices for open-price services, by service id. */
  openPrices?: Record<string, number>;
}): Promise<string> {
  const supabase = createServiceClient();
  const booking = await loadBooking(input.bookingId);
  const ids = [input.serviceId, ...input.addonServiceIds];
  const { data: services } = await supabase
    .from('service_catalog').select('id, duration_minutes, price, commission_amount, is_addon, is_active, is_open_price').in('id', ids);
  const main = services?.find((s) => s.id === input.serviceId);
  const addons = (services ?? []).filter((s) => input.addonServiceIds.includes(s.id) && s.is_addon && s.is_active);
  if (!main?.is_active || main.is_addon || addons.length !== input.addonServiceIds.length) throw new DeskError('invalid');

  // Small team: anyone on the spa team may do any treatment.
  if (input.providerId && !(await listTherapists()).some((t) => t.personId === input.providerId)) throw new DeskError('not_offered');

  const start = toMinutes(input.start);
  const end = start + main.duration_minutes + addons.reduce((n, a) => n + a.duration_minutes, 0);
  if (start < toMinutes(DESK_CONFIG.spaOpen) || end > toMinutes(DESK_CONFIG.spaClose)) throw new DeskError('outside_hours');

  const [sessions, rooms] = await Promise.all([daySessions(input.date), listRooms()]);
  const roomIds = rooms.map((r) => r.id);
  if (input.roomId && !roomIds.includes(input.roomId)) throw new DeskError('invalid');
  const roomId = input.roomId ?? freeRoom(sessions, roomIds, start, end);
  if (roomIds.length && !roomId) throw new DeskError('room_busy');
  const clash = findConflict(sessions, { start, end, therapistId: input.providerId, roomId, personId: booking.personId });
  if (clash) throw new DeskError(clash);

  const effective = await effectivePrices(services ?? [], input.date);
  const priceOf = (s: { id: string; is_open_price: boolean }) => {
    if (!s.is_open_price) return effective.get(s.id)!;
    const typed = input.openPrices?.[s.id];
    if (!typed || typed <= 0) throw new DeskError('invalid');
    return { price: round2(typed), commission: round2(typed * DESK_CONFIG.openPriceShare) };
  };
  // Price everything before writing, so a missing typed price can't leave half a booking.
  const mainPrice = priceOf(main);
  const addonPrices = new Map(addons.map((a) => [a.id, priceOf(a)]));
  const { data: products } = await supabase.from('products').select('id, service_catalog_id').in('service_catalog_id', ids);
  const productOf = (sid: string) => {
    const p = products?.find((x) => x.service_catalog_id === sid);
    if (!p) throw new DeskError('invalid');
    return p.id as string;
  };
  const base = { bookingId: booking.id, personId: booking.personId, providerId: input.providerId, facilityId: roomId, quantity: 1, bookedBy: input.bookedBy, status: 'scheduled' as const };
  const parentId = await insertLine({
    ...base, productId: productOf(main.id), unitPrice: mainPrice.price, commission: mainPrice.commission,
    tip: input.tip, date: input.date, start: fromMinutes(start), end: fromMinutes(end), parentId: null,
  });
  for (const a of addons) {
    await insertLine({
      ...base, productId: productOf(a.id), unitPrice: addonPrices.get(a.id)!.price, commission: addonPrices.get(a.id)!.commission,
      tip: 0, date: input.date, start: null, end: null, parentId,
    });
  }
  return parentId;
}

export async function chargeItem(input: { bookingId: string; productId: string; variantId?: string | null; quantity: number; tip: number; bookedBy: string | null }): Promise<string> {
  const booking = await loadBooking(input.bookingId);
  const supabase = createServiceClient();
  const { data: p } = await supabase.from('products').select('id, base_price, net_price, price_on_request, is_active, service_catalog_id').eq('id', input.productId).maybeSingle();
  if (!p?.is_active || p.service_catalog_id) throw new DeskError('invalid');
  let unitPrice = p.base_price == null || p.price_on_request ? null : Number(p.base_price);
  let netPrice = p.net_price == null ? null : Number(p.net_price);
  if (input.variantId) {
    const { data: v } = await supabase.from('product_variants').select('price, net_price, is_active').eq('id', input.variantId).eq('product_id', p.id).maybeSingle();
    if (!v?.is_active) throw new DeskError('invalid');
    unitPrice = Number(v.price);
    netPrice = v.net_price == null ? netPrice : Number(v.net_price);
  }
  if (unitPrice == null) throw new DeskError('invalid');
  return insertLine({
    bookingId: booking.id, personId: booking.personId, productId: p.id, variantId: input.variantId ?? null, providerId: null,
    unitPrice, quantity: input.quantity, tip: input.tip, commission: null, netPrice,
    date: todayIn(DESK_CONFIG.timezone), start: null, end: null, parentId: null, bookedBy: input.bookedBy, status: 'completed',
  });
}

/** A charge typed in at the desk for something not in the catalog. */
export async function chargeMisc(input: { bookingId: string; name: string; description: string | null; price: number; quantity: number; bookedBy: string | null }): Promise<string> {
  const booking = await loadBooking(input.bookingId);
  const { data: p } = await createServiceClient().from('products').select('id').eq('slug', MISC_SLUG).maybeSingle();
  if (!p) throw new DeskError('invalid');
  return insertLine({
    bookingId: booking.id, personId: booking.personId, productId: p.id, providerId: null,
    unitPrice: round2(input.price), quantity: input.quantity, tip: 0, commission: null,
    date: todayIn(DESK_CONFIG.timezone), start: null, end: null, parentId: null, bookedBy: input.bookedBy, status: 'completed',
    notes: input.name, staffNotes: input.description,
  });
}

/** Cancels a charge and any add-ons attached to it. */
export async function cancelCharge(id: string): Promise<void> {
  const supabase = createServiceClient();
  const { error } = await supabase.from('booking_line_items').update({ status: 'cancelled' }).or(`id.eq.${id},parent_line_item_id.eq.${id}`);
  if (error) throw new Error(error.message);
}
