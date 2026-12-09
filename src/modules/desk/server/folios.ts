import 'server-only';
import { createServiceClient } from '@/lib/supabase/server';
import type { FolioSummary } from '../types';
import { listDeskGuests } from './guests';

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Everyone staying now, A-Z, with each folio's total (incl. IVA and tips) and what's been paid at the desk. */
export async function listFolios(): Promise<FolioSummary[]> {
  const guests = (await listDeskGuests('')).sort((a, b) => a.name.localeCompare(b.name));
  const ids = guests.map((g) => g.bookingId);
  if (!ids.length) return [];
  const supabase = createServiceClient();
  const [{ data: lines }, { data: pays }] = await Promise.all([
    supabase.from('booking_line_items').select('booking_id, total_amount, tip_amount').in('booking_id', ids).neq('status', 'cancelled'),
    supabase.from('transactions').select('booking_id, credit_amount').in('booking_id', ids).eq('merchant_name', 'Desk').eq('status', 'complete'),
  ]);
  const total = new Map<string, number>();
  const count = new Map<string, number>();
  for (const l of lines ?? []) {
    total.set(l.booking_id, (total.get(l.booking_id) ?? 0) + Number(l.total_amount) + Number(l.tip_amount ?? 0));
    count.set(l.booking_id, (count.get(l.booking_id) ?? 0) + 1);
  }
  const paid = new Map<string, number>();
  for (const p of pays ?? []) paid.set(p.booking_id, (paid.get(p.booking_id) ?? 0) + Number(p.credit_amount ?? 0));
  return guests.map((g) => ({
    guest: g, charges: count.get(g.bookingId) ?? 0, total: round2(total.get(g.bookingId) ?? 0), paid: round2(paid.get(g.bookingId) ?? 0),
  }));
}
