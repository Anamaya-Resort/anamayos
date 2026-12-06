-- A queen is ONE bed (Geoff, 2026-Dec-06). Shiva, Mantra and Prana hold two Queen Half beds each
-- (two codes so a couple or one person can book it): pair them as Queen Shared so every diagram
-- draws them as a single queen. Queen Half goes back to half a queen's width.
insert into bed_pairs (room_id, kind, bed_a, bed_b)
select a.room_id, 'queen_shared', a.id, b.id
from beds a join beds b on b.room_id = a.room_id
join rooms r on r.id = a.room_id
where a.bed_type = 'queen_half' and b.bed_type = 'queen_half'
  and (r.name, a.code, b.code) in (('Shiva Room','S1','S2'), ('Mantra Room','M1','M2'), ('Prana Cabina','P1','P2'))
on conflict do nothing;
update beds set width_m = 0.76 where bed_type = 'queen_half';

-- Shiva's diagram had the two halves placed side by side: replace them with one queen placement
-- centred where the two halves were (S1's placement stands for the queen; S2's is removed).
update room_layouts set layout_json = jsonb_set(layout_json, '{beds}', (
  select jsonb_agg(case when p->>'bedId' = 'b7ea6f1d-a0ef-4df0-b34e-54faa831ce17'
                        then jsonb_set(p, '{x}', to_jsonb(5.3248)) else p end)
  from jsonb_array_elements(layout_json->'beds') p
  where p->>'bedId' <> '256b5c83-766d-4ca4-a4dd-731b71796639'))
where room_id = '48b7e3d5-7ad8-4621-90cb-e120f2968621';
