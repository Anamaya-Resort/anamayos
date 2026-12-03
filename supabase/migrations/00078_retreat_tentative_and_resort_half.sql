-- Retreat slots (Geoff, 2026-Dec-03).
-- 'tentative' = pencilled in, not yet confirmed (e.g. Julia Torggler Aerials, 2027-May-08).
alter type retreat_status add value if not exists 'tentative';

-- Which half of the resort a retreat uses, with that half's yoga deck:
-- upper (Temple, Garuda, Bali, Jungle, Lotus, Anahata, Casita),
-- lower (Ganesh, Mantra, Prana, Shiva, Ananda, Dharma, Hanuman, Gaia), or whole.
-- Null = the class default (Private whole, Independent lower, others upper).
alter table retreats add column if not exists resort_half text
  check (resort_half in ('upper', 'lower', 'whole'));
