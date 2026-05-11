-- Add matricola and modello fields to shipments table
ALTER TABLE public.shipments
ADD COLUMN IF NOT EXISTS matricola text,
ADD COLUMN IF NOT EXISTS modello text;

-- Add matricola and modello fields to shipment_history table
ALTER TABLE public.shipment_history
ADD COLUMN IF NOT EXISTS matricola text,
ADD COLUMN IF NOT EXISTS modello text;