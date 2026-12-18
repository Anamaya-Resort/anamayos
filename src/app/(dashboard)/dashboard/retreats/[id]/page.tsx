import { notFound } from 'next/navigation';
import { createServiceClient } from '@/lib/supabase/server';
import { RetreatHeader, RetreatAtAGlance, RentalPayments, rentalGroups } from '@/modules/retreats';
import { fetchRentalPayments } from '@/modules/retreats/rental-payments-data';
import { retreatClass } from '@/modules/retreats/retreat-class';
import { BookingTable, getBookings } from '@/modules/bookings';
import { Card, CardContent } from '@/components/ui/card';
import type { RoomOcc } from '@/modules/retreats/retreat-class';
import { PageHeader } from '@/components/shared';
import { RetreatCard } from '@/components/shared/retreat-card';
import { decodeHtml } from '@/lib/decode-html';
import { RetreatActions } from '@/modules/retreats/retreat-actions';
import { getSession, getSessionLocale } from '@/lib/session';
import { isSuperadmin } from '@/lib/leader-access';
import Link from 'next/link';
import type { Locale } from '@/config/app';
import { fetchRoomData, fetchRetreatOccupancy, RetreatRoomsSection } from '@/modules/rooms';
import { getDictionary } from '@/i18n';
import { PlannerView } from '@/modules/planner';
import { fetchAllottedRoomIds } from '@/modules/retreats/retreat-room-allotment';
import { PaymentsSection } from '@/modules/payments';
import { loadRetreatFinance } from '@/modules/payments/server/load';

export const metadata = { title: 'Retreat Detail — AO Platform' };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function RetreatDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();

  const locale = (await getSessionLocale()) as Locale;
  const supabase = createServiceClient();

  // 1. Retreat header
  const { data: retreat } = await supabase
    .from('retreats')
    .select('*, persons!retreats_leader_person_id_fkey(full_name), retreat_teachers(role, sort_order, persons(full_name)), bookings(room_id), retreat_room_allotments(room_id)')
    .eq('id', id)
    .eq('bookings.status', 'confirmed')
    .single();
  // Room sizes for the Avail count (same as the retreats list)
  const { data: roomOcc } = await supabase.from('rooms').select('id, name, regular_occupancy, max_occupancy, room_group');

  if (!retreat) notFound();
  const r = retreat as Record<string, unknown>;
  const leader = r.persons as Record<string, unknown> | null;
  const currency = (r.currency as string) ?? 'USD';

  // 2. Guest list: the SAME bookings list and table as the Bookings page (Geoff, 2026-Dec-07),
  // limited to this retreat, so +1 sharers, Ref#, status and payment read identically in both places.
  const bookings = await getBookings({ retreatId: id });

  // Totals for the header: active bookings only, money from the shared payments_received view
  const active = bookings.filter((b) => b.status !== 'cancelled' && b.status !== 'no_show');
  const totalRevenue = active.reduce((s, b) => s + (Number(b.total_amount) || 0), 0);
  const totalDeposits = active.reduce((s, b) => s + b.amount_paid, 0);
  const totalBalance = active.reduce((s, b) => s + b.balance_due, 0);

  // Private / Independent rental payments (space fee, meal plan...) from WeTravel, linked through
  // wetravel_trips; read from payments_received like every other money figure.
  const rentalPayments = await fetchRentalPayments(supabase, id);
  const cls = retreatClass(r);
  const isRental = cls === 'private' || cls === 'independent';
  const showRental = isRental || rentalPayments.length > 0;
  const rg = rentalGroups(rentalPayments);

  // Payments: every retreat, every type: expected, received, owed and when, per payer (docs/payments.md)
  const finance = await loadRetreatFinance(supabase, id, currency);

  // Optional workshops on this retreat
  const { data: workshopsRaw } = await supabase
    .from('retreat_workshops')
    .select('id, name, description, price, currency, sales_commission_pct, anamaya_pct, retreat_leader_pct, is_active, payout:payout_person_id(id, full_name)')
    .eq('retreat_id', id)
    .eq('is_active', true)
    .order('sort_order');
  const workshops = (workshopsRaw ?? []) as Array<Record<string, unknown>>;

  // Room cards with this retreat's guests in their beds
  // Only the rooms this retreat holds (Rooms Allotment, or its class default until one is saved)
  const [allRooms, occupancy, allotted] = await Promise.all([fetchRoomData(), fetchRetreatOccupancy(id), fetchAllottedRoomIds(id)]);
  const roomCards = allRooms.filter((room) => allotted.has(room.id));

  const retreatCardData = {
    id: r.id as string,
    name: decodeHtml(r.name as string),
    start_date: r.start_date as string | null,
    end_date: r.end_date as string | null,
    status: r.status as string,
    categories: (r.categories as string[]) ?? [],
    excerpt: r.excerpt as string | null,
    description: r.description as string | null,
    max_capacity: r.max_capacity as number | null,
    available_spaces: r.available_spaces as number | null,
    images: r.images,
    teacher: (leader?.full_name as string) ?? null,
    feature_image_url: r.feature_image_url as string | null,
  };

  return (
    <div className="space-y-6">
      <PageHeader title={decodeHtml(r.name as string)}
        actions={<RetreatActions retreatId={id} retreatName={decodeHtml(r.name as string)} />}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <RetreatHeader
            retreat={r}
            rooms={(roomOcc ?? []) as RoomOcc[]}
            dict={getDictionary(locale)}
            locale={locale}
            totalRevenue={totalRevenue}
            totalDeposits={totalDeposits}
            totalBalance={totalBalance}
            currency={currency}
            rental={showRental ? { spaceFee: rg.spaceTotal, mealPlan: rg.mealTotal } : null}
          />
          <RetreatAtAGlance dict={getDictionary(locale)} />
        </div>
        <div>
          <RetreatCard retreat={retreatCardData} variant="default" statusBorder locale={locale} />
        </div>
      </div>

      {/* Retreat log for everyone with staff access; the leader's own guest prices and payments: leader portal only, superadmins can open it from here */}
      <div className="flex flex-wrap gap-3">
        <Link href={`/dashboard/retreats/${id}/log`} className="inline-flex items-center rounded border border-border bg-card px-4 py-2 text-sm font-medium text-primary hover:bg-muted">
          {getDictionary(locale).retreatLog.open}
        </Link>
        {isRental && isSuperadmin(await getSession()) && (
          <Link href={`/dashboard/leader/${id}`} className="inline-flex items-center rounded border border-border bg-card px-4 py-2 text-sm font-medium text-primary hover:bg-muted">
            {getDictionary(locale).leader.leaderView}
          </Link>
        )}
      </div>

      <PaymentsSection retreatId={id} finance={finance} labels={getDictionary(locale).payments} locale={locale} />

      {showRental && <RentalPayments payments={rentalPayments} dict={getDictionary(locale)} locale={locale} currency={currency} />}

      <Card>
        <CardContent className="pt-6">
          <BookingTable bookings={bookings} dict={getDictionary(locale)} locale={locale} />
        </CardContent>
      </Card>

      <RetreatRoomsSection rooms={roomCards} occupants={Object.fromEntries(occupancy)} dict={getDictionary(locale)} />

      {/* Retreat Schedule: the Experience Planner for this retreat only (Geoff 2026-Dec-08) */}
      <PlannerView dict={getDictionary(locale)} locale={locale}
        retreat={{ id, name: retreatCardData.name, start_date: retreatCardData.start_date, end_date: retreatCardData.end_date, status: retreatCardData.status }} />

      {workshops.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold tracking-tight">Optional Workshops</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {workshops.map((w) => {
              const payout = w.payout as Record<string, unknown> | null;
              const price = w.price != null ? Number(w.price) : null;
              const wCurrency = (w.currency as string) ?? 'USD';
              return (
                <div key={w.id as string} className="rounded border bg-muted/20 p-4 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="font-medium">{w.name as string}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        Payee: {(payout?.full_name as string) ?? '— unassigned'}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-sm">
                        {price != null ? `${wCurrency === 'USD' ? '$' : ''}${price.toFixed(2)}` : '—'}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        {Number(w.sales_commission_pct ?? 0).toFixed(0)}% sales · {Number(w.anamaya_pct).toFixed(0)}% house · {Number(w.retreat_leader_pct).toFixed(0)}% leader
                      </div>
                    </div>
                  </div>
                  {w.description ? (
                    <div
                      className="text-xs text-muted-foreground prose prose-xs max-w-none [&_p]:my-1 [&_strong]:text-foreground [&_ul]:pl-4 [&_li]:list-disc"
                      dangerouslySetInnerHTML={{ __html: w.description as string }}
                    />
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
