import 'server-only';
import { createServiceClient } from '@/lib/supabase/server';
import { crToday } from '@/lib/booking2/pricing';
import type { Part } from '../types';

/**
 * A guest reached the WeTravel pay step on /booking2: record the plan (status pending)
 * under the booking code that is also in the payment link, so when the money arrives the
 * WeTravel sync matches it to exactly this guest, retreat, room and plan. Pending plans
 * stay out of every total until a payment comes in, and expire unpaid (config/payments.ts).
 * Never throws: a failure here must not stop the guest from paying.
 */
export async function planFromCheckout(p: {
  code: string; retreatId: string; roomId: string; roomName: string; email: string; firstName: string; lastName: string;
  currency: string; total: number; dueNow: number; later: Array<{ amount: number; dueDate: string }>;
  payUrl: string; linkUuid: string;
}) {
  try {
    const supabase = createServiceClient();
    const email = p.email.trim().toLowerCase();
    let { data: person } = await supabase.from('persons').select('id').ilike('email', email).limit(1).maybeSingle();
    if (!person) {
      ({ data: person } = await supabase.from('persons').insert({ email, full_name: `${p.firstName} ${p.lastName}`.trim() }).select('id').single());
    }
    const { data: plan } = await supabase.from('payment_plans').insert({
      code: p.code, retreat_id: p.retreatId, room_id: p.roomId, person_id: person?.id ?? null, kind: 'stay', title: p.roomName,
      total: p.total, currency: p.currency, status: 'pending', source: 'booking2', pay_url: p.payUrl, wt_link_uuid: p.linkUuid,
    }).select('id').single();
    if (!plan) return;
    const today = crToday();
    const parts: Part[] = [
      { seq: 1, label: p.later.length ? 'deposit' : 'full', amount: p.dueNow, due_date: today },
      ...p.later.map((l, i): Part => ({ seq: i + 2, label: i === p.later.length - 1 ? 'balance' : 'part', amount: l.amount, due_date: l.dueDate })),
    ];
    await supabase.from('payment_installments').insert(parts.map((x) => ({ ...x, plan_id: plan.id })));
  } catch (e) {
    console.error('[payments] plan from checkout failed', e);
  }
}
