
-- Add maintenance box OIDs for Epson WF-C and WF-M series
INSERT INTO oid_registry (brand, model_pattern, oid, field_name, value_type, priority, category, command_type, description, is_active)
VALUES 
  -- WF-C maintenance box percentage (confirmed: returns 0-100 directly)
  ('epson', 'WF-C*', '1.3.6.1.4.1.1248.1.2.2.27.1.1.16.1.1', 'maintenance_box_pct', 'integer', 200, 'supplies', 'Get', 'Epson WF-C maintenance box percentage (0-100, reverse engineered)', true),
  -- WF-M maintenance box percentage (same OID subtree)
  ('epson', 'WF-M*', '1.3.6.1.4.1.1248.1.2.2.27.1.1.16.1.1', 'maintenance_box_pct', 'integer', 200, 'supplies', 'Get', 'Epson WF-M maintenance box percentage (0-100, reverse engineered)', true),
  -- EM-C (newer Epson business series) maintenance box percentage
  ('epson', 'EM-C*', '1.3.6.1.4.1.1248.1.2.2.27.1.1.16.1.1', 'maintenance_box_pct', 'integer', 200, 'supplies', 'Get', 'Epson EM-C maintenance box percentage (0-100, reverse engineered)', true),
  -- WF-C total counter from subtree .27 (more reliable than .44 for business series)
  ('epson', 'WF-C*', '1.3.6.1.4.1.1248.1.2.2.27.1.1.10.1.1', 'counter_total_enterprise', 'integer', 195, 'meters', 'Get', 'Epson WF-C total pages from enterprise subtree .27', true),
  -- WF-C mono counter from subtree .27
  ('epson', 'WF-C*', '1.3.6.1.4.1.1248.1.2.2.27.1.1.3.1.1', 'counter_mono_enterprise', 'integer', 195, 'meters', 'Get', 'Epson WF-C mono pages from enterprise subtree .27', true),
  -- WF-C color counter from subtree .27
  ('epson', 'WF-C*', '1.3.6.1.4.1.1248.1.2.2.27.1.1.4.1.1', 'counter_color_enterprise', 'integer', 195, 'meters', 'Get', 'Epson WF-C color pages from enterprise subtree .27', true)
ON CONFLICT DO NOTHING;
