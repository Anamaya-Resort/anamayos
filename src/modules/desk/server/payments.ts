import 'server-only';
import { createServiceClient } from '@/lib/supabase/server';
import type { DeskPayment, PaymentMethod } from '../types';

const MERCHANT = 'Desk';

/** Payments taken at the desk for this booking (walk-ins paying now). */
export async function listPayments(bookingId: string): Promise<DeskPayment[]> {
  const { data, error } = await createServiceClient()
    .from('transactions')
    .select('id, trans_date, credit_amount, fund_method')
    .eq('booking_id', bookingId)
    .eq('merchant_name', MERCHANT)
    .eq('status', 'complete')
    .order('trans_date', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => ({
    id: r.id, at: r.trans_date, amount: Number(r.credit_amount ?? 0), method: (r.fund_method ?? 'card') as PaymentMethod,
  }));
}

export async function takePayment(input: { bookingId: string; amount: number; method: PaymentMethod; receivedBy: string | null }): Promise<string> {
  const supabase = createServiceClient();
  const { data: booking } = await supabase.from('bookings').select('id, person_id, retreat_id, status').eq('id', input.bookingId).maybeSingle();
  if (!booking?.person_id || booking.status === 'cancelled') throw new Error('not_found');
  const amount = Math.round(input.amount * 100) / 100;
  const { data, error } = await supabase.from('transactions').insert({
    trans_date: new Date().toISOString(),
    class: input.method === 'card' ? 'card_payment' : 'non_cc_payment',
    category: input.method === 'card' ? 'payment' : 'cash_payment',
    status: 'complete',
    description: 'Reception desk payment',
    person_id: booking.person_id, booking_id: booking.id, retreat_id: booking.retreat_id,
    charge_amount: 0, credit_amount: amount, grand_total: amount, currency: 'USD',
    fund_method: input.method, merchant_name: MERCHANT, payment_kind: 'extras',
    received_by_person_id: input.receivedBy,
  }).select('id').single();
  if (error || !data) throw new Error(error?.message ?? 'insert failed');
  return data.id;
}
