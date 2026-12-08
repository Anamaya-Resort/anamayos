'use client';

import { useEffect, useState } from 'react';
import { getSSOLoginUrl } from '@/config/sso';
import type { TranslationKeys } from '@/i18n/en';

/** Uses the invite, then signs straight back in so the new role applies. */
export function InviteClaim({ token, dict }: { token: string; dict: TranslationKeys }) {
  const t = dict.invite;
  const [state, setState] = useState<'working' | 'invalid' | 'used' | 'expired' | 'taken'>('working');

  useEffect(() => {
    let gone = false;
    (async () => {
      const res = await fetch('/api/invite', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) });
      const body = await res.json().catch(() => ({}));
      if (gone) return;
      if (res.ok && body.ok) {
        window.location.href = getSSOLoginUrl(`${window.location.origin}/auth/callback?next=${encodeURIComponent('/dashboard')}`);
      } else {
        setState((body.reason as typeof state) ?? 'invalid');
      }
    })();
    return () => { gone = true; };
  }, [token]);

  const msg = state === 'working' ? t.working : state === 'used' ? t.used : state === 'expired' ? t.expired : state === 'taken' ? t.taken : t.invalid;
  return (
    <div className="space-y-2 rounded-lg border border-border bg-card p-6">
      <h1 className="text-xl font-semibold">{t.title}</h1>
      <p className="text-muted-foreground">{msg}</p>
    </div>
  );
}
