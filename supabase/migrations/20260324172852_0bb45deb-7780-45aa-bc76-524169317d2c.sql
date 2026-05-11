ALTER TABLE public.contract_machines 
ADD COLUMN ownership_type TEXT DEFAULT 'company' 
CHECK (ownership_type IN ('company', 'bank', 'client'));

COMMENT ON COLUMN public.contract_machines.ownership_type IS 'Proprietà del bene: company = CN Solution (noleggio diretto), bank = Banca (noleggio finanziato), client = Cliente (acquistato)';