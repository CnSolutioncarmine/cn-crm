
-- Add line_index to rental_quote_services so services are per-line
ALTER TABLE public.rental_quote_services
ADD COLUMN line_index INTEGER NOT NULL DEFAULT 0;

-- Add line_index to sales_quote_services so services are per-line
ALTER TABLE public.sales_quote_services
ADD COLUMN line_index INTEGER NOT NULL DEFAULT 0;

-- Drop old index and create composite for better queries
CREATE INDEX idx_rental_quote_services_quote_line ON public.rental_quote_services(quote_id, line_index);
CREATE INDEX idx_sales_quote_services_quote_line ON public.sales_quote_services(quote_id, line_index);
