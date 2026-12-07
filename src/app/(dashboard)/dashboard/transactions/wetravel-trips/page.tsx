import { redirect } from 'next/navigation';
import { getSession, getSessionLocale } from '@/lib/session';
import { createServiceClient } from '@/lib/supabase/server';
import { allRows } from '@/lib/supabase/all-rows';
import { PageHeader } from '@/components/shared';
import { WeTravelTripsTable, type TripRowView, type RetreatOption } from '@/modules/finance';
import { decodeHtml } from '@/lib/decode-html';
import { getDictionary } from '@/i18n';
import type { Locale } from '@/config/app';

export const metadata = { title: 'WeTravel Trips — AO Platform' };

/** Admin screen: which retreat each WeTravel trip belongs to (see src/lib/wetravel-trips.ts). */
export default async function WeTravelTripsPage() {
  const session = await getSession();
  if (!session?.accessLevel || session.accessLevel < 5) redirect('/dashboard');
  const locale = (await getSessionLocale()) as Locale;
  const dict = getDictionary(locale);
  const supabase = createServiceClient();

  type Pay = { wt_trip_uuid: string; credit_amount: number; trans_date: string | null; persons: { full_name: string | null } | null };
  const [trips, pays, retreats] = await Promise.all([
    allRows<Omit<TripRowView, 'payers' | 'total' | 'lastPaid'>>((f, t) => supabase.from('wetravel_trips').select('trip_uuid, title, start_date, end_date, retreat_id, match_method').order('trip_uuid').range(f, t)),
    allRows<Pay>((f, t) => supabase
      .from('transactions').select('wt_trip_uuid, credit_amount, trans_date, persons(full_name)')
      .not('wt_trip_uuid', 'is', null).in('class', ['card_payment', 'non_cc_payment']).in('status', ['complete', 'partially_refunded'])
      .order('id').range(f, t) as unknown as PromiseLike<{ data: Pay[] | null }>),
    allRows<RetreatOption & { status: string | null }>((f, t) => supabase.from('retreats').select('id, name, start_date, end_date, status').order('id').range(f, t)),
  ]);

  const agg = new Map<string, { total: number; payers: Set<string>; last: string | null }>();
  for (const p of pays) {
    const a = agg.get(p.wt_trip_uuid) ?? { total: 0, payers: new Set<string>(), last: null };
    a.total += Number(p.credit_amount) || 0;
    if (p.persons?.full_name) a.payers.add(p.persons.full_name);
    if (p.trans_date && (!a.last || p.trans_date > a.last)) a.last = p.trans_date;
    agg.set(p.wt_trip_uuid, a);
  }
  const order = { none: 0, auto: 1, manual: 2, not_retreat: 3 } as const;
  const rows: TripRowView[] = trips
    .map((tr) => {
      const a = agg.get(tr.trip_uuid);
      return { ...tr, payers: a ? [...a.payers].join(', ') : '', total: a?.total ?? 0, lastPaid: a?.last ?? null };
    })
    .sort((x, y) => order[x.match_method] - order[y.match_method] || (y.start_date ?? '').localeCompare(x.start_date ?? ''));
  const options = retreats
    .filter((r) => r.status !== 'cancelled')
    .map((r) => ({ id: r.id, name: decodeHtml(r.name), start_date: r.start_date, end_date: r.end_date }));

  return (
    <div className="space-y-6">
      <PageHeader title={dict.wetravelTrips.title} description={dict.wetravelTrips.description} />
      <WeTravelTripsTable trips={rows} retreats={options} dict={dict} locale={locale} />
    </div>
  );
}
