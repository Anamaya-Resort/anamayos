-- Retreat presentation (Geoff, 2026-Dec-13): each retreat gets the same photo / slideshow / video
-- builder as the Incidentals experience cards, from the shared presentation module
-- (src/modules/presentation, docs/presentation.md).

alter table retreats
  add column if not exists presentation jsonb not null default '{"mode":"image","slides":[]}'::jsonb;

comment on column retreats.presentation is
  'Presentation {mode: image|slideshow|video, slides: [{type: image|video|youtube, url}]}. The first image is the featured one.';
