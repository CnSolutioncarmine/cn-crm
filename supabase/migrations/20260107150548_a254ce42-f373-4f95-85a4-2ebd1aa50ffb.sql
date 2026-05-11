-- Add tipo_spedizione column to shipments table
ALTER TABLE public.shipments 
ADD COLUMN tipo_spedizione text NOT NULL DEFAULT 'toner' 
CHECK (tipo_spedizione IN ('toner', 'cancelleria'));

-- Add tipo_spedizione column to shipment_history table
ALTER TABLE public.shipment_history 
ADD COLUMN tipo_spedizione text NOT NULL DEFAULT 'toner' 
CHECK (tipo_spedizione IN ('toner', 'cancelleria'));