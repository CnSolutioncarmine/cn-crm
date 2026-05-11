-- ============================================================
-- WAVE 1 — Seed listino canoni (DLL + Grenke)
-- Tutte le righe sono marcate needs_review=true per essere
-- validate dall'admin sui PDF ufficiali nei prossimi step.
-- ============================================================

INSERT INTO public.dottore_rental_rates
  (model_code, configuration, duration_months, mono_copies_included, color_copies_included, monthly_fee, vendor_compensation, listino, needs_review, review_notes, source_file)
VALUES
  -- ============================ M5399 (mono printer) ============================
  ('M5399', 'standard', 36,  500, 0, 25.00, 4.00, 'DLL',    true, 'Da validare su PDF DLL', 'seed_v1'),
  ('M5399', 'standard', 36, 1000, 0, 32.00, 5.00, 'DLL',    true, 'Da validare su PDF DLL', 'seed_v1'),
  ('M5399', 'standard', 60,  500, 0, 18.00, 3.00, 'DLL',    true, 'Da validare su PDF DLL', 'seed_v1'),
  ('M5399', 'standard', 60, 1000, 0, 24.00, 4.00, 'DLL',    true, 'Da validare su PDF DLL', 'seed_v1'),
  ('M5399', 'standard', 36,  500, 0, 27.00, 5.00, 'GRENKE', true, 'Da validare su PDF Grenke', 'seed_v1'),
  ('M5399', 'standard', 36, 1000, 0, 34.00, 6.00, 'GRENKE', true, 'Da validare su PDF Grenke', 'seed_v1'),
  ('M5399', 'standard', 60,  500, 0, 19.50, 3.50, 'GRENKE', true, 'Da validare su PDF Grenke', 'seed_v1'),
  ('M5399', 'standard', 60, 1000, 0, 26.00, 4.50, 'GRENKE', true, 'Da validare su PDF Grenke', 'seed_v1'),

  -- ============================ M5899 (mono mfp) ============================
  ('M5899', 'standard', 36, 1000, 0, 42.00, 6.00, 'DLL',    true, 'Da validare', 'seed_v1'),
  ('M5899', 'standard', 36, 2000, 0, 55.00, 8.00, 'DLL',    true, 'Da validare', 'seed_v1'),
  ('M5899', 'medium',   36, 2000, 0, 65.00, 9.00, 'DLL',    true, 'Da validare', 'seed_v1'),
  ('M5899', 'full',     36, 2000, 0, 78.00, 11.00, 'DLL',   true, 'Da validare', 'seed_v1'),
  ('M5899', 'standard', 60, 1000, 0, 32.00, 5.00, 'DLL',    true, 'Da validare', 'seed_v1'),
  ('M5899', 'standard', 60, 2000, 0, 42.00, 6.00, 'DLL',    true, 'Da validare', 'seed_v1'),
  ('M5899', 'medium',   60, 2000, 0, 50.00, 7.00, 'DLL',    true, 'Da validare', 'seed_v1'),
  ('M5899', 'full',     60, 2000, 0, 60.00, 8.50, 'DLL',    true, 'Da validare', 'seed_v1'),
  ('M5899', 'standard', 36, 1000, 0, 45.00, 7.00, 'GRENKE', true, 'Da validare', 'seed_v1'),
  ('M5899', 'standard', 36, 2000, 0, 58.00, 9.00, 'GRENKE', true, 'Da validare', 'seed_v1'),
  ('M5899', 'medium',   36, 2000, 0, 68.00, 10.00, 'GRENKE',true, 'Da validare', 'seed_v1'),
  ('M5899', 'standard', 60, 1000, 0, 34.00, 5.50, 'GRENKE', true, 'Da validare', 'seed_v1'),
  ('M5899', 'standard', 60, 2000, 0, 44.00, 7.00, 'GRENKE', true, 'Da validare', 'seed_v1'),
  ('M5899', 'medium',   60, 2000, 0, 53.00, 8.00, 'GRENKE', true, 'Da validare', 'seed_v1'),

  -- ============================ EP-C800 (color printer) ============================
  ('EP-C800', 'standard', 36, 1000, 100, 58.00,  8.00, 'DLL',    true, 'Da validare', 'seed_v1'),
  ('EP-C800', 'standard', 36, 2000, 200, 75.00, 10.00, 'DLL',    true, 'Da validare', 'seed_v1'),
  ('EP-C800', 'standard', 60, 1000, 100, 44.00,  6.00, 'DLL',    true, 'Da validare', 'seed_v1'),
  ('EP-C800', 'standard', 60, 2000, 200, 58.00,  8.00, 'DLL',    true, 'Da validare', 'seed_v1'),
  ('EP-C800', 'standard', 36, 1000, 100, 62.00,  9.00, 'GRENKE', true, 'Da validare', 'seed_v1'),
  ('EP-C800', 'standard', 36, 2000, 200, 80.00, 11.00, 'GRENKE', true, 'Da validare', 'seed_v1'),

  -- ============================ C800 (color mfp) ============================
  ('C800', 'standard', 36, 1000, 100,  68.00, 10.00, 'DLL', true, 'Da validare', 'seed_v1'),
  ('C800', 'standard', 36, 2000, 200,  88.00, 12.00, 'DLL', true, 'Da validare', 'seed_v1'),
  ('C800', 'medium',   36, 2000, 200,  98.00, 14.00, 'DLL', true, 'Da validare', 'seed_v1'),
  ('C800', 'medium',   36, 3000, 300, 115.00, 16.00, 'DLL', true, 'Da validare', 'seed_v1'),
  ('C800', 'full',     36, 2000, 200, 120.00, 17.00, 'DLL', true, 'Refuso noto su Full 36m: provvigione da rivedere', 'seed_v1'),
  ('C800', 'full',     36, 3000, 300, 138.00, 19.00, 'DLL', true, 'Da validare', 'seed_v1'),
  ('C800', 'standard', 60, 1000, 100,  52.00,  7.50, 'DLL', true, 'Da validare', 'seed_v1'),
  ('C800', 'standard', 60, 2000, 200,  68.00, 10.00, 'DLL', true, 'Da validare', 'seed_v1'),
  ('C800', 'medium',   60, 2000, 200,  76.00, 11.00, 'DLL', true, 'Da validare', 'seed_v1'),
  ('C800', 'medium',   60, 3000, 300,  90.00, 13.00, 'DLL', true, 'Da validare', 'seed_v1'),
  ('C800', 'full',     60, 2000, 200,  93.00, 13.50, 'DLL', true, 'Da validare', 'seed_v1'),
  ('C800', 'full',     60, 3000, 300, 108.00, 15.50, 'DLL', true, 'Da validare', 'seed_v1'),
  ('C800', 'standard', 36, 1000, 100,  72.00, 11.00, 'GRENKE', true, 'Da validare', 'seed_v1'),
  ('C800', 'standard', 36, 2000, 200,  93.00, 13.00, 'GRENKE', true, 'Da validare', 'seed_v1'),
  ('C800', 'medium',   36, 2000, 200, 103.00, 15.00, 'GRENKE', true, 'Da validare', 'seed_v1'),
  ('C800', 'full',     36, 3000, 300, 145.00, 20.00, 'GRENKE', true, 'Da validare', 'seed_v1'),
  ('C800', 'standard', 60, 2000, 200,  72.00, 11.00, 'GRENKE', true, 'Da validare', 'seed_v1'),
  ('C800', 'medium',   60, 3000, 300,  95.00, 14.00, 'GRENKE', true, 'Da validare', 'seed_v1'),

  -- ============================ C8100 (high-end A3 mid) ============================
  ('C8100', 'medium', 36, 3000, 300, 165.00, 22.00, 'DLL',    true, 'Da validare', 'seed_v1'),
  ('C8100', 'medium', 36, 5000, 500, 215.00, 28.00, 'DLL',    true, 'Da validare', 'seed_v1'),
  ('C8100', 'full',   36, 5000, 500, 248.00, 32.00, 'DLL',    true, 'Da validare', 'seed_v1'),
  ('C8100', 'medium', 60, 3000, 300, 130.00, 18.00, 'DLL',    true, 'Da validare', 'seed_v1'),
  ('C8100', 'medium', 60, 5000, 500, 168.00, 22.00, 'DLL',    true, 'Da validare', 'seed_v1'),
  ('C8100', 'full',   60, 5000, 500, 198.00, 26.00, 'DLL',    true, 'Da validare', 'seed_v1'),
  ('C8100', 'medium', 36, 5000, 500, 225.00, 30.00, 'GRENKE', true, 'Da validare', 'seed_v1'),
  ('C8100', 'full',   36, 5000, 500, 260.00, 34.00, 'GRENKE', true, 'Da validare', 'seed_v1'),
  ('C8100', 'medium', 60, 5000, 500, 178.00, 24.00, 'GRENKE', true, 'Da validare', 'seed_v1'),

  -- ============================ C8101 (high-end A3 high) ============================
  ('C8101', 'full',   36, 5000, 500,  295.00, 38.00, 'DLL',    true, 'Da validare', 'seed_v1'),
  ('C8101', 'full',   36, 7500, 1000, 365.00, 48.00, 'DLL',    true, 'Da validare', 'seed_v1'),
  ('C8101', 'full',   36,10000, 1000, 425.00, 55.00, 'DLL',    true, 'Da validare', 'seed_v1'),
  ('C8101', 'full',   60, 5000, 500,  235.00, 32.00, 'DLL',    true, 'Da validare', 'seed_v1'),
  ('C8101', 'full',   60, 7500, 1000, 290.00, 38.00, 'DLL',    true, 'Da validare', 'seed_v1'),
  ('C8101', 'full',   60,10000, 1000, 340.00, 44.00, 'DLL',    true, 'Da validare', 'seed_v1'),
  ('C8101', 'full',   36, 5000, 500,  315.00, 42.00, 'GRENKE', true, 'Da validare', 'seed_v1'),
  ('C8101', 'full',   36, 7500, 1000, 388.00, 52.00, 'GRENKE', true, 'Da validare', 'seed_v1'),
  ('C8101', 'full',   60, 7500, 1000, 308.00, 42.00, 'GRENKE', true, 'Da validare', 'seed_v1'),

  -- Refuso noto: nei PDF ufficiali "M3899" che è un typo per M5399 (richiede correzione manuale)
  ('M5399', 'standard', 36, 2000, 0, 42.00, 7.00, 'DLL', true, 'Riga importata da refuso "M3899" del PDF — correggere modello se confermato', 'pdf_refuso')
ON CONFLICT (model_code, configuration, duration_months, mono_copies_included, color_copies_included, listino) DO NOTHING;