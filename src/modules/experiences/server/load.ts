import 'server-only';
import { createServiceClient } from '@/lib/supabase/server';
import { DESK_CONFIG } from '@/modules/desk';
import { effectivePrices } from '@/modules/desk/server';
import { todayIn } from '@/modules/desk/time';
import { ITEM_SECTIONS } from '@/modules/item-admin';
// Direct file import: item-admin's server barrel imports this module (saving codes), so the barrel would be circular.
import { tileCategories } from '@/modules/item-admin/server/categories';
import { EXPERIENCE_SECTIONS, type ExperienceSection } from '../config';
import type { Experience, PriceOption } from '../types';
import { rowToWeb, WEB_COLUMNS } from './web-fields';

/** Which website section each product category belongs to. */
async function sectionOfCategory(): Promise<Map<string, ExperienceSection>> {
  const out = new Map<string, ExperienceSection>();
  const lists = await Promise.all(EXPERIENCE_SECTIONS.map((s) => tileCategories(ITEM_SECTIONS[s].tile)));
  lists.forEach((l, i) => l.categories.forEach((c) => out.set(c.id, EXPERIENCE_SECTIONS[i])));
  return out;
}

interface SpaRow { id: string; name: string; description: string | null; duration_minutes: number; price: number; commission_amount: number | null; is_open_price: boolean; is_active: boolean }

/**
 * Spa treatments come from service_catalog, the table the Sales App books and the spa
 * page reads (name, description, length, today's price incl. scheduled changes, open
 * price). Every length of the same treatment becomes a price option on its card.
 */
async function spaFacts(ids: string[]) {
  if (!ids.length) return { byId: new Map<string, SpaRow>(), lengths: new Map<string, PriceOption[]>() };
  const sb = createServiceClient();
  const { data: own } = await sb.from('service_catalog').select('name').in('id', ids);
  const names = [...new Set((own ?? []).map((r) => r.name as string))];
  const { data } = await sb.from('service_catalog')
    .select('id, name, description, duration_minutes, price, commission_amount, is_open_price, is_active')
    .eq('domain', 'spa').in('name', names);
  const rows = (data ?? []) as SpaRow[];
  const prices = await effectivePrices(rows.filter((r) => r.is_active), todayIn(DESK_CONFIG.timezone));
  const byId = new Map(rows.map((r) => [r.id, { ...r, price: prices.get(r.id)?.price ?? Number(r.price) }]));
  const lengths = new Map<string, PriceOption[]>();
  for (const r of [...byId.values()].filter((r) => r.is_active && !r.is_open_price).sort((a, b) => a.duration_minutes - b.duration_minutes)) {
    const list = lengths.get(r.name) ?? [];
    list.push({ label: `${r.duration_minutes} min`, price: r.price });
    lengths.set(r.name, list);
  }
  return { byId, lengths };
}

/**
 * Active experiences for the website, by code (in the order asked) or by section (A-Z).
 * Only public fields leave here: no costs, suppliers, commissions or internal notes.
 * Prices come from the same places the Sales App charges from: products.base_price,
 * active product_variants (price options), and service_catalog for spa.
 */
export async function loadExperiences(q: { codes?: string[]; section?: ExperienceSection }): Promise<Experience[]> {
  const sb = createServiceClient();
  let query = sb.from('products')
    .select(`id, name, base_price, price_on_request, duration_minutes, service_catalog_id, ${WEB_COLUMNS}`)
    .eq('is_active', true).not('code', 'is', null);
  const codes = q.codes?.map((c) => c.trim().toUpperCase()).filter(Boolean);
  if (codes?.length) query = query.in('code', codes);
  const [{ data: rows, error }, sectionOf] = await Promise.all([query, sectionOfCategory()]);
  if (error) throw new Error(error.message);
  const list = rows ?? [];
  if (!list.length) return [];

  const ids = list.map((r) => r.id as string);
  const [{ data: maps }, { data: variants }, spa] = await Promise.all([
    sb.from('product_category_map').select('product_id, category_id').in('product_id', ids),
    sb.from('product_variants').select('product_id, name, price, sort_order').in('product_id', ids).eq('is_active', true).order('sort_order'),
    spaFacts(list.map((r) => r.service_catalog_id).filter(Boolean) as string[]),
  ]);
  const sec = new Map<string, ExperienceSection>();
  for (const m of maps ?? []) { const s = sectionOf.get(m.category_id as string); if (s && !sec.has(m.product_id as string)) sec.set(m.product_id as string, s); }
  const options = new Map<string, PriceOption[]>();
  for (const v of variants ?? []) {
    const l = options.get(v.product_id as string) ?? [];
    l.push({ label: v.name as string, price: Number(v.price) });
    options.set(v.product_id as string, l);
  }

  const out: Experience[] = [];
  for (const r of list) {
    const section = sec.get(r.id as string);
    if (!section) continue;
    const { code, ...web } = rowToWeb(r);
    const base = { ...web, code: code!, section };
    const s = r.service_catalog_id ? spa.byId.get(r.service_catalog_id as string) : null;
    if (r.service_catalog_id) {
      if (!s?.is_active) continue;
      const lengths = spa.lengths.get(s.name) ?? [];
      out.push({
        ...base, name: s.name, description: s.description ?? web.description, minutes: s.duration_minutes,
        price: s.is_open_price ? null : s.price, priceOptions: !s.is_open_price && lengths.length > 1 ? lengths : [],
      });
      continue;
    }
    const opts = options.get(r.id as string) ?? [];
    out.push({
      ...base, name: r.name as string, minutes: (r.duration_minutes ?? null) as number | null,
      price: r.price_on_request || r.base_price == null ? null : Number(r.base_price), priceOptions: opts,
    });
  }
  if (q.section) return out.filter((e) => e.section === q.section).sort((a, b) => a.name.localeCompare(b.name));
  if (codes?.length) return codes.map((c) => out.find((e) => e.code.toUpperCase() === c)).filter(Boolean) as Experience[];
  return out.sort((a, b) => a.code.localeCompare(b.code));
}
