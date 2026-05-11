
CREATE OR REPLACE FUNCTION public.derive_snmp_codes(
  p_brand text,
  p_consumable_type text,
  p_color text DEFAULT NULL
)
RETURNS text[]
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  ctype text := lower(coalesce(p_consumable_type, ''));
  color text := lower(coalesce(p_color, ''));
  base_desc text := '1.3.6.1.2.1.43.11.1.1.6.1.';
  base_lvl  text := '1.3.6.1.2.1.43.11.1.1.9.1.';
  -- normalize family: toner | ink | drum | waste | fuser | maintenance | belt
  family text;
  -- normalize color slot: 1=black, 3=cyan, 4=magenta, 5=yellow
  slot int;
BEGIN
  -- Determine family
  IF ctype LIKE 'toner%' THEN family := 'toner';
  ELSIF ctype LIKE 'ink%' THEN family := 'ink';
  ELSIF ctype LIKE 'drum%' THEN family := 'drum';
  ELSIF ctype = 'waste_toner' THEN family := 'waste';
  ELSIF ctype = 'fuser' THEN family := 'fuser';
  ELSIF ctype = 'maintenance_kit' THEN family := 'maintenance';
  ELSIF ctype = 'belt' THEN family := 'belt';
  ELSE family := '';
  END IF;

  -- Determine color slot from explicit suffix in type, else from color column
  IF ctype LIKE '%_black' OR color IN ('nero','black','bk','k') THEN slot := 1;
  ELSIF ctype LIKE '%_cyan' OR color IN ('ciano','cyan','c') THEN slot := 3;
  ELSIF ctype LIKE '%_magenta' OR color IN ('magenta','m') THEN slot := 4;
  ELSIF ctype LIKE '%_yellow' OR color IN ('giallo','yellow','y') THEN slot := 5;
  ELSE slot := NULL;
  END IF;

  IF family IN ('toner','ink') THEN
    IF slot IS NULL THEN
      slot := 1; -- default to black if unspecified
    END IF;
    RETURN ARRAY[base_desc || slot::text, base_lvl || slot::text];
  ELSIF family = 'drum' THEN
    IF slot IS NULL THEN
      RETURN ARRAY[base_desc || '6', base_lvl || '6'];
    END IF;
    -- drums: 6=K,7=C,8=M,9=Y
    RETURN ARRAY[base_desc || (5 + CASE slot WHEN 1 THEN 1 WHEN 3 THEN 2 WHEN 4 THEN 3 WHEN 5 THEN 4 END)::text,
                 base_lvl  || (5 + CASE slot WHEN 1 THEN 1 WHEN 3 THEN 2 WHEN 4 THEN 3 WHEN 5 THEN 4 END)::text];
  ELSIF family = 'waste' THEN
    RETURN ARRAY[base_desc || '10', base_lvl || '10'];
  ELSIF family = 'fuser' THEN
    RETURN ARRAY[base_desc || '11'];
  ELSIF family = 'maintenance' THEN
    RETURN ARRAY[base_desc || '12'];
  ELSIF family = 'belt' THEN
    RETURN ARRAY[base_desc || '13'];
  END IF;

  RETURN ARRAY[]::text[];
END;
$$;

-- Update trigger to pass color
CREATE OR REPLACE FUNCTION public.consumable_spec_auto_fill()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  derived_models text[];
  derived_snmp text[];
BEGIN
  derived_models := derive_compatible_models(NEW.brand, NEW.part_number, NEW.description);
  IF array_length(derived_models, 1) IS NOT NULL THEN
    NEW.compatible_models := derived_models;
  END IF;

  derived_snmp := derive_snmp_codes(NEW.brand, NEW.consumable_type::text, NEW.color);
  derived_snmp := enrich_snmp_from_agent(NEW.part_number, derived_snmp);

  IF array_length(derived_snmp, 1) IS NOT NULL THEN
    NEW.snmp_codes := derived_snmp;
  END IF;

  RETURN NEW;
END;
$$;

-- Re-trigger all rows
UPDATE public.consumable_specifications SET part_number = part_number;
