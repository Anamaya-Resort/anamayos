'use client';

import { useState } from 'react';
import { ChevronDown, Trash2 } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import type { RoomData } from './types';
import type { TranslationKeys } from '@/i18n/en';

type Pair = NonNullable<RoomData['pairs']>[number];

/**
 * "Sharing" column (Geoff, 2026-Dec-06): which two beds a couple or two friends can book as one.
 * Shows "Split King" or "Queen Shared" with the two codes underneath (AH1+AH2).
 * In edit mode: type two codes ("AH1 AH2" or "AH1, AH2") and press Enter to add; trash removes; the
 * dropdown picks Split King or Queen Shared (Queen Shared makes both beds Queen Halves, drawn as one queen).
 */
export function BedPairsCell({ room, dict, editing, onAdd, onDelete, onSetKind }: {
  room: RoomData;
  dict: TranslationKeys;
  editing: boolean;
  onAdd: (codes: string) => Promise<string | null>;
  onDelete: (pairId: string) => void;
  onSetKind: (pairId: string, kind: Pair['kind']) => void;
}) {
  const t = dict.rooms;
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const pairs = room.pairs ?? [];
  const code = (bedId: string) => room.beds.find((b) => b.id === bedId)?.code ?? '?';
  const kindLabel = (p: Pair) => (p.kind === 'queen_shared' ? t.queenShared : t.splitKing);

  const add = async () => {
    if (!draft.trim()) return;
    const err = await onAdd(draft);
    if (err) setError(err);
    else { setDraft(''); setError(null); }
  };

  return (
    <div className="space-y-1.5">
      {pairs.map((p) => (
        <div key={p.id} className="flex items-start gap-2">
          <div className="leading-tight">
            {editing ? (
              <DropdownMenu>
                <DropdownMenuTrigger aria-label={t.switchPairKind}
                  className="inline-flex h-7 w-32 items-center justify-between rounded border bg-background px-2 text-xs">
                  {kindLabel(p)} <ChevronDown className="h-3 w-3 opacity-60" />
                </DropdownMenuTrigger>
                <DropdownMenuContent className="min-w-36">
                  <DropdownMenuRadioGroup value={p.kind} onValueChange={(v) => { if (v !== p.kind) onSetKind(p.id, v as Pair['kind']); }}>
                    <DropdownMenuRadioItem value="split_king">{t.splitKing}</DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="queen_shared">{t.queenShared}</DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : <div>{kindLabel(p)}</div>}
            <div className="font-mono text-xs text-muted-foreground">{code(p.bedA)}+{code(p.bedB)}</div>
          </div>
          {editing && (
            <button type="button" onClick={() => onDelete(p.id)} aria-label={t.removePair} className="mt-0.5 text-muted-foreground hover:text-destructive">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ))}
      {editing && (
        <div>
          <Input
            value={draft}
            onChange={(e) => { setDraft(e.target.value); setError(null); }}
            onKeyDown={(e) => { if (e.key === 'Enter') void add(); }}
            onBlur={() => { void add(); }}
            className={`h-7 w-28 font-mono text-xs ${error ? 'border-destructive' : ''}`}
            aria-invalid={!!error}
            aria-label={t.sharing}
          />
          {error && <div className="mt-0.5 max-w-40 text-xs text-destructive">{error}</div>}
        </div>
      )}
      {!editing && pairs.length === 0 && '—'}
    </div>
  );
}
