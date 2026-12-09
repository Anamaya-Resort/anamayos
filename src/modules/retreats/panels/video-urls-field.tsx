'use client';

import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { TranslationKeys } from '@/i18n/en';

/** Video links for a retreat (Geoff, 2026-Dec-09): paste a link, press Enter or Add; X removes. */
export function VideoUrlsField({ urls, onChange, tm }: { urls: string[]; onChange: (urls: string[]) => void; tm: TranslationKeys['retreatMedia'] }) {
  const [draft, setDraft] = useState('');
  const [bad, setBad] = useState(false);
  const add = () => {
    const v = draft.trim();
    if (!v) return;
    let ok = false;
    try { ok = ['http:', 'https:'].includes(new URL(v).protocol); } catch { ok = false; }
    if (!ok) { setBad(true); return; }
    if (!urls.includes(v)) onChange([...urls, v]);
    setDraft(''); setBad(false);
  };
  return (
    <div className="space-y-2">
      <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{tm.videoUrls}</label>
      {urls.map((u) => (
        <div key={u} className="flex items-center gap-2 text-sm">
          <a href={u} target="_blank" rel="noopener" className="min-w-0 flex-1 truncate text-primary underline-offset-2 hover:underline">{u}</a>
          <button type="button" onClick={() => onChange(urls.filter((x) => x !== u))} aria-label={tm.removeVideo}
            className="rounded p-1 text-muted-foreground hover:text-destructive"><X className="h-3.5 w-3.5" /></button>
        </div>
      ))}
      <div className="flex max-w-xl items-center gap-2">
        <Input value={draft} onChange={(e) => { setDraft(e.target.value); setBad(false); }}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
          placeholder="https://" aria-invalid={bad} className={bad ? 'border-destructive' : ''} />
        <Button type="button" variant="outline" size="sm" onClick={add}><Plus className="h-4 w-4" />{tm.addVideo}</Button>
      </div>
      {bad && <p className="text-xs text-destructive">{tm.badVideo}</p>}
    </div>
  );
}
