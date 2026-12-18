import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { allRows } from '@/lib/supabase/all-rows';
import { BALANCE_DUE_DAYS, DEFAULT_DEPOSIT_PCT, PLANS_FROM, PAID_TOLERANCE, PENDING_EXPIRE_DAYS } from '@/config/payments';
import { depositAndBalance, addDays, isoDay } from '../schedule';
import { rgPlanCode, codesIn } from '../code';
import type { MatchMethod, Part } from '../types';

/**
 * Keeps payment plans in step with bookings and money received. Runs at the end of
 * every sync (src/app/api/cron/sync-all) and is safe to re-run.
 *   1. Every booking from PLANS_FROM on gets a plan (deposit + balance by the retreat's
 *      deposit %). Plans whose parts staff edited by hand keep those parts.
 *   2. Every received payment not yet matched is matched to a plan: its booking, else
 *      a payment code in its description, else the one plan of that payer on that retreat.
 *   3. Plan status follows the money: open / paid; unpaid /booking2 starts expire.
 */
export async function syncPaymentPlans(supabase: SupabaseClient) {
  const made = await plansFromBookings(supabase);
  const matched = await matchPayments(supabase);
  const statuses = await refreshStatuses(supabase);
  return { ...made, matched, ...statuses };
}

type BookingRow = {
  id: string; rg_id: number | null; retreat_id: string; person_id: string | null; room_id: string | null;
  status: string; total_amount: number | null; currency: string | null; check_in: string; created_at: string;
};
type PlanRow = { id: string; booking_id: string | null; total: number; status: string; room_id: string | null; bed_id: string | null; person_id: string | null };

async function plansFromBookings(supabase: SupabaseClient) {
  const [bookings, retreats, beds, plans, parts, firstPaid] = await Promise.all([
    allRows<BookingRow>((f, t) => supabase.from('bookings')
      .select('id, rg_id, retreat_id, person_id, room_id, status, total_amount, currency, check_in, created_at')
      .gte('check_in', PLANS_FROM).not('retreat_id', 'is', null).order('id').range(f, t)),
    allRows<{ id: string; start_date: string | null; deposit_percentage: number | null }>((f, t) => supabase.from('retreats')
      .select('id, start_date, deposit_percentage').gte('end_date', PLANS_FROM).order('id').range(f, t)),
    allRows<{ booking_id: string; bed_id: string }>((f, t) => supabase.from('booking_bed_assignments')
      .select('booking_id, bed_id').eq('status', 'confirmed').order('id').range(f, t)),
    allRows<PlanRow>((f, t) => supabase.from('payment_plans')
      .select('id, booking_id, total, status, room_id, bed_id, person_id').eq('source', 'booking').order('id').range(f, t)),
    allRows<{ plan_id: string; auto: boolean }>((f, t) => supabase.from('payment_installments')
      .select('plan_id, auto').order('id').range(f, t)),
    // AnamayOS's own created_at is the import date, not when the guest booked: the first payment is closer.
    allRows<{ booking_id: string; trans_date: string | null }>((f, t) => supabase.from('payments_received')
      .select('booking_id, trans_date').not('booking_id', 'is', null).order('trans_date').range(f, t)),
  ]);
  const bookedOnOf = new Map<string, string>();
  for (const p of firstPaid) if (p.trans_date && !bookedOnOf.has(p.booking_id)) bookedOnOf.set(p.booking_id, p.trans_date.slice(0, 10));
  const retreat = new Map(retreats.map((r) => [r.id, r]));
  const bedOf = new Map(beds.map((b) => [b.booking_id, b.bed_id]));
  const planOf = new Map(plans.map((p) => [p.booking_id, p]));
  const handEdited = new Set(parts.filter((p) => !p.auto).map((p) => p.plan_id));

  let created = 0, updated = 0;
  for (const b of bookings) {
    const r = retreat.get(b.retreat_id);
    const total = Number(b.total_amount) || 0;
    const dead = b.status === 'cancelled' || b.status === 'no_show';
    const existing = planOf.get(b.id);
    if (!existing && (dead || total <= 0)) continue; // +1 sharers with no bill of their own, old cancellations
    const start = r?.start_date ?? b.check_in;
    const bookedOn = bookedOnOf.get(b.id) ?? isoDay(new Date(b.created_at));
    const newParts = (): Part[] => depositAndBalance(total, r?.deposit_percentage ?? DEFAULT_DEPOSIT_PCT, bookedOn < start ? bookedOn : start, start, BALANCE_DUE_DAYS);
    const fields = {
      retreat_id: b.retreat_id, person_id: b.person_id, room_id: b.room_id, bed_id: bedOf.get(b.id) ?? null,
      total, currency: b.currency ?? 'USD',
    };

    if (!existing) {
      const { data, error } = await supabase.from('payment_plans').insert({
        ...fields, booking_id: b.id, code: rgPlanCode(start, b.rg_id ?? b.id.slice(0, 8).toUpperCase()), kind: 'stay', source: 'booking', status: 'open',
      }).select('id').single();
      if (error || !data) continue;
      await supabase.from('payment_installments').insert(newParts().map((p) => ({ ...p, plan_id: data.id })));
      created++;
      continue;
    }

    const status = dead ? 'cancelled' : existing.status === 'cancelled' ? 'open' : existing.status;
    const changed = Math.abs(Number(existing.total) - total) > 0.005 || existing.status !== status
      || existing.room_id !== fields.room_id || existing.bed_id !== fields.bed_id || existing.person_id !== fields.person_id;
    if (!changed) continue;
    await supabase.from('payment_plans').update({ ...fields, status, updated_at: new Date().toISOString() }).eq('id', existing.id);
    if (Math.abs(Number(existing.total) - total) > 0.005 && !handEdited.has(existing.id)) {
      await supabase.from('payment_installments').delete().eq('plan_id', existing.id);
      await supabase.from('payment_installments').insert(newParts().map((p) => ({ ...p, plan_id: existing.id })));
    }
    updated++;
  }
  return { created, updated };
}

async function matchPayments(supabase: SupabaseClient) {
  const [received, matches, plans] = await Promise.all([
    allRows<{ id: string; booking_id: string | null; retreat_id: string | null; person_id: string | null; description: string | null; payment_kind: string | null }>((f, t) =>
      supabase.from('payments_received').select('id, booking_id, retreat_id, person_id, description, payment_kind').order('id').range(f, t)),
    allRows<{ transaction_id: string }>((f, t) => supabase.from('payment_matches').select('transaction_id').order('transaction_id').range(f, t)),
    allRows<{ id: string; code: string; booking_id: string | null; retreat_id: string | null; person_id: string | null; kind: string; source: string; status: string }>((f, t) =>
      supabase.from('payment_plans').select('id, code, booking_id, retreat_id, person_id, kind, source, status').order('id').range(f, t)),
  ]);
  const done = new Set(matches.map((m) => m.transaction_id));
  const byBooking = new Map(plans.filter((p) => p.booking_id).map((p) => [p.booking_id!, p.id]));
  const byCode = new Map(plans.map((p) => [p.code.toUpperCase(), p.id]));
  const byPayer = new Map<string, typeof plans>();
  for (const p of plans) {
    if (p.source === 'booking' || !p.retreat_id || !p.person_id || p.status === 'cancelled') continue;
    const k = `${p.retreat_id}|${p.person_id}`;
    byPayer.set(k, [...(byPayer.get(k) ?? []), p]);
  }

  const rows: Array<{ transaction_id: string; plan_id: string; method: MatchMethod }> = [];
  for (const t of received) {
    if (done.has(t.id)) continue;
    const viaCode = codesIn(t.description).map((c) => byCode.get(c)).find(Boolean);
    if (viaCode) { rows.push({ transaction_id: t.id, plan_id: viaCode, method: 'code' }); continue; }
    const viaBooking = t.booking_id ? byBooking.get(t.booking_id) : undefined;
    if (viaBooking) { rows.push({ transaction_id: t.id, plan_id: viaBooking, method: 'booking' }); continue; }
    const mine = t.retreat_id && t.person_id ? byPayer.get(`${t.retreat_id}|${t.person_id}`) ?? [] : [];
    const sameKind = mine.filter((p) => p.kind === t.payment_kind);
    const pick = sameKind.length === 1 ? sameKind[0] : mine.length === 1 ? mine[0] : null;
    if (pick) rows.push({ transaction_id: t.id, plan_id: pick.id, method: 'payer' });
  }
  for (let i = 0; i < rows.length; i += 500) {
    await supabase.from('payment_matches').upsert(rows.slice(i, i + 500), { onConflict: 'transaction_id', ignoreDuplicates: true });
  }
  return rows.length;
}

async function refreshStatuses(supabase: SupabaseClient) {
  const [plans, paid] = await Promise.all([
    allRows<{ id: string; total: number; status: string; created_at: string }>((f, t) =>
      supabase.from('payment_plans').select('id, total, status, created_at').neq('status', 'cancelled').order('id').range(f, t)),
    paidByPlan(supabase),
  ]);
  const cutoff = addDays(isoDay(new Date()), -PENDING_EXPIRE_DAYS);
  let paidNow = 0, expired = 0;
  for (const p of plans) {
    const inn = paid.get(p.id) ?? 0;
    let next = p.status;
    if (p.status === 'pending') next = inn > 0 ? 'open' : p.created_at.slice(0, 10) < cutoff ? 'cancelled' : 'pending';
    if (next === 'open' || next === 'paid') next = inn >= Number(p.total) - PAID_TOLERANCE && Number(p.total) > 0 ? 'paid' : 'open';
    if (next === p.status) continue;
    await supabase.from('payment_plans').update({ status: next, updated_at: new Date().toISOString() }).eq('id', p.id);
    if (next === 'paid') paidNow++;
    if (next === 'cancelled') expired++;
  }
  return { paidNow, expired };
}

/** Money received per plan, from payments_received through payment_matches. */
export async function paidByPlan(supabase: SupabaseClient, planIds?: string[]) {
  const matches = planIds
    ? (planIds.length ? (await supabase.from('payment_matches').select('transaction_id, plan_id').in('plan_id', planIds)).data ?? [] : [])
    : await allRows<{ transaction_id: string; plan_id: string }>((f, t) => supabase.from('payment_matches').select('transaction_id, plan_id').order('transaction_id').range(f, t));
  const planOfTx = new Map(matches.map((m) => [m.transaction_id, m.plan_id]));
  const ids = Array.from(planOfTx.keys());
  const out = new Map<string, number>();
  for (let i = 0; i < ids.length; i += 300) {
    const { data } = await supabase.from('payments_received').select('id, amount').in('id', ids.slice(i, i + 300));
    for (const r of data ?? []) {
      const plan = planOfTx.get(r.id)!;
      out.set(plan, (out.get(plan) ?? 0) + (Number(r.amount) || 0));
    }
  }
  return out;
}
