-- Occupancy Type becomes a fixed list (Geoff, 2026-Dec-03). First guess from the sheet codes,
-- for Geoff to correct: SB -> Single King, SD -> Single Queen, D -> Double, T -> Triple, DO -> Luxury Dorm.
update rooms set sheet_type = case sheet_type
  when 'SB' then 'single_king' when 'SD' then 'single_queen' when 'D' then 'double'
  when 'T' then 'triple' when 'DO' then 'luxury_dorm' else sheet_type end;

-- Bed codes written exactly as the team sheet (room name + code), e.g. "Bali B1", "Garuda Tower T1".
-- The bed's name stays equal to its code. Extra beds that aren't on the sheet keep their names.
with s(room, n, code) as (values
  ('Temple',1,'Temple T2'),('Ganesh Room',1,'Ganesh Gn1'),('Mantra Room',1,'Mantra Room R1'),
  ('Prana Cabina',1,'Prana P1'),('Shiva Room',1,'Shiva Room 1'),
  ('Ananda Cabina',1,'Ananda A1'),('Ananda Cabina',2,'Ananda A2'),('Bali Cabina',1,'Bali B1'),('Bali Cabina',2,'Bali B2'),
  ('Dharma Room',1,'Dharma D1'),('Dharma Room',2,'Dharma D2'),('Garuda Tower',1,'Garuda Tower T1'),('Garuda Tower',2,'Garuda Tower T2'),
  ('Jungle Cabina',1,'Jungle J1'),('Jungle Cabina',2,'Jungle J2'),('Lotus Cabina',1,'Lotus L1'),('Lotus Cabina',2,'Lotus L2'),
  ('Anahata Room',1,'Anahata A1'),('Anahata Room',2,'Anahata A2'),('Anahata Room',3,'Anahata A3'),
  ('Hanuman Room',1,'Hanuman H1'),('Hanuman Room',2,'Hanuman H2'),('Hanuman Room',3,'Hanuman H3'),
  ('Casita',1,'Casita C1'),('Casita',2,'Casita C2'),('Casita',3,'Casita C3'),('Casita',4,'Casita C4'),('Casita',5,'Casita C5'),
  ('Gaia Cabina',1,'Gaia G1'),('Gaia Cabina',2,'Gaia G2'),('Gaia Cabina',3,'Gaia G3'),
  ('Gaia Cabina',4,'Gaia G4 (loft # 1)'),('Gaia Cabina',5,'Gaia G5 (loft # 2)')),
 b as (select b.id, r.name room, row_number() over (partition by b.room_id order by b.sort_order) n
       from beds b join rooms r on r.id = b.room_id where not b.is_extra)
update beds set code = s.code, label = s.code from b join s on s.room = b.room and s.n = b.n where beds.id = b.id;

-- Geoff had renamed three rooms while this ran (Anahata, Bali, Temple 2): same codes, by current name.
update beds b set code = v.new, label = v.new from rooms r, (values
 ('Anahata','A1','Anahata A1'),('Anahata','A2','Anahata A2'),('Bali','B1','Bali B1'),('Bali','B2','Bali B2'),('Temple 2','T2','Temple T2')
) v(room, old, new) where r.id = b.room_id and r.name = v.room and b.label = v.old;
