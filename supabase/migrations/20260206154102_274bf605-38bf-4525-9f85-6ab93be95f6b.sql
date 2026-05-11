-- Create payments tracking table
CREATE TABLE public.payments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_id UUID REFERENCES public.companies(id),
  client_id UUID REFERENCES public.clients(id),
  
  -- Payment details
  amount DECIMAL(10,2) NOT NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'EUR',
  status VARCHAR(50) NOT NULL DEFAULT 'pending',
  payment_method VARCHAR(50),
  
  -- Stripe references
  stripe_payment_intent_id VARCHAR(255),
  stripe_checkout_session_id VARCHAR(255),
  stripe_payment_link_id VARCHAR(255),
  stripe_customer_id VARCHAR(255),
  
  -- Reference to what's being paid
  reference_type VARCHAR(50) NOT NULL, -- 'ticket', 'invoice', 'quote', 'manual'
  reference_id UUID,
  reference_number VARCHAR(100),
  
  -- Description and notes
  description TEXT,
  notes TEXT,
  
  -- Payment link tracking
  payment_link_url TEXT,
  payment_link_expires_at TIMESTAMP WITH TIME ZONE,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  paid_at TIMESTAMP WITH TIME ZONE,
  expires_at TIMESTAMP WITH TIME ZONE,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  -- Who created it
  created_by UUID REFERENCES auth.users(id)
);

-- Enable RLS
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

-- RLS policies - company users can view their payments
CREATE POLICY "Users can view company payments" 
ON public.payments 
FOR SELECT 
USING (
  company_id IN (
    SELECT company_id FROM public.employees WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can create payments for their company" 
ON public.payments 
FOR INSERT 
WITH CHECK (
  company_id IN (
    SELECT company_id FROM public.employees WHERE user_id = auth.uid()
  )
);

CREATE POLICY "Users can update company payments" 
ON public.payments 
FOR UPDATE 
USING (
  company_id IN (
    SELECT company_id FROM public.employees WHERE user_id = auth.uid()
  )
);

-- Indexes for performance
CREATE INDEX idx_payments_company ON public.payments(company_id);
CREATE INDEX idx_payments_client ON public.payments(client_id);
CREATE INDEX idx_payments_reference ON public.payments(reference_type, reference_id);
CREATE INDEX idx_payments_stripe_session ON public.payments(stripe_checkout_session_id);
CREATE INDEX idx_payments_status ON public.payments(status);

-- Updated at trigger
CREATE TRIGGER update_payments_updated_at
BEFORE UPDATE ON public.payments
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Add comment
COMMENT ON TABLE public.payments IS 'Tracks all payments including tickets, invoices, and manual payment links';