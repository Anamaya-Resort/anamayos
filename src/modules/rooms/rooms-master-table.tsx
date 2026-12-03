'use client';

import { Card, CardContent } from '@/components/ui/card';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/modules/auth';
import { ToggleSwitch } from '@/components/shared';
import { BedTextField, BedTypeField } from './bed-field-editors';
import type { RoomData } from './types';
import type { TranslationKeys } from '@/i18n/en';

interface Props {
  rooms: RoomData[];
  dict: TranslationKeys;
}

/**
 * Master list of every room (Geoff, 2026-Dec-03): half of the resort,
 * name, regular and max occupancy, each bed's name / type / code on its
 * own line, then the room's tags.
 */
export function RoomsMasterTable({ rooms, dict }: Props) {
  const t = dict.rooms;
  const { accessLevel } = useAuth();
  const canEdit = accessLevel >= 5;
  const [editing, setEditing] = useState(false);

  // Save one field of one bed; the answer tells the field whether to keep the new value.
  const saveBed = async (roomId: string, bedId: string, field: 'label' | 'bed_type' | 'code' | 'is_extra', value: string | boolean) => {
    try {
      const res = await fetch(`/api/admin/rooms/${roomId}/beds`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bedId, [field]: value }),
      });
      if (res.ok) return 'ok' as const;
      return res.status === 409 ? 'taken' as const : 'failed' as const;
    } catch {
      return 'failed' as const;
    }
  };
  // Rooms come in the saved room order (the team sheet's order).
  const sorted = rooms;
  const typeLabel = (bt: string) => (t[`bedType_${bt}` as keyof typeof t] as string | undefined) ?? bt;
  // Meaning of the sheet's occupancy codes, where known (T, DO, SD so far).
  const occLabel = (c: string) => t[`occType_${c}` as keyof typeof t] as string | undefined;
  const groupLabel = (g: string) => (t[`group_${g}` as keyof typeof t] as string | undefined) ?? g;

  return (
    <Card>
      <CardContent className="pt-6">
        {canEdit && (
          <div className="mb-3 flex justify-end">
            <Button variant={editing ? 'default' : 'outline'} size="sm" onClick={() => setEditing(!editing)}>
              {editing ? t.doneEditing : t.editBeds}
            </Button>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left">
                <th rowSpan={2} className="pb-2 pr-4 pl-2 font-medium align-bottom">{t.listGroup}</th>
                <th rowSpan={2} className="pb-2 pr-4 font-medium align-bottom">{t.room}</th>
                <th colSpan={2} className="pr-4 font-medium text-center">{t.occupancy}</th>
                <th rowSpan={2} className="pb-2 pr-4 font-medium align-bottom">{t.occType}</th>
                <th rowSpan={2} className="pb-2 pr-4 font-medium align-bottom">{t.bedNames}</th>
                <th rowSpan={2} className="pb-2 pr-4 font-medium align-bottom">{t.bedType}</th>
                <th rowSpan={2} className="pb-2 pr-4 font-medium align-bottom">{t.bedCodes}</th>
                <th rowSpan={2} className="pb-2 pr-4 font-medium align-bottom">{t.usedExtra}</th>
                <th rowSpan={2} className="pb-2 pr-2 font-medium align-bottom">{t.tags}</th>
              </tr>
              <tr className="border-b text-left">
                <th className="pb-2 pr-4 font-medium text-xs text-muted-foreground text-center">{t.regular}</th>
                <th className="pb-2 pr-4 font-medium text-xs text-muted-foreground text-center">{t.max}</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((r) => {
                return (
                  <tr key={r.id} className="border-b border-border last:border-b-0 align-top">
                    <td className="py-2 pr-4 pl-2 whitespace-nowrap text-muted-foreground">{groupLabel(r.roomGroup)}</td>
                    <td className="py-2 pr-4 whitespace-nowrap">
                      <span className="font-medium">{r.name}</span>
                    </td>
                    <td className="py-2 pr-4 text-center tabular-nums">{r.regularOccupancy}</td>
                    <td className="py-2 pr-4 text-center tabular-nums">{r.maxOccupancy}</td>
                    <td className="py-2 pr-4 whitespace-nowrap">
                      {r.sheetType ? (
                        <>
                          <span className="font-mono text-xs">{r.sheetType}</span>
                          {occLabel(r.sheetType) && <span className="ml-1.5 text-muted-foreground">{occLabel(r.sheetType)}</span>}
                        </>
                      ) : '—'}
                    </td>
                    {editing ? (
                      <>
                        <td className="py-2 pr-4 space-y-1">{r.beds.map((b) => (
                          <BedTextField key={b.id} value={b.label} errorTaken={t.codeTaken} errorFailed={t.saveFailed}
                            onSave={(v) => saveBed(r.id, b.id, 'label', v)} />))}</td>
                        <td className="py-2 pr-4 space-y-1">{r.beds.map((b) => (
                          <div key={b.id}><BedTypeField value={b.bedType} label={typeLabel} onSave={(v) => saveBed(r.id, b.id, 'bed_type', v)} /></div>))}</td>
                        <td className="py-2 pr-4 space-y-1">{r.beds.map((b) => (
                          <BedTextField key={b.id} mono value={b.code ?? ''} errorTaken={t.codeTaken} errorFailed={t.saveFailed}
                            onSave={(v) => saveBed(r.id, b.id, 'code', v)} />))}</td>
                      </>
                    ) : (
                      <>
                        <td className="py-2 pr-4 whitespace-nowrap">{r.beds.length ? r.beds.map((b) => <div key={b.id}>{b.label}</div>) : '—'}</td>
                        <td className="py-2 pr-4 whitespace-nowrap">{r.beds.length ? r.beds.map((b) => <div key={b.id}>{typeLabel(b.bedType)}</div>) : '—'}</td>
                        <td className="py-2 pr-4 whitespace-nowrap font-mono text-xs leading-5">{r.beds.length ? r.beds.map((b) => <div key={b.id}>{b.code ?? '—'}</div>) : '—'}</td>
                      </>
                    )}
                    <td className="py-2 pr-4 whitespace-nowrap">
                      {r.beds.length ? r.beds.map((b) => (
                        <div key={b.id} className={editing ? 'flex h-8 items-center' : ''}>
                          {editing
                            ? <ExtraSwitch initial={b.isExtra} usedLabel={t.bedUsed} extraLabel={t.bedExtra}
                                onSave={(v) => saveBed(r.id, b.id, 'is_extra', v)} />
                            : <span className={b.isExtra ? 'text-status-warning' : ''}>{b.isExtra ? t.bedExtra : t.bedUsed}</span>}
                        </div>
                      )) : '—'}
                    </td>
                    <td className="py-2 pr-2">
                      <div className="flex flex-wrap gap-1">
                        {r.tags.map((tag) => <Badge key={tag} variant="outline" className="text-xs">{tag}</Badge>)}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

/** Used / Extra switch for one bed; flips back if the save fails. */
function ExtraSwitch({ initial, usedLabel, extraLabel, onSave }: {
  initial: boolean; usedLabel: string; extraLabel: string;
  onSave: (v: boolean) => Promise<'ok' | 'taken' | 'failed'>;
}) {
  const [on, setOn] = useState(initial);
  return (
    <ToggleSwitch checked={on} offLabel={usedLabel} onLabel={extraLabel}
      onChange={async (next) => { setOn(next); if ((await onSave(next)) !== 'ok') setOn(!next); }} />
  );
}
