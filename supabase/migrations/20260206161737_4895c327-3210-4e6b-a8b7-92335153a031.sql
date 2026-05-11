-- Add bank fields to companies table for wire transfer payments
ALTER TABLE companies ADD COLUMN IF NOT EXISTS bank_name text;
ALTER TABLE companies ADD COLUMN IF NOT EXISTS bank_iban text;
ALTER TABLE companies ADD COLUMN IF NOT EXISTS bank_bic text;
ALTER TABLE companies ADD COLUMN IF NOT EXISTS bank_beneficiary text;