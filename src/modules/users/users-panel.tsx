'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown, Copy, Link2, Plus, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { formatDate } from '@/lib/format-date';
import type { TranslationKeys } from '@/i18n/en';
import type { Locale } from '@/config/app';

export interface RoleOption { slug: string; name: string; level: number }
export interface UserRow { id: string; full_name: string; email: string; roles: RoleOption[] }
export interface InviteRow { token: string; role: string; label: string | null; created_at: string; status: 'pending' | 'used' | 'expired' | 'revoked'; used_by: string | null }
interface Found { id: string; full_name: string | null; email: string; hasLogin: boolean }

const field = 'flex w-full items-center justify-between gap-2 rounded border border-border bg-background px-3 py-2 text-left text-sm hover:bg-muted';

/**
 * Users screen (Geoff, 2026-Dec-07). People sign up on their own and an admin
 * gives them a role here (e.g. Guest -> Retreat Leader), or an admin makes a
 * one-time invite link for one person, which gives the role on first sign-in.
 */
export function UsersPanel({ users, invites, roles, dict, locale }: { users: UserRow[]; invites: InviteRow[]; roles: RoleOption[]; dict: TranslationKeys; locale: Locale }) {
  const t = dict.users;
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState('retreat_leader');
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Found[]>([]);
  const [person, setPerson] = useState<Found | null>(null);
  const [label, setLabel] = useState('');
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function post(body: object): Promise<{ ok?: boolean; token?: string; error?: string }> {
    setBusy(true);
    setError(null);
    const res = await fetch('/api/admin/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const out = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) setError(out.error ?? t.failed);
    return out;
  }

  async function search(v: string) {
    setQ(v);
    if (v.trim().length < 2) { setFound([]); return; }
    const res = await fetch(`/api/admin/users?q=${encodeURIComponent(v.trim())}`);
    if (res.ok) setFound((await res.json()).people ?? []);
  }

  function startInvite() {
    setRole('retreat_leader'); setQ(''); setFound([]); setPerson(null); setLabel(''); setLink(null); setCopied(false); setError(null);
    setOpen(true);
  }

  async function makeInvite() {
    const out = await post({ action: 'createInvite', roleSlug: role, personId: person?.id ?? null, label: label.trim() || null });
    if (out.token) {
      setLink(`${window.location.origin}/invite/${out.token}`);
      router.refresh();
    }
  }

  async function copy() {
    if (!link) return;
    await navigator.clipboard.writeText(link);
    setCopied(true);
  }

  const roleName = (slug: string) => roles.find((r) => r.slug === slug)?.name ?? slug;
  const statusBadge = (s: InviteRow['status']) =>
    s === 'pending' ? <Badge variant="secondary">{t.status_pending}</Badge>
      : s === 'used' ? <Badge variant="outline">{t.status_used}</Badge>
        : <Badge variant="outline">{s === 'expired' ? t.status_expired : t.status_revoked}</Badge>;

  return (
    <div className="space-y-6">
      {error && <p className="text-sm text-status-destructive">{error}</p>}

      <Card>
        <CardContent className="space-y-4 py-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">{t.invites}</h2>
            <Button onClick={startInvite} className="gap-1.5"><Link2 className="size-4" /> {t.newInvite}</Button>
          </div>
          {invites.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t.noInvites}</p>
          ) : (
            <ul className="divide-y divide-border">
              {invites.map((i) => (
                <li key={i.token} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2 text-sm">
                  <span className="min-w-0 flex-1 truncate font-medium">{i.label ?? t.noLabel}</span>
                  <span className="w-40 shrink-0 text-muted-foreground">{i.role}</span>
                  <span className="w-28 shrink-0 text-muted-foreground">{formatDate(i.created_at, locale)}</span>
                  <span className="w-24 shrink-0">{statusBadge(i.status)}</span>
                  <span className="w-40 shrink-0 truncate text-muted-foreground">{i.used_by ?? ''}</span>
                  <span className="w-20 shrink-0 text-right">
                    {i.status === 'pending' && (
                      <button type="button" disabled={busy} className="text-sm text-primary hover:underline"
                        onClick={async () => { await post({ action: 'revokeInvite', token: i.token }); router.refresh(); }}>
                        {t.revoke}
                      </button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 py-5">
          <h2 className="text-lg font-semibold">{t.people}</h2>
          <ul className="divide-y divide-border">
            {users.map((u) => (
              <li key={u.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:gap-4">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{u.full_name || u.email}</div>
                  <div className="truncate text-sm text-muted-foreground">{u.email}</div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {u.roles.map((r) => (
                    <Badge key={r.slug} variant="secondary" className="gap-1">
                      {r.name}
                      {roles.some((o) => o.slug === r.slug) && (
                        <button type="button" disabled={busy} aria-label={`${t.remove} ${r.name}`} className="rounded hover:text-status-destructive"
                          onClick={async () => { await post({ action: 'removeRole', personId: u.id, roleSlug: r.slug }); router.refresh(); }}>
                          <X className="size-3" />
                        </button>
                      )}
                    </Badge>
                  ))}
                  <DropdownMenu>
                    <DropdownMenuTrigger disabled={busy} className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs hover:bg-muted">
                      <Plus className="size-3" /> {t.addRole}
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="max-h-80 min-w-56 overflow-y-auto">
                      <DropdownMenuRadioGroup value="" onValueChange={async (v) => { await post({ action: 'addRole', personId: u.id, roleSlug: String(v) }); router.refresh(); }}>
                        {roles.filter((r) => !u.roles.some((ur) => ur.slug === r.slug)).map((r) => (
                          <DropdownMenuRadioItem key={r.slug} value={r.slug}>{r.name}</DropdownMenuRadioItem>
                        ))}
                      </DropdownMenuRadioGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={(o) => !o && setOpen(false)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{t.newInvite}</DialogTitle></DialogHeader>
          {link ? (
            <div className="space-y-3">
              <p className="text-sm">{t.linkReady}</p>
              <div className="flex items-center gap-2">
                <Input readOnly value={link} className="font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
                <Button variant="outline" onClick={copy} className="shrink-0 gap-1.5"><Copy className="size-4" /> {copied ? t.copied : t.copy}</Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="text-sm text-muted-foreground">{t.role}</div>
                <DropdownMenu>
                  <DropdownMenuTrigger className={field}><span>{roleName(role)}</span><ChevronDown className="size-4 text-muted-foreground" /></DropdownMenuTrigger>
                  <DropdownMenuContent className="max-h-80 min-w-72 overflow-y-auto">
                    <DropdownMenuRadioGroup value={role} onValueChange={(v) => setRole(String(v))}>
                      {roles.map((r) => <DropdownMenuRadioItem key={r.slug} value={r.slug}>{r.name}</DropdownMenuRadioItem>)}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <div className="space-y-1.5">
                <div className="text-sm text-muted-foreground">{t.existingPerson}</div>
                {person ? (
                  <div className="flex items-center justify-between rounded border border-border px-3 py-2 text-sm">
                    <span className="truncate">{person.full_name ?? person.email} <span className="text-muted-foreground">{person.email}</span></span>
                    <button type="button" aria-label={t.remove} onClick={() => setPerson(null)}><X className="size-4" /></button>
                  </div>
                ) : (
                  <>
                    <Input value={q} onChange={(e) => search(e.target.value)} placeholder={t.searchPeople} />
                    {found.length > 0 && (
                      <ul className="max-h-48 divide-y divide-border overflow-y-auto rounded border border-border">
                        {found.map((p) => (
                          <li key={p.id}>
                            <button type="button" disabled={p.hasLogin} onClick={() => { setPerson(p); setLabel(p.full_name ?? ''); }}
                              className="flex w-full flex-col px-3 py-1.5 text-left text-sm hover:bg-muted disabled:opacity-50">
                              <span>{p.full_name ?? p.email}{p.hasLogin ? ` (${t.hasLogin})` : ''}</span>
                              <span className="text-xs text-muted-foreground">{p.email}</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
              </div>
              <div className="space-y-1.5">
                <div className="text-sm text-muted-foreground">{t.label}</div>
                <Input value={label} onChange={(e) => setLabel(e.target.value)} />
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>{link ? t.done : t.cancel}</Button>
            {!link && <Button disabled={busy} onClick={makeInvite}>{t.create}</Button>}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
