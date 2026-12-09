'use client';

import { useState } from 'react';
import { useAuth } from '@/modules/auth';
import { cn } from '@/lib/utils';
import type { Locale } from '@/config/app';

const OPTIONS: { locale: Locale; label: string }[] = [
  { locale: 'en', label: 'English' },
  { locale: 'es', label: 'Español' },
];

/** Two-sided capsule to switch the app between English and Spanish. */
export function LanguageCapsule({ className }: { className?: string }) {
  const { locale, setLocale } = useAuth();
  const [busy, setBusy] = useState(false);
  return (
    <div role="group" className={cn('flex h-11 shrink-0 overflow-hidden rounded-full border border-border bg-card p-0.5', className)}>
      {OPTIONS.map((o) => (
        <button
          key={o.locale}
          type="button"
          aria-pressed={locale === o.locale}
          disabled={busy}
          onClick={async () => {
            if (locale === o.locale) return;
            setBusy(true);
            await setLocale(o.locale);
          }}
          className={cn(
            'rounded-full px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            locale === o.locale ? 'bg-brand-btn text-brand-btn-text' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
