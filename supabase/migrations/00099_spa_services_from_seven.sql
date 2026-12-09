-- 00099: Spa menu = everything Seven Suite sells, at the OLD prices until
-- 2027-Jan-01 (Geoff, 2026-Dec-08).
--
-- * The 2026-Dec-05 rise (00069) is moved to 2027-01-01 and un-applied:
--   service_catalog goes back to the old price, which is exactly
--   2 x commission_amount (commission was set at 50% of the old price).
-- * Treatments Seven has that AnamayOS lacked are added, all active, at
--   Seven's price; practitioner commission = 50% of that price. Open-price
--   items (Special massage, Massage upgrade, Sound healing, Astrology) have
--   price 0 and is_open_price = true: the desk types the price.
-- * Each new service gets its mirror row in products (desk + website).

-- Old prices back, rise rescheduled -------------------------------------
update service_catalog s
   set price = s.commission_amount * 2, updated_at = now()
  from service_price_changes c
 where c.service_id = s.id and c.effective_date = '2026-12-05'
   and s.commission_amount is not null and s.price <> s.commission_amount * 2;

update products p
   set base_price = s.price, updated_at = now()
  from service_catalog s
 where p.service_catalog_id = s.id and p.base_price is distinct from s.price;

update service_price_changes
   set effective_date = '2027-01-01', applied_at = null,
       note = coalesce(note || ' ', '') || '(moved from 2026-12-05 to 2027-01-01 by 00099)'
 where effective_date = '2026-12-05';

-- New treatments ----------------------------------------------------------
with new_services(cat, slug, name, minutes, price, is_addon, is_open, sort_order) as (values
  ('massage',  'thai-90',                  'Thai Massage',                          90, 135, false, false, 30),
  ('massage',  'thai-105',                 'Thai Massage',                         105, 145, false, false, 31),
  ('massage',  'shiatsu-60',               'Shiatsu Massage',                       60,  80, false, false, 32),
  ('massage',  'shiatsu-75',               'Shiatsu Massage',                       75,  95, false, false, 33),
  ('massage',  'shiatsu-90',               'Shiatsu Massage',                       90, 115, false, false, 34),
  ('massage',  'lomi-lomi-60-4h-half',     'Lomi Lomi Massage (4 Hands, Half)',     60,  65, false, false, 35),
  ('massage',  'lomi-lomi-90-4h-half',     'Lomi Lomi Massage (4 Hands, Half)',     90, 100, false, false, 36),
  ('massage',  'cupping-60',               'Cupping Therapy',                       60,  90, false, false, 37),
  ('massage',  'myofascial-cupping-60',    'Myofascial Cupping',                    60, 100, false, false, 38),
  ('massage',  'special-massage',          'Special Massage',                       60,   0, false, true,  39),
  ('bodywork', 'cranio-sacral-75',         'Cranio Sacral Therapy',                 75,  95, false, false, 30),
  ('bodywork', 'cranio-sacral-90',         'Cranio Sacral Therapy',                 90, 110, false, false, 31),
  ('bodywork', 'physical-therapy-30',      'Physical Therapy',                      30,  70, false, false, 32),
  ('bodywork', 'physical-therapy-60',      'Physical Therapy',                      60, 140, false, false, 33),
  ('bodywork', 'sound-healing-journey',    'Sound Healing Frequency Journey',       60,   0, false, true,  34),
  ('bodywork', 'evolutionary-astrology',   'Evolutionary Astrology',                60,   0, false, true,  35),
  ('skin',     'detox-body-wrap-60',       'Detox Body Wrap',                       60,  80, false, false, 30),
  ('skin',     'manicure-60',              'Manicure',                              60,  40, false, false, 31),
  ('skin',     'pedicure-60',              'Pedicure',                              60,  40, false, false, 32),
  ('addons',   'addon-back-massage',       'Back Body Massage',                     15,  30, true,  false, 30),
  ('addons',   'massage-upgrade',          'Massage Upgrade',                        0,   0, true,  true,  31)
)
insert into service_catalog (domain, category_id, slug, name, duration_minutes, price, commission_amount, is_addon, is_open_price, sort_order, is_active)
select 'spa', c.id, n.slug, n.name, n.minutes, n.price, case when n.is_open then null else round(n.price * 0.5, 2) end,
       n.is_addon, n.is_open, n.sort_order, true
  from new_services n join spa_categories c on c.slug = n.cat
on conflict (slug) do nothing;

insert into products (product_type, slug, name, base_price, currency, duration_minutes, max_participants, requires_provider, is_addon, is_active, sort_order, service_catalog_id)
select 'service', s.slug,
       case when s.duration_minutes > 0 and s.name in ('Thai Massage', 'Shiatsu Massage', 'Lomi Lomi Massage (4 Hands, Half)', 'Cranio Sacral Therapy', 'Physical Therapy', 'Detox Body Wrap')
            then s.name || ' - ' || s.duration_minutes || 'm' else s.name end,
       s.price, 'USD', s.duration_minutes, 1, true, s.is_addon, true, s.sort_order, s.id
  from service_catalog s
 where s.domain = 'spa' and not exists (select 1 from products p where p.service_catalog_id = s.id)
on conflict (slug) do nothing;

insert into product_category_map (product_id, category_id, is_primary)
select p.id, pc.id, true
  from products p
  join service_catalog s on s.id = p.service_catalog_id
  join spa_categories sc on sc.id = s.category_id
  join product_categories pc on pc.slug = case sc.slug when 'massage' then 'spa-massage' when 'bodywork' then 'spa-bodywork'
                                                       when 'skin' then 'spa-skin' when 'specials' then 'spa-specials' else 'spa-addons' end
 where not exists (select 1 from product_category_map m where m.product_id = p.id);
