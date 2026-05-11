ALTER TABLE public.sales_commissions ADD COLUMN commission_type text NOT NULL DEFAULT 'noleggio';
ALTER TABLE public.sales_commissions ADD COLUMN termini_pagamento text;