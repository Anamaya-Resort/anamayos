import type { SupabaseClient } from '@supabase/supabase-js';
import type { RentalPayment } from './rental-payments';

/**
 * What a Private / Independent leader has paid Anamaya for a retreat (space fee,
 * meal plan, extras), from the payments_received view with each payer's name.
 * Shared by the staff retreat page and the leader portal.
 */
export async function fetchRentalPayments(supabase: SupabaseClient, retreatId: string): Promise<RentalPayment[]> {
  const { data: raw } = await supabase
    .from('payments_received')
    .select('id, trans_date, amount, currency, payment_kind, payment_stage, person_id, description')
    .eq('retreat_id', retreatId)
    .not('payment_kind', 'is', null)
    .order('trans_date');
  const ids = Array.from(new Set((raw ?? []).map((p) => p.person_id).filter(Boolean))) as string[];
  const { data: payers } = ids.length
    ? await supabase.from('persons').select('id, full_name').in('id', ids)
    : { data: [] as Array<{ id: string; full_name: string | null }> };
  const name = new Map((payers ?? []).map((p) => [p.id, p.full_name]));
  return (raw ?? []).map((p) => ({
    id: p.id, trans_date: p.trans_date, amount: Number(p.amount) || 0, currency: p.currency,
    payment_kind: p.payment_kind, payment_stage: p.payment_stage,
    payer: p.person_id ? name.get(p.person_id) ?? null : null, description: p.description,
  }));
}
