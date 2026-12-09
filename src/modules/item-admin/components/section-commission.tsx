'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { SectionSlug } from '../config';
import type { Commission } from '../types';
import { CommissionField } from './commission-field';
import type { ItemLabels } from './labels';

/** The receptionist commission every item in the section gets unless it has its own. */
export function SectionCommission({ section, value, labels }: { section: SectionSlug; value: Commission | null; labels: ItemLabels }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Commission | null>(value);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const save = async () => {
    setBusy(true);
    setError(false);
    const res = await fetch('/api/items/commission', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ section, commission: draft }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) { setError(true); return; }
    setDirty(false);
    router.refresh();
  };

  return (
    <section className="space-y-3 rounded-lg border border-border bg-card p-4">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{labels.sectionCommission}</h2>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
        <div className="flex-1">
          <CommissionField value={value} onChange={(c) => { setDraft(c); setDirty(true); }} inheritLabel={labels.commissionNone} labels={labels} />
        </div>
        <Button className="h-11" disabled={!dirty || busy} onClick={save}>
          {busy && <Loader2 className="size-4 animate-spin" />}
          {dirty || busy ? labels.save : labels.saved}
        </Button>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{labels.errGeneric}</p>}
    </section>
  );
}
