import 'server-only';
import { createServiceClient } from '@/lib/supabase/server';
import { ITEM_SECTIONS } from '@/modules/item-admin';
// Direct file import: item-admin's server barrel imports this module (saving codes), so the barrel would be circular.
import { tileCategories } from '@/modules/item-admin/server/categories';
import { EXPERIENCE_SECTIONS, type ExperienceSection } from '../config';
import type { Experience } from '../types';
import { rowToWeb, WEB_COLUMNS } from './web-fields';

/** Which website section each product category belongs to. */
async function sectionOfCategory(): Promise<Map<string, ExperienceSection>> {
  const out = new Map<string, ExperienceSection>();
  const lists = await Promise.all(EXPERIENCE_SECTIONS.map((s) => tileCategories(ITEM_SECTIONS[s].tile)));
  lists.forEach((l, i) => l.categories.forEach((c) => out.set(c.id, EXPERIENCE_SECTIONS[i])));
  return out;
}

/**
 * Active experiences for the website, by code (in the order asked) or by section (A-Z).
 * Only public fields leave here: no costs, suppliers, commissions or internal notes.
 */
export async function loadExperiences(q: { codes?: string[]; section?: ExperienceSection }): Promise<Experience[]> {
  const sb = createServiceClient();
  let query = sb.from('products')
    .select(`id, name, base_price, duration_minutes, service_catalog_id, ${WEB_COLUMNS}`)
    .eq('is_active', true).not('code', 'is', null);
  const codes = q.codes?.map((c) => c.trim().toUpperCase()).filter(Boolean);
  if (codes?.length) query = query.in('code', codes);
  const [{ data: rows, error }, sectionOf] = await Promise.all([query, sectionOfCategory()]);
  if (error) throw new Error(error.message);
  const list = rows ?? [];
  if (!list.length) return [];

  const ids = list.map((r) => r.id as string);
  const svcIds = list.map((r) => r.service_catalog_id).filter(Boolean) as string[];
  const [{ data: maps }, { data: svcs }] = await Promise.all([
    sb.from('product_category_map').select('product_id, category_id').in('product_id', ids),
    svcIds.length ? sb.from('service_catalog').select('id, price, duration_minutes, is_active').in('id', svcIds) : Promise.resolve({ data: [] as never[] }),
  ]);
  const sec = new Map<string, ExperienceSection>();
  for (const m of maps ?? []) { const s = sectionOf.get(m.category_id as string); if (s && !sec.has(m.product_id as string)) sec.set(m.product_id as string, s); }
  const svc = new Map((svcs ?? []).map((s) => [s.id as string, s]));

  const out: Experience[] = [];
  for (const r of list) {
    const section = sec.get(r.id as string);
    if (!section) continue;
    const s = r.service_catalog_id ? svc.get(r.service_catalog_id as string) : null;
    if (s && !s.is_active) continue;
    const { code, ...web } = rowToWeb(r);
    const price = s ? Number(s.price) : r.base_price == null ? null : Number(r.base_price);
    out.push({ ...web, code: code!, section, name: r.name as string, price, minutes: (s?.duration_minutes ?? r.duration_minutes ?? null) as number | null });
  }
  if (q.section) return out.filter((e) => e.section === q.section).sort((a, b) => a.name.localeCompare(b.name));
  if (codes?.length) return codes.map((c) => out.find((e) => e.code.toUpperCase() === c)).filter(Boolean) as Experience[];
  return out.sort((a, b) => a.code.localeCompare(b.code));
}
