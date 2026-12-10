-- Experiences on the website (Geoff, 2026-Dec-09): every Incidentals item can be shown
-- as a card on anamaya.com (or anywhere) by its short code, with every detail read live
-- from AnamayOS. See docs/experiences.md.

alter table products
  add column if not exists code text,
  add column if not exists media jsonb not null default '[]'::jsonb,
  add column if not exists media_mode text not null default 'image',
  add column if not exists price_tiers jsonb not null default '[]'::jsonb,
  add column if not exists web_label text,
  add column if not exists web_note text;

do $$ begin
  alter table products add constraint products_media_mode_check check (media_mode in ('image', 'slideshow', 'video'));
exception when duplicate_object then null; end $$;

create unique index if not exists products_code_key on products (upper(code)) where code is not null;

comment on column products.code is 'Short code for the website card, e.g. TO-03. Unique, case-insensitive.';
comment on column products.media is 'Ordered [{type:image|video|youtube, url}]. The first image is the featured photo (3:2), also mirrored to images.url.';
comment on column products.media_mode is 'What the card shows: image (featured photo), slideshow (all photos), video (first video or YouTube).';
comment on column products.price_tiers is 'Optional price options [{label, price, note?}], e.g. Group class $70 / Private $120.';
comment on column products.web_label is 'Small tag on the card photo, e.g. On the Water.';
comment on column products.web_note is 'Short note beside the price, e.g. Full day.';

-- Existing single photos become the first media item.
update products
   set media = jsonb_build_array(jsonb_build_object('type', 'image', 'url', images->>'url'))
 where jsonb_typeof(images) = 'object' and images->>'url' is not null and media = '[]'::jsonb;
