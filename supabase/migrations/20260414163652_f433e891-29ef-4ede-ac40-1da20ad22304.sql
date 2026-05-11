
-- Delete any existing entries for these OIDs to avoid duplicates
DELETE FROM public.oid_registry WHERE oid IN (
  '1.3.6.1.4.1.1248.1.2.2.1.1.1.4.1',
  '1.3.6.1.4.1.1248.1.2.2.1.1.1.2.1',
  '1.3.6.1.4.1.1248.1.2.2.1.1.1.5.1',
  '1.3.6.1.4.1.1248.1.2.2.28.1.1.3.1.1',
  '1.3.6.1.4.1.1248.1.2.2.28.1.1.3.1.2',
  '1.3.6.1.4.1.1248.1.2.2.28.1.1.3.1.3',
  '1.3.6.1.4.1.1248.1.2.2.28.1.1.3.1.4',
  '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.23.1',
  '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.24.1',
  '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.25.1',
  '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.26.1',
  '1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.30.1',
  '1.3.6.1.4.1.1248.1.2.2.5.1.1.136',
  '1.3.6.1.4.1.1248.1.2.2.5.1.1.137',
  '1.3.6.1.4.1.1248.1.1.3.1.1.82.0'
);

INSERT INTO public.oid_registry (oid, brand, model_pattern, field_name, value_type, category, description, priority) VALUES
  -- Device status, identity
  ('1.3.6.1.4.1.1248.1.2.2.1.1.1.4.1', 'epson', '*', 'device_status_hex', 'string', 'status', 'Epson device status hex (00=idle,01=printing,03=error,04=jam,05=cover_open)', 85),
  ('1.3.6.1.4.1.1248.1.2.2.1.1.1.2.1', 'epson', '*', 'epson_printer_name', 'string', 'identity', 'Epson enterprise printer name', 70),
  ('1.3.6.1.4.1.1248.1.2.2.1.1.1.5.1', 'epson', '*', 'epson_serial_number', 'string', 'identity', 'Epson enterprise serial number', 80),
  -- Cartridge change counts (slots 1-4)
  ('1.3.6.1.4.1.1248.1.2.2.28.1.1.3.1.1', 'epson', '*', 'cartridge_change_slot1', 'integer', 'supply_lifecycle', 'Cartridge replacement count slot 1 (black)', 75),
  ('1.3.6.1.4.1.1248.1.2.2.28.1.1.3.1.2', 'epson', '*', 'cartridge_change_slot2', 'integer', 'supply_lifecycle', 'Cartridge replacement count slot 2 (cyan)', 75),
  ('1.3.6.1.4.1.1248.1.2.2.28.1.1.3.1.3', 'epson', '*', 'cartridge_change_slot3', 'integer', 'supply_lifecycle', 'Cartridge replacement count slot 3 (magenta)', 75),
  ('1.3.6.1.4.1.1248.1.2.2.28.1.1.3.1.4', 'epson', '*', 'cartridge_change_slot4', 'integer', 'supply_lifecycle', 'Cartridge replacement count slot 4 (yellow)', 75),
  -- Copy/Fax/Scan/Duplex counters
  ('1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.23.1', 'epson', '*', 'counter_copy_mono', 'integer', 'counter', 'Mono copy page counter', 70),
  ('1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.24.1', 'epson', '*', 'counter_copy_color', 'integer', 'counter', 'Color copy page counter', 70),
  ('1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.25.1', 'epson', '*', 'counter_fax', 'integer', 'counter', 'Fax page counter', 70),
  ('1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.26.1', 'epson', '*', 'counter_scan_legacy', 'integer', 'counter', 'Scan page counter (.44 subtree)', 65),
  ('1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.30.1', 'epson', '*', 'counter_duplex_legacy', 'integer', 'counter', 'Duplex page counter (.44 subtree)', 65),
  -- Ink display capability flags
  ('1.3.6.1.4.1.1248.1.2.2.5.1.1.136', 'epson', '*', 'ink_remaining_display_support', 'string', 'capability', 'Ink remaining display support flag', 50),
  ('1.3.6.1.4.1.1248.1.2.2.5.1.1.137', 'epson', '*', 'ink_low_display_support', 'string', 'capability', 'Ink low display support flag', 50),
  -- NIC type
  ('1.3.6.1.4.1.1248.1.1.3.1.1.82.0', 'epson', '*', 'epson_nic_type', 'string', 'network', 'Network interface card type', 40);
