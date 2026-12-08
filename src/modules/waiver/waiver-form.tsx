'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { WAIVER } from '@/config/waiver';

/** The waiver text in English or Spanish, an "I agree" tick, and sign by typing your full name. */
export function WaiverForm({ token, guestName, retreat, signedAt, signedName }: { token: string; guestName: string; retreat: string; signedAt: string | null; signedName: string | null }) {
  const [lang, setLang] = useState<'en' | 'es'>('en');
  const [agree, setAgree] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(signedAt);
  const [failed, setFailed] = useState(false);
  const w = WAIVER[lang];

  async function sign() {
    setBusy(true);
    setFailed(false);
    const res = await fetch('/api/waiver', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, name, language: lang }) });
    const out = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok && out.signedAt) setDone(out.signedAt); else setFailed(true);
  }

  const langBtn = (l: 'en' | 'es', label: string) => (
    <button type="button" onClick={() => setLang(l)}
      className={`rounded px-3 py-1 text-sm ${lang === l ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}>
      {label}
    </button>
  );

  return (
    <div className="space-y-5 rounded-lg border border-border bg-card p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{w.title}</h1>
          {guestName && <div className="text-base font-medium">{guestName}</div>}
          {retreat && <div className="text-sm text-muted-foreground">{retreat}</div>}
        </div>
        <div className="flex gap-1 rounded border border-border p-0.5">{langBtn('en', 'English')}{langBtn('es', 'Español')}</div>
      </div>

      <p>{w.intro}</p>
      <ol className="list-decimal space-y-2 pl-5">
        {w.points.map((p) => <li key={p}>{p}</li>)}
      </ol>

      {done ? (
        <div className="flex items-start gap-2 rounded border border-border bg-muted p-4">
          <Check className="mt-0.5 size-5 shrink-0 text-status-success" />
          <div>
            <div className="font-medium">{w.signed}</div>
            <div className="text-sm text-muted-foreground">
              {w.signedOn} {new Intl.DateTimeFormat(lang, { dateStyle: 'long' }).format(new Date(done))}{signedName ? ` · ${signedName}` : name ? ` · ${name}` : ''}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4 border-t border-border pt-4">
          <button type="button" role="checkbox" aria-checked={agree} onClick={() => setAgree(!agree)} className="flex items-center gap-3 text-left">
            <span className={`flex size-5 shrink-0 items-center justify-center rounded border ${agree ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background'}`}>
              {agree && <Check className="size-3.5" />}
            </span>
            <span>{w.agree}</span>
          </button>
          <div className="space-y-1.5">
            <div className="text-sm text-muted-foreground">{w.nameLabel}</div>
            <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </div>
          {failed && <p className="text-sm text-status-destructive">{WAIVER.en.notFound}</p>}
          <Button disabled={busy || !agree || name.trim().length < 2} onClick={sign} className="w-full sm:w-auto">{w.sign}</Button>
        </div>
      )}
    </div>
  );
}
