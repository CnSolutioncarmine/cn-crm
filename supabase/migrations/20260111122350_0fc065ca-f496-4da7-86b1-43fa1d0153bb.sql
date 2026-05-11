-- Add commission_percentage column to employees for sales representatives
ALTER TABLE public.employees 
ADD COLUMN commission_percentage decimal(5,2) DEFAULT NULL;

-- Add comment for documentation
COMMENT ON COLUMN public.employees.commission_percentage IS 'Commission percentage on contract margin for sales representatives (commerciale role)';