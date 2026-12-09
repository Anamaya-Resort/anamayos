import { notFound } from 'next/navigation';
import { EmptyState, PageHeader } from '@/components/shared';
import { getDictionary } from '@/i18n';
import { getSession, getSessionLocale } from '@/lib/session';
import { isSectionSlug, ItemAdminView, type SectionSlug } from '@/modules/item-admin';
import { getItemAdmin } from '@/modules/item-admin/server';
import { ACCESS_LEVELS } from '@/types';
import type { Locale } from '@/config/app';

export const dynamic = 'force-dynamic';

type Nav = ReturnType<typeof getDictionary>['nav'];
const TITLE: Record<SectionSlug, keyof Nav> = {
  restaurant: 'incRestaurant',
  giftshop: 'experienceGifts',
  transportation: 'incTransport',
  spa: 'incSpa',
  tours: 'incTours',
  activities: 'incActivities',
};

/** Incidentals admin for one Sales App section: items, prices, costs, commissions. */
export default async function IncidentalsSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!isSectionSlug(section)) notFound();
  const locale = (await getSessionLocale()) as Locale;
  const dict = getDictionary(locale);
  const session = await getSession();
  // Costs, supplier prices and commissions: staff only.
  const staff = (session?.accessLevel ?? 0) >= ACCESS_LEVELS.staff;

  return (
    <div className="space-y-6">
      <PageHeader title={dict.nav[TITLE[section]]} />
      {staff ? (
        <ItemAdminView data={await getItemAdmin(section)} labels={dict.experience.items} />
      ) : (
        <EmptyState title={dict.experience.comingSoon} description={dict.experience.comingSoonDesc} />
      )}
    </div>
  );
}

export async function generateMetadata({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const dict = getDictionary('en');
  return { title: `${isSectionSlug(section) ? dict.nav[TITLE[section]] : 'Incidentals'} — AO Platform` };
}
