import { redirect } from 'next/navigation';
import { getSession, getSessionLocale } from '@/lib/session';
import { createServiceClient } from '@/lib/supabase/server';
import { PageHeader } from '@/components/shared';
import { UsersPanel, type UserRow, type InviteRow, type RoleOption } from '@/modules/users';
import { getDictionary } from '@/i18n';
import type { Locale } from '@/config/app';

export const metadata = { title: 'Users — AO Platform' };

/** Users (admins): everyone who can sign in, their roles, and one-time invite links. */
export default async function UsersPage() {
  const session = await getSession();
  if (!session || session.accessLevel < 5) redirect('/dashboard');
  const locale = (await getSessionLocale()) as Locale;
  const dict = getDictionary(locale);
  const supabase = createServiceClient();

  const [{ data: people }, { data: roles }, { data: invites }] = await Promise.all([
    supabase.from('persons')
      .select('id, full_name, email, created_at, person_roles(status, roles(slug, name, access_level))')
      .not('auth_user_id', 'is', null)
      .order('full_name'),
    supabase.from('roles').select('slug, name, access_level').eq('is_active', true).order('access_level').order('sort_order'),
    supabase.from('user_invites')
      .select('token, role_slug, label, created_at, expires_at, used_at, revoked_at, person:person_id(full_name), user:used_by(full_name)')
      .order('created_at', { ascending: false }).limit(50),
  ]);

  type PR = { status: string; roles: { slug: string; name: string; access_level: number } | null };
  const users: UserRow[] = (people ?? []).map((p) => ({
    id: p.id as string,
    full_name: (p.full_name as string | null) ?? '',
    email: p.email as string,
    roles: ((p.person_roles as unknown as PR[]) ?? [])
      .filter((r) => r.status === 'active' && r.roles)
      .map((r) => ({ slug: r.roles!.slug, name: r.roles!.name, level: r.roles!.access_level }))
      .sort((a, b) => b.level - a.level),
  }));
  const roleOptions: RoleOption[] = (roles ?? [])
    .filter((r) => r.access_level <= session.accessLevel)
    .map((r) => ({ slug: r.slug, name: r.name, level: r.access_level }));
  const nowIso = new Date().toISOString();
  type Inv = { token: string; role_slug: string; label: string | null; created_at: string; expires_at: string; used_at: string | null; revoked_at: string | null; person: { full_name: string | null } | null; user: { full_name: string | null } | null };
  const inviteRows: InviteRow[] = ((invites ?? []) as unknown as Inv[]).map((i) => ({
    token: i.token,
    role: (roles ?? []).find((r) => r.slug === i.role_slug)?.name ?? i.role_slug,
    label: i.label ?? i.person?.full_name ?? null,
    created_at: i.created_at,
    status: i.revoked_at ? 'revoked' : i.used_at ? 'used' : i.expires_at < nowIso ? 'expired' : 'pending',
    used_by: i.user?.full_name ?? null,
  }));

  return (
    <div className="space-y-6">
      <PageHeader title={dict.users.title} />
      <UsersPanel users={users} invites={inviteRows} roles={roleOptions} dict={dict} locale={locale} />
    </div>
  );
}
