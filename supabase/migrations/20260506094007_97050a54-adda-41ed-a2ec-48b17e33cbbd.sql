
-- ============================================================
-- Security hardening migration
-- ============================================================

-- ---------- agent_raw_readings ----------
DROP POLICY IF EXISTS "Authenticated users can insert raw readings" ON public.agent_raw_readings;
DROP POLICY IF EXISTS "Authenticated users can read raw readings" ON public.agent_raw_readings;

CREATE POLICY "Company members can read raw readings"
  ON public.agent_raw_readings FOR SELECT TO authenticated
  USING (
    agent_instance_id IN (
      SELECT ai.id FROM public.agent_instances ai
      WHERE ai.company_id IN (
        SELECT e.company_id::text FROM public.employees e WHERE e.user_id = auth.uid()
      )
    )
  );

CREATE POLICY "Service role manages raw readings"
  ON public.agent_raw_readings FOR ALL TO public
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- ---------- agent_scan_schedules ----------
DROP POLICY IF EXISTS "Authenticated can manage agent_scan_schedules" ON public.agent_scan_schedules;
DROP POLICY IF EXISTS "Authenticated can read agent_scan_schedules" ON public.agent_scan_schedules;

CREATE POLICY "Company members can read scan schedules"
  ON public.agent_scan_schedules FOR SELECT TO authenticated
  USING (
    agent_instance_id IN (
      SELECT ai.id FROM public.agent_instances ai
      WHERE ai.company_id IN (
        SELECT e.company_id::text FROM public.employees e WHERE e.user_id = auth.uid()
      )
    )
  );

CREATE POLICY "Company members can manage scan schedules"
  ON public.agent_scan_schedules FOR ALL TO authenticated
  USING (
    agent_instance_id IN (
      SELECT ai.id FROM public.agent_instances ai
      WHERE ai.company_id IN (
        SELECT e.company_id::text FROM public.employees e WHERE e.user_id = auth.uid()
      )
    )
  )
  WITH CHECK (
    agent_instance_id IN (
      SELECT ai.id FROM public.agent_instances ai
      WHERE ai.company_id IN (
        SELECT e.company_id::text FROM public.employees e WHERE e.user_id = auth.uid()
      )
    )
  );

CREATE POLICY "Service role manages scan schedules"
  ON public.agent_scan_schedules FOR ALL TO public
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- ---------- commission_signature_tokens ----------
DROP POLICY IF EXISTS "Public can read by token" ON public.commission_signature_tokens;

-- ---------- signature_activity_log ----------
DROP POLICY IF EXISTS "Users can view signature activity logs" ON public.signature_activity_log;
DROP POLICY IF EXISTS "Anyone can insert signature activity logs" ON public.signature_activity_log;

CREATE POLICY "Service role inserts signature activity"
  ON public.signature_activity_log FOR INSERT TO public
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Authenticated company members can insert signature activity"
  ON public.signature_activity_log FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "Company members view signature activity for their tickets"
  ON public.signature_activity_log FOR SELECT TO authenticated
  USING (
    signature_id IN (
      SELECT ts.id FROM public.ticket_signatures ts
      WHERE ts.company_id IN (SELECT e.company_id FROM public.employees e WHERE e.user_id = auth.uid())
    )
    OR signature_id IN (
      SELECT cs.id FROM public.contract_signatures cs
      WHERE cs.company_id IN (SELECT e.company_id FROM public.employees e WHERE e.user_id = auth.uid())
    )
    OR signature_id IN (
      SELECT trs.id FROM public.ticket_report_signatures trs
      WHERE trs.company_id IN (SELECT e.company_id FROM public.employees e WHERE e.user_id = auth.uid())
    )
  );

CREATE POLICY "Service role manages signature activity"
  ON public.signature_activity_log FOR ALL TO public
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- ---------- notifications ----------
DROP POLICY IF EXISTS "Users can update their notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can view their notifications" ON public.notifications;

CREATE POLICY "Users can view own notifications and own-company broadcasts"
  ON public.notifications FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR (
      user_id IS NULL
      AND company_id IS NOT NULL
      AND company_id IN (SELECT e.company_id FROM public.employees e WHERE e.user_id = auth.uid())
    )
  );

CREATE POLICY "Users can update own notifications and own-company broadcasts"
  ON public.notifications FOR UPDATE TO authenticated
  USING (
    user_id = auth.uid()
    OR (
      user_id IS NULL
      AND company_id IS NOT NULL
      AND company_id IN (SELECT e.company_id FROM public.employees e WHERE e.user_id = auth.uid())
    )
  );

-- ---------- stock_movements ----------
DROP POLICY IF EXISTS "Authenticated users can view stock movements" ON public.stock_movements;
DROP POLICY IF EXISTS "Authenticated users can insert stock movements" ON public.stock_movements;

CREATE POLICY "Company members can view stock movements"
  ON public.stock_movements FOR SELECT TO authenticated
  USING (
    consumable_id IN (
      SELECT c.id FROM public.consumables c
      WHERE c.company_id IN (SELECT e.company_id FROM public.employees e WHERE e.user_id = auth.uid())
    )
  );

CREATE POLICY "Company members can insert stock movements"
  ON public.stock_movements FOR INSERT TO authenticated
  WITH CHECK (
    consumable_id IN (
      SELECT c.id FROM public.consumables c
      WHERE c.company_id IN (SELECT e.company_id FROM public.employees e WHERE e.user_id = auth.uid())
    )
  );

-- ---------- device_fingerprint_db ----------
DROP POLICY IF EXISTS "Authenticated read fingerprints" ON public.device_fingerprint_db;
CREATE POLICY "Admins read fingerprints"
  ON public.device_fingerprint_db FOR SELECT TO authenticated
  USING (
    has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'responsabile_tecnico'::app_role)
  );

-- ---------- cross_client_benchmarks ----------
DROP POLICY IF EXISTS "Authenticated read benchmarks" ON public.cross_client_benchmarks;
CREATE POLICY "Admins read benchmarks"
  ON public.cross_client_benchmarks FOR SELECT TO authenticated
  USING (
    has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'responsabile_tecnico'::app_role)
  );

-- ---------- ecommerce_settings ----------
DROP POLICY IF EXISTS "ecommerce_settings_public_read" ON public.ecommerce_settings;

-- ---------- ecommerce_markup_rules ----------
DROP POLICY IF EXISTS "ecommerce_markup_rules_public_read" ON public.ecommerce_markup_rules;

-- ---------- agent_proxy_requests ----------
DROP POLICY IF EXISTS "Anon can read pending proxy requests" ON public.agent_proxy_requests;
DROP POLICY IF EXISTS "Anon can update proxy request responses" ON public.agent_proxy_requests;

-- ---------- ticket_events ----------
DROP POLICY IF EXISTS "ticket_events_select_authenticated" ON public.ticket_events;
DROP POLICY IF EXISTS "ticket_events_insert_authenticated" ON public.ticket_events;

CREATE POLICY "Company members view ticket events"
  ON public.ticket_events FOR SELECT TO authenticated
  USING (
    ticket_id IN (
      SELECT t.id FROM public.tickets t
      WHERE t.company_id IN (SELECT e.company_id FROM public.employees e WHERE e.user_id = auth.uid())
    )
  );

CREATE POLICY "Company members insert ticket events"
  ON public.ticket_events FOR INSERT TO authenticated
  WITH CHECK (
    ticket_id IN (
      SELECT t.id FROM public.tickets t
      WHERE t.company_id IN (SELECT e.company_id FROM public.employees e WHERE e.user_id = auth.uid())
    )
  );

-- ---------- ticket_edit_history ----------
DROP POLICY IF EXISTS "Authenticated users can view ticket edit history" ON public.ticket_edit_history;
DROP POLICY IF EXISTS "Authenticated users can insert ticket edit history" ON public.ticket_edit_history;

CREATE POLICY "Company members view ticket edit history"
  ON public.ticket_edit_history FOR SELECT TO authenticated
  USING (
    ticket_id IN (
      SELECT t.id FROM public.tickets t
      WHERE t.company_id IN (SELECT e.company_id FROM public.employees e WHERE e.user_id = auth.uid())
    )
  );

CREATE POLICY "Company members insert ticket edit history"
  ON public.ticket_edit_history FOR INSERT TO authenticated
  WITH CHECK (
    ticket_id IN (
      SELECT t.id FROM public.tickets t
      WHERE t.company_id IN (SELECT e.company_id FROM public.employees e WHERE e.user_id = auth.uid())
    )
  );

-- ---------- agent_sessions ----------
CREATE POLICY "Company admins can revoke agent sessions"
  ON public.agent_sessions FOR DELETE TO authenticated
  USING (
    user_id = auth.uid()
    OR has_role(auth.uid(), 'admin'::app_role)
    OR agent_id IN (
      SELECT ra.id FROM public.remote_agents ra
      WHERE ra.company_id IN (SELECT cm.company_id FROM public.company_memberships cm WHERE cm.user_id = auth.uid())
    )
  );

-- ---------- customer_ai_messages ----------
DROP POLICY IF EXISTS "Allow authenticated full access on customer_ai_messages" ON public.customer_ai_messages;
DROP POLICY IF EXISTS "Anon can view AI messages" ON public.customer_ai_messages;
DROP POLICY IF EXISTS "Anon can insert AI messages" ON public.customer_ai_messages;

CREATE POLICY "Company staff view AI messages for their company"
  ON public.customer_ai_messages FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.customer_ai_conversations c
      JOIN public.employees e ON e.user_id = auth.uid()
      WHERE c.id = customer_ai_messages.conversation_id
        AND c.company_id IS NOT NULL
        AND c.company_id = e.company_id
    )
  );

CREATE POLICY "Company staff insert AI messages for their company"
  ON public.customer_ai_messages FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.customer_ai_conversations c
      JOIN public.employees e ON e.user_id = auth.uid()
      WHERE c.id = customer_ai_messages.conversation_id
        AND c.company_id IS NOT NULL
        AND c.company_id = e.company_id
    )
  );

-- ---------- customer_ai_conversations ----------
DROP POLICY IF EXISTS "Anon can view AI conversations" ON public.customer_ai_conversations;
DROP POLICY IF EXISTS "Anon can update AI conversations" ON public.customer_ai_conversations;

-- ---------- mps_sync_log ----------
DROP POLICY IF EXISTS "System can manage sync logs" ON public.mps_sync_log;

CREATE POLICY "Service role manages MPS sync logs"
  ON public.mps_sync_log FOR ALL TO public
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- ---------- warranties ----------
DROP POLICY IF EXISTS "Authenticated users can insert warranties" ON public.warranties;
DROP POLICY IF EXISTS "Authenticated users can update warranties" ON public.warranties;
DROP POLICY IF EXISTS "Authenticated users can delete warranties" ON public.warranties;

-- ---------- storage: product-images write lockdown ----------
DROP POLICY IF EXISTS "product_images_service_insert" ON storage.objects;
DROP POLICY IF EXISTS "product_images_service_update" ON storage.objects;
DROP POLICY IF EXISTS "product_images_service_delete" ON storage.objects;

CREATE POLICY "product_images_authenticated_insert"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'product-images');

CREATE POLICY "product_images_authenticated_update"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'product-images')
  WITH CHECK (bucket_id = 'product-images');

CREATE POLICY "product_images_authenticated_delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'product-images');

CREATE POLICY "product_images_service_role_all"
  ON storage.objects FOR ALL TO public
  USING (bucket_id = 'product-images' AND auth.role() = 'service_role')
  WITH CHECK (bucket_id = 'product-images' AND auth.role() = 'service_role');
