
ALTER TABLE public.consumable_specifications
ADD COLUMN snmp_codes text[] DEFAULT '{}';

COMMENT ON COLUMN public.consumable_specifications.snmp_codes IS 'Array of SNMP supply_description codes that match this consumable (e.g. TN3480, TN-3480)';

CREATE INDEX idx_consumable_specs_snmp_codes ON public.consumable_specifications USING GIN(snmp_codes);
