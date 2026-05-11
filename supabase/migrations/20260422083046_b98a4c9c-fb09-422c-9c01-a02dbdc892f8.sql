-- Add Toshiba e-STUDIO 330AC specific color counter OIDs
-- Model 330AC uses entry-level A4 firmware tree with different counter paths
-- than enterprise eSTUDIO models (3015AC, 5015AC, etc.)

-- Add bounded discovery walk for 330AC counter subtree (small, ~50 OIDs, safe)
INSERT INTO public.oid_registry (oid, brand, model_pattern, field_name, value_type, command_type, category, description, priority, is_active)
VALUES
  -- 330AC alternative counter paths (subtree .3.21.1.1 has multiple variants per model)
  ('1.3.6.1.4.1.1129.2.3.50.1.3.21.1.1.1.1.1', 'toshiba', '*', 'counter_total_330ac', 'integer', 'Get', 'counter', 'Toshiba 330AC: Total counter alt path (.1.1)', 10, true),
  ('1.3.6.1.4.1.1129.2.3.50.1.3.21.1.1.2.1.1', 'toshiba', '*', 'counter_color_330ac_v1', 'integer', 'Get', 'counter', 'Toshiba 330AC: Color counter alt path (.2.1)', 10, true),
  ('1.3.6.1.4.1.1129.2.3.50.1.3.21.1.1.9.1.1', 'toshiba', '*', 'counter_color_330ac_v2', 'integer', 'Get', 'counter', 'Toshiba 330AC: Color counter alt path (.9.1)', 10, true),
  ('1.3.6.1.4.1.1129.2.3.50.1.3.21.1.1.10.1.1', 'toshiba', '*', 'counter_color_330ac_v3', 'integer', 'Get', 'counter', 'Toshiba 330AC: Color counter alt path (.10.1)', 10, true),
  ('1.3.6.1.4.1.1129.2.3.50.1.3.21.1.1.11.1.1', 'toshiba', '*', 'counter_color_330ac_v4', 'integer', 'Get', 'counter', 'Toshiba 330AC: Color counter alt path (.11.1)', 10, true),
  ('1.3.6.1.4.1.1129.2.3.50.1.3.21.1.1.12.1.1', 'toshiba', '*', 'counter_color_330ac_v5', 'integer', 'Get', 'counter', 'Toshiba 330AC: Color counter alt path (.12.1)', 10, true),
  -- Standard Printer-MIB color counter (works on most multifunction)
  ('1.3.6.1.2.1.43.10.2.1.4.1.2', 'toshiba', '*', 'prt_marker_life_color', 'integer', 'Get', 'counter', 'Toshiba 330AC: Standard prtMarkerLifeCount color (marker 2)', 5, true),
  -- Bounded discovery walk (limited to .3.21.1.1 = ~50 OIDs, NOT the full enterprise tree)
  ('1.3.6.1.4.1.1129.2.3.50.1.3.21.1.1', 'toshiba', '*', 'counter_subtree_discovery', 'string', 'Walk', 'discovery', 'Toshiba 330AC: Walk only counter subtree (bounded, max ~50 OIDs)', 1, true)
ON CONFLICT DO NOTHING;