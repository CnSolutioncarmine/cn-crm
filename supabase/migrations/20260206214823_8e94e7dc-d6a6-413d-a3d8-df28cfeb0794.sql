-- Create appointments table for customer booking
CREATE TABLE public.customer_appointments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  client_id UUID REFERENCES public.clients(id),
  customer_user_id UUID REFERENCES public.customer_users(id),
  machine_id UUID REFERENCES public.machines(id),
  ticket_id UUID REFERENCES public.tickets(id),
  company_id UUID REFERENCES public.companies(id),
  appointment_date DATE NOT NULL,
  time_slot VARCHAR(20) NOT NULL, -- 'morning', 'afternoon', 'specific_time'
  specific_time TIME,
  problem_type VARCHAR(100),
  problem_description TEXT,
  urgency VARCHAR(20) DEFAULT 'normal', -- 'normal', 'high', 'urgent'
  estimated_duration_hours DECIMAL(4,2) DEFAULT 1,
  status VARCHAR(30) DEFAULT 'pending', -- 'pending', 'confirmed', 'assigned', 'completed', 'cancelled'
  assigned_technician_id UUID REFERENCES public.employees(id),
  confirmed_at TIMESTAMP WITH TIME ZONE,
  cancelled_at TIMESTAMP WITH TIME ZONE,
  cancellation_reason TEXT,
  customer_notes TEXT,
  internal_notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.customer_appointments ENABLE ROW LEVEL SECURITY;

-- Customers can view and create their own appointments
CREATE POLICY "Customers can view own appointments"
  ON public.customer_appointments
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.customer_users cu
      WHERE cu.client_id = customer_appointments.client_id
      AND cu.user_id = auth.uid()
    )
  );

CREATE POLICY "Customers can create appointments"
  ON public.customer_appointments
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.customer_users cu
      WHERE cu.client_id = customer_appointments.client_id
      AND cu.user_id = auth.uid()
    )
  );

CREATE POLICY "Customers can update own pending appointments"
  ON public.customer_appointments
  FOR UPDATE
  USING (
    status = 'pending' AND
    EXISTS (
      SELECT 1 FROM public.customer_users cu
      WHERE cu.client_id = customer_appointments.client_id
      AND cu.user_id = auth.uid()
    )
  );

-- Employees can manage all appointments in their company
CREATE POLICY "Employees can manage company appointments"
  ON public.customer_appointments
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.user_id = auth.uid()
      AND e.company_id = customer_appointments.company_id
    )
  );

-- Create WhatsApp conversations table for customer chat
CREATE TABLE public.whatsapp_customer_conversations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  phone_number VARCHAR(20) NOT NULL,
  client_id UUID REFERENCES public.clients(id),
  customer_user_id UUID REFERENCES public.customer_users(id),
  company_id UUID REFERENCES public.companies(id),
  last_message_at TIMESTAMP WITH TIME ZONE,
  ai_conversation_id UUID REFERENCES public.customer_ai_conversations(id),
  status VARCHAR(20) DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- WhatsApp messages table
CREATE TABLE public.whatsapp_messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES public.whatsapp_customer_conversations(id) ON DELETE CASCADE,
  whatsapp_message_id VARCHAR(100),
  direction VARCHAR(10) NOT NULL, -- 'inbound', 'outbound'
  message_type VARCHAR(20) DEFAULT 'text', -- 'text', 'image', 'document'
  content TEXT,
  media_url TEXT,
  status VARCHAR(20) DEFAULT 'sent', -- 'sent', 'delivered', 'read', 'failed'
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.whatsapp_customer_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_messages ENABLE ROW LEVEL SECURITY;

-- Employees can view WhatsApp conversations in their company
CREATE POLICY "Employees view whatsapp conversations"
  ON public.whatsapp_customer_conversations
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.employees e
      WHERE e.user_id = auth.uid()
      AND e.company_id = whatsapp_customer_conversations.company_id
    )
  );

CREATE POLICY "Employees view whatsapp messages"
  ON public.whatsapp_messages
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.whatsapp_customer_conversations wcc
      JOIN public.employees e ON e.company_id = wcc.company_id
      WHERE wcc.id = whatsapp_messages.conversation_id
      AND e.user_id = auth.uid()
    )
  );

-- Indexes for performance
CREATE INDEX idx_customer_appointments_client ON public.customer_appointments(client_id);
CREATE INDEX idx_customer_appointments_date ON public.customer_appointments(appointment_date);
CREATE INDEX idx_customer_appointments_status ON public.customer_appointments(status);
CREATE INDEX idx_whatsapp_conversations_phone ON public.whatsapp_customer_conversations(phone_number);
CREATE INDEX idx_whatsapp_messages_conversation ON public.whatsapp_messages(conversation_id);

-- Enable realtime for appointments
ALTER PUBLICATION supabase_realtime ADD TABLE public.customer_appointments;

-- Trigger for updated_at
CREATE TRIGGER update_customer_appointments_updated_at
  BEFORE UPDATE ON public.customer_appointments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_whatsapp_conversations_updated_at
  BEFORE UPDATE ON public.whatsapp_customer_conversations
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();