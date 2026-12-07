import Link from 'next/link';
import { Settings } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { RetreatSummary } from './retreat-summary';
import type { RoomOcc } from './retreat-class';
import type { TranslationKeys } from '@/i18n/en';
import type { Locale } from '@/config/app';

interface RetreatHeaderProps {
  /** The retreat with retreat_teachers, persons (leader) and confirmed bookings(room_id) loaded */
  retreat: Record<string, unknown>;
  rooms: RoomOcc[];
  dict: TranslationKeys;
  locale: Locale;
  totalRevenue: number;
  totalDeposits: number;
  totalBalance: number;
  currency: string;
  /** Private / Independent: what the leader has paid for the space and the meal plan (WeTravel) */
  rental?: { spaceFee: number; mealPlan: number } | null;
}

function fmtCurrency(amount: number, currency: string): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
}

/**
 * Retreat page top panel (Geoff, 2026-Dec-07): the same summary as the retreats list
 * (picture, name, dates, Class, Teachers, Rooms Group, Booked, Avail), plus the money,
 * shown 3 points larger than before.
 */
export function RetreatHeader({ retreat, rooms, dict, locale, totalRevenue, totalDeposits, totalBalance, currency, rental }: RetreatHeaderProps) {
  const t = dict.retreats;
  return (
    <Card className="relative">
      {/* Second Edit button, top-right of this panel (Geoff, 2026-Dec-07); same look as the page's Edit */}
      <Link href={`/dashboard/retreats/${retreat.id as string}/edit`}
        className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
        <Settings className="h-3.5 w-3.5" /> {dict.common.edit}
      </Link>
      <CardContent className="space-y-4 py-5">
        <RetreatSummary r={retreat} rooms={rooms} dict={dict} locale={locale} />
        <div className="flex flex-wrap gap-x-8 gap-y-2 border-t border-border pt-4 text-lg">
          {/* A rental week with no guest money of its own shows only what the leader paid */}
          {!(rental && totalRevenue === 0 && totalDeposits === 0 && totalBalance === 0) && (<>
          <div>
            <span className="text-muted-foreground">{t.revenue}:</span>
            <span className="ml-1.5 font-semibold tabular-nums">{fmtCurrency(totalRevenue, currency)}</span>
          </div>
          <div>
            <span className="text-muted-foreground">{t.deposits}:</span>
            <span className="ml-1.5 font-semibold tabular-nums">{fmtCurrency(totalDeposits, currency)}</span>
          </div>
          <div>
            <span className="text-muted-foreground">{t.balanceDue}:</span>
            <span className={`ml-1.5 font-semibold tabular-nums ${totalBalance > 0 ? 'text-status-destructive' : ''}`}>{fmtCurrency(totalBalance, currency)}</span>
          </div>
          </>)}
          {rental && (
            <>
              <div>
                <span className="text-muted-foreground">{t.spaceFeePaid}:</span>
                <span className="ml-1.5 font-semibold tabular-nums">{fmtCurrency(rental.spaceFee, currency)}</span>
              </div>
              <div>
                <span className="text-muted-foreground">{t.mealPlanPaid}:</span>
                <span className="ml-1.5 font-semibold tabular-nums">{fmtCurrency(rental.mealPlan, currency)}</span>
              </div>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/** "At a Glance" panel under the top panel; fills the height beside the retreat card. Contents to come. */
export function RetreatAtAGlance({ dict, children }: { dict: TranslationKeys; children?: React.ReactNode }) {
  return (
    <Card className="flex-1">
      <CardContent className="py-5">
        <h2 className="text-lg font-semibold">{dict.retreats.atAGlance}</h2>
        {children}
      </CardContent>
    </Card>
  );
}
