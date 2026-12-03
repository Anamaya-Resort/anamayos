-- Rooms master list (Geoff, 2026-Dec-03).
-- Room tags shown on the Rooms page list: Ocean View, Jungle View, Bathtub, Bidet, Deck, AC, Fan.
alter table rooms add column if not exists tags text[] not null default '{}';
-- A short unique code per bed (two letters for the room + bed number), e.g. GA1 = Garuda bed 1.
alter table beds add column if not exists code text;
create unique index if not exists beds_code_unique on beds (code) where code is not null;

-- Every room has a deck, AC and a fan.
update rooms set tags = array['Deck','AC','Fan'] where tags = '{}';
-- Ocean view everywhere except Jungle (the only room without one, per its description).
-- Temple's view is not recorded anywhere, so it gets no view tag yet.
update rooms set tags = array['Ocean View'] || tags where name not in ('Jungle Cabina','Temple') and not ('Ocean View' = any(tags));
update rooms set tags = array['Jungle View'] || tags where name = 'Jungle Cabina' and not ('Jungle View' = any(tags));
update rooms set tags = tags || array['Bathtub'] where name in ('Bali Cabina','Ananda Cabina') and not ('Bathtub' = any(tags));
update rooms set tags = tags || array['Bidet'] where name = 'Anahata Room' and not ('Bidet' = any(tags));

-- Bed codes: room prefix + position in the room's bed order.
with p(name, prefix) as (values
  ('Temple','TE'),('Ganesh Room','GN'),('Mantra Room','MA'),('Prana Cabina','PR'),('Shiva Room','SH'),
  ('Ananda Cabina','AN'),('Bali Cabina','BA'),('Dharma Room','DH'),('Garuda Tower','GA'),('Jungle Cabina','JU'),
  ('Lotus Cabina','LO'),('Anahata Room','AH'),('Hanuman Room','HA'),('Casita','CA'),('Gaia Cabina','GI')),
 n as (select b.id, p.prefix || row_number() over (partition by b.room_id order by b.sort_order, b.label) code
       from beds b join rooms r on r.id = b.room_id join p on p.name = r.name)
update beds set code = n.code from n where beds.id = n.id and beds.code is null;
