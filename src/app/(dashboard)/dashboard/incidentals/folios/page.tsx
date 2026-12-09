import { EmptyState, PageHeader } from '@/components/shared';
import { getDictionary } from '@/i18n';
import { getSession, getSessionLocale } from '@/lib/session';
import { FoliosView } from '@/modules/desk';
import { listFolios } from '@/modules/desk/server';
import { ACCESS_LEVELS } from '@/types';
import type { Locale } from '@/config/app';

export const metadata = { title: 'Folios — AO Platform' };
export const dynamic = 'force-dynamic';

export default async function FoliosPage() {
  const locale = (await getSessionLocale()) as Locale;
  const dict = getDictionary(locale);
  const session = await getSession();
  const staff = (session?.accessLevel ?? 0) >= ACCESS_LEVELS.staff;

  return (
    <div className="space-y-6">
      <PageHeader title={dict.nav.incFolios} />
      {staff ? (
        <FoliosView folios={await listFolios()} labels={dict.experience.desk} locale={locale} />
      ) : (
        <EmptyState title={dict.experience.comingSoon} description={dict.experience.comingSoonDesc} />
      )}
    </div>
  );
}
