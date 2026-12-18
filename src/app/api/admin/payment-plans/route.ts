import { z } from 'zod';
import { getSession } from '@/lib/session';
import { createServiceClient } from '@/lib/supabase/server';
import { manualPlanCode } from '@/modules/payments/code';
import { PLAN_KINDS } from '@/modules/payments/types';
import { syncPaymentPlans } from '@/modules/payments/server/sync';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Payment plans, staff only (access level 3+). See docs/payments.md.
 *   POST   create a plan by hand (e.g. a Private retreat's space fee and its due dates)
 *   PATCH  change a plan: parts and due dates, total, pay link, pause reminders, cancel
 *   PUT    tie a received payment to a plan by hand (or untie it: planId null)
 *   GET    ?sync=1 brings every plan up to date now (the 4-hourly sync does the same)
 */
const PartIn = z.object({
  label: z.enum(['deposit', 'balance', 'part', 'full']),
  amount: z.number().positive().max(10_000_000),
  due_date: z.iso.date(),
});
const Create = z.object({
  retreatId: z.uuid(),
  personId: z.uuid().nullable().optional(),
  kind: z.enum(PLAN_KINDS as [string, ...string[]]),
  title: z.string().trim().max(200).optional(),
  currency: z.string().length(3).default('USD'),
  payUrl: z.url().max(500).nullable().optional(),
  notes: z.string().max(2000).optional(),
  parts: z.array(PartIn).min(1).max(18),
});
const Change = z.object({
  id: z.uuid(),
  parts: z.array(PartIn).min(1).max(18).optional(),
  title: z.string().trim().max(200).optional(),
  personId: z.uuid().nullable().optional(),
  payUrl: z.url().max(500).nullable().optional(),
  remindersPaused: z.boolean().optional(),
  cancel: z.boolean().optional(),
});
const Match = z.object({ transactionId: z.uuid(), planId: z.uuid().nullable() });

async function staff() {
  const s = await getSession();
  return s?.accessLevel && s.accessLevel >= 3 ? s : null;
}
const bad = (msg: string, status = 400) => Response.json({ error: msg }, { status });
const sum = (parts: Array<{ amount: number }>) => Math.round(parts.reduce((s, p) => s + p.amount, 0) * 100) / 100;

export async function POST(req: Request) {
  if (!(await staff())) return bad('Unauthorized', 403);
  const p = Create.safeParse(await req.json().catch(() => null));
  if (!p.success) return bad('invalid');
  const b = p.data;
  const supabase = createServiceClient();
  const { data: retreat } = await supabase.from('retreats').select('start_date').eq('id', b.retreatId).single();
  if (!retreat) return bad('retreat_not_found', 404);
  const { data: plan, error } = await supabase.from('payment_plans').insert({
    code: manualPlanCode(retreat.start_date, b.kind as never), retreat_id: b.retreatId, person_id: b.personId ?? null,
    kind: b.kind, title: b.title || null, total: sum(b.parts), currency: b.currency, status: 'open', source: 'manual',
    pay_url: b.payUrl ?? null, notes: b.notes ?? null,
  }).select('id, code').single();
  if (error || !plan) return bad(error?.message ?? 'insert_failed', 500);
  await supabase.from('payment_installments').insert(b.parts.map((x, i) => ({ ...x, plan_id: plan.id, seq: i + 1, auto: false })));
  await syncPaymentPlans(supabase); // match any payment already in for this payer
  return Response.json(plan);
}

export async function PATCH(req: Request) {
  if (!(await staff())) return bad('Unauthorized', 403);
  const p = Change.safeParse(await req.json().catch(() => null));
  if (!p.success) return bad('invalid');
  const b = p.data;
  const supabase = createServiceClient();
  const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (b.title !== undefined) update.title = b.title || null;
  if (b.personId !== undefined) update.person_id = b.personId;
  if (b.payUrl !== undefined) update.pay_url = b.payUrl;
  if (b.remindersPaused !== undefined) update.reminders_paused = b.remindersPaused;
  if (b.cancel) update.status = 'cancelled';
  if (b.parts) {
    // Hand-made parts (auto=false) are never overwritten by the booking sync.
    update.total = sum(b.parts);
    await supabase.from('payment_installments').delete().eq('plan_id', b.id);
    await supabase.from('payment_installments').insert(b.parts.map((x, i) => ({ ...x, plan_id: b.id, seq: i + 1, auto: false })));
  }
  const { error } = await supabase.from('payment_plans').update(update).eq('id', b.id);
  if (error) return bad(error.message, 500);
  return Response.json({ ok: true });
}

export async function PUT(req: Request) {
  if (!(await staff())) return bad('Unauthorized', 403);
  const p = Match.safeParse(await req.json().catch(() => null));
  if (!p.success) return bad('invalid');
  const supabase = createServiceClient();
  const { transactionId, planId } = p.data;
  const { error } = planId
    ? await supabase.from('payment_matches').upsert({ transaction_id: transactionId, plan_id: planId, method: 'manual' }, { onConflict: 'transaction_id' })
    : await supabase.from('payment_matches').delete().eq('transaction_id', transactionId);
  if (error) return bad(error.message, 500);
  return Response.json({ ok: true });
}

export async function GET(req: Request) {
  if (!(await staff())) return bad('Unauthorized', 403);
  if (new URL(req.url).searchParams.get('sync') !== '1') return bad('invalid');
  return Response.json(await syncPaymentPlans(createServiceClient()));
}
