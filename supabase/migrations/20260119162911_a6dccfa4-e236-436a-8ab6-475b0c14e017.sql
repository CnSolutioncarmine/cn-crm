-- Add is_bank_billed flag to copy_billing_rows (for fees billed by bank, not us)
ALTER TABLE public.copy_billing_rows 
ADD COLUMN is_bank_billed BOOLEAN DEFAULT false;