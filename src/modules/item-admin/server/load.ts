import 'server-only';
import { createServiceClient } from '@/lib/supabase/server';
import { isExperienceSection } from '@/modules/experiences';
import { ensureCode, rowToWeb, WEB_COLUMNS } from '@/modules/experiences/server';
import { ITEM_SECTIONS, type SectionSlug } from '../config';
import type { AdminItem, AdminOption, AdminVariant, ItemAdminData, Ownership } from '../types';
import { tileCategories, toCommission } from './categories';

const num = (v: unknown) => (v == null ? null : Number(v));
const sb = () => createServiceClient();

async function suppliersFor(kind: string | null | false): Promise<AdminOption[]> {
  if (kind === false) return [];
  let q = sb().from('suppliers').select('id, name').order('name');
  q = kind ? q.contains('kinds', [kind]) : q.not('kinds', 'cs', '{gift_shop}');
  const { data } = await q;
  return (data ?? []).map((s) => ({ id: s.id, name: s.name }));
}

async function sideData(ids: string[], topIds: string[]) {
  const [{ data: history }, { data: rules }, { data: sectionRule }] = await Promise.all([
    ids.length ? sb().from('desk_sales_history').select('product_id, quantity, gross').in('product_id', ids) : Promise.resolve({ data: [] as never[] }),
    ids.length ? sb().from('desk_commission_rules').select('product_id, percent_of_house, fixed_amount').in('product_id', ids).eq('is_active', true) : Promise.resolve({ data: [] as never[] }),
    topIds.length ? sb().from('desk_commission_rules').select('percent_of_house, fixed_amount').eq('category_id', topIds[0]).eq('is_active', true).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const sold = new Map<string, { q: number; g: number }>();
  for (const h of history ?? []) {
    const s = sold.get(h.product_id as string) ?? { q: 0, g: 0 };
    s.q += Number(h.quantity); s.g += Number(h.gross);
    sold.set(h.product_id as string, s);
  }
  const rule = new Map((rules ?? []).map((r) => [r.product_id as string, toCommission(r)]));
  return { sold, rule, sectionCommission: toCommission(sectionRule) };
}

async function loadProducts(section: SectionSlug): Promise<ItemAdminData> {
  const cfg = ITEM_SECTIONS[section];
  const { topIds, categories } = await tileCategories(cfg.tile);
  const { data: maps } = await sb().from('product_category_map').select('product_id, category_id').in('category_id', categories.map((c) => c.id));
  const catOf = new Map<string, string>();
  for (const m of maps ?? []) if (!catOf.has(m.product_id)) catOf.set(m.product_id, m.category_id);
  const ids = [...catOf.keys()];
  const [{ data: products }, side, suppliers, { data: variantRows }] = await Promise.all([
    ids.length
      ? sb().from('products').select(`id, name, sku, base_price, net_price, ownership, supplier_id, is_active, duration_minutes, ${WEB_COLUMNS}`).in('id', ids).is('service_catalog_id', null).order('name')
      : Promise.resolve({ data: [] as never[] }),
    sideData(ids, topIds),
    suppliersFor(cfg.supplierKind),
    ids.length ? sb().from('product_variants').select('id, product_id, name, price').in('product_id', ids).eq('is_active', true).order('sort_order') : Promise.resolve({ data: [] as never[] }),
  ]);
  const variants = new Map<string, AdminVariant[]>();
  for (const v of variantRows ?? []) {
    const l = variants.get(v.product_id as string) ?? [];
    l.push({ id: v.id as string, name: v.name as string, price: Number(v.price) });
    variants.set(v.product_id as string, l);
  }
  const items: AdminItem[] = (products ?? []).map((p) => ({
    id: p.id, serviceId: null, name: p.name, sku: p.sku, price: num(p.base_price), cost: num(p.net_price), minutes: p.duration_minutes ?? null,
    ownership: p.ownership as Ownership | null, supplierId: p.supplier_id, categoryId: catOf.get(p.id) ?? null, isActive: p.is_active,
    commission: side.rule.get(p.id) ?? null, soldQty: side.sold.get(p.id)?.q ?? 0, soldGross: side.sold.get(p.id)?.g ?? 0,
    web: section === 'giftshop' ? null : rowToWeb(p), variants: variants.get(p.id) ?? [],
  }));
  return { section, items, suppliers, categories, sectionCommission: side.sectionCommission };
}

/** Spa: the Sales App books from service_catalog; products mirror it for history and commission rules. */
async function loadSpa(): Promise<ItemAdminData> {
  const { topIds } = await tileCategories('spa');
  const [{ data: services, error }, { data: products }, { data: cats }] = await Promise.all([
    sb().from('service_catalog').select('id, name, description, price, commission_amount, duration_minutes, is_active, category_id').eq('domain', 'spa').order('name'),
    sb().from('products').select(`id, sku, service_catalog_id, ${WEB_COLUMNS}`).not('service_catalog_id', 'is', null),
    sb().from('spa_categories').select('id, name').order('sort_order'),
  ]);
  if (error) throw new Error(error.message);
  const mirror = new Map((products ?? []).map((p) => [p.service_catalog_id as string, { id: p.id as string, sku: p.sku as string | null, web: rowToWeb(p) }]));
  const rows = (services ?? []).map((s) => ({ s, p: mirror.get(s.id)! })).filter((r) => r.p);
  const side = await sideData(rows.map((r) => r.p.id), topIds);
  const items: AdminItem[] = rows.map(({ s, p }) => ({
    id: p.id, serviceId: s.id, name: s.name, sku: p.sku, price: num(s.price), cost: num(s.commission_amount), minutes: s.duration_minutes,
    ownership: null, supplierId: null, categoryId: s.category_id, isActive: s.is_active,
    commission: side.rule.get(p.id) ?? null, soldQty: side.sold.get(p.id)?.q ?? 0, soldGross: side.sold.get(p.id)?.g ?? 0,
    // Spa text lives on service_catalog (the spa page and Sales App read it there).
    web: { ...p.web, description: s.description ?? p.web.description }, variants: [],
  }));
  return { section: 'spa', items, suppliers: [], categories: (cats ?? []).map((c) => ({ id: c.id, name: c.name })), sectionCommission: side.sectionCommission };
}

/** Every item in a section (active or hidden), with its commission and sales history. */
export async function getItemAdmin(section: SectionSlug): Promise<ItemAdminData> {
  const data = section === 'spa' ? await loadSpa() : await loadProducts(section);
  // Items added elsewhere (imports, Products page) get their website code the first time they're listed here.
  if (isExperienceSection(section)) {
    for (const i of data.items) if (i.web && !i.web.code) i.web.code = await ensureCode(i.id, section);
  }
  return data;
}
