
ALTER TABLE public.contracts ADD COLUMN IF NOT EXISTS threshold_type_mono TEXT DEFAULT 'relative';
ALTER TABLE public.contracts ADD COLUMN IF NOT EXISTS threshold_type_color TEXT DEFAULT 'relative';

-- Migrate existing data: if threshold_type is 'absolute', set both mono and color to 'absolute'
UPDATE public.contracts 
SET threshold_type_mono = threshold_type, threshold_type_color = threshold_type
WHERE threshold_type IS NOT NULL;
