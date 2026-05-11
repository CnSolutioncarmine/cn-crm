
-- ============================================================
-- FIX is_hr_or_admin() to include 'hr' role
-- ============================================================
CREATE OR REPLACE FUNCTION public.is_hr_or_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role IN ('admin', 'hr')
  )
$$;

-- 1. app_settings
DROP POLICY IF EXISTS "Everyone can view settings" ON public.app_settings;
CREATE POLICY "Authenticated users can view settings"
ON public.app_settings FOR SELECT TO authenticated USING (true);

-- 2. clients
DROP POLICY IF EXISTS "Public read access for clients" ON public.clients;

-- 3. company_vehicles
DROP POLICY IF EXISTS "Users can view company vehicles" ON public.company_vehicles;
DROP POLICY IF EXISTS "Users can insert company vehicles" ON public.company_vehicles;
DROP POLICY IF EXISTS "Users can update company vehicles" ON public.company_vehicles;
DROP POLICY IF EXISTS "Users can delete company vehicles" ON public.company_vehicles;
DROP POLICY IF EXISTS "Company members can view vehicles" ON public.company_vehicles;
DROP POLICY IF EXISTS "Company members can insert vehicles" ON public.company_vehicles;
DROP POLICY IF EXISTS "Company members can update vehicles" ON public.company_vehicles;
DROP POLICY IF EXISTS "Company members can delete vehicles" ON public.company_vehicles;
CREATE POLICY "Company members can view vehicles" ON public.company_vehicles FOR SELECT TO authenticated USING (user_belongs_to_company(auth.uid(), company_id));
CREATE POLICY "Company members can insert vehicles" ON public.company_vehicles FOR INSERT TO authenticated WITH CHECK (user_belongs_to_company(auth.uid(), company_id));
CREATE POLICY "Company members can update vehicles" ON public.company_vehicles FOR UPDATE TO authenticated USING (user_belongs_to_company(auth.uid(), company_id));
CREATE POLICY "Company members can delete vehicles" ON public.company_vehicles FOR DELETE TO authenticated USING (user_belongs_to_company(auth.uid(), company_id));

-- 4. contract_extra_charges
DROP POLICY IF EXISTS "contract_extra_charges_all" ON public.contract_extra_charges;
CREATE POLICY "Company members can manage contract_extra_charges" ON public.contract_extra_charges FOR ALL TO authenticated USING (user_belongs_to_company(auth.uid(), company_id)) WITH CHECK (user_belongs_to_company(auth.uid(), company_id));

-- 5. contract_labor_settings
DROP POLICY IF EXISTS "contract_labor_settings_all" ON public.contract_labor_settings;
CREATE POLICY "Company members can manage contract_labor_settings" ON public.contract_labor_settings FOR ALL TO authenticated USING (user_belongs_to_company(auth.uid(), company_id)) WITH CHECK (user_belongs_to_company(auth.uid(), company_id));

-- 6. contract_service_planning
DROP POLICY IF EXISTS "Users can view contract_service_planning" ON public.contract_service_planning;
DROP POLICY IF EXISTS "Users can insert contract_service_planning" ON public.contract_service_planning;
DROP POLICY IF EXISTS "Users can update contract_service_planning" ON public.contract_service_planning;
DROP POLICY IF EXISTS "Users can delete contract_service_planning" ON public.contract_service_planning;
DROP POLICY IF EXISTS "Company members can update service_planning" ON public.contract_service_planning;
DROP POLICY IF EXISTS "Company members can delete service_planning" ON public.contract_service_planning;
DROP POLICY IF EXISTS "Company members can manage contract_service_planning" ON public.contract_service_planning;
CREATE POLICY "Company members can manage contract_service_planning" ON public.contract_service_planning FOR ALL TO authenticated USING (user_belongs_to_company(auth.uid(), company_id)) WITH CHECK (user_belongs_to_company(auth.uid(), company_id));

-- 7. contract_services
DROP POLICY IF EXISTS "Users can view contract_services" ON public.contract_services;
DROP POLICY IF EXISTS "Users can insert contract_services" ON public.contract_services;
DROP POLICY IF EXISTS "Users can update contract_services" ON public.contract_services;
DROP POLICY IF EXISTS "Users can delete contract_services" ON public.contract_services;
DROP POLICY IF EXISTS "Company members can update contract_services" ON public.contract_services;
DROP POLICY IF EXISTS "Company members can delete contract_services" ON public.contract_services;
DROP POLICY IF EXISTS "Company members can manage contract_services" ON public.contract_services;
CREATE POLICY "Company members can manage contract_services" ON public.contract_services FOR ALL TO authenticated USING (user_belongs_to_company(auth.uid(), company_id)) WITH CHECK (user_belongs_to_company(auth.uid(), company_id));

-- 8. copy_counter_groups
DROP POLICY IF EXISTS "copy_counter_groups_all" ON public.copy_counter_groups;
CREATE POLICY "Company members can manage copy_counter_groups" ON public.copy_counter_groups FOR ALL TO authenticated USING (user_belongs_to_company(auth.uid(), company_id)) WITH CHECK (user_belongs_to_company(auth.uid(), company_id));

-- 9. copy_billing_periods
DROP POLICY IF EXISTS "copy_billing_periods_all" ON public.copy_billing_periods;
CREATE POLICY "Company members can manage copy_billing_periods" ON public.copy_billing_periods FOR ALL TO authenticated USING (user_belongs_to_company(auth.uid(), company_id)) WITH CHECK (user_belongs_to_company(auth.uid(), company_id));

-- 10. copy_price_tiers
DROP POLICY IF EXISTS "copy_price_tiers_all" ON public.copy_price_tiers;
DROP POLICY IF EXISTS "Authenticated can view copy_price_tiers" ON public.copy_price_tiers;
CREATE POLICY "Company members can manage copy_price_tiers" ON public.copy_price_tiers FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.copy_counter_groups g WHERE g.id = counter_group_id AND user_belongs_to_company(auth.uid(), g.company_id)))
WITH CHECK (EXISTS (SELECT 1 FROM public.copy_counter_groups g WHERE g.id = counter_group_id AND user_belongs_to_company(auth.uid(), g.company_id)));

-- 11. counter_group_machines
DROP POLICY IF EXISTS "counter_group_machines_all" ON public.counter_group_machines;
CREATE POLICY "Company members can manage counter_group_machines" ON public.counter_group_machines FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.copy_counter_groups g WHERE g.id = counter_group_id AND user_belongs_to_company(auth.uid(), g.company_id)))
WITH CHECK (EXISTS (SELECT 1 FROM public.copy_counter_groups g WHERE g.id = counter_group_id AND user_belongs_to_company(auth.uid(), g.company_id)));

-- 12. authorized_technicians
DROP POLICY IF EXISTS "Authenticated users can manage authorized technicians" ON public.authorized_technicians;
CREATE POLICY "Company members can manage authorized_technicians" ON public.authorized_technicians FOR ALL TO authenticated USING (user_belongs_to_company(auth.uid(), company_id)) WITH CHECK (user_belongs_to_company(auth.uid(), company_id));

-- 13. contract_authorized_contacts
DROP POLICY IF EXISTS "Authenticated users can manage authorized contacts" ON public.contract_authorized_contacts;
CREATE POLICY "Company members can manage contract_authorized_contacts" ON public.contract_authorized_contacts FOR ALL TO authenticated USING (user_belongs_to_company(auth.uid(), company_id)) WITH CHECK (user_belongs_to_company(auth.uid(), company_id));

-- 14. contract_termination_records
DROP POLICY IF EXISTS "Authenticated users can manage termination records" ON public.contract_termination_records;
CREATE POLICY "Company members can manage termination_records" ON public.contract_termination_records FOR ALL TO authenticated USING (user_belongs_to_company(auth.uid(), company_id)) WITH CHECK (user_belongs_to_company(auth.uid(), company_id));

-- 15. firewall_access_credentials
DROP POLICY IF EXISTS "Authenticated users can manage firewall credentials" ON public.firewall_access_credentials;
CREATE POLICY "Company members can manage firewall_credentials" ON public.firewall_access_credentials FOR ALL TO authenticated USING (user_belongs_to_company(auth.uid(), company_id)) WITH CHECK (user_belongs_to_company(auth.uid(), company_id));

-- 16. firewall_checklist_items
DROP POLICY IF EXISTS "Authenticated users can manage firewall checklist" ON public.firewall_checklist_items;
CREATE POLICY "Company members can manage firewall_checklist" ON public.firewall_checklist_items FOR ALL TO authenticated USING (user_belongs_to_company(auth.uid(), company_id)) WITH CHECK (user_belongs_to_company(auth.uid(), company_id));

-- 17. machine_network_config
DROP POLICY IF EXISTS "Authenticated users can manage network config" ON public.machine_network_config;
CREATE POLICY "Company members can manage network_config" ON public.machine_network_config FOR ALL TO authenticated USING (user_belongs_to_company(auth.uid(), company_id)) WITH CHECK (user_belongs_to_company(auth.uid(), company_id));

-- 18. ticket_travel_entries
DROP POLICY IF EXISTS "Authenticated users can manage ticket_travel_entries" ON public.ticket_travel_entries;
CREATE POLICY "Company members can manage ticket_travel_entries" ON public.ticket_travel_entries FOR ALL TO authenticated USING (user_belongs_to_company(auth.uid(), company_id)) WITH CHECK (user_belongs_to_company(auth.uid(), company_id));

-- 19. ticket_parts_used
DROP POLICY IF EXISTS "Authenticated users can manage ticket_parts_used" ON public.ticket_parts_used;
CREATE POLICY "Company members can manage ticket_parts_used" ON public.ticket_parts_used FOR ALL TO authenticated USING (user_belongs_to_company(auth.uid(), company_id)) WITH CHECK (user_belongs_to_company(auth.uid(), company_id));

-- 20. warranties
DROP POLICY IF EXISTS "Authenticated users can manage warranties" ON public.warranties;
CREATE POLICY "Company members can manage warranties" ON public.warranties FOR ALL TO authenticated USING (user_belongs_to_company(auth.uid(), company_id)) WITH CHECK (user_belongs_to_company(auth.uid(), company_id));

-- 21. model_software
DROP POLICY IF EXISTS "Authenticated users can manage model_software" ON public.model_software;
CREATE POLICY "Company members can manage model_software" ON public.model_software FOR ALL TO authenticated USING (user_belongs_to_company(auth.uid(), company_id)) WITH CHECK (user_belongs_to_company(auth.uid(), company_id));

-- 22. intervention_costs
DROP POLICY IF EXISTS "Authenticated users can view intervention_costs" ON public.intervention_costs;
CREATE POLICY "Company members can view intervention_costs" ON public.intervention_costs FOR SELECT TO authenticated USING (user_belongs_to_company(auth.uid(), company_id));

-- 23. contract_ddt_costs
DROP POLICY IF EXISTS "Authenticated users can view contract_ddt_costs" ON public.contract_ddt_costs;
CREATE POLICY "Company members can view contract_ddt_costs" ON public.contract_ddt_costs FOR SELECT TO authenticated USING (user_belongs_to_company(auth.uid(), company_id));

-- 24. ecommerce_coupons
DROP POLICY IF EXISTS "Authenticated users can manage coupons" ON public.ecommerce_coupons;
CREATE POLICY "Company members can manage ecommerce_coupons" ON public.ecommerce_coupons FOR ALL TO authenticated USING (user_belongs_to_company(auth.uid(), company_id)) WITH CHECK (user_belongs_to_company(auth.uid(), company_id));

-- 25. service_price_lists
DROP POLICY IF EXISTS "Users can view service price lists" ON public.service_price_lists;
DROP POLICY IF EXISTS "Users can insert service price lists" ON public.service_price_lists;
DROP POLICY IF EXISTS "Users can update service price lists" ON public.service_price_lists;
DROP POLICY IF EXISTS "Users can delete service price lists" ON public.service_price_lists;
CREATE POLICY "Company members can manage service_price_lists" ON public.service_price_lists FOR ALL TO authenticated USING (user_belongs_to_company(auth.uid(), company_id)) WITH CHECK (user_belongs_to_company(auth.uid(), company_id));

-- 26. push_subscriptions
DROP POLICY IF EXISTS "Service role can read all push subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users can manage own push subscriptions" ON public.push_subscriptions FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 27. ecommerce_orders
DROP POLICY IF EXISTS "ecommerce_orders_public_select" ON public.ecommerce_orders;
CREATE POLICY "Company members can view ecommerce_orders" ON public.ecommerce_orders FOR SELECT TO authenticated USING (user_belongs_to_company(auth.uid(), company_id));

-- 28. ecommerce_order_items
DROP POLICY IF EXISTS "ecommerce_order_items_public_select" ON public.ecommerce_order_items;
CREATE POLICY "Company members can view ecommerce_order_items" ON public.ecommerce_order_items FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.ecommerce_orders o WHERE o.id = order_id AND user_belongs_to_company(auth.uid(), o.company_id)));

-- 29. customer_ai_conversations
DROP POLICY IF EXISTS "Public can view own AI conversations" ON public.customer_ai_conversations;
DROP POLICY IF EXISTS "Public can update own AI conversations" ON public.customer_ai_conversations;
DROP POLICY IF EXISTS "Public can create AI conversations" ON public.customer_ai_conversations;
CREATE POLICY "Anon can create AI conversations" ON public.customer_ai_conversations FOR INSERT TO anon WITH CHECK (company_id IS NOT NULL);
CREATE POLICY "Anon can view AI conversations" ON public.customer_ai_conversations FOR SELECT TO anon USING (true);
CREATE POLICY "Anon can update AI conversations" ON public.customer_ai_conversations FOR UPDATE TO anon USING (true) WITH CHECK (true);

-- 30. customer_ai_messages
DROP POLICY IF EXISTS "Allow public select on customer_ai_messages" ON public.customer_ai_messages;
DROP POLICY IF EXISTS "Allow public insert on customer_ai_messages" ON public.customer_ai_messages;
CREATE POLICY "Anon can view AI messages" ON public.customer_ai_messages FOR SELECT TO anon USING (true);
CREATE POLICY "Anon can insert AI messages" ON public.customer_ai_messages FOR INSERT TO anon WITH CHECK (conversation_id IS NOT NULL);

-- 31. commission_otp_codes
DROP POLICY IF EXISTS "Anyone can verify OTP" ON public.commission_otp_codes;
CREATE POLICY "Anon can verify OTP" ON public.commission_otp_codes FOR UPDATE TO anon USING (verified_at IS NULL) WITH CHECK (true);

-- 32. ai_quotes
DROP POLICY IF EXISTS "Customers can view and accept their quotes via token" ON public.ai_quotes;
DROP POLICY IF EXISTS "Customers can update their quote response via token" ON public.ai_quotes;
CREATE POLICY "Anon can view sent quotes" ON public.ai_quotes FOR SELECT TO anon USING (status IN ('sent', 'viewed'));
CREATE POLICY "Anon can respond to quotes" ON public.ai_quotes FOR UPDATE TO anon USING (status IN ('sent', 'viewed')) WITH CHECK (status IN ('sent', 'viewed', 'accepted', 'rejected'));

-- 33. employee_invitations (no status column, use accepted_at + expires_at)
DROP POLICY IF EXISTS "Anyone can read invitation by token" ON public.employee_invitations;
CREATE POLICY "Anon can read pending invitations" ON public.employee_invitations FOR SELECT TO anon USING (accepted_at IS NULL AND expires_at > now());

-- 34. ticket_travel_costs
DROP POLICY IF EXISTS "Users can manage ticket travel costs" ON public.ticket_travel_costs;
CREATE POLICY "Company members can manage ticket_travel_costs" ON public.ticket_travel_costs FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.tickets t WHERE t.id = ticket_id AND user_belongs_to_company(auth.uid(), t.company_id)))
WITH CHECK (EXISTS (SELECT 1 FROM public.tickets t WHERE t.id = ticket_id AND user_belongs_to_company(auth.uid(), t.company_id)));

-- 35. ticket_assignments
DROP POLICY IF EXISTS "Authenticated users can view ticket assignments" ON public.ticket_assignments;
DROP POLICY IF EXISTS "Authenticated users can insert ticket assignments" ON public.ticket_assignments;
DROP POLICY IF EXISTS "Authenticated users can update ticket assignments" ON public.ticket_assignments;
DROP POLICY IF EXISTS "Authenticated users can delete ticket assignments" ON public.ticket_assignments;
CREATE POLICY "Company members can manage ticket_assignments" ON public.ticket_assignments FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.tickets t WHERE t.id = ticket_id AND user_belongs_to_company(auth.uid(), t.company_id)))
WITH CHECK (EXISTS (SELECT 1 FROM public.tickets t WHERE t.id = ticket_id AND user_belongs_to_company(auth.uid(), t.company_id)));

-- 36. opportunity_quotes
DROP POLICY IF EXISTS "Users can view opportunity quotes" ON public.opportunity_quotes;
DROP POLICY IF EXISTS "Users can insert opportunity quotes" ON public.opportunity_quotes;
DROP POLICY IF EXISTS "Users can update opportunity quotes" ON public.opportunity_quotes;
DROP POLICY IF EXISTS "Users can delete opportunity quotes" ON public.opportunity_quotes;
CREATE POLICY "Company members can manage opportunity_quotes" ON public.opportunity_quotes FOR ALL TO authenticated
USING (EXISTS (SELECT 1 FROM public.sales_opportunities o WHERE o.id = opportunity_id AND user_belongs_to_company(auth.uid(), o.company_id)))
WITH CHECK (EXISTS (SELECT 1 FROM public.sales_opportunities o WHERE o.id = opportunity_id AND user_belongs_to_company(auth.uid(), o.company_id)));
