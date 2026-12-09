-- Primary Image (3:2) and Hero Banner (4:1) framing (Geoff, 2026-Dec-09).
-- url = the framed (cropped) image the site uses; source_url = the original upload;
-- crop = how it was framed: {x, y} = centre of the view as a fraction of the original,
-- zoom >= 1 (1 = just covers the frame), ia = the original's width / height.
alter table retreat_media add column if not exists source_url text;
alter table retreat_media add column if not exists crop jsonb;

-- The framed cuts the site and API use (WebP): feature_image_url (3:2, existing column) and
-- banner_image_url (4:1). Retreats can list several video links.
alter table retreats add column if not exists banner_image_url text;
alter table retreats add column if not exists video_urls text[] not null default '{}';
update retreats set video_urls = array[video_url] where coalesce(video_url, '') <> '' and video_urls = '{}';
