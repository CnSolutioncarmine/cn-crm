-- Add customer_user_id column to push_subscriptions for customer portal users
ALTER TABLE public.push_subscriptions 
ADD COLUMN IF NOT EXISTS customer_user_id UUID REFERENCES public.customer_users(id) ON DELETE CASCADE;

-- Add notification preferences for customer users
ALTER TABLE public.customer_users
ADD COLUMN IF NOT EXISTS push_notifications_enabled BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS notification_preferences JSONB DEFAULT '{"ticket_updates": true, "contract_expiry": true, "invoice_issued": true, "ai_chat_response": true}'::jsonb;

-- Create index for customer push subscriptions
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_customer_user 
ON public.push_subscriptions(customer_user_id) WHERE customer_user_id IS NOT NULL;

-- Update RLS policy to allow customer users to manage their subscriptions
DROP POLICY IF EXISTS "Users can manage own push subscriptions" ON public.push_subscriptions;

CREATE POLICY "Users and customers can manage own push subscriptions"
ON public.push_subscriptions
FOR ALL
USING (
  user_id = auth.uid() 
  OR customer_user_id IN (
    SELECT id FROM public.customer_users WHERE email = (SELECT email FROM auth.users WHERE id = auth.uid())
  )
)
WITH CHECK (
  user_id = auth.uid()
  OR customer_user_id IN (
    SELECT id FROM public.customer_users WHERE email = (SELECT email FROM auth.users WHERE id = auth.uid())
  )
);

-- Add comments
COMMENT ON COLUMN public.push_subscriptions.customer_user_id IS 'Reference to customer portal user for push notifications';
COMMENT ON COLUMN public.customer_users.notification_preferences IS 'JSON object with notification type preferences';