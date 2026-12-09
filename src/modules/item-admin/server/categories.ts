import 'server-only';
import { createServiceClient } from '@/lib/supabase/server';
import { DESK_CONFIG, type DeskTile } from '@/modules/desk';

/** Top-level product categories of a Sales App tile, plus every category under them (parents first). */
export async function tileCategories(tile: DeskTile) {
  const tops: readonly string[] = tile === 'spa' ? ['spa'] : DESK_CONFIG.shopTiles[tile];
  const { data } = await createServiceClient().from('product_categories').select('id, slug, name, parent_id, sort_order').order('sort_order');
  const all = data ?? [];
  const topRows = tops.map((s) => all.find((c) => c.slug === s)).filter(Boolean) as typeof all;
  const out: typeof all = [];
  for (const top of topRows) {
    out.push(top);
    out.push(...all.filter((c) => c.parent_id === top.id).sort((a, b) => a.name.localeCompare(b.name)));
  }
  return { topIds: topRows.map((c) => c.id as string), categories: out.map((c) => ({ id: c.id as string, name: c.name as string })) };
}

export function toCommission(r: { percent_of_house: unknown; fixed_amount: unknown } | null | undefined) {
  if (!r) return null;
  return { percent: r.percent_of_house == null ? null : Number(r.percent_of_house), fixed: r.fixed_amount == null ? null : Number(r.fixed_amount) };
}
