-- Add bank_practice_number column to contracts table for noleggio_finanziato contracts
ALTER TABLE contracts ADD COLUMN IF NOT EXISTS bank_practice_number TEXT;