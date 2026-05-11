-- Add da_spedire fields to shipments table
ALTER TABLE public.shipments
ADD COLUMN IF NOT EXISTS toner_nero_da_spedire boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS toner_magenta_da_spedire boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS toner_giallo_da_spedire boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS toner_ciano_da_spedire boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS vaschetta_da_spedire boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS tamburo_da_spedire boolean DEFAULT false;

-- Add da_spedire fields to shipment_history table
ALTER TABLE public.shipment_history
ADD COLUMN IF NOT EXISTS toner_nero_da_spedire boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS toner_magenta_da_spedire boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS toner_giallo_da_spedire boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS toner_ciano_da_spedire boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS vaschetta_da_spedire boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS tamburo_da_spedire boolean DEFAULT false;