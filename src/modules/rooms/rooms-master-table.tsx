import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { RoomData } from './types';
import type { TranslationKeys } from '@/i18n/en';

interface Props {
  rooms: RoomData[];
  dict: TranslationKeys;
}

const GROUP_ORDER: Record<string, number> = { upper: 0, lower: 1 };

/**
 * Master list of every room (Geoff, 2026-Dec-03): half of the resort,
 * name, regular and max occupancy, each bed's name / type / code on its
 * own line, then the room's tags.
 */
export function RoomsMasterTable({ rooms, dict }: Props) {
  const t = dict.rooms;
  const sorted = [...rooms].sort((a, b) =>
    (GROUP_ORDER[a.roomGroup] ?? 2) - (GROUP_ORDER[b.roomGroup] ?? 2) || a.name.localeCompare(b.name));
  const typeLabel = (bt: string) => (t[`bedType_${bt}` as keyof typeof t] as string | undefined) ?? bt;
  const groupLabel = (g: string) => (t[`group_${g}` as keyof typeof t] as string | undefined) ?? g;

  return (
    <Card>
      <CardContent className="pt-6">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left">
                <th rowSpan={2} className="pb-2 pr-4 pl-2 font-medium align-bottom">{t.listGroup}</th>
                <th rowSpan={2} className="pb-2 pr-4 font-medium align-bottom">{t.room}</th>
                <th colSpan={2} className="pr-4 font-medium text-center">{t.occupancy}</th>
                <th rowSpan={2} className="pb-2 pr-4 font-medium align-bottom">{t.bedNames}</th>
                <th rowSpan={2} className="pb-2 pr-4 font-medium align-bottom">{t.bedType}</th>
                <th rowSpan={2} className="pb-2 pr-4 font-medium align-bottom">{t.bedCodes}</th>
                <th rowSpan={2} className="pb-2 pr-2 font-medium align-bottom">{t.tags}</th>
              </tr>
              <tr className="border-b text-left">
                <th className="pb-2 pr-4 font-medium text-xs text-muted-foreground text-center">{t.regular}</th>
                <th className="pb-2 pr-4 font-medium text-xs text-muted-foreground text-center">{t.max}</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((r, i) => {
                const newGroup = i > 0 && sorted[i - 1].roomGroup !== r.roomGroup;
                return (
                  <tr key={r.id} className={`${newGroup ? 'border-t-4 border-double' : ''} border-b border-border last:border-b-0 align-top`}>
                    <td className="py-2 pr-4 pl-2 whitespace-nowrap text-muted-foreground">{groupLabel(r.roomGroup)}</td>
                    <td className="py-2 pr-4 whitespace-nowrap font-medium">{r.name}</td>
                    <td className="py-2 pr-4 text-center tabular-nums">{r.regularOccupancy}</td>
                    <td className="py-2 pr-4 text-center tabular-nums">{r.maxOccupancy}</td>
                    <td className="py-2 pr-4 whitespace-nowrap">{r.beds.length ? r.beds.map((b) => <div key={b.id}>{b.label}</div>) : '—'}</td>
                    <td className="py-2 pr-4 whitespace-nowrap">{r.beds.length ? r.beds.map((b) => <div key={b.id}>{typeLabel(b.bedType)}</div>) : '—'}</td>
                    <td className="py-2 pr-4 whitespace-nowrap font-mono text-xs leading-5">{r.beds.length ? r.beds.map((b) => <div key={b.id}>{b.code ?? '—'}</div>) : '—'}</td>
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
