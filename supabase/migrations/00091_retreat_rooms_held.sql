-- Rooms Group (Geoff, 2026-Dec-07): which rooms a retreat holds. resort_half (upper/lower/whole)
-- already covers the halves; rooms_held lists particular rooms when it's not a whole half
-- (e.g. three named rooms). Empty = use resort_half (or the class default).
alter table retreats add column if not exists rooms_held uuid[] not null default '{}';
