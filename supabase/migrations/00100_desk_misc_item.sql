-- 00100: "Misc item" for the Sales App folio: one placeholder product that
-- every free-typed charge points at (booking_line_items.product_id is NOT
-- NULL). The typed name goes in booking_line_items.notes, the description
-- in staff_notes. Not in any category, so it never shows on a desk tile.
insert into products (product_type, slug, name, base_price, currency, is_active, sort_order, internal_notes)
values ('item', 'desk-misc-item', 'Misc item', null, 'USD', true, 9999,
        'Placeholder for free-typed Sales App charges; real name is on the folio line (notes).')
on conflict (slug) do nothing;
