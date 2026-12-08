-- Rooms Allotment (Geoff, 2026-Dec-08): which rooms each retreat holds.
-- One row per (retreat, room). A room may only be held by one retreat at a time:
-- the API removes a room from any date-overlapping retreat when it is given to another.
-- Separate from retreat_room_blocks (the Retreat Guru import mirror); this is AnamayOS's own record.
create table if not exists retreat_room_allotments (
  retreat_id uuid not null references retreats(id) on delete cascade,
  room_id uuid not null references rooms(id) on delete cascade,
  created_at timestamptz not null default now(),
  created_by uuid references persons(id) on delete set null,
  primary key (retreat_id, room_id)
);
create index if not exists retreat_room_allotments_room_idx on retreat_room_allotments(room_id);
alter table retreat_room_allotments enable row level security;
-- Service-role only (all reads/writes go through /api/admin/retreats/[id]/allotment)
