CREATE OR REPLACE FUNCTION public.get_ticket_notifications_history(
  p_client_id uuid DEFAULT NULL,
  p_date_from timestamptz DEFAULT NULL,
  p_date_to timestamptz DEFAULT NULL,
  p_notification_type text DEFAULT NULL,
  p_limit int DEFAULT 1000
)
RETURNS TABLE (
  id uuid,
  created_at timestamptz,
  notification_type text,
  title text,
  message text,
  link text,
  is_read boolean,
  recipient_user_id uuid,
  recipient_email text,
  recipient_name text,
  ticket_id uuid,
  ticket_number text,
  ticket_subject text,
  client_id uuid,
  client_name text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH base AS (
    SELECT
      n.id,
      n.created_at,
      n.notification_type,
      n.title,
      n.message,
      n.link,
      n.is_read,
      n.user_id AS recipient_user_id,
      n.company_id,
      CASE
        WHEN n.link ~ '^/ticket/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
          THEN substring(n.link FROM '/ticket/([0-9a-f-]{36})')::uuid
        ELSE NULL
      END AS parsed_ticket_id
    FROM public.user_notifications n
    WHERE
      (p_date_from IS NULL OR n.created_at >= p_date_from)
      AND (p_date_to IS NULL OR n.created_at <= p_date_to)
      AND (p_notification_type IS NULL OR n.notification_type = p_notification_type)
      AND public.user_belongs_to_company(n.company_id)
  )
  SELECT
    b.id,
    b.created_at,
    b.notification_type,
    b.title,
    b.message,
    b.link,
    b.is_read,
    b.recipient_user_id,
    p.email AS recipient_email,
    COALESCE(NULLIF(TRIM(CONCAT_WS(' ', e.first_name, e.last_name)), ''), p.email) AS recipient_name,
    t.id AS ticket_id,
    t.ticket_number,
    t.subject AS ticket_subject,
    c.id AS client_id,
    c.company_name AS client_name
  FROM base b
  LEFT JOIN public.tickets t ON t.id = b.parsed_ticket_id
  LEFT JOIN public.clients c ON c.id = t.client_id
  LEFT JOIN public.profiles p ON p.id = b.recipient_user_id
  LEFT JOIN public.employees e ON e.user_id = b.recipient_user_id
  WHERE (p_client_id IS NULL OR c.id = p_client_id)
  ORDER BY b.created_at DESC
  LIMIT GREATEST(1, LEAST(p_limit, 5000));
$$;

GRANT EXECUTE ON FUNCTION public.get_ticket_notifications_history(uuid, timestamptz, timestamptz, text, int) TO authenticated;