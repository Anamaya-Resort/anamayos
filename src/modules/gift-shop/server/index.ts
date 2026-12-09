import 'server-only';
import { createServiceClient } from '@/lib/supabase/server';
import type { GiftItem, GiftShopData, Ownership } from '../types';

const SHOP_CATEGORY = 'retail';
const num = (v: unknown) => (v == null ? null : Number(v));

async function shopCategoryId(): Promise<string> {
  const { data } = await createServiceClient().from('product_categories').select('id').eq('slug', SHOP_CATEGORY).single();
  if (!data) throw new Error('gift shop category missing');
  return data.id as string;
}

/** Every gift shop item (active or not), its maker and its sales history. */
export async function getGiftShop(): Promise<GiftShopData> {
  const supabase = createServiceClient();
  const catId = await shopCategoryId();
  const [{ data: maps }, { data: makers }] = await Promise.all([
    supabase.from('product_category_map').select('product_id').eq('category_id', catId),
    supabase.from('suppliers').select('id, name, consignment_percent').contains('kinds', ['gift_shop']).order('name'),
  ]);
  const ids = (maps ?? []).map((m) => m.product_id as string);
  const [{ data: products }, { data: history }] = await Promise.all([
    ids.length
      ? supabase.from('products').select('id, name, sku, base_price, net_price, ownership, supplier_id, is_active').in('id', ids).order('name')
      : Promise.resolve({ data: [] as never[] }),
    ids.length
      ? supabase.from('desk_sales_history').select('product_id, quantity, gross').in('product_id', ids)
      : Promise.resolve({ data: [] as never[] }),
  ]);
  const sold = new Map<string, { q: number; g: number }>();
  for (const h of history ?? []) {
    const s = sold.get(h.product_id as string) ?? { q: 0, g: 0 };
    s.q += Number(h.quantity); s.g += Number(h.gross);
    sold.set(h.product_id as string, s);
  }
  const items: GiftItem[] = (products ?? []).map((p) => ({
    id: p.id, name: p.name, sku: p.sku, price: num(p.base_price), cost: num(p.net_price),
    ownership: p.ownership as Ownership | null, makerId: p.supplier_id, isActive: p.is_active,
    soldQty: sold.get(p.id)?.q ?? 0, soldGross: sold.get(p.id)?.g ?? 0,
  }));
  return {
    items,
    makers: (makers ?? []).map((m) => ({ id: m.id, name: m.name, consignmentPercent: num(m.consignment_percent) })),
  };
}

export interface GiftItemInput {
  id: string | null;
  name: string;
  sku: string | null;
  price: number | null;
  cost: number | null;
  ownership: Ownership | null;
  makerId: string | null;
  isActive: boolean;
}

const slugify = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

/** Creates or updates a gift shop item. Returns its id. */
export async function saveGiftItem(v: GiftItemInput): Promise<string> {
  const supabase = createServiceClient();
  const fields = {
    name: v.name, sku: v.sku, base_price: v.price, net_price: v.cost, ownership: v.ownership,
    supplier_id: v.makerId, is_active: v.isActive, updated_at: new Date().toISOString(),
  };
  if (v.id) {
    const { error } = await supabase.from('products').update(fields).eq('id', v.id).eq('product_type', 'item');
    if (error) throw new Error(error.code === '23505' ? 'duplicate_sku' : error.message);
    return v.id;
  }
  const slug = `shop-${slugify(v.sku || v.name)}-${crypto.randomUUID().slice(0, 4)}`;
  const { data, error } = await supabase.from('products').insert({ ...fields, product_type: 'item', slug, currency: 'USD' }).select('id').single();
  if (error || !data) throw new Error(error?.code === '23505' ? 'duplicate_sku' : error?.message ?? 'insert failed');
  const { error: mapErr } = await supabase.from('product_category_map').insert({ product_id: data.id, category_id: await shopCategoryId(), is_primary: true });
  if (mapErr) throw new Error(mapErr.message);
  return data.id as string;
}
