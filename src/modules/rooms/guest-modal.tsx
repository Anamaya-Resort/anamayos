'use client';

import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { GuestInfo } from './types';
import type { TranslationKeys } from '@/i18n/en';

/** Guest details from a room card / room diagram (Geoff, 2026-Dec-07). Above the room details panel. */
export function GuestModal({ guest, dict, onClose }: { guest: GuestInfo | null; dict: TranslationKeys; onClose: () => void }) {
  const t = dict.rooms;
  const fmt = (d: string | null) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '');
  const rows: Array<[string, string | null]> = guest ? [
    [t.guestRetreat, guest.retreatName || null],
    [t.guestDates, guest.startDate ? `${fmt(guest.startDate)} – ${fmt(guest.endDate)}` : null],
    [t.guestParty, guest.party.length ? guest.party.join(', ') : null],
    [t.guestAge, guest.age !== null ? String(guest.age) : null],
    [t.guestGender, guest.gender],
    [t.guestDietary, guest.dietary],
    [t.guestRoomRequest, guest.roomRequest],
  ] : [];
  return (
    <Dialog open={!!guest} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="z-[9700] sm:max-w-md">
        <DialogHeader><DialogTitle>{guest?.name}</DialogTitle></DialogHeader>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted-foreground">{k}</dt>
              <dd>{v ?? '—'}</dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );
}
