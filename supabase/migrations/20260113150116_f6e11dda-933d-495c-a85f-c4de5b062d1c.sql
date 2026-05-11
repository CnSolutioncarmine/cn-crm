-- Aggiungere campo sede al contratto
ALTER TABLE contracts ADD COLUMN IF NOT EXISTS location_id uuid REFERENCES client_locations(id);

-- Aggiungere campi per accumulo copie non utilizzate
ALTER TABLE contracts ADD COLUMN IF NOT EXISTS copy_rollover boolean DEFAULT false;
ALTER TABLE contracts ADD COLUMN IF NOT EXISTS rollover_copies_bw integer DEFAULT 0;
ALTER TABLE contracts ADD COLUMN IF NOT EXISTS rollover_copies_color integer DEFAULT 0;

-- Aggiungere campi per gestione sospensione avanzata
ALTER TABLE contracts ADD COLUMN IF NOT EXISTS suspension_start date;
ALTER TABLE contracts ADD COLUMN IF NOT EXISTS suspension_end date;
ALTER TABLE contracts ADD COLUMN IF NOT EXISTS suspension_reason text;

-- Aggiungere campo per riferimento al contratto precedente (per rinnovi)
ALTER TABLE contracts ADD COLUMN IF NOT EXISTS previous_contract_id uuid REFERENCES contracts(id);