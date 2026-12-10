-- Single source for experience data (audit 2026-Dec-09, docs/experiences.md):
-- * Price options live in product_variants (what the Sales App sells), so the website
--   price_tiers copy added in 00102 is removed.
-- * Spa treatment text lives in service_catalog (spa page + Sales App); the product
--   mirrors are brought in line with it.
alter table products drop column if exists price_tiers;

update products p
   set description = s.description, updated_at = now()
  from service_catalog s
 where s.id = p.service_catalog_id and p.description is distinct from s.description;
