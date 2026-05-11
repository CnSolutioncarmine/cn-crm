-- Add missing internal_notes column to invoices table
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS internal_notes TEXT;