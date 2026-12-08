'use client';

import { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import type { TranslationKeys } from '@/i18n/en';
import type { LogEntry } from './types';

const PAGE = 100;
const field = 'flex items-center justify-between gap-2 rounded border border-border bg-background px-3 py-2 text-left text-sm hover:bg-muted min-w-56';
const ACTION_STYLE = { insert: 'bg-status-success text-status-success', update: 'bg-status-info text-status-info', delete: 'bg-status-destructive text-status-destructive' } as const;

/** "check_in" -> "Check in" */
const human = (k: string) => k.replace(/_id$/, '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

/** Which screen a change came from, in words. */
function sourceLabel(src: string | null, t: TranslationKeys['retreatLog']): string | null {
  if (!src) return null;
  const map: [string, string][] = [
    ['/api/leader', t.srcLeader], ['/dashboard/leader', t.srcLeader], ['/api/waiver', t.srcWaiver], ['/waiver', t.srcWaiver],
    ['/api/admin/import/retreat-guru', t.srcRetreatGuru], ['/api/admin/import/wetravel', t.srcWeTravel], ['/api/cron', t.srcAutomatic],
    ['/api/folio', t.srcFolio], ['/api/desk', t.srcDesk], ['/api/bookings', t.srcBookings], ['/dashboard/bookings', t.srcBookings],
  ];
  return map.find(([p]) => src.startsWith(p))?.[1] ?? src;
}

export function RetreatLog({ entries, dict }: { entries: LogEntry[]; dict: TranslationKeys }) {
  const t = dict.retreatLog;
  const [guest, setGuest] = useState('');
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const guests = useMemo(() => {
    const m = new Map<string, string>();
    for (const e of entries) if (e.guestId && e.guest) m.set(e.guestId, e.guest);
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [entries]);
  const list = guest ? entries.filter((e) => e.guestId === guest) : entries;
  const tables = t.tables as Record<string, string>;

  return (
    <div className="space-y-4">
      <DropdownMenu open={open} onOpenChange={setOpen}>
        <DropdownMenuTrigger className={field}>
          <span className="truncate">{guest ? guests.find(([id]) => id === guest)?.[1] : t.allGuests}</span>
          <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent className="max-h-80 min-w-64 overflow-y-auto">
          <DropdownMenuRadioGroup value={guest} onValueChange={(v) => { setOpen(false); setGuest(String(v)); setShown(PAGE); }}>
            <DropdownMenuRadioItem value="">{t.allGuests}</DropdownMenuRadioItem>
            {guests.map(([id, name]) => <DropdownMenuRadioItem key={id} value={id}>{name}</DropdownMenuRadioItem>)}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      {list.length === 0 ? (
        <Card><CardContent className="pt-6 text-sm text-muted-foreground">{t.empty}</CardContent></Card>
      ) : (
        <Card>
          <CardContent className="divide-y divide-border pt-2">
            {list.slice(0, shown).map((e) => {
              const src = sourceLabel(e.source, t);
              return (
                <div key={e.id} className="space-y-2 py-3 text-sm">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="tabular-nums text-muted-foreground">{e.at}</span>
                    <span className="font-medium">{e.actor ?? t.unknown}</span>
                    <Badge className={ACTION_STYLE[e.action]}>{t.actions[e.action]}</Badge>
                    <span>{tables[e.table] ?? human(e.table)}</span>
                    {e.guest && <span className="font-medium">{e.guest}</span>}
                    {e.bookingRef && <span className="font-mono text-xs text-primary">{e.bookingRef}</span>}
                    {e.movedOut && <Badge className="bg-status-warning text-status-warning">{t.movedOut}</Badge>}
                    {src && <span className="text-xs text-muted-foreground">{t.via} {src}</span>}
                  </div>
                  <div className="grid gap-x-4 gap-y-1 pl-1 text-xs sm:grid-cols-[minmax(8rem,auto)_1fr]">
                    {e.fields.map((f) => (
                      <div key={f.field} className="contents">
                        <span className="text-muted-foreground">{human(f.field)}</span>
                        <span className="break-words">
                          {e.action === 'update' ? (
                            <><span className="text-muted-foreground line-through">{f.before ?? t.blank}</span>{' → '}<span>{f.after ?? t.blank}</span></>
                          ) : (f.after ?? f.before)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
      {list.length > shown && <Button variant="outline" onClick={() => setShown(shown + PAGE)}>{t.showMore}</Button>}
    </div>
  );
}
