'use client';

import { useState } from 'react';
import { EllipsisVertical, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { ToggleSwitch } from '@/components/shared';
import { BedTextField, BedTypeField } from './bed-field-editors';
import type { RoomData } from './types';
import type { TranslationKeys } from '@/i18n/en';

type SaveResult = 'ok' | 'taken' | 'failed';
export type RoomSave = (roomId: string, field: 'name' | 'regular_occupancy' | 'max_occupancy' | 'sheet_type', value: string) => Promise<'ok' | 'failed'>;
export type BedSave = (roomId: string, bedId: string, field: 'label' | 'bed_type' | 'code' | 'is_extra', value: string | boolean) => Promise<SaveResult>;
type Bed = RoomData['beds'][number];

interface Props {
  room: RoomData;
  dict: TranslationKeys;
  editing: boolean;
  canDrag: boolean;
  dragging: boolean;
  onDragStart: () => void;
  onDragOver: () => void;
  onDragEnd: () => void;
  saveBed: BedSave;
  saveRoom: RoomSave;
  onAddBed: () => void;
  onDeleteBed: (bed: Bed) => void;
}

/** One room in the master list. Drag only starts from the grab handle on the far left. */
export function RoomsMasterRow({ room: r, dict, editing, canDrag, dragging, onDragStart, onDragOver, onDragEnd, saveBed, saveRoom, onAddBed, onDeleteBed }: Props) {
  const t = dict.rooms;
  const [armed, setArmed] = useState(false);
  const typeLabel = (bt: string) => (t[`bedType_${bt}` as keyof typeof t] as string | undefined) ?? bt;
  const groupLabel = (g: string) => (t[`group_${g}` as keyof typeof t] as string | undefined) ?? g;
  const occLabel = (c: string) => t[`occType_${c}` as keyof typeof t] as string | undefined;
  const line = editing ? 'flex h-8 items-center' : '';
  const beds = (render: (b: Bed) => React.ReactNode) => (r.beds.length ? r.beds.map((b) => <div key={b.id} className={line}>{render(b)}</div>) : '—');

  return (
    <tr
      draggable={canDrag && armed}
      onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; onDragStart(); }}
      onDragOver={(e) => { e.preventDefault(); onDragOver(); }}
      onDrop={(e) => e.preventDefault()}
      onDragEnd={() => { setArmed(false); onDragEnd(); }}
      className={`border-b border-border last:border-b-0 align-top ${dragging ? 'opacity-50 bg-muted' : ''}`}>
      {canDrag && (
        <td className="py-2 pl-1 align-top">
          <span
            onMouseDown={() => setArmed(true)}
            onMouseUp={() => setArmed(false)}
            className="inline-flex cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground"
            aria-label={t.dragToReorder}
            role="button">
            <EllipsisVertical className="h-4 w-4" />
          </span>
        </td>
      )}
      <td className="py-2 pr-4 pl-1 whitespace-nowrap text-muted-foreground">{groupLabel(r.roomGroup)}</td>
      <td className="py-2 pr-4 whitespace-nowrap font-medium">
        {editing ? <BedTextField value={r.name} width="w-36" errorTaken="" errorFailed={t.saveFailed} onSave={(v) => saveRoom(r.id, 'name', v)} /> : r.name}
      </td>
      <td className="py-2 pr-4 text-center tabular-nums">
        {editing ? <BedTextField value={String(r.regularOccupancy)} width="w-12 text-center" errorTaken="" errorFailed={t.saveFailed} onSave={(v) => saveRoom(r.id, 'regular_occupancy', v)} /> : r.regularOccupancy}
      </td>
      <td className="py-2 pr-4 text-center tabular-nums">
        {editing ? <BedTextField value={String(r.maxOccupancy)} width="w-12 text-center" errorTaken="" errorFailed={t.saveFailed} onSave={(v) => saveRoom(r.id, 'max_occupancy', v)} /> : r.maxOccupancy}
      </td>
      <td className="py-2 pr-4 whitespace-nowrap">
        {editing ? (
          <span className="inline-flex items-center gap-1.5">
            <BedTextField mono value={r.sheetType ?? ''} width="w-14" errorTaken="" errorFailed={t.saveFailed} onSave={(v) => saveRoom(r.id, 'sheet_type', v)} />
            {r.sheetType && occLabel(r.sheetType) && <span className="text-muted-foreground">{occLabel(r.sheetType)}</span>}
          </span>
        ) : r.sheetType ? (
          <>
            <span className="font-mono text-xs">{r.sheetType}</span>
            {occLabel(r.sheetType) && <span className="ml-1.5 text-muted-foreground">{occLabel(r.sheetType)}</span>}
          </>
        ) : '—'}
      </td>
      <td className="py-2 pr-4 whitespace-nowrap">
        {editing
          ? r.beds.map((b) => (
              <div key={b.id} className={line}>
                <BedTextField mono value={b.label} errorTaken={t.codeTaken} errorFailed={t.saveFailed} onSave={(v) => saveBed(r.id, b.id, 'code', v)} />
              </div>))
          : beds((b) => <span className="font-mono text-xs">{b.label}</span>)}
        {editing && (
          <button type="button" onClick={onAddBed} className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline">
            <Plus className="h-3 w-3" /> {t.addBed}
          </button>
        )}
      </td>
      <td className="py-2 pr-4 whitespace-nowrap">
        {editing
          ? beds((b) => <BedTypeField value={b.bedType} label={typeLabel} onSave={(v) => saveBed(r.id, b.id, 'bed_type', v)} />)
          : beds((b) => typeLabel(b.bedType))}
      </td>
      <td className="py-2 pr-4 whitespace-nowrap">
        {beds((b) => (editing ? (
          <span className="inline-flex items-center gap-3">
            <ExtraSwitch initial={b.isExtra} usedLabel={t.bedUsed} extraLabel={t.bedExtra} onSave={(v) => saveBed(r.id, b.id, 'is_extra', v)} />
            <button type="button" onClick={() => onDeleteBed(b)} aria-label={t.deleteBed} className="text-muted-foreground hover:text-destructive">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </span>
        ) : (
          <span className={b.isExtra ? 'text-status-warning' : ''}>{b.isExtra ? t.bedExtra : t.bedUsed}</span>
        )))}
      </td>
      <td className="py-2 pr-2">
        <div className="flex flex-wrap gap-1">
          {r.tags.map((tag) => <Badge key={tag} variant="outline" className="text-xs">{tag}</Badge>)}
        </div>
      </td>
    </tr>
  );
}

/** Used / Extra switch for one bed; flips back if the save fails. */
function ExtraSwitch({ initial, usedLabel, extraLabel, onSave }: {
  initial: boolean; usedLabel: string; extraLabel: string;
  onSave: (v: boolean) => Promise<SaveResult>;
}) {
  const [on, setOn] = useState(initial);
  return (
    <ToggleSwitch checked={on} offLabel={usedLabel} onLabel={extraLabel}
      onChange={async (next) => { setOn(next); if ((await onSave(next)) !== 'ok') setOn(!next); }} />
  );
}
