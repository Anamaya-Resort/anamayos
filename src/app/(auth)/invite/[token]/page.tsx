import Image from 'next/image';
import { getDictionary } from '@/i18n';
import { getSessionLocale } from '@/lib/session';
import type { Locale } from '@/config/app';
import { InviteClaim } from '@/modules/users';

export const metadata = { title: 'Invitation — AO Platform' };

/**
 * One-time invite link (made on the Users screen). The route is protected, so a
 * visitor who isn't signed in goes through the SSO portal first (where new people
 * sign up) and comes back here; then the invite is used up and the role applied.
 */
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const dict = getDictionary(((await getSessionLocale()) as Locale) ?? 'en');
  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-subtle p-4">
      <div className="w-full max-w-md space-y-8 text-center">
        <Image src="/AnamayaOS_full_logo_800px_black.webp" alt="AnamayaOS" width={300} height={60} className="mx-auto" priority />
        <InviteClaim token={token} dict={dict} />
      </div>
    </div>
  );
}
