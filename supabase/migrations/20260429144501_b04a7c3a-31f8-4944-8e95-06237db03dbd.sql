
ALTER TABLE public.dottore_rental_rates
  ADD COLUMN IF NOT EXISTS min_cost_per_copy_mono numeric(6,4),
  ADD COLUMN IF NOT EXISTS min_cost_per_copy_color numeric(6,4);

UPDATE public.dottore_rental_rates SET min_cost_per_copy_mono=0.0170 WHERE model_code IN ('M5399','M5899');
UPDATE public.dottore_rental_rates SET min_cost_per_copy_mono=0.0070, min_cost_per_copy_color=0.0700 WHERE model_code IN ('C800','EP-C800');
UPDATE public.dottore_rental_rates SET min_cost_per_copy_mono=0.0080, min_cost_per_copy_color=0.0760 WHERE model_code IN ('C8100','C8101');

INSERT INTO public.dottore_printer_models (code, family, display_name, description, tier, supports_a3, supports_high_scan_volume, sort_order, active)
VALUES
  ('EM-C800',  'color_mfp', 'EPSON EM-C800',  'Multifunzione inkjet colore A4 entry', 'entry', false, false, 110, true),
  ('EM-C8100', 'color_mfp', 'EPSON EM-C8100', 'Multifunzione inkjet colore A4 mid',   'mid',   false, true,  120, true),
  ('EM-C8101', 'color_mfp', 'EPSON EM-C8101', 'Multifunzione inkjet colore A4 high',  'high',  false, true,  130, true)
ON CONFLICT (code) DO NOTHING;

-- WF-M5399 / WF-M5899 (mono): "BASE (SOLO CORPO MIF)" -> 'standard'
INSERT INTO public.dottore_rental_rates (model_code, configuration, duration_months, mono_copies_included, color_copies_included, monthly_fee, vendor_compensation, listino, is_active, min_cost_per_copy_mono, source_file)
VALUES
  ('M5399','standard',36,500,0,25,4,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5399','standard',60,500,0,18,3,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5399','standard',60,2000,0,42,7,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5399','medium',36,500,0,37,5.75,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5399','medium',36,1000,0,46,7.25,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5399','medium',36,2000,0,53,9,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5399','medium',36,3000,0,63,11,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5399','medium',60,500,0,28,4.75,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5399','medium',60,1000,0,38,6.25,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5399','medium',60,2000,0,46,7.75,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5399','medium',60,3000,0,56,9.5,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5399','full',36,500,0,46,6,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5399','full',36,1000,0,56,7.75,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5399','full',36,2000,0,62,9,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5399','full',36,3000,0,72,11,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5399','full',60,500,0,34,5,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5399','full',60,1000,0,44,6.75,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5399','full',60,2000,0,52,8.5,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5399','full',60,3000,0,62,10,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5899','standard',36,500,0,38,5,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5899','standard',36,3000,0,64,9.5,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5899','standard',60,500,0,29,4,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5899','standard',60,3000,0,57,8.25,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5899','medium',36,500,0,44,6,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5899','medium',36,1000,0,53,7.25,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5899','medium',36,3000,0,70,10,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5899','medium',60,500,0,32,4.5,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5899','medium',60,1000,0,43,6,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5899','medium',60,3000,0,61,8.5,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5899','full',36,500,0,53,7,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5899','full',36,1000,0,62,8.5,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5899','full',36,3000,0,79,11.5,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5899','full',60,500,0,38,5.5,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5899','full',60,1000,0,49,7,'DLL',true,0.0170,'allegato 1.PNG'),
  ('M5899','full',60,3000,0,67,9.5,'DLL',true,0.0170,'allegato 1.PNG')
ON CONFLICT ON CONSTRAINT uq_dottore_rate_unique DO NOTHING;

-- EM-C800: "BASE (SOLO CORPO MIF)" -> 'standard'
INSERT INTO public.dottore_rental_rates (model_code, configuration, duration_months, mono_copies_included, color_copies_included, monthly_fee, vendor_compensation, listino, is_active, min_cost_per_copy_mono, min_cost_per_copy_color, source_file)
VALUES
  ('EM-C800','standard',36,500,50,39,6,'DLL',true,0.0070,0.0700,'allegato 2.PNG'),
  ('EM-C800','standard',36,1000,100,47,7.5,'DLL',true,0.0070,0.0700,'allegato 2.PNG'),
  ('EM-C800','standard',36,2000,200,63,10,'DLL',true,0.0070,0.0700,'allegato 2.PNG'),
  ('EM-C800','standard',36,3000,300,79,12.5,'DLL',true,0.0070,0.0700,'allegato 2.PNG'),
  ('EM-C800','standard',60,500,50,29,4.5,'DLL',true,0.0070,0.0700,'allegato 2.PNG'),
  ('EM-C800','standard',60,1000,100,37,6,'DLL',true,0.0070,0.0700,'allegato 2.PNG'),
  ('EM-C800','standard',60,2000,200,54,8.5,'DLL',true,0.0070,0.0700,'allegato 2.PNG'),
  ('EM-C800','standard',60,3000,300,71,11,'DLL',true,0.0070,0.0700,'allegato 2.PNG'),
  ('EM-C800','medium',36,500,50,47,7,'DLL',true,0.0070,0.0700,'allegato 2.PNG'),
  ('EM-C800','medium',36,1000,100,55,8.5,'DLL',true,0.0070,0.0700,'allegato 2.PNG'),
  ('EM-C800','medium',36,2000,200,71,11,'DLL',true,0.0070,0.0700,'allegato 2.PNG'),
  ('EM-C800','medium',36,3000,300,86,13.5,'DLL',true,0.0070,0.0700,'allegato 2.PNG'),
  ('EM-C800','medium',60,500,50,34,5,'DLL',true,0.0070,0.0700,'allegato 2.PNG'),
  ('EM-C800','medium',60,1000,100,42,6.5,'DLL',true,0.0070,0.0700,'allegato 2.PNG'),
  ('EM-C800','medium',60,2000,200,59,9,'DLL',true,0.0070,0.0700,'allegato 2.PNG'),
  ('EM-C800','medium',60,3000,300,76,12,'DLL',true,0.0070,0.0700,'allegato 2.PNG'),
  ('EM-C800','full',36,500,50,56,8.5,'DLL',true,0.0070,0.0700,'allegato 2.PNG'),
  ('EM-C800','full',36,1000,100,64,10,'DLL',true,0.0070,0.0700,'allegato 2.PNG'),
  ('EM-C800','full',36,2000,200,80,12.5,'DLL',true,0.0070,0.0700,'allegato 2.PNG'),
  ('EM-C800','full',36,3000,300,95,15,'DLL',true,0.0070,0.0700,'allegato 2.PNG'),
  ('EM-C800','full',60,500,50,40,6,'DLL',true,0.0070,0.0700,'allegato 2.PNG'),
  ('EM-C800','full',60,1000,100,48,7.5,'DLL',true,0.0070,0.0700,'allegato 2.PNG'),
  ('EM-C800','full',60,2000,200,65,10,'DLL',true,0.0070,0.0700,'allegato 2.PNG'),
  ('EM-C800','full',60,3000,300,82,13,'DLL',true,0.0070,0.0700,'allegato 2.PNG'),
  ('EM-C8100','full',36,500,50,78,12,'DLL',true,0.0080,0.0760,'allegato 2.PNG'),
  ('EM-C8100','full',36,1000,100,87,13.5,'DLL',true,0.0080,0.0760,'allegato 2.PNG'),
  ('EM-C8100','full',36,2000,200,104,16,'DLL',true,0.0080,0.0760,'allegato 2.PNG'),
  ('EM-C8100','full',36,3000,300,121,18.5,'DLL',true,0.0080,0.0760,'allegato 2.PNG'),
  ('EM-C8100','full',60,500,50,54,8.5,'DLL',true,0.0080,0.0760,'allegato 2.PNG'),
  ('EM-C8100','full',60,1000,100,64,10,'DLL',true,0.0080,0.0760,'allegato 2.PNG'),
  ('EM-C8100','full',60,2000,200,82,12.5,'DLL',true,0.0080,0.0760,'allegato 2.PNG'),
  ('EM-C8100','full',60,3000,300,101,15.5,'DLL',true,0.0080,0.0760,'allegato 2.PNG'),
  ('EM-C8101','full',36,500,50,107,16.5,'DLL',true,0.0080,0.0760,'allegato 2.PNG'),
  ('EM-C8101','full',36,1000,100,115,18,'DLL',true,0.0080,0.0760,'allegato 2.PNG'),
  ('EM-C8101','full',36,2000,200,132,20.5,'DLL',true,0.0080,0.0760,'allegato 2.PNG'),
  ('EM-C8101','full',36,3000,300,150,23,'DLL',true,0.0080,0.0760,'allegato 2.PNG'),
  ('EM-C8101','full',60,500,50,73,11.5,'DLL',true,0.0080,0.0760,'allegato 2.PNG'),
  ('EM-C8101','full',60,1000,100,82,13,'DLL',true,0.0080,0.0760,'allegato 2.PNG'),
  ('EM-C8101','full',60,2000,200,101,15.5,'DLL',true,0.0080,0.0760,'allegato 2.PNG'),
  ('EM-C8101','full',60,3000,300,119,18,'DLL',true,0.0080,0.0760,'allegato 2.PNG')
ON CONFLICT ON CONSTRAINT uq_dottore_rate_unique DO NOTHING;

ALTER TABLE public.dottore_preventivi
  ADD COLUMN IF NOT EXISTS billing_periodicity text NOT NULL DEFAULT 'trimestrale',
  ADD COLUMN IF NOT EXISTS included_copies_mono_period integer,
  ADD COLUMN IF NOT EXISTS included_copies_color_period integer,
  ADD COLUMN IF NOT EXISTS excess_cost_mono numeric(6,4),
  ADD COLUMN IF NOT EXISTS excess_cost_color numeric(6,4);

ALTER TABLE public.dottore_preventivi
  DROP CONSTRAINT IF EXISTS dottore_preventivi_billing_periodicity_check;
ALTER TABLE public.dottore_preventivi
  ADD CONSTRAINT dottore_preventivi_billing_periodicity_check
  CHECK (billing_periodicity IN ('mensile','trimestrale','semestrale','annuale'));

CREATE OR REPLACE FUNCTION public.dottore_validate_excess_costs()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_min_mono numeric(6,4);
  v_min_color numeric(6,4);
BEGIN
  IF NEW.rate_id IS NOT NULL THEN
    SELECT min_cost_per_copy_mono, min_cost_per_copy_color
      INTO v_min_mono, v_min_color
      FROM public.dottore_rental_rates
     WHERE id = NEW.rate_id;

    IF v_min_mono IS NOT NULL AND NEW.excess_cost_mono IS NOT NULL
       AND NEW.excess_cost_mono < v_min_mono THEN
      RAISE EXCEPTION 'Costo copia mono eccedente (% €) inferiore al minimo di listino (% €)',
        NEW.excess_cost_mono, v_min_mono;
    END IF;

    IF v_min_color IS NOT NULL AND NEW.excess_cost_color IS NOT NULL
       AND NEW.excess_cost_color < v_min_color THEN
      RAISE EXCEPTION 'Costo copia colore eccedente (% €) inferiore al minimo di listino (% €)',
        NEW.excess_cost_color, v_min_color;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_dottore_validate_excess_costs ON public.dottore_preventivi;
CREATE TRIGGER trg_dottore_validate_excess_costs
BEFORE INSERT OR UPDATE OF excess_cost_mono, excess_cost_color, rate_id
ON public.dottore_preventivi
FOR EACH ROW EXECUTE FUNCTION public.dottore_validate_excess_costs();
