'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

/**
 * Bed types staff can pick. Queen Half is left out on purpose (Geoff, 2026-Dec-08): it's one side of a
 * queen, never a bed of its own. Two halves only come from a Queen Shared pair (pairs route), which
 * draws them as one queen. Existing halves still show their name.
 */
export const BED_TYPES = ['single', 'single_long', 'double', 'queen', 'king', 'bali_sofa', 'bunk_bottom', 'bunk_top'] as const;

type SaveResult = 'ok' | 'taken' | 'failed';

/** Text box that saves when you leave it (or press Enter); reverts if the save fails. */
export function BedTextField({ value, onSave, mono, width, errorTaken, errorFailed }: {
  value: string;
  /** Tailwind width class; defaults by kind. */
  width?: string;
  onSave: (v: string) => Promise<SaveResult>;
  mono?: boolean;
  errorTaken: string;
  errorFailed: string;
}) {
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState<string | null>(null);
  const commit = async () => {
    const v = mono ? draft.trim().toUpperCase() : draft.trim();
    if (v === value) { setDraft(value); return; }
    const r = await onSave(v);
    if (r === 'ok') { setError(null); setDraft(v); }
    else { setError(r === 'taken' ? errorTaken : errorFailed); setDraft(value); }
  };
  return (
    <div>
      <Input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
        className={`h-7 text-xs ${mono ? 'font-mono' : ''} ${width ?? (mono ? 'w-20' : 'w-28')} ${error ? 'border-destructive' : ''}`}
        aria-invalid={!!error}
      />
      {error && <div className="text-xs text-destructive">{error}</div>}
    </div>
  );
}

/** Bed type picker using the shared dropdown. */
export function BedTypeField({ value, label, onSave }: {
  value: string;
  label: (t: string) => string;
  onSave: (v: string) => Promise<SaveResult>;
}) {
  const [current, setCurrent] = useState(value);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="inline-flex h-7 w-32 items-center justify-between rounded border bg-background px-2 text-xs">
        {label(current)} <ChevronDown className="h-3 w-3 opacity-60" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-36">
        <DropdownMenuRadioGroup
          value={current}
          onValueChange={async (v) => {
            const next = String(v);
            const prev = current;
            setCurrent(next);
            if ((await onSave(next)) !== 'ok') setCurrent(prev);
          }}>
          {BED_TYPES.map((t) => <DropdownMenuRadioItem key={t} value={t}>{label(t)}</DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Occupancy types a room can be (Geoff, 2026-Dec-03). */
export const OCC_TYPES = ['luxury_dorm', 'double', 'single_queen', 'single_king', 'double_queen', 'double_king', 'triple'] as const;

/** Display name of an occupancy type; unknown values show as saved. */
export function occTypeLabel(t: Record<string, unknown>, c: string): string {
  return (t[`occType_${c}`] as string | undefined) ?? c;
}

/** Occupancy type picker using the shared dropdown. */
export function OccTypeField({ value, label, placeholder, onSave }: {
  value: string;
  label: (c: string) => string;
  placeholder: string;
  onSave: (v: string) => Promise<'ok' | 'failed'>;
}) {
  const [current, setCurrent] = useState(value);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="inline-flex h-7 w-28 items-center justify-between rounded border bg-background px-2 text-xs">
        {current ? label(current) : <span className="text-muted-foreground">{placeholder}</span>} <ChevronDown className="h-3 w-3 opacity-60" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-40">
        <DropdownMenuRadioGroup
          value={current}
          onValueChange={async (v) => {
            const next = String(v);
            const prev = current;
            setCurrent(next);
            if ((await onSave(next)) !== 'ok') setCurrent(prev);
          }}>
          {OCC_TYPES.map((c) => <DropdownMenuRadioItem key={c} value={c}>{label(c)}</DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
