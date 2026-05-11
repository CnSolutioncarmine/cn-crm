
-- ============================================================================
-- Auto-match consumable_specifications: compatible_models + snmp_codes
-- ============================================================================

-- Function: derive compatible models from part number
CREATE OR REPLACE FUNCTION public.derive_compatible_models(
  p_brand text,
  p_part_number text,
  p_description text DEFAULT ''
)
RETURNS text[]
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  pn text := upper(coalesce(p_part_number, ''));
  brand text := upper(coalesce(p_brand, ''));
BEGIN
  -- ============= EPSON FAMILIES =============
  -- T11P* (T11P1/T11P2/T11P3/T11P4) → only EM-C800 series
  IF pn ~ '^T11P[0-9]' OR pn ~ 'T11P[0-9]' THEN
    RETURN ARRAY['EPSON EM-C800 SERIES'];
  END IF;

  -- T887x (T8871/T8872/T8873/T8874) → WF-C17590
  IF pn ~ 'T887[0-9]' THEN
    RETURN ARRAY['EPSON WF-C17590 SERIES'];
  END IF;

  -- T964x/T965x/T966x (Black Ink Supply Unit) → WF-M5299/M5799
  IF pn ~ 'T96[456][0-9]' OR pn ~ 'C13T96[456]' THEN
    RETURN ARRAY['EPSON WF-M5299 SERIES', 'EPSON WF-M5799 SERIES'];
  END IF;

  -- T838x → WF-R5190/R5690
  IF pn ~ 'T838[0-9]' OR pn ~ 'C13T838' THEN
    RETURN ARRAY['EPSON WF-R5190 SERIES', 'EPSON WF-R5690 SERIES'];
  END IF;

  -- T01D* → WF-C579R / WF-C5890
  IF pn ~ 'T01D[0-9]' OR pn ~ 'C13T01D' THEN
    RETURN ARRAY['EPSON WF-C579R SERIES', 'EPSON WF-C5890 SERIES'];
  END IF;

  -- T06B*/T06C* → WF-C5390/C5890
  IF pn ~ 'T06[BC][0-9]' OR pn ~ 'C13T06[BC]' THEN
    RETURN ARRAY['EPSON WF-C5390 SERIES', 'EPSON WF-C5890 SERIES'];
  END IF;

  -- C8100/C8190 → WF-C8100/C8190
  IF pn ~ 'C81[09]0' THEN
    RETURN ARRAY['EPSON WF-C8100 SERIES', 'EPSON WF-C8190 SERIES'];
  END IF;

  -- C8600/C8610/C8690 → WF-C8610/C8690
  IF pn ~ 'C86[019]0' OR pn ~ 'C13T11[PQR]' THEN
    RETURN ARRAY['EPSON WF-C8610 SERIES', 'EPSON WF-C8690 SERIES'];
  END IF;

  -- ============= BROTHER FAMILIES =============
  -- DR-3400 → DCP/HL/MFC L8xxx
  IF pn ~ '^DR-?34' THEN
    RETURN ARRAY['BROTHER HL-L8250CDN', 'BROTHER HL-L8350CDW', 'BROTHER MFC-L8650CDW', 'BROTHER MFC-L8850CDW', 'BROTHER DCP-L8400CDN', 'BROTHER DCP-L8450CDW'];
  END IF;
  -- TN-247 → HL-L3210/MFC-L3750
  IF pn ~ 'TN-?247' THEN
    RETURN ARRAY['BROTHER HL-L3210CW', 'BROTHER HL-L3270CDW', 'BROTHER MFC-L3750CDW', 'BROTHER DCP-L3550CDW'];
  END IF;
  -- TN-423 → HL-L8260/MFC-L8690
  IF pn ~ 'TN-?423' THEN
    RETURN ARRAY['BROTHER HL-L8260CDW', 'BROTHER HL-L8360CDW', 'BROTHER MFC-L8690CDW', 'BROTHER MFC-L8900CDW'];
  END IF;
  -- TN-3520/3480 → HL-L5xxx/L6xxx
  IF pn ~ 'TN-?(3480|3520|3030)' THEN
    RETURN ARRAY['BROTHER HL-L5100DN', 'BROTHER HL-L5200DW', 'BROTHER HL-L6300DW', 'BROTHER MFC-L5750DW', 'BROTHER MFC-L6800DW'];
  END IF;

  -- ============= TOSHIBA FAMILIES =============
  -- T-FC30 → e-STUDIO 2050C/2550C
  IF pn ~ 'T-?FC30' OR pn ~ '^FC30' THEN
    RETURN ARRAY['TOSHIBA e-STUDIO 2050C', 'TOSHIBA e-STUDIO 2550C'];
  END IF;
  -- T-FC50 → 2555C/3055C/3555C/4555C/5055C
  IF pn ~ 'T-?FC50' THEN
    RETURN ARRAY['TOSHIBA e-STUDIO 2555C', 'TOSHIBA e-STUDIO 3055C', 'TOSHIBA e-STUDIO 3555C', 'TOSHIBA e-STUDIO 4555C', 'TOSHIBA e-STUDIO 5055C'];
  END IF;
  -- T-FC505 → 2505AC/3005AC/3505AC/4505AC/5005AC
  IF pn ~ 'T-?FC505' THEN
    RETURN ARRAY['TOSHIBA e-STUDIO 2505AC', 'TOSHIBA e-STUDIO 3005AC', 'TOSHIBA e-STUDIO 3505AC', 'TOSHIBA e-STUDIO 4505AC', 'TOSHIBA e-STUDIO 5005AC'];
  END IF;
  -- T-FC415 → 2515AC/3015AC/3515AC/4515AC/5015AC
  IF pn ~ 'T-?FC415' THEN
    RETURN ARRAY['TOSHIBA e-STUDIO 2515AC', 'TOSHIBA e-STUDIO 3015AC', 'TOSHIBA e-STUDIO 3515AC', 'TOSHIBA e-STUDIO 4515AC', 'TOSHIBA e-STUDIO 5015AC'];
  END IF;
  -- T-FC330 → 330AC/400AC
  IF pn ~ 'T-?FC330' THEN
    RETURN ARRAY['TOSHIBA e-STUDIO 330AC', 'TOSHIBA e-STUDIO 400AC'];
  END IF;
  -- T-FC556 → 5516AC/6516AC/7516AC
  IF pn ~ 'T-?FC556' THEN
    RETURN ARRAY['TOSHIBA e-STUDIO 5516AC', 'TOSHIBA e-STUDIO 6516AC', 'TOSHIBA e-STUDIO 7516AC'];
  END IF;
  -- T-2802 → mono 2802AM/2802AF
  IF pn ~ 'T-?2802' THEN
    RETURN ARRAY['TOSHIBA e-STUDIO 2802AM', 'TOSHIBA e-STUDIO 2802AF'];
  END IF;
  -- T-4710 → 477S/527S
  IF pn ~ 'T-?4710' THEN
    RETURN ARRAY['TOSHIBA e-STUDIO 477S', 'TOSHIBA e-STUDIO 527S'];
  END IF;
  -- T-5070 → 257/307/357/457/507
  IF pn ~ 'T-?5070' THEN
    RETURN ARRAY['TOSHIBA e-STUDIO 257', 'TOSHIBA e-STUDIO 307', 'TOSHIBA e-STUDIO 357', 'TOSHIBA e-STUDIO 457', 'TOSHIBA e-STUDIO 507'];
  END IF;
  -- T-6510 → 5508A/6508A/7508A/8508A
  IF pn ~ 'T-?6510' THEN
    RETURN ARRAY['TOSHIBA e-STUDIO 5508A', 'TOSHIBA e-STUDIO 6508A', 'TOSHIBA e-STUDIO 7508A', 'TOSHIBA e-STUDIO 8508A'];
  END IF;

  -- ============= KONICA MINOLTA =============
  -- TN-216/TN-319 → bizhub C220/C280/C360
  IF pn ~ 'TN-?216' OR pn ~ 'TN-?319' THEN
    RETURN ARRAY['KONICA MINOLTA BIZHUB C220', 'KONICA MINOLTA BIZHUB C280', 'KONICA MINOLTA BIZHUB C360'];
  END IF;
  -- TN-324 → C258/C308/C368
  IF pn ~ 'TN-?324' THEN
    RETURN ARRAY['KONICA MINOLTA BIZHUB C258', 'KONICA MINOLTA BIZHUB C308', 'KONICA MINOLTA BIZHUB C368'];
  END IF;
  -- TN-512/513 → C454/C554
  IF pn ~ 'TN-?51[23]' THEN
    RETURN ARRAY['KONICA MINOLTA BIZHUB C454', 'KONICA MINOLTA BIZHUB C554'];
  END IF;

  -- ============= XEROX =============
  -- 106R → varie WorkCentre/VersaLink
  IF pn ~ '106R0[12][0-9]{3}' THEN
    RETURN ARRAY['XEROX VERSALINK', 'XEROX WORKCENTRE'];
  END IF;

  -- ============= SAMSUNG =============
  IF pn ~ 'CLT-K' OR pn ~ 'MLT-D' THEN
    RETURN ARRAY['SAMSUNG XPRESS', 'SAMSUNG PROXPRESS'];
  END IF;

  -- ============= HP =============
  -- CF/CE/CB toner cartridges → LaserJet generic
  IF pn ~ '^(CF|CE|CB|Q)[0-9]{3,4}' THEN
    RETURN ARRAY['HP LASERJET'];
  END IF;

  -- Default: empty (no confident match)
  RETURN ARRAY[]::text[];
END;
$$;

-- Function: derive standard SNMP OIDs by brand + consumable_type
CREATE OR REPLACE FUNCTION public.derive_snmp_codes(
  p_brand text,
  p_consumable_type text
)
RETURNS text[]
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  brand text := upper(coalesce(p_brand, ''));
  ctype text := lower(coalesce(p_consumable_type, ''));
  -- Standard Printer-MIB (RFC 3805) OID indexes used by virtually all vendors
  -- 1.3.6.1.2.1.43.11.1.1.6.1.N → supply description (name)
  -- 1.3.6.1.2.1.43.11.1.1.9.1.N → supply current level
  -- 1.3.6.1.2.1.43.11.1.1.8.1.N → supply max level
  -- N = supply slot index; convention: 1=K, 2=K2 (or first color), 3=C, 4=M, 5=Y
  base_desc text := '1.3.6.1.2.1.43.11.1.1.6.1.';
  base_lvl text := '1.3.6.1.2.1.43.11.1.1.9.1.';
BEGIN
  CASE ctype
    WHEN 'toner_black', 'ink_black' THEN
      RETURN ARRAY[base_desc || '1', base_lvl || '1'];
    WHEN 'toner_cyan', 'ink_cyan' THEN
      RETURN ARRAY[base_desc || '3', base_lvl || '3'];
    WHEN 'toner_magenta', 'ink_magenta' THEN
      RETURN ARRAY[base_desc || '4', base_lvl || '4'];
    WHEN 'toner_yellow', 'ink_yellow' THEN
      RETURN ARRAY[base_desc || '5', base_lvl || '5'];
    WHEN 'drum_black' THEN
      RETURN ARRAY['1.3.6.1.2.1.43.11.1.1.6.1.6', '1.3.6.1.2.1.43.11.1.1.9.1.6'];
    WHEN 'drum_cyan' THEN
      RETURN ARRAY['1.3.6.1.2.1.43.11.1.1.6.1.7', '1.3.6.1.2.1.43.11.1.1.9.1.7'];
    WHEN 'drum_magenta' THEN
      RETURN ARRAY['1.3.6.1.2.1.43.11.1.1.6.1.8', '1.3.6.1.2.1.43.11.1.1.9.1.8'];
    WHEN 'drum_yellow' THEN
      RETURN ARRAY['1.3.6.1.2.1.43.11.1.1.6.1.9', '1.3.6.1.2.1.43.11.1.1.9.1.9'];
    WHEN 'drum' THEN
      RETURN ARRAY['1.3.6.1.2.1.43.11.1.1.6.1.6'];
    WHEN 'waste_toner' THEN
      RETURN ARRAY['1.3.6.1.2.1.43.11.1.1.6.1.10', '1.3.6.1.2.1.43.11.1.1.9.1.10'];
    WHEN 'fuser' THEN
      RETURN ARRAY['1.3.6.1.2.1.43.11.1.1.6.1.11'];
    WHEN 'maintenance_kit' THEN
      RETURN ARRAY['1.3.6.1.2.1.43.11.1.1.6.1.12'];
    WHEN 'belt' THEN
      RETURN ARRAY['1.3.6.1.2.1.43.11.1.1.6.1.13'];
    ELSE
      RETURN ARRAY[]::text[];
  END CASE;
END;
$$;

-- Function: enrich snmp_codes with real OIDs observed by the agent for that part_number
CREATE OR REPLACE FUNCTION public.enrich_snmp_from_agent(
  p_part_number text,
  p_existing text[]
)
RETURNS text[]
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
DECLARE
  observed text[];
  result text[] := coalesce(p_existing, ARRAY[]::text[]);
  pn text := upper(coalesce(p_part_number, ''));
BEGIN
  IF pn = '' THEN
    RETURN result;
  END IF;

  -- Get OIDs whose raw_value contains the part_number (case-insensitive)
  SELECT array_agg(DISTINCT oid)
    INTO observed
  FROM agent_raw_readings
  WHERE upper(raw_value) LIKE '%' || pn || '%'
    AND oid LIKE '1.3.6.1.2.1.43.11.%';

  IF observed IS NOT NULL THEN
    -- Merge unique
    SELECT array_agg(DISTINCT x)
      INTO result
    FROM unnest(result || observed) AS x;
  END IF;

  RETURN result;
END;
$$;

-- Trigger function: auto-fill compatible_models and snmp_codes
CREATE OR REPLACE FUNCTION public.consumable_spec_auto_fill()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  derived_models text[];
  derived_snmp text[];
BEGIN
  -- Derive models if empty or on insert
  derived_models := derive_compatible_models(NEW.brand, NEW.part_number, NEW.description);
  IF array_length(derived_models, 1) IS NOT NULL THEN
    -- Always overwrite when we have a confident match (per user request: retroactive fix)
    NEW.compatible_models := derived_models;
  END IF;

  -- Derive base SNMP codes from type
  derived_snmp := derive_snmp_codes(NEW.brand, NEW.consumable_type::text);
  -- Enrich with agent-observed OIDs for that part_number
  derived_snmp := enrich_snmp_from_agent(NEW.part_number, derived_snmp);

  IF array_length(derived_snmp, 1) IS NOT NULL THEN
    NEW.snmp_codes := derived_snmp;
  END IF;

  RETURN NEW;
END;
$$;

-- Drop existing trigger if any and recreate
DROP TRIGGER IF EXISTS trg_consumable_spec_auto_fill ON public.consumable_specifications;
CREATE TRIGGER trg_consumable_spec_auto_fill
  BEFORE INSERT OR UPDATE OF brand, part_number, description, consumable_type
  ON public.consumable_specifications
  FOR EACH ROW
  EXECUTE FUNCTION public.consumable_spec_auto_fill();

-- ============================================================================
-- ONE-SHOT RETROACTIVE RECALCULATION for all 279 existing records
-- ============================================================================
-- Bumping updated_at triggers BEFORE UPDATE OF on the relevant columns? No,
-- we listed specific cols. So we issue a no-op update on part_number to itself,
-- which DOES fire because it's in the column list.
UPDATE public.consumable_specifications
SET part_number = part_number;
