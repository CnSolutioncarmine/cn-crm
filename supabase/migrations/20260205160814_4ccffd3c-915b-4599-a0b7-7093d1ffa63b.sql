-- Estensione tabella clients con nuovi campi aziendali
ALTER TABLE clients ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS phone2 text;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS website text;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS ateco_code text;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS foundation_date date;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS activity_start_date date;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS employee_count integer;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS revenue_year integer;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS revenue_amount decimal(15,2);
ALTER TABLE clients ADD COLUMN IF NOT EXISTS revenue_trend text;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS rea_number text;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS rea_date date;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS rea_province text;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS share_capital_approved decimal(15,2);
ALTER TABLE clients ADD COLUMN IF NOT EXISTS share_capital_subscribed decimal(15,2);
ALTER TABLE clients ADD COLUMN IF NOT EXISTS share_capital_paid decimal(15,2);
ALTER TABLE clients ADD COLUMN IF NOT EXISTS representative1_name text;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS representative1_role text;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS representative1_fiscal_code text;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS representative2_name text;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS representative2_role text;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS representative2_fiscal_code text;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS belongs_to_group boolean DEFAULT false;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS group_name text;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS agent_id uuid REFERENCES employees(id);

-- Collegamento contatti-sedi
ALTER TABLE client_contacts ADD COLUMN IF NOT EXISTS location_id uuid 
  REFERENCES client_locations(id) ON DELETE SET NULL;

-- Indice per migliorare le query sui contatti per sede
CREATE INDEX IF NOT EXISTS idx_client_contacts_location_id ON client_contacts(location_id);