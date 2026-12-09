import 'server-only';
import { createServiceClient } from '@/lib/supabase/server';

const round2 = (n: number) => Math.round(n * 100) / 100;

interface Rule { percent_of_house: number | null; fixed_amount: number | null }

/**
 * Receptionist commission rule for a product: its own rule, else the
 * nearest rule on its categories (walking up to parent categories).
 */
async function ruleFor(productId: string): Promise<Rule | null> {
  const supabase = createServiceClient();
  const [{ data: rules }, { data: maps }, { data: cats }] = await Promise.all([
    supabase.from('desk_commission_rules').select('product_id, category_id, percent_of_house, fixed_amount').eq('is_active', true),
    supabase.from('product_category_map').select('category_id').eq('product_id', productId),
    supabase.from('product_categories').select('id, parent_id'),
  ]);
  if (!rules?.length) return null;
  const own = rules.find((r) => r.product_id === productId);
  if (own) return own;
  const parent = new Map((cats ?? []).map((c) => [c.id as string, c.parent_id as string | null]));
  for (const m of maps ?? []) {
    for (let id: string | null = m.category_id; id; id = parent.get(id) ?? null) {
      const hit = rules.find((r) => r.category_id === id);
      if (hit) return hit;
    }
  }
  return null;
}

/**
 * Commission for the staff member who booked the line. houseShare is what
 * Anamaya keeps on the whole line (price minus practitioner payout or
 * supplier cost); null when the cost isn't known yet, so a % rule can't apply.
 */
export async function deskCommission(productId: string, quantity: number, houseShare: number | null): Promise<number | null> {
  const rule = await ruleFor(productId);
  if (!rule) return null;
  if (rule.fixed_amount != null) return round2(Number(rule.fixed_amount) * quantity);
  if (houseShare == null) return null;
  return round2(Math.max(0, houseShare) * Number(rule.percent_of_house) / 100);
}
