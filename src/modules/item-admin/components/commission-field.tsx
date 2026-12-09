'use client';

import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Chip } from '@/components/shared/chip';
import type { Commission } from '../types';
import type { ItemLabels } from './labels';

type Mode = 'inherit' | 'percent' | 'fixed';

const modeOf = (c: Commission | null): Mode => (c?.fixed != null ? 'fixed' : c?.percent != null ? 'percent' : 'inherit');
const textOf = (c: Commission | null) => String(c?.fixed ?? c?.percent ?? '');

/**
 * Receptionist commission: % of what Anamaya keeps, a fixed amount, or the
 * "inherit" choice (an item uses its section's; a section has none).
 */
export function CommissionField({ value, onChange, inheritLabel, labels }: {
  value: Commission | null;
  onChange: (c: Commission | null) => void;
  inheritLabel: string;
  labels: ItemLabels;
}) {
  const [mode, setMode] = useState<Mode>(modeOf(value));
  const [text, setText] = useState(textOf(value));

  const emit = (m: Mode, t: string) => {
    const n = t.trim() === '' ? null : Number(t);
    onChange(m === 'inherit' || n == null || Number.isNaN(n) ? null : m === 'percent' ? { percent: Math.min(100, n), fixed: null } : { percent: null, fixed: n });
  };

  const choices: { key: Mode; label: string }[] = [
    { key: 'inherit', label: inheritLabel },
    { key: 'percent', label: labels.commissionPercent },
    { key: 'fixed', label: labels.commissionFixed },
  ];

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {choices.map((c) => (
          <Chip key={c.key} selected={mode === c.key} onClick={() => { setMode(c.key); emit(c.key, text); }}>{c.label}</Chip>
        ))}
      </div>
      {mode !== 'inherit' && (
        <div className="flex items-center gap-2">
          {mode === 'fixed' && <span className="text-muted-foreground">$</span>}
          <Input
            inputMode="decimal"
            value={text}
            onChange={(e) => { const t = e.target.value.replace(/[^\d.]/g, ''); setText(t); emit(mode, t); }}
            aria-label={mode === 'percent' ? labels.commissionPercent : labels.commissionFixed}
            className="h-11 w-28 text-base tabular-nums md:text-sm"
          />
          {mode === 'percent' && <span className="text-muted-foreground">%</span>}
        </div>
      )}
    </div>
  );
}

/** "50%" or "$5", for list rows. */
export const commissionText = (c: Commission | null) =>
  c?.fixed != null ? `$${c.fixed}` : c?.percent != null ? `${c.percent}%` : null;
