-- Aggiungere colonna per nome AI nelle impostazioni aziendali
ALTER TABLE companies ADD COLUMN IF NOT EXISTS ai_assistant_name text DEFAULT 'Sara';