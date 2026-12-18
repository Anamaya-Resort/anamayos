import { createServiceClient } from '@/lib/supabase/server';
import { syncPaymentPlans } from '@/modules/payments/server/sync';
import { runPaymentReminders } from '@/modules/payments/server/reminders';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * GET /api/cron/payment-reminders: daily, 8 AM Costa Rica time (vercel.json).
 * Brings payment plans up to date, then sends today's balance reminders by email and,
 * for people who opted in, WhatsApp. Nothing is sent unless PAYMENT_REMINDERS=live;
 * until then each reminder that would go is recorded as a preview (docs/payments.md).
 * Protected by CRON_SECRET (Vercel Cron sends it automatically).
 */
export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || request.headers.get('authorization') !== `Bearer ${cronSecret}`) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const supabase = createServiceClient();
  const plans = await syncPaymentPlans(supabase);
  const reminders = await runPaymentReminders(supabase);
  return Response.json({ plans, reminders, ranAt: new Date().toISOString() });
}
