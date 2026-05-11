-- Add onboarding_completed column to customer_users table
ALTER TABLE public.customer_users 
ADD COLUMN IF NOT EXISTS onboarding_completed boolean DEFAULT false;