import { EmptyState, PageHeader } from '@/components/shared';
import { getDictionary } from '@/i18n';
import { getSession, getSessionLocale } from '@/lib/session';
import { GiftShopView } from '@/modules/gift-shop';
import { getGiftShop } from '@/modules/gift-shop/server';
import { ACCESS_LEVELS } from '@/types';
import type { Locale } from '@/config/app';

export const metadata = { title: 'Gifts — AO Platform' };
export const dynamic = 'force-dynamic';

export default async function ExperienceGiftsPage() {
  const locale = (await getSessionLocale()) as Locale;
  const dict = getDictionary(locale);
  const session = await getSession();
  // Costs and makers: staff only.
  const staff = (session?.accessLevel ?? 0) >= ACCESS_LEVELS.staff;

  return (
    <div className="space-y-6">
      <PageHeader title={dict.experience.giftsTitle} description={dict.experience.giftsSubtitle} />
      {staff ? (
        <GiftShopView data={await getGiftShop()} labels={dict.experience.shop} />
      ) : (
        <EmptyState title={dict.experience.comingSoon} description={dict.experience.comingSoonDesc} />
      )}
    </div>
  );
}
