-- Sharing pairs (Geoff, 2026-Dec-06): two beds in a room that can be booked together as one
-- bed by a couple or two friends.
--   split_king   = two single beds pushed together (the layout diagram can join them)
--   queen_shared = two Queen Half beds = one real queen that can't be split
-- When either bed of a pair is booked as shared, both become occupied (booking logic).
-- Linked by bed id, so renaming a bed's code keeps the pair; deleting a bed removes its pair.
create table if not exists bed_pairs (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references rooms(id) on delete cascade,
  kind text not null check (kind in ('split_king', 'queen_shared')),
  bed_a uuid not null references beds(id) on delete cascade,
  bed_b uuid not null references beds(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (bed_a <> bed_b)
);
-- A bed belongs to at most one pair
create unique index if not exists bed_pairs_bed_a_unique on bed_pairs (bed_a);
create unique index if not exists bed_pairs_bed_b_unique on bed_pairs (bed_b);
create index if not exists bed_pairs_room_idx on bed_pairs (room_id);
alter table bed_pairs enable row level security;
