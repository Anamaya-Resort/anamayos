import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { getSession, getSessionLocale } from '@/lib/session';
import { createServiceClient } from '@/lib/supabase/server';
import { leaderRetreatFor } from '@/lib/leader-access';
import { leaderGuests, retreatBeds } from '@/lib/leader-guests';
import { retreatClass } from '@/modules/retreats/retreat-class';
import { RentalPayments } from '@/modules/retreats';
import { fetchRentalPayments } from '@/modules/retreats/rental-payments-data';
import { LeaderGuestsPanel } from '@/modules/leader';
import { PageHeader } from '@/components/shared';
import { formatDateRange } from '@/lib/format-date';
import { decodeHtml } from '@/lib/decode-html';
import { getDictionary } from '@/i18n';
import type { Locale } from '@/config/app';

export const metadata = { title: 'My Retreat — AO Platform' };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * One retreat in the leader portal: the leader's guests (beds, waivers, their own
 * price and payments) and what the leader has paid Anamaya. Only the retreat's
 * leader or a superadmin gets here.
 */
export default async function LeaderRetreatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const session = await getSession();
  if (!session) redirect('/login');
  const supabase = createServiceClient();
  const retreat = await leaderRetreatFor(supabase, session, id);
  if (!retreat) notFound();
  const locale = (await getSessionLocale()) as Locale;
  const dict = getDictionary(locale);
  const t = dict.leader;

  const [{ guests, payments }, beds, rental] = await Promise.all([
    leaderGuests(supabase, id, true),
    retreatBeds(supabase, retreat),
    fetchRentalPayments(supabase, id),
  ]);
  const cls = retreatClass(retreat as unknown as Record<string, unknown>);

  return (
    <div className="space-y-6">
      <Link href="/dashboard/leader" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
        <ChevronLeft className="size-4" /> {t.myRetreats}
      </Link>
      <PageHeader title={decodeHtml(retreat.name)}
        description={`${cls === 'private' ? t.class_private : cls === 'independent' ? t.class_independent : ''} · ${formatDateRange(retreat.start_date, retreat.end_date, locale)}`} />
      <Link href={`/dashboard/leader/${id}/log`} className="inline-flex items-center self-start rounded border border-border bg-card px-4 py-2 text-sm font-medium text-primary hover:bg-muted">
        {dict.retreatLog.open}
      </Link>
      <LeaderGuestsPanel retreatId={id} guests={guests} payments={payments} beds={beds} dict={dict} locale={locale} />
      <RentalPayments payments={rental} dict={dict} locale={locale} currency="USD" />
    </div>
  );
}
