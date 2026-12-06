-- 1) The beds.bed_type column is an enum; add the two new types (Geoff, 2026-Dec-03).
--    Without these, saving Queen Half or Bali Sofa was refused and the dropdown snapped back.
alter type bed_type add value if not exists 'queen_half';
alter type bed_type add value if not exists 'bali_sofa';
