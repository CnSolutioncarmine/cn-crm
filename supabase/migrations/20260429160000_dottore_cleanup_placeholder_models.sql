-- Rimuovi modelli placeholder senza tariffe attive, correggi nomi
DELETE FROM dottore_printer_models WHERE code IN ('C800','C8100','C8101','M5399','M5899');

-- Allinea display_name e supports_a3 dei modelli reali EPSON
UPDATE dottore_printer_models SET display_name = 'EPSON EM-C800', family = 'color_mfp', supports_a3 = false WHERE code = 'EM-C800';
UPDATE dottore_printer_models SET display_name = 'EPSON EM-C8100', family = 'color_mfp', supports_a3 = false WHERE code = 'EM-C8100';
UPDATE dottore_printer_models SET display_name = 'EPSON EM-C8101', family = 'color_mfp', supports_a3 = false WHERE code = 'EM-C8101';
UPDATE dottore_printer_models SET display_name = 'EPSON EP-C800', family = 'color_printer', supports_a3 = false WHERE code = 'EP-C800';

-- Inserisci WF-M5399 / WF-M5899 se mancanti
INSERT INTO dottore_printer_models (code, display_name, family, tier, supports_a3, supports_high_scan_volume, sort_order, active)
VALUES
  ('WF-M5399', 'EPSON WF-M5399', 'mono_printer', 'mid', false, false, 10, true),
  ('WF-M5899', 'EPSON WF-M5899', 'mono_mfp', 'mid', false, true, 20, true)
ON CONFLICT (code) DO UPDATE SET
  display_name = EXCLUDED.display_name,
  family = EXCLUDED.family,
  active = true;
