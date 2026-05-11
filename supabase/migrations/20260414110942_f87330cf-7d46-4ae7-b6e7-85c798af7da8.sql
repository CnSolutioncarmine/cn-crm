
-- Add command_type column (Get/Walk/GetThenWalk as in MPS Monitor)
ALTER TABLE public.oid_registry ADD COLUMN IF NOT EXISTS command_type text NOT NULL DEFAULT 'Get';

-- Add comment
COMMENT ON COLUMN public.oid_registry.command_type IS 'SNMP command type: Get, Walk, or GetThenWalk (matching MPS Monitor DCA behavior)';

-- Clear existing seed data to avoid duplicates
DELETE FROM public.oid_registry WHERE is_active = true;

-- ========================================================
-- RFC 3805 STANDARD OIDs (all brands, category: various)
-- ========================================================

-- DISCOVERY / ATTRIBUTES
INSERT INTO public.oid_registry (oid, brand, model_pattern, field_name, value_type, category, command_type, priority, description) VALUES
('1.3.6.1.2.1.1.1.0', '*', '*', 'sys_descr', 'string', 'discovery', 'Get', 100, 'sysDescr — system description'),
('1.3.6.1.2.1.1.5.0', '*', '*', 'sys_name', 'string', 'discovery', 'Get', 100, 'sysName — hostname'),
('1.3.6.1.2.1.25.3.2.1.3.1', '*', '*', 'device_descr', 'string', 'discovery', 'Get', 100, 'hrDeviceDescr — device/model description'),
('1.3.6.1.2.1.43.5.1.1.17.1', '*', '*', 'serial_number', 'string', 'attributes', 'Get', 100, 'prtGeneralSerialNumber'),
('1.3.6.1.2.1.43.5.1.1.16.1', '*', '*', 'printer_name', 'string', 'attributes', 'Get', 90, 'prtGeneralPrinterName'),
('1.3.6.1.2.1.2.2.1.6', '*', '*', 'mac_address', 'hex', 'discovery', 'Walk', 80, 'ifPhysAddress — MAC addresses'),
('1.3.6.1.2.1.2.2.1.3', '*', '*', 'if_type', 'integer', 'discovery', 'Walk', 70, 'ifType — interface types');

-- METERS (RFC 3805 prtMarkerCounter)
INSERT INTO public.oid_registry (oid, brand, model_pattern, field_name, value_type, category, command_type, priority, description) VALUES
('1.3.6.1.2.1.43.10.2.1.4.1.1', '*', '*', 'counter_total', 'integer', 'meters', 'Get', 100, 'prtMarkerLifeCount — total page counter'),
('1.3.6.1.2.1.43.10.2.1.4', '*', '*', 'counter_walk', 'integer', 'meters', 'Walk', 90, 'prtMarkerLifeCount subtree walk');

-- SUPPLIES (RFC 3805 prtMarkerSupplies)
INSERT INTO public.oid_registry (oid, brand, model_pattern, field_name, value_type, category, command_type, priority, description) VALUES
('1.3.6.1.2.1.43.11.1.1.6.1', '*', '*', 'supply_description', 'string', 'supplies', 'Walk', 100, 'prtMarkerSuppliesDescription'),
('1.3.6.1.2.1.43.11.1.1.5.1', '*', '*', 'supply_type', 'integer', 'supplies', 'Walk', 100, 'prtMarkerSuppliesType'),
('1.3.6.1.2.1.43.11.1.1.4.1', '*', '*', 'supply_class', 'integer', 'supplies', 'Walk', 100, 'prtMarkerSuppliesClass'),
('1.3.6.1.2.1.43.11.1.1.3.1', '*', '*', 'supply_colorant_index', 'integer', 'supplies', 'Walk', 90, 'prtMarkerSuppliesColorantIndex'),
('1.3.6.1.2.1.43.11.1.1.7.1', '*', '*', 'supply_unit', 'integer', 'supplies', 'Walk', 90, 'prtMarkerSuppliesSupplyUnit'),
('1.3.6.1.2.1.43.11.1.1.8.1', '*', '*', 'supply_max_capacity', 'integer', 'supplies', 'Walk', 100, 'prtMarkerSuppliesMaxCapacity'),
('1.3.6.1.2.1.43.11.1.1.9.1', '*', '*', 'supply_level', 'integer', 'supplies', 'Walk', 100, 'prtMarkerSuppliesLevel'),
('1.3.6.1.2.1.43.12.1.1.4.1', '*', '*', 'colorant_value', 'string', 'supplies', 'Walk', 90, 'prtMarkerColorantValue');

-- ERRORS
INSERT INTO public.oid_registry (oid, brand, model_pattern, field_name, value_type, category, command_type, priority, description) VALUES
('1.3.6.1.2.1.43.18.1.1.8', '*', '*', 'alert_description', 'string', 'errors', 'Walk', 80, 'prtAlertDescription');

-- ========================================================
-- EPSON ENTERPRISE OIDs (1.3.6.1.4.1.1248)
-- ========================================================
INSERT INTO public.oid_registry (oid, brand, model_pattern, field_name, value_type, category, command_type, priority, description) VALUES
('1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.20.1', 'epson', '*', 'counter_total', 'integer', 'meters', 'Get', 200, 'Epson total pages (instance 1)'),
('1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.20.2', 'epson', '*', 'counter_total', 'integer', 'meters', 'Get', 190, 'Epson total pages (instance 2)'),
('1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.21.1', 'epson', '*', 'counter_mono', 'integer', 'meters', 'Get', 200, 'Epson mono pages (instance 1)'),
('1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.21.2', 'epson', '*', 'counter_mono', 'integer', 'meters', 'Get', 190, 'Epson mono pages (instance 2)'),
('1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.22.1', 'epson', '*', 'counter_color', 'integer', 'meters', 'Get', 200, 'Epson color pages (instance 1)'),
('1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.22.2', 'epson', '*', 'counter_color', 'integer', 'meters', 'Get', 190, 'Epson color pages (instance 2)'),
('1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.23.1', 'epson', '*', 'counter_copy_mono', 'integer', 'meters', 'Get', 150, 'Epson copy mono'),
('1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.24.1', 'epson', '*', 'counter_copy_color', 'integer', 'meters', 'Get', 150, 'Epson copy color'),
('1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.25.1', 'epson', '*', 'counter_fax', 'integer', 'meters', 'Get', 150, 'Epson fax pages'),
('1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.26.1', 'epson', '*', 'counter_scan', 'integer', 'meters', 'Get', 150, 'Epson scan pages'),
('1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.30.1', 'epson', '*', 'counter_duplex', 'integer', 'meters', 'Get', 150, 'Epson duplex pages'),
('1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.7.1', 'epson', '*', 'ink_level', 'integer', 'supplies', 'Walk', 180, 'Epson ink level base'),
('1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.6.1', 'epson', '*', 'ink_max', 'integer', 'supplies', 'Walk', 180, 'Epson ink max base'),
('1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.5.1', 'epson', '*', 'ink_name', 'string', 'supplies', 'Walk', 180, 'Epson ink name base'),
('1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.28.1', 'epson', '*', 'maintenance_box_level', 'integer', 'supplies', 'Get', 180, 'Epson maintenance box level 1'),
('1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.29.1', 'epson', '*', 'maintenance_box_max', 'integer', 'supplies', 'Get', 180, 'Epson maintenance box max 1'),
('1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.28.2', 'epson', '*', 'maintenance_box_level', 'integer', 'supplies', 'Get', 170, 'Epson maintenance box level 2'),
('1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.29.2', 'epson', '*', 'maintenance_box_max', 'integer', 'supplies', 'Get', 170, 'Epson maintenance box max 2'),
('1.3.6.1.4.1.1248.1.2.2.27.1.1.3.1', 'epson', 'WF-C*', 'ink_level', 'integer', 'supplies', 'Walk', 190, 'Epson WF-C ink level'),
('1.3.6.1.4.1.1248.1.2.2.27.1.1.4.1', 'epson', 'WF-C*', 'ink_max', 'integer', 'supplies', 'Walk', 190, 'Epson WF-C ink max'),
('1.3.6.1.4.1.1248.1.2.2.27.1.1.2.1', 'epson', 'WF-C*', 'ink_name', 'string', 'supplies', 'Walk', 190, 'Epson WF-C ink name'),
('1.3.6.1.4.1.1248.1.2.2.44.1.1.2.1.1.2.1', 'epson', '*', 'firmware_version', 'string', 'attributes', 'Get', 150, 'Epson firmware version'),
('1.3.6.1.4.1.1248.1.2.2.27.1.1.5.1.1', 'epson', 'WF-C*', 'maintenance_box_level', 'integer', 'supplies', 'Get', 160, 'Epson WF-C maintenance box'),
('1.3.6.1.4.1.1248.1.2.2.27.1.1.6.1.1', 'epson', 'WF-C*', 'maintenance_box_max', 'integer', 'supplies', 'Get', 160, 'Epson WF-C maintenance box max');

-- ========================================================
-- HP ENTERPRISE OIDs (1.3.6.1.4.1.11)
-- ========================================================
INSERT INTO public.oid_registry (oid, brand, model_pattern, field_name, value_type, category, command_type, priority, description) VALUES
('1.3.6.1.4.1.11.2.3.9.4.2.1.4.1.10.7', 'hp', '*', 'consumable_state', 'string', 'supplies', 'Get', 180, 'HP consumable current state'),
('1.3.6.1.4.1.11.2.3.9.4.2.1.4.1.2', 'hp', '*', 'enterprise_supplies', 'string', 'supplies', 'Walk', 170, 'HP enterprise supply subtree');

-- ========================================================
-- BROTHER ENTERPRISE OIDs (1.3.6.1.4.1.2435)
-- ========================================================
INSERT INTO public.oid_registry (oid, brand, model_pattern, field_name, value_type, category, command_type, priority, description) VALUES
('1.3.6.1.4.1.2435.2.3.9.4.2.1.5.5.1.0', 'brother', '*', 'counter_total', 'integer', 'meters', 'Get', 180, 'Brother total page count'),
('1.3.6.1.4.1.2435.2.3.9.4.2.1.5.5.8.0', 'brother', '*', 'drum_remaining', 'integer', 'supplies', 'Get', 180, 'Brother drum remaining'),
('1.3.6.1.4.1.2435.2.3.9.4.2.1.5.5.11.0', 'brother', '*', 'drum_max', 'integer', 'supplies', 'Get', 180, 'Brother drum max capacity'),
('1.3.6.1.4.1.2435.2.3.9.1.1.7.0', 'brother', '*', 'model_name', 'string', 'attributes', 'Get', 180, 'Brother model name');

-- ========================================================
-- CANON ENTERPRISE OIDs (1.3.6.1.4.1.1602)
-- ========================================================
INSERT INTO public.oid_registry (oid, brand, model_pattern, field_name, value_type, category, command_type, priority, description) VALUES
('1.3.6.1.4.1.1602.1.1.1.1.1.10.1', 'canon', '*', 'counter_total', 'integer', 'meters', 'Get', 180, 'Canon total pages'),
('1.3.6.1.4.1.1602.1.1.1.1.1.10.2', 'canon', '*', 'counter_mono', 'integer', 'meters', 'Get', 180, 'Canon mono pages'),
('1.3.6.1.4.1.1602.1.1.1.1.1.10.3', 'canon', '*', 'counter_color', 'integer', 'meters', 'Get', 180, 'Canon color pages'),
('1.3.6.1.4.1.1602.1.2.1.3.0', 'canon', '*', 'serial_number', 'string', 'attributes', 'Get', 180, 'Canon serial number'),
('1.3.6.1.4.1.1602.1.11.1.3.1.4', 'canon', '*', 'enterprise_supplies', 'string', 'supplies', 'Walk', 170, 'Canon enterprise supply subtree');

-- ========================================================
-- XEROX ENTERPRISE OIDs (1.3.6.1.4.1.253)
-- ========================================================
INSERT INTO public.oid_registry (oid, brand, model_pattern, field_name, value_type, category, command_type, priority, description) VALUES
('1.3.6.1.4.1.253.8.53.13.2.1.6.1.20.1', 'xerox', '*', 'counter_total', 'integer', 'meters', 'Get', 180, 'Xerox total impressions'),
('1.3.6.1.4.1.253.8.53.13.2.1.6.1.20.33', 'xerox', '*', 'counter_mono', 'integer', 'meters', 'Get', 180, 'Xerox mono impressions'),
('1.3.6.1.4.1.253.8.53.13.2.1.6.1.20.34', 'xerox', '*', 'counter_color', 'integer', 'meters', 'Get', 180, 'Xerox color impressions'),
('1.3.6.1.4.1.253.8.53.3.2.1.3.1', 'xerox', '*', 'serial_number', 'string', 'attributes', 'Get', 180, 'Xerox serial number');

-- ========================================================
-- KONICA MINOLTA ENTERPRISE OIDs (1.3.6.1.4.1.18334)
-- ========================================================
INSERT INTO public.oid_registry (oid, brand, model_pattern, field_name, value_type, category, command_type, priority, description) VALUES
('1.3.6.1.4.1.18334.1.1.1.5.7.2.2.1.5.1.2', 'konica', '*', 'counter_total', 'integer', 'meters', 'Get', 180, 'Konica Minolta total pages'),
('1.3.6.1.4.1.18334.1.1.1.5.7.2.2.1.5.2.2', 'konica', '*', 'counter_mono', 'integer', 'meters', 'Get', 180, 'Konica Minolta mono pages'),
('1.3.6.1.4.1.18334.1.1.1.5.7.2.2.1.5.3.2', 'konica', '*', 'counter_color', 'integer', 'meters', 'Get', 180, 'Konica Minolta color pages'),
('1.3.6.1.4.1.18334.1.1.1.5.5.1.1.3', 'konica', '*', 'serial_number', 'string', 'attributes', 'Get', 180, 'Konica Minolta serial number');

-- ========================================================
-- SHARP ENTERPRISE OIDs (1.3.6.1.4.1.2385)
-- ========================================================
INSERT INTO public.oid_registry (oid, brand, model_pattern, field_name, value_type, category, command_type, priority, description) VALUES
('1.3.6.1.4.1.2385.1.1.3.2.1.0', 'sharp', '*', 'counter_total', 'integer', 'meters', 'Get', 180, 'Sharp total pages'),
('1.3.6.1.4.1.2385.1.1.3.2.2.0', 'sharp', '*', 'counter_mono', 'integer', 'meters', 'Get', 180, 'Sharp mono pages'),
('1.3.6.1.4.1.2385.1.1.3.2.3.0', 'sharp', '*', 'counter_color', 'integer', 'meters', 'Get', 180, 'Sharp color pages'),
('1.3.6.1.4.1.2385.1.1.1.2.3.0', 'sharp', '*', 'serial_number', 'string', 'attributes', 'Get', 180, 'Sharp serial number');

-- ========================================================
-- RICOH ENTERPRISE OIDs (1.3.6.1.4.1.367)
-- ========================================================
INSERT INTO public.oid_registry (oid, brand, model_pattern, field_name, value_type, category, command_type, priority, description) VALUES
('1.3.6.1.4.1.367.3.2.1.2.19.5.1.9', 'ricoh', '*', 'enterprise_counters', 'integer', 'meters', 'Walk', 180, 'Ricoh enterprise counter subtree'),
('1.3.6.1.4.1.367.3.2.1.2.19.5.1.5.1', 'ricoh', '*', 'counter_total', 'integer', 'meters', 'Get', 180, 'Ricoh total counter'),
('1.3.6.1.4.1.367.3.2.1.2.1.3.0', 'ricoh', '*', 'model_name', 'string', 'attributes', 'Get', 180, 'Ricoh model name');

-- ========================================================
-- KYOCERA ENTERPRISE OIDs (1.3.6.1.4.1.1347)
-- ========================================================
INSERT INTO public.oid_registry (oid, brand, model_pattern, field_name, value_type, category, command_type, priority, description) VALUES
('1.3.6.1.4.1.1347.43.10.1.1.12.1.1', 'kyocera', '*', 'counter_total', 'integer', 'meters', 'Get', 180, 'Kyocera total counter'),
('1.3.6.1.4.1.1347.43.10.1.1.12', 'kyocera', '*', 'enterprise_counters', 'integer', 'meters', 'Walk', 170, 'Kyocera counter subtree'),
('1.3.6.1.4.1.1347.43.5.4.1.5.1', 'kyocera', '*', 'serial_number', 'string', 'attributes', 'Get', 180, 'Kyocera serial number');

-- ========================================================
-- LEXMARK ENTERPRISE OIDs (1.3.6.1.4.1.641)
-- ========================================================
INSERT INTO public.oid_registry (oid, brand, model_pattern, field_name, value_type, category, command_type, priority, description) VALUES
('1.3.6.1.4.1.641.6.4.2.1', 'lexmark', '*', 'enterprise_supplies', 'string', 'supplies', 'Walk', 170, 'Lexmark enterprise supply subtree'),
('1.3.6.1.4.1.641.2.1.2.1.6.1', 'lexmark', '*', 'counter_total', 'integer', 'meters', 'Get', 180, 'Lexmark total counter');

-- ========================================================
-- OKI ENTERPRISE OIDs (1.3.6.1.4.1.2001) — from MPS Monitor
-- ========================================================
INSERT INTO public.oid_registry (oid, brand, model_pattern, field_name, value_type, category, command_type, priority, description) VALUES
('1.3.6.1.4.1.2001.1.1.1.1.100.5.1.1.3', 'oki', '*', 'belt_level', 'integer', 'supplies', 'GetThenWalk', 170, 'OKI belt current level'),
('1.3.6.1.4.1.2001.1.1.1.1.100.5.1.1.4', 'oki', '*', 'belt_max', 'integer', 'supplies', 'GetThenWalk', 170, 'OKI belt max level'),
('1.3.6.1.4.1.2001.1.1.1.1.100.5.1.1.2.1', 'oki', '*', 'belt_name', 'string', 'supplies', 'Get', 170, 'OKI belt name'),
('1.3.6.1.4.1.2001.1.1.1.1.100.6.1.1.3', 'oki', '*', 'fuser_level', 'integer', 'supplies', 'GetThenWalk', 170, 'OKI fuser current level'),
('1.3.6.1.4.1.2001.1.1.1.1.100.6.1.1.4', 'oki', '*', 'fuser_max', 'integer', 'supplies', 'GetThenWalk', 170, 'OKI fuser max level'),
('1.3.6.1.4.1.2001.1.1.1.1.100.6.1.1.2.1', 'oki', '*', 'fuser_name', 'string', 'supplies', 'Get', 170, 'OKI fuser name');

-- ========================================================
-- TOSHIBA ENTERPRISE OIDs (1.3.6.1.4.1.1129)
-- ========================================================
INSERT INTO public.oid_registry (oid, brand, model_pattern, field_name, value_type, category, command_type, priority, description) VALUES
('1.3.6.1.4.1.1129.2.3.50.1', 'toshiba', '*', 'enterprise_data', 'string', 'meters', 'Walk', 170, 'Toshiba e-STUDIO enterprise subtree');

-- ========================================================
-- SAMSUNG ENTERPRISE OIDs (1.3.6.1.4.1.236)
-- ========================================================
INSERT INTO public.oid_registry (oid, brand, model_pattern, field_name, value_type, category, command_type, priority, description) VALUES
('1.3.6.1.4.1.236.11.5.11.81.10.1.2', 'samsung', '*', 'enterprise_supplies', 'string', 'supplies', 'Walk', 170, 'Samsung enterprise supply subtree');
