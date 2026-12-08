import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { getSession, getSessionLocale } from '@/lib/session';
import { createServiceClient } from '@/lib/supabase/server';
import { leaderRetreatFor } from '@/lib/leader-access';
import { RetreatLog, fetchRetreatLog } from '@/modules/retreat-log';
import { PageHeader } from '@/components/shared';
import { decodeHtml } from '@/lib/decode-html';
import { getDictionary } from '@/i18n';
import type { Locale } from '@/config/app';

export const metadata = { title: 'Retreat Log — AO Platform' };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The leader's log: changes to their guests, beds, waivers and their own guest money. */
export default async function LeaderLogPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const session = await getSession();
  if (!session) redirect('/login');
  const supabase = createServiceClient();
  const retreat = await leaderRetreatFor(supabase, session, id);
  if (!retreat) notFound();
  const locale = (await getSessionLocale()) as Locale;
  const dict = getDictionary(locale);
  const entries = await fetchRetreatLog(supabase, id, 'leader', locale);

  return (
    <div className="space-y-6">
      <Link href={`/dashboard/leader/${id}`} className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
        <ChevronLeft className="size-4" /> {decodeHtml(retreat.name)}
      </Link>
      <PageHeader title={dict.retreatLog.title} description={dict.retreatLog.subtitle} />
      <RetreatLog entries={entries} dict={dict} />
    </div>
  );
}
