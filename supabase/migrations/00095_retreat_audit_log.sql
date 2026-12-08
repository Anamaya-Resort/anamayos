-- Retreat log: every insert, update and delete on a retreat and everything
-- hanging off it (bookings, guests, beds, folio items, payments, waivers,
-- leader money), with who did it, when, from which screen, and the exact
-- before/after values so a mistake can be traced and put back by hand.
--
-- Written by database triggers so no code path can skip it. The app passes
-- who is signed in as the x-ao-actor request header on its server database
-- client (src/lib/supabase/server.ts); it is only trusted on service-role
-- requests. Changes with no header are "System" (imports, cron) or
-- "Direct database change" (SQL run outside the app).

create table if not exists audit_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  table_name text not null,
  action text not null check (action in ('insert','update','delete')),
  row_id text,
  retreat_id uuid,
  prev_retreat_id uuid,
  booking_id uuid,
  person_id uuid,
  actor_id uuid,
  actor_name text,
  actor_kind text not null default 'user' check (actor_kind in ('user','system','database')),
  source text,
  changes jsonb,
  old_row jsonb,
  new_row jsonb,
  private boolean not null default false
);
create index if not exists audit_log_retreat_idx on audit_log (retreat_id, at desc);
create index if not exists audit_log_prev_retreat_idx on audit_log (prev_retreat_id) where prev_retreat_id is not null;
create index if not exists audit_log_booking_idx on audit_log (booking_id, at desc);
create index if not exists audit_log_person_idx on audit_log (person_id, at desc);
alter table audit_log enable row level security;  -- server-only, no policies

create or replace function audit_row() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  j_old jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  j_new jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  r jsonb := coalesce(j_new, j_old);
  ch jsonb;
  ignore text[] := array['updated_at','created_at','availability_checked_at','lodging_availability','rg_has_capacity','available_spaces'];
  v_retreat uuid; v_prev uuid; v_booking uuid; v_person uuid;
  hdr jsonb; claims jsonb; v_actor uuid; v_kind text := 'user'; v_name text; v_source text;
  k text;
begin
  -- What changed (updates only); skip no-op and timestamp-only updates
  if tg_op = 'UPDATE' then
    ch := '{}'::jsonb;
    for k in select jsonb_object_keys(j_new) loop
      if not (k = any(ignore)) and (j_new -> k) is distinct from (j_old -> k) then
        ch := ch || jsonb_build_object(k, jsonb_build_array(j_old -> k, j_new -> k));
      end if;
    end loop;
    if ch = '{}'::jsonb then return null; end if;
  end if;

  -- Which retreat / booking / guest it belongs to
  v_booking := case when tg_table_name = 'bookings' then (r->>'id')::uuid else (r->>'booking_id')::uuid end;
  v_person := case when tg_table_name = 'persons' then (r->>'id')::uuid
                   when tg_table_name = 'guest_notes' then (r->>'guest_person_id')::uuid
                   else (r->>'person_id')::uuid end;
  v_retreat := case when tg_table_name = 'retreats' then (r->>'id')::uuid else (r->>'retreat_id')::uuid end;
  if tg_op = 'UPDATE' and tg_table_name <> 'retreats' and (j_old->>'retreat_id') is distinct from (j_new->>'retreat_id') then
    v_prev := (j_old->>'retreat_id')::uuid;
  end if;
  if v_retreat is null and v_booking is not null then
    select b.retreat_id, coalesce(v_person, b.person_id) into v_retreat, v_person from bookings b where b.id = v_booking;
    if v_retreat is null then  -- booking already deleted (cascade): use what the log knew
      select a.retreat_id into v_retreat from audit_log a
       where a.booking_id = v_booking and a.retreat_id is not null order by a.id desc limit 1;
    end if;
  end if;

  if tg_table_name = 'persons' then
    -- Only people who are (or were) guests on a retreat
    if not exists (select 1 from bookings b where b.person_id = v_person and b.retreat_id is not null) then return null; end if;
  elsif v_retreat is null and v_prev is null then
    return null;  -- not tied to any retreat
  end if;

  -- Who did it
  begin hdr := nullif(current_setting('request.headers', true), '')::jsonb; exception when others then hdr := null; end;
  begin claims := nullif(current_setting('request.jwt.claims', true), '')::jsonb; exception when others then claims := null; end;
  if hdr is null then
    v_kind := 'database'; v_name := 'Direct database change';
  else
    if claims->>'role' = 'service_role' then
      begin v_actor := nullif(hdr->>'x-ao-actor', '')::uuid; exception when others then v_actor := null; end;
      v_source := left(hdr->>'x-ao-source', 200);
    end if;
    if v_actor is null then
      v_kind := 'system'; v_name := 'System (automatic)';
    else
      select p.full_name into v_name from persons p where p.id = v_actor;
    end if;
  end if;

  insert into audit_log (table_name, action, row_id, retreat_id, prev_retreat_id, booking_id, person_id,
                         actor_id, actor_name, actor_kind, source, changes, old_row, new_row, private)
  values (tg_table_name, lower(tg_op), coalesce(r->>'id', r->>'booking_id', r->>'token'), v_retreat, v_prev, v_booking, v_person,
          v_actor, v_name, v_kind, v_source, ch, j_old, j_new,
          tg_table_name in ('leader_guest_payments','leader_guest_prices'));
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['retreats','bookings','booking_participants','booking_bed_assignments','booking_line_items',
    'booking_discounts','transfer_bookings','retreat_room_blocks','retreat_teachers','retreat_pricing_tiers',
    'transactions','waiver_signatures','leader_guest_payments','leader_guest_prices','guest_notes','persons'] loop
    execute format('drop trigger if exists audit_%1$s on %1$I', t);
    execute format('create trigger audit_%1$s after insert or update or delete on %1$I for each row execute function audit_row()', t);
  end loop;
end $$;
