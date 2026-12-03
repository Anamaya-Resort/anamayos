-- Used / Extra per bed (Geoff, 2026-Dec-03). Used = booked normally.
-- Extra = only turned on for emergencies, moving people around, or a family's kid bed.
alter table beds add column if not exists is_extra boolean not null default false;

-- First guess, for Geoff to correct: loft beds are extra, except Gaia's lofts
-- (the team sheet books them as G4/G5 every week).
update beds set is_extra = true
where label ilike '%loft%'
  and room_id in (select id from rooms where name in ('Garuda Tower','Ananda Cabina','Jungle Cabina'));
