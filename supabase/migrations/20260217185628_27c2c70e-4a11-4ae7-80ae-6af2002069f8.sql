-- Remove customer_ai_messages, sales_ai_messages, ticket_activity_log from Realtime
ALTER PUBLICATION supabase_realtime DROP TABLE public.customer_ai_messages;
ALTER PUBLICATION supabase_realtime DROP TABLE public.sales_ai_messages;
ALTER PUBLICATION supabase_realtime DROP TABLE public.ticket_activity_log;