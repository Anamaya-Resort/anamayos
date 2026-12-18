import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { crToday } from '@/lib/booking2/pricing';
import { allocate, nextPart, totalsOf } from '../schedule';
import type { Part, PlanView, RetreatFinance, PlanPayment, PlanReminder, MatchMethod } from '../types';

type Row = Record<string, unknown>;
const num = (v: unknown) => Number(v) || 0;

/** Build the full view of the given plans: payer, room, bed, parts with money laid over them, payments, last reminder. */
export async function loadPlans(supabase: SupabaseClient, plans: Row[], today = crToday()): Promise<PlanView[]> {
  if (!plans.length) return [];
  const ids = plans.map((p) => p.id as string);
  const uniq = (k: string) => Array.from(new Set(plans.map((p) => p[k]).filter(Boolean))) as string[];
  const [parts, matches, reminders, people, rooms, beds] = await Promise.all([
    supabase.from('payment_installments').select('id, plan_id, seq, label, amount, due_date, auto').in('plan_id', ids),
    supabase.from('payment_matches').select('transaction_id, plan_id, method').in('plan_id', ids),
    supabase.from('payment_reminders').select('plan_id, channel, stage, send_on, status, detail, created_at').in('plan_id', ids).order('created_at', { ascending: false }),
    uniq('person_id').length ? supabase.from('persons').select('id, full_name, email, whatsapp_number, whatsapp_opt_in').in('id', uniq('person_id')) : { data: [] },
    uniq('room_id').length ? supabase.from('rooms').select('id, name').in('id', uniq('room_id')) : { data: [] },
    uniq('bed_id').length ? supabase.from('beds').select('id, label').in('id', uniq('bed_id')) : { data: [] },
  ]);
  const txIds = (matches.data ?? []).map((m) => m.transaction_id as string);
  const received = new Map<string, Row>();
  for (let i = 0; i < txIds.length; i += 300) {
    const { data } = await supabase.from('payments_received').select('id, trans_date, amount, source').in('id', txIds.slice(i, i + 300));
    for (const r of data ?? []) received.set(r.id, r);
  }
  const group = <T,>(list: Row[] | null | undefined, map: (r: Row) => T) => {
    const m = new Map<string, T[]>();
    for (const r of list ?? []) m.set(r.plan_id as string, [...(m.get(r.plan_id as string) ?? []), map(r)]);
    return m;
  };
  const partsOf = group(parts.data, (r) => ({ id: r.id as string, seq: num(r.seq), label: r.label as Part['label'], amount: num(r.amount), due_date: r.due_date as string, auto: !!r.auto }));
  const paysOf = group(matches.data, (m): PlanPayment | null => {
    const r = received.get(m.transaction_id as string);
    return r ? { id: r.id as string, date: (r.trans_date as string) ?? null, amount: num(r.amount), source: r.source as string, method: m.method as MatchMethod } : null;
  });
  const remindOf = group(reminders.data, (r): PlanReminder => ({ channel: r.channel as PlanReminder['channel'], stage: r.stage as PlanReminder['stage'], send_on: r.send_on as string, status: r.status as PlanReminder['status'], detail: (r.detail as string) ?? null }));
  const person = new Map((people.data ?? []).map((p: Row) => [p.id as string, p]));
  const room = new Map((rooms.data ?? []).map((r: Row) => [r.id as string, r.name as string]));
  const bed = new Map((beds.data ?? []).map((b: Row) => [b.id as string, b.label as string]));

  return plans.map((p) => {
    const id = p.id as string;
    const payments = (paysOf.get(id) ?? []).filter((x): x is PlanPayment => !!x && x.amount !== 0).sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''));
    const paid = Math.round(payments.reduce((s, x) => s + x.amount, 0) * 100) / 100;
    const total = num(p.total);
    const ps = allocate(partsOf.get(id) ?? [], paid, today);
    const who = p.person_id ? person.get(p.person_id as string) : undefined;
    return {
      id, code: p.code as string, kind: p.kind as PlanView['kind'], title: (p.title as string) ?? null,
      status: p.status as PlanView['status'], source: p.source as PlanView['source'], currency: (p.currency as string) ?? 'USD',
      total, paid, balance: Math.max(0, Math.round((total - paid) * 100) / 100),
      payer: who ? { id: who.id as string, name: (who.full_name as string) ?? null, email: (who.email as string) ?? null, whatsapp: !!who.whatsapp_number && !!who.whatsapp_opt_in } : null,
      room: p.room_id ? room.get(p.room_id as string) ?? null : null,
      bed: p.bed_id ? bed.get(p.bed_id as string) ?? null : null,
      payUrl: (p.pay_url as string) ?? null, remindersPaused: !!p.reminders_paused,
      parts: ps, next: nextPart(ps), payments, lastReminder: remindOf.get(id)?.[0] ?? null,
    };
  });
}

/** The financial section of one retreat: every plan, the totals, and money not tied to a plan yet. */
export async function loadRetreatFinance(supabase: SupabaseClient, retreatId: string, currency = 'USD'): Promise<RetreatFinance> {
  const { data: rows } = await supabase.from('payment_plans').select('*').eq('retreat_id', retreatId).neq('status', 'cancelled');
  const all = (rows ?? []) as Row[];
  const plans = await loadPlans(supabase, all.filter((p) => p.status !== 'pending'));
  plans.sort((a, b) => (a.next?.due_date ?? '9999').localeCompare(b.next?.due_date ?? '9999') || (a.payer?.name ?? '').localeCompare(b.payer?.name ?? ''));

  const { data: received } = await supabase.from('payments_received')
    .select('id, trans_date, amount, source, person_id, description').eq('retreat_id', retreatId).order('trans_date');
  const recIds = (received ?? []).map((r) => r.id);
  const { data: matched } = recIds.length ? await supabase.from('payment_matches').select('transaction_id').in('transaction_id', recIds) : { data: [] };
  const done = new Set((matched ?? []).map((m) => m.transaction_id));
  const loose = (received ?? []).filter((r) => !done.has(r.id));
  const payerIds = Array.from(new Set(loose.map((r) => r.person_id).filter(Boolean))) as string[];
  const { data: payers } = payerIds.length ? await supabase.from('persons').select('id, full_name').in('id', payerIds) : { data: [] };
  const name = new Map((payers ?? []).map((p) => [p.id, p.full_name as string | null]));

  return {
    currency,
    totals: totalsOf(plans),
    plans,
    unmatched: loose.map((r) => ({ id: r.id, date: r.trans_date, amount: num(r.amount), source: r.source, payer: r.person_id ? name.get(r.person_id) ?? null : null, description: r.description })),
    pendingCount: all.filter((p) => p.status === 'pending').length,
  };
}
