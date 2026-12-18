import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { allRows } from '@/lib/supabase/all-rows';
import { sendEmail } from '@/lib/email';
import { getDictionary } from '@/i18n';
import { crToday } from '@/lib/booking2/pricing';
import { REMIND_DAYS_BEFORE, OVERDUE_EVERY_DAYS, OVERDUE_MAX, REMIND_SOURCES, REMINDERS_ENV, RESERVATIONS_EMAIL } from '@/config/payments';
import { daysBetween } from '../schedule';
import { loadPlans } from './load';
import { sendWhatsAppTemplate, whatsappReady } from './whatsapp';
import type { Channel, PartStatus, PlanView, ReminderStage } from '../types';

/** Which reminder (if any) a part gets today. */
export function stageFor(part: PartStatus, today: string): ReminderStage | null {
  if (part.state === 'paid') return null;
  const d = daysBetween(today, part.due_date);
  if (d > 0) return REMIND_DAYS_BEFORE.includes(d) ? 'upcoming' : null;
  if (d === 0) return 'due';
  const late = -d;
  return late % OVERDUE_EVERY_DAYS === 0 && late / OVERDUE_EVERY_DAYS <= OVERDUE_MAX ? 'overdue' : null;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const money = (n: number, c: string) => new Intl.NumberFormat('en-US', { style: 'currency', currency: c }).format(n);
const longDate = (iso: string, lang: 'en' | 'es') =>
  new Intl.DateTimeFormat(lang === 'es' ? 'es-CR' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso));

function reminderEmail(plan: PlanView, part: PartStatus, stage: ReminderStage, retreat: string, lang: 'en' | 'es') {
  const t = getDictionary(lang).payments.reminder;
  const name = plan.payer?.name?.split(' ')[0] ?? '';
  const fill = (s: string) => s.replace('{amount}', money(part.remaining, plan.currency)).replace('{date}', longDate(part.due_date, lang)).replace('{retreat}', retreat);
  const subject = fill(t[`subject_${stage}`]);
  const rows = [
    [t.retreat, retreat], [t.amount, money(part.remaining, plan.currency)], [t.dueDate, longDate(part.due_date, lang)],
    [t.paidSoFar, `${money(plan.paid, plan.currency)} / ${money(plan.total, plan.currency)}`], [t.code, plan.code],
  ];
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#333;line-height:1.5">
<p>${esc(t.hello.replace('{name}', name))}</p><p>${esc(fill(t[`body_${stage}`]))}</p>
<table style="border-collapse:collapse;margin:12px 0">${rows.map(([k, v]) => `<tr><td style="padding:4px 16px 4px 0;color:#777">${esc(k)}</td><td style="padding:4px 0"><b>${esc(v)}</b></td></tr>`).join('')}</table>
${plan.payUrl ? `<p><a href="${esc(plan.payUrl)}" target="_blank" rel="noopener" style="display:inline-block;background:#A35B4E;color:#fff;padding:10px 20px;border-radius:5px;text-decoration:none">${esc(t.payNow)}</a></p>` : ''}
<p>${esc(t.questions.replace('{email}', RESERVATIONS_EMAIL))}</p><p>${esc(t.signoff)}</p></div>`;
  return { subject, html };
}

/**
 * Daily (src/app/api/cron/payment-reminders). For every open plan that gets reminders,
 * every unpaid part whose reminder day is today gets one per channel. Each send is first
 * recorded in payment_reminders, so a re-run the same day never sends twice.
 * Unless PAYMENT_REMINDERS=live, nothing goes out: rows are written as 'preview'.
 */
export async function runPaymentReminders(supabase: SupabaseClient, today = crToday()) {
  const live = process.env[REMINDERS_ENV] === 'live';
  const raw = await allRows<Record<string, unknown>>((f, t) => supabase.from('payment_plans').select('*')
    .eq('status', 'open').eq('reminders_paused', false).in('source', [...REMIND_SOURCES]).order('id').range(f, t));
  const plans = await loadPlans(supabase, raw, today);
  const retreatIds = Array.from(new Set(raw.map((p) => p.retreat_id).filter(Boolean))) as string[];
  const personIds = Array.from(new Set(plans.map((p) => p.payer?.id).filter(Boolean))) as string[];
  const [{ data: retreats }, { data: people }] = await Promise.all([
    retreatIds.length ? supabase.from('retreats').select('id, name').in('id', retreatIds) : Promise.resolve({ data: [] as Array<{ id: string; name: string }> }),
    personIds.length ? supabase.from('persons').select('id, preferred_language, whatsapp_number').in('id', personIds) : Promise.resolve({ data: [] as Array<{ id: string; preferred_language: string | null; whatsapp_number: string | null }> }),
  ]);
  const retreatName = new Map((retreats ?? []).map((r) => [r.id, r.name as string]));
  const person = new Map((people ?? []).map((p) => [p.id, p]));
  const retreatOf = new Map(raw.map((p) => [p.id as string, p.retreat_id as string | null]));

  const counts = { sent: 0, preview: 0, skipped: 0, failed: 0 };
  for (const plan of plans) {
    const who = plan.payer ? person.get(plan.payer.id) : undefined;
    const lang: 'en' | 'es' = who?.preferred_language === 'es' ? 'es' : 'en';
    const retreat = retreatName.get(retreatOf.get(plan.id) ?? '') ?? '';
    for (const part of plan.parts) {
      const stage = stageFor(part, today);
      if (!stage || !part.id) continue;
      const channels: Channel[] = ['email', ...(plan.payer?.whatsapp ? ['whatsapp' as const] : [])];
      for (const channel of channels) {
        const { data: claimed } = await supabase.from('payment_reminders').upsert({
          plan_id: plan.id, installment_id: part.id, channel, stage, send_on: today, status: 'preview',
          detail: live ? 'sending' : 'Reminders are off',
        }, { onConflict: 'installment_id,channel,stage,send_on', ignoreDuplicates: true }).select('id');
        const rowId = claimed?.[0]?.id;
        if (!rowId) continue; // already handled today
        if (!live) { counts.preview++; continue; }

        let result: { sent: boolean; reason?: string };
        if (channel === 'email') {
          if (!plan.payer?.email) result = { sent: false, reason: 'No email' };
          else {
            const mail = reminderEmail(plan, part, stage, retreat, lang);
            result = await sendEmail({ to: [plan.payer.email], ...mail, replyTo: RESERVATIONS_EMAIL, fromName: 'Anamaya' });
          }
        } else if (!whatsappReady()) result = { sent: false, reason: 'WhatsApp sender not set up' };
        else result = await sendWhatsAppTemplate(who?.whatsapp_number ?? '', lang, [plan.payer?.name?.split(' ')[0] ?? '', money(part.remaining, plan.currency), longDate(part.due_date, lang), plan.code]);

        const status = result.sent ? 'sent' : /not set up|No email|No usable/.test(result.reason ?? '') ? 'skipped' : 'failed';
        counts[status]++;
        await supabase.from('payment_reminders').update({ status, detail: result.reason ?? null }).eq('id', rowId);
      }
    }
  }
  return { live, today, plans: plans.length, ...counts };
}
