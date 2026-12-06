-- Bed Name and Bed Code are separate again (Geoff, 2026-Dec-06), taken from the names Geoff typed:
-- the code is the short letters+number token ("J3"), the name is the rest ("Jungle Loft").
-- e.g. "Jungle Loft J3" -> Jungle Loft / J3; "Temple2 - TE1" -> Temple2 / TE1; "Gaia G4 (loft # 1)" -> Gaia (loft # 1) / G4.
with p as (
  select id, (regexp_match(label, '(?:^|\s)([A-Za-z]{1,3}[0-9]+)(?=\s|$)'))[1] as code from beds
)
update beds b set
  code = upper(p.code),
  label = btrim(regexp_replace(regexp_replace(b.label, '(^|\s)' || p.code || '(?=\s|$)', ' '), '\s*-\s*$|\s{2,}', ' ', 'g'))
from p where p.id = b.id and p.code is not null;
update beds set label = btrim(regexp_replace(label, '\s+', ' ', 'g'));
update beds set label = btrim(regexp_replace(label, '\s*-$', ''));
