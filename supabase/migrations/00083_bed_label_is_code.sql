-- Bed name and bed code are one thing (Geoff, 2026-Dec-03): the name IS the code,
-- written the team sheet's way ("C1", "G4 (loft # 1)"). The list's single "Bed Code"
-- column edits both, so they stay equal. Beds without a sheet code keep their name.
update beds b set label = b.code
from rooms r where r.id = b.room_id and b.code is not null and b.code <> b.label;
update beds b set label = 'G4 (loft # 1)', code = 'G4 (loft # 1)'
from rooms r where r.id = b.room_id and r.name = 'Gaia Cabina' and b.code = 'G4';
update beds b set label = 'G5 (loft # 2)', code = 'G5 (loft # 2)'
from rooms r where r.id = b.room_id and r.name = 'Gaia Cabina' and b.code = 'G5';
update beds set code = label where code is null;

-- Bed order within each room: coded (Used) beds by code, Extra beds after.
with o as (select id, row_number() over (partition by room_id order by is_extra, label) n from beds)
update beds set sort_order = o.n from o where beds.id = o.id;
