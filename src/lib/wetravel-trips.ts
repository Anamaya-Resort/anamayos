import type { SupabaseClient } from '@supabase/supabase-js';
import type { WTTransaction } from '@/lib/wetravel';
import { allRows } from '@/lib/supabase/all-rows';
import { COMPANY_PAYER_EMAILS } from '@/config/finance';

/**
 * WeTravel trip -> AnamayOS retreat linking (see docs/finance-data-flow.md).
 *
 * Private and Independent leaders pay through WeTravel payment links, one
 * "trip" per link ("Deposit for Independent Retreat - Apr 10-17, 2027",
 * "Meal Plan for Private Retreat ..."). The wetravel_trips table is the one
 * place that says which retreat a trip belongs to; every payment on the trip
 * gets that retreat copied onto it, plus what it was for (payment_kind /
 * payment_stage). Called at the end of every WeTravel sync.
 */

export type PaymentKind = 'space_fee' | 'meal_plan' | 'extras' | 'security_deposit' | 'loan_repayment' | 'other';
export type PaymentStage = 'deposit' | 'balance' | null;
export type TripMatch = 'none' | 'auto' | 'manual' | 'not_retreat';

/** What a WeTravel payment was for, read from the trip title and package names. */
export function classifyPayment(title: string, packages: string[] = []): { kind: PaymentKind; stage: PaymentStage } {
  const t = `${title} ${packages.join(' ')}`.toLowerCase();
  if (/\bloan\b/.test(t)) return { kind: 'loan_repayment', stage: null };
  if (/security deposit/.test(t)) return { kind: 'security_deposit', stage: null };
  const stage: PaymentStage = /balance|remaining|instal?lment|#\d/.test(t) ? 'balance' : /deposit/.test(t) ? 'deposit' : null;
  if (/meal/.test(t)) return { kind: 'meal_plan', stage };
  if (/venue|rental|property/.test(t)) return { kind: 'space_fee', stage: stage ?? 'balance' };
  if (/excursion|flight|extras?\b|sansa/.test(t)) return { kind: 'extras', stage: null };
  if (/retreat|deposit|balance/.test(t)) return { kind: 'space_fee', stage: stage ?? 'balance' };
  return { kind: 'other', stage: null };
}

/** Private / Independent as written in the trip title, if it says. */
function titleClass(title: string): 'private' | 'independent' | null {
  const t = title.toLowerCase();
  if (/private/.test(t)) return 'private';
  if (/independ[ae]nt/.test(t)) return 'independent';
  return null;
}

const STOP = new Set(['retreat', 'the', 'and', 'for', 'with', 'private', 'independent', 'yoga', 'wellness', 'payment', 'balance', 'deposit', 'meal', 'plan', 'fee', 'space', 'venue', 'rental']);
function words(s: string | null | undefined): Set<string> {
  const out = new Set<string>();
  for (const w of (s ?? '').toLowerCase().replace(/&amp;/g, '&').match(/[a-z]{3,}/g) ?? []) if (!STOP.has(w)) out.add(w);
  return out;
}
const DAY = 86_400_000;
const daysApart = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / DAY;

interface RetreatRow { id: string; name: string; start_date: string | null; end_date: string | null; retreat_type_custom: string | null; persons: { full_name: string | null } | null }

/**
 * Pick the retreat a trip belongs to: same week (within 3 days each end);
 * if several, prefer the class named in the title, then the one whose name
 * or leader shares a word with the payer's name. Null when still unclear.
 */
export function autoMatch(trip: { title: string; start_date: string | null; end_date: string | null }, payers: string[], retreats: RetreatRow[]): string | null {
  if (!trip.start_date) return null;
  const end = trip.end_date ?? trip.start_date;
  let c = retreats.filter((r) => r.start_date && daysApart(r.start_date, trip.start_date!) <= 3 && daysApart(r.end_date ?? r.start_date, end) <= 3);
  const want = titleClass(trip.title);
  if (want && c.length > 1) {
    const same = c.filter((r) => (r.retreat_type_custom ?? '').toLowerCase() === want);
    if (same.length) c = same;
  }
  if (c.length > 1) {
    const who = new Set(payers.flatMap((p) => [...words(p)]));
    const hit = c.filter((r) => [...words(r.name), ...words(r.persons?.full_name)].some((w) => who.has(w)));
    if (hit.length) c = hit;
  }
  return c.length === 1 ? c[0].id : null;
}

interface TxRow { id: string; merchant_trans_id: string; retreat_id: string | null; wt_trip_uuid: string | null; payment_kind: string | null; payment_stage: string | null }
interface TripRow { trip_uuid: string; title: string; start_date: string | null; end_date: string | null; retreat_id: string | null; match_method: TripMatch }

/** Fill wetravel_trips from the WeTravel transaction list and copy each trip's retreat onto its payments. */
export async function syncWeTravelTrips(supabase: SupabaseClient, allTrans: WTTransaction[]): Promise<{ trips: number; matched: number; updatedPayments: number }> {
  const [tripRows, retreats, txRows] = await Promise.all([
    allRows<TripRow>((f, t) => supabase.from('wetravel_trips').select('trip_uuid, title, start_date, end_date, retreat_id, match_method').order('trip_uuid').range(f, t)),
    allRows<RetreatRow>((f, t) => supabase.from('retreats').select('id, name, start_date, end_date, retreat_type_custom, persons!retreats_leader_person_id_fkey(full_name)').neq('status', 'cancelled').order('id').range(f, t) as unknown as PromiseLike<{ data: RetreatRow[] | null }>),
    allRows<TxRow>((f, t) => supabase.from('transactions').select('id, merchant_trans_id, retreat_id, wt_trip_uuid, payment_kind, payment_stage').eq('merchant_name', 'WeTravel').not('merchant_trans_id', 'is', null).order('id').range(f, t)),
  ]);
  const tripByUuid = new Map(tripRows.map((r) => [r.trip_uuid, r]));
  const txByWt = new Map(txRows.map((r) => [r.merchant_trans_id, r]));

  const groups = new Map<string, WTTransaction[]>();
  for (const tx of allTrans) {
    if (!tx.trip?.uuid || tx.type === 'Payout' || tx.type === 'Wire Transfer') continue;
    const g = groups.get(tx.trip.uuid) ?? [];
    g.push(tx);
    groups.set(tx.trip.uuid, g);
  }

  let matched = 0;
  let updatedPayments = 0;
  const tripUpserts: TripRow[] = [];
  for (const [uuid, txs] of groups) {
    const trip = txs[0].trip!;
    const prev = tripByUuid.get(uuid);
    let retreatId = prev?.retreat_id ?? null;
    let method: TripMatch = prev?.match_method ?? 'none';
    const { kind: tripKind } = classifyPayment(trip.title);
    // Paid only by company people (owner / partner repayments): never a retreat, unless staff linked it by hand
    const company = txs.every((tx) => COMPANY_PAYER_EMAILS.includes((tx.buyer?.email ?? '').toLowerCase().trim()));

    if (company && method !== 'manual') {
      retreatId = null; method = 'not_retreat';
    } else if (method !== 'manual' && method !== 'not_retreat' && !(method === 'auto' && retreatId)) {
      // A payment already linked to a retreat by an earlier import keeps that link, but as an
      // automatic one: only a pick on the WeTravel Trips screen counts as a person's decision.
      const legacy = txs.map((tx) => txByWt.get(tx.uuid)?.retreat_id).find(Boolean) ?? null;
      if (legacy) { retreatId = legacy; method = 'auto'; }
      else if (tripKind === 'loan_repayment') { retreatId = null; method = 'not_retreat'; }
      else {
        const payers = txs.map((tx) => `${tx.buyer?.first_name ?? ''} ${tx.buyer?.last_name ?? ''}`);
        retreatId = autoMatch(trip, payers, retreats);
        method = retreatId ? 'auto' : 'none';
      }
    }
    if (retreatId) matched++;

    const row: TripRow = { trip_uuid: uuid, title: trip.title, start_date: trip.start_date, end_date: trip.end_date, retreat_id: retreatId, match_method: method };
    if (!prev || prev.retreat_id !== row.retreat_id || prev.match_method !== row.match_method || prev.title !== row.title || prev.start_date !== row.start_date || prev.end_date !== row.end_date) {
      tripUpserts.push(row);
    }

    for (const tx of txs) {
      const have = txByWt.get(tx.uuid);
      if (!have) continue;
      const { kind, stage } = company ? { kind: 'loan_repayment' as const, stage: null } : classifyPayment(trip.title, tx.packages?.map((p) => p.name) ?? []);
      if (have.retreat_id !== retreatId || have.wt_trip_uuid !== uuid || have.payment_kind !== kind || have.payment_stage !== stage) {
        const { error } = await supabase.from('transactions').update({ retreat_id: retreatId, wt_trip_uuid: uuid, payment_kind: kind, payment_stage: stage }).eq('id', have.id);
        if (!error) updatedPayments++;
      }
    }
  }
  if (tripUpserts.length) {
    const { error } = await supabase.from('wetravel_trips').upsert(tripUpserts.map((r) => ({ ...r, updated_at: new Date().toISOString() })), { onConflict: 'trip_uuid' });
    if (error) throw new Error(`wetravel_trips: ${error.message}`);
  }
  return { trips: groups.size, matched, updatedPayments };
}

/** A staff pick on the WeTravel trips screen: link a trip to a retreat (or mark it "not a retreat"). */
export async function setTripRetreat(supabase: SupabaseClient, tripUuid: string, retreatId: string | null, notRetreat = false): Promise<void> {
  const method: TripMatch = notRetreat ? 'not_retreat' : retreatId ? 'manual' : 'none';
  const rid = notRetreat ? null : retreatId;
  const { error } = await supabase.from('wetravel_trips').update({ retreat_id: rid, match_method: method, updated_at: new Date().toISOString() }).eq('trip_uuid', tripUuid);
  if (error) throw new Error(error.message);
  const { error: e2 } = await supabase.from('transactions').update({ retreat_id: rid }).eq('wt_trip_uuid', tripUuid);
  if (e2) throw new Error(e2.message);
}
