-- Rooms get a "Regular" occupancy (how many we normally book) next to the
-- existing max_occupancy (the most it can hold, for emergencies or families).
-- Geoff, 2026-Dec-03: e.g. Garuda is normally booked for 2 but holds up to 4.
alter table rooms add column if not exists regular_occupancy integer check (regular_occupancy >= 1);

-- Starting values = the guest lines per room in the team sheet "AR - RES 2027".
update rooms set regular_occupancy = v.reg from (values
  ('Temple', 1), ('Ganesh Room', 1), ('Mantra Room', 1), ('Prana Cabina', 1), ('Shiva Room', 1),
  ('Ananda Cabina', 2), ('Bali Cabina', 2), ('Dharma Room', 2), ('Garuda Tower', 2), ('Jungle Cabina', 2), ('Lotus Cabina', 2),
  ('Anahata Room', 3), ('Hanuman Room', 3), ('Casita', 5), ('Gaia Cabina', 5)
) as v(name, reg) where rooms.name = v.name and rooms.regular_occupancy is null;

-- Prana is booked with the lower half (every Independent block and the sheet's lower set).
update rooms set room_group = 'lower' where name = 'Prana Cabina';
