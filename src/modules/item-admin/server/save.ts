import 'server-only';
import { createServiceClient } from '@/lib/supabase/server';
import { isExperienceSection } from '@/modules/experiences';
import { ensureCode, webToRow } from '@/modules/experiences/server';
import { ITEM_SECTIONS, type SectionSlug } from '../config';
import type { AdminItemInput, Commission } from '../types';
import { tileCategories } from './categories';

const sb = () => createServiceClient();
const slugify = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
const suffix = () => crypto.randomUUID().slice(0, 4);
const fail = (e: { code?: string; message: string } | null) => { if (e) throw new Error(e.code === '23505' ? 'duplicate_sku' : e.message); };

async function setRule(key: { product_id: string } | { category_id: string }, c: Commission | null) {
  const [col, val] = Object.entries(key)[0];
  fail((await sb().from('desk_commission_rules').delete().eq(col, val)).error);
  if (c && (c.percent != null || c.fixed != null)) {
    fail((await sb().from('desk_commission_rules').insert({ ...key, percent_of_house: c.fixed != null ? null : c.percent, fixed_amount: c.fixed })).error);
  }
}

async function saveProduct(section: SectionSlug, v: AdminItemInput): Promise<string> {
  const cfg = ITEM_SECTIONS[section];
  const { topIds, categories } = await tileCategories(cfg.tile);
  const fields = {
    name: v.name, sku: v.sku, base_price: v.price, net_price: v.cost, supplier_id: cfg.supplierKind === false ? null : v.supplierId,
    ownership: cfg.ownership ? v.ownership : null, is_active: v.isActive, updated_at: new Date().toISOString(),
    ...(v.web ? { ...webToRow(v.web), duration_minutes: v.minutes } : {}),
  };
  let id = v.id;
  if (id) {
    fail((await sb().from('products').update(fields).eq('id', id).is('service_catalog_id', null)).error);
  } else {
    const { data, error } = await sb().from('products')
      .insert({ ...fields, product_type: 'item', slug: `${section}-${slugify(v.sku || v.name)}-${suffix()}`, currency: 'USD' }).select('id').single();
    fail(error);
    id = data!.id as string;
  }
  const cat = categories.some((c) => c.id === v.categoryId) ? v.categoryId! : topIds[0];
  fail((await sb().from('product_category_map').delete().eq('product_id', id).in('category_id', categories.map((c) => c.id))).error);
  fail((await sb().from('product_category_map').insert({ product_id: id, category_id: cat, is_primary: true })).error);
  return id;
}

async function saveSpa(v: AdminItemInput): Promise<string> {
  const svc = {
    name: v.name, price: v.price ?? 0, commission_amount: v.cost, duration_minutes: v.minutes ?? 60,
    category_id: v.categoryId, is_active: v.isActive, updated_at: new Date().toISOString(),
  };
  const mirror = {
    name: v.name, sku: v.sku, base_price: v.price, duration_minutes: v.minutes ?? 60, is_active: v.isActive, updated_at: svc.updated_at,
    ...(v.web ? webToRow(v.web) : {}),
  };
  if (v.id) {
    const { data: p } = await sb().from('products').select('service_catalog_id').eq('id', v.id).single();
    if (!p?.service_catalog_id) throw new Error('not_found');
    fail((await sb().from('service_catalog').update(svc).eq('id', p.service_catalog_id)).error);
    fail((await sb().from('products').update(mirror).eq('id', v.id)).error);
    return v.id;
  }
  const slug = `${slugify(v.name)}-${suffix()}`;
  const { data: s, error } = await sb().from('service_catalog').insert({ ...svc, domain: 'spa', slug }).select('id').single();
  fail(error);
  const { data: p, error: pErr } = await sb().from('products')
    .insert({ ...mirror, product_type: 'service', slug: `spa-${slug}`, currency: 'USD', service_catalog_id: s!.id }).select('id').single();
  fail(pErr);
  const { topIds } = await tileCategories('spa');
  if (topIds[0]) fail((await sb().from('product_category_map').insert({ product_id: p!.id, category_id: topIds[0], is_primary: true })).error);
  return p!.id as string;
}

/** Creates or updates one item (and its own receptionist commission). Returns the product id. */
export async function saveItem(section: SectionSlug, v: AdminItemInput): Promise<string> {
  const id = section === 'spa' ? await saveSpa(v) : await saveProduct(section, v);
  if (ITEM_SECTIONS[section].commission) await setRule({ product_id: id }, v.commission);
  if (isExperienceSection(section)) await ensureCode(id, section);
  return id;
}

/** The receptionist commission for every item in the section that has none of its own. */
export async function saveSectionCommission(section: SectionSlug, c: Commission | null): Promise<void> {
  if (!ITEM_SECTIONS[section].commission) throw new Error('invalid');
  const { topIds } = await tileCategories(ITEM_SECTIONS[section].tile);
  for (const id of topIds) await setRule({ category_id: id }, c);
}
