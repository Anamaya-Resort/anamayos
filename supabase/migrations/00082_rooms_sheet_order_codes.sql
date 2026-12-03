-- Starter room order + bed codes from the team sheet (Geoff, 2026-Dec-03), for Geoff to adjust.
-- The sheet reuses some codes across rooms (T2 = Temple and Garuda, A1/A2 = Ananda and Anahata),
-- so a code only has to be unique within its room.
drop index if exists beds_code_unique;
create unique index if not exists beds_room_code_unique on beds (room_id, code) where code is not null;

-- The sheet's occupancy type code (T = Triple, DO = Double Occupancy, SD = Single Deluxe; SB and D not yet defined).
alter table rooms add column if not exists sheet_type text;

update rooms set sort_order = v.ord, sheet_type = v.typ from (values
  ('Temple',1,'SB'),('Ganesh Room',2,'SD'),('Mantra Room',3,'SD'),('Prana Cabina',4,'SD'),('Shiva Room',5,'SD'),
  ('Ananda Cabina',6,'D'),('Bali Cabina',7,'D'),('Dharma Room',8,'D'),('Garuda Tower',9,'D'),('Jungle Cabina',10,'D'),
  ('Lotus Cabina',11,'D'),('Anahata Room',12,'T'),('Hanuman Room',13,'T'),('Casita',14,'DO'),('Gaia Cabina',15,'DO')
) as v(name, ord, typ) where rooms.name = v.name;

-- One sheet line per bed, in each room's existing bed order. Beds beyond the sheet's lines
-- keep no code and are marked Extra (kept, not deleted, because the room diagrams use them).
update beds set code = null;
with codes(room, codes) as (values
  ('Temple', array['T2']), ('Ganesh Room', array['Gn1']), ('Mantra Room', array['R1']), ('Prana Cabina', array['P1']),
  ('Shiva Room', array['1']), ('Ananda Cabina', array['A1','A2']), ('Bali Cabina', array['B1','B2']),
  ('Dharma Room', array['D1','D2']), ('Garuda Tower', array['T1','T2']), ('Jungle Cabina', array['J1','J2']),
  ('Lotus Cabina', array['L1','L2']), ('Anahata Room', array['A1','A2','A3']), ('Hanuman Room', array['H1','H2','H3']),
  ('Casita', array['C1','C2','C3','C4','C5']), ('Gaia Cabina', array['G1','G2','G3','G4','G5'])),
 ranked as (select b.id, c.codes, row_number() over (partition by b.room_id order by b.sort_order, b.label) n
            from beds b join rooms r on r.id = b.room_id join codes c on c.room = r.name)
update beds set code = ranked.codes[ranked.n], is_extra = (ranked.n > cardinality(ranked.codes))
from ranked where beds.id = ranked.id;

update beds set label = 'Loft #1' where code = 'G4' and room_id = (select id from rooms where name = 'Gaia Cabina');
update beds set label = 'Loft #2' where code = 'G5' and room_id = (select id from rooms where name = 'Gaia Cabina');
