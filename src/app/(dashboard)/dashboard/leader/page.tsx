import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession, getSessionLocale } from '@/lib/session';
import { createServiceClient } from '@/lib/supabase/server';
import { leaderRetreats, isSuperadmin, type LeaderRetreat } from '@/lib/leader-access';
import { retreatClass } from '@/modules/retreats/retreat-class';
import { PageHeader, EmptyState } from '@/components/shared';
import { Card, CardContent } from '@/components/ui/card';
import { formatDateRange } from '@/lib/format-date';
import { decodeHtml } from '@/lib/decode-html';
import { getDictionary } from '@/i18n';
import type { Locale } from '@/config/app';

export const metadata = { title: 'My Retreats — AO Platform' };

/**
 * Leader portal home: the signed-in leader's Private / Independent retreats.
 * Superadmins see every upcoming Private / Independent retreat here, to look at
 * what a leader sees.
 */
export default async function LeaderHome() {
  const session = await getSession();
  if (!session) redirect('/login');
  const locale = (await getSessionLocale()) as Locale;
  const dict = getDictionary(locale);
  const t = dict.leader;
  const supabase = createServiceClient();

  let retreats: LeaderRetreat[] = await leaderRetreats(supabase, session.personId);
  if (isSuperadmin(session) && retreats.length === 0) {
    const today = new Date().toISOString().slice(0, 10);
    const { data } = await supabase.from('retreats')
      .select('id, name, start_date, end_date, status, retreat_type_custom, categories, rooms_held, resort_half')
      .gte('end_date', today).neq('status', 'cancelled').order('start_date');
    retreats = ((data ?? []) as LeaderRetreat[]).filter((r) => {
      const c = retreatClass(r as unknown as Record<string, unknown>);
      return c === 'private' || c === 'independent';
    });
  }
  const ids = retreats.map((r) => r.id);
  const { data: counts } = ids.length
    ? await supabase.from('bookings').select('retreat_id').in('retreat_id', ids).not('status', 'in', '("cancelled","no_show")')
    : { data: [] as Array<{ retreat_id: string }> };
  const guestsOn = new Map<string, number>();
  for (const c of counts ?? []) guestsOn.set(c.retreat_id as string, (guestsOn.get(c.retreat_id as string) ?? 0) + 1);

  return (
    <div className="space-y-6">
      <PageHeader title={t.myRetreats} />
      {retreats.length === 0 ? (
        <EmptyState title={t.noRetreats} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {retreats.map((r) => {
            const cls = retreatClass(r as unknown as Record<string, unknown>);
            return (
              <Link key={r.id} href={`/dashboard/leader/${r.id}`}>
                <Card className="h-full transition-colors hover:border-primary">
                  <CardContent className="space-y-1 py-5">
                    <div className="text-sm text-muted-foreground">{cls === 'private' ? t.class_private : t.class_independent}</div>
                    <div className="text-base font-semibold text-primary">{decodeHtml(r.name)}</div>
                    <div className="text-sm font-semibold">{formatDateRange(r.start_date, r.end_date, locale)}</div>
                    <div className="text-sm text-muted-foreground">{t.guests}: {guestsOn.get(r.id) ?? 0}</div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
