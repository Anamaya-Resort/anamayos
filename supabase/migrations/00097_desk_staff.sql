-- Desk staff: the people who ring up spa, tour, transport and activity sales
-- at reception, replicated from Seven Suite's "Camareros" so they keep their
-- staff code. Rows are added by hand (no names in this public repo).
--
-- pin_hash starts empty: each person sets their own PIN the first time they
-- use the AnamayOS desk (they can reuse their Seven PIN). PINs are never
-- copied out of Seven and only a hash is ever stored.
--
-- person_id links to persons once the person has an AnamayOS profile;
-- persons requires an email, which most desk staff don't have in Seven.

CREATE TABLE IF NOT EXISTS desk_staff (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name TEXT NOT NULL,
  staff_code TEXT UNIQUE,
  is_cashier BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  person_id UUID REFERENCES persons(id) ON DELETE SET NULL,
  pin_hash TEXT,
  pin_set_at TIMESTAMPTZ,
  source TEXT NOT NULL DEFAULT 'manual',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Server-only: read and written through the service client, never the browser.
ALTER TABLE desk_staff ENABLE ROW LEVEL SECURITY;
