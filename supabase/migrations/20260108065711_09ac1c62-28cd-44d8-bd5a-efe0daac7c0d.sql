-- Aggiungere company_id alle tabelle principali
ALTER TABLE public.clients ADD COLUMN company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE;
ALTER TABLE public.machines ADD COLUMN company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE;
ALTER TABLE public.contracts ADD COLUMN company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE;
ALTER TABLE public.rental_quotes ADD COLUMN company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE;
ALTER TABLE public.sales_quotes ADD COLUMN company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE;
ALTER TABLE public.tickets ADD COLUMN company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE;
ALTER TABLE public.consumables ADD COLUMN company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE;
ALTER TABLE public.products ADD COLUMN company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE;
ALTER TABLE public.employees ADD COLUMN company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE;
ALTER TABLE public.shipments ADD COLUMN company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE;
ALTER TABLE public.shipment_history ADD COLUMN company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE;
ALTER TABLE public.shipping_zones ADD COLUMN company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE;
ALTER TABLE public.shipping_zone_cities ADD COLUMN company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE;
ALTER TABLE public.shipping_zone_caps ADD COLUMN company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE;

-- Creare indici per le nuove colonne
CREATE INDEX idx_clients_company_id ON public.clients(company_id);
CREATE INDEX idx_machines_company_id ON public.machines(company_id);
CREATE INDEX idx_contracts_company_id ON public.contracts(company_id);
CREATE INDEX idx_rental_quotes_company_id ON public.rental_quotes(company_id);
CREATE INDEX idx_sales_quotes_company_id ON public.sales_quotes(company_id);
CREATE INDEX idx_employees_company_id ON public.employees(company_id);
CREATE INDEX idx_shipments_company_id ON public.shipments(company_id);

-- Aggiornare le policy per clients
DROP POLICY IF EXISTS "Authenticated users can delete clients" ON public.clients;
DROP POLICY IF EXISTS "Authenticated users can insert clients" ON public.clients;
DROP POLICY IF EXISTS "Authenticated users can update clients" ON public.clients;
DROP POLICY IF EXISTS "Authenticated users can view clients" ON public.clients;

CREATE POLICY "Users can view company clients"
ON public.clients FOR SELECT
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can insert company clients"
ON public.clients FOR INSERT
WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can update company clients"
ON public.clients FOR UPDATE
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Company admins can delete clients"
ON public.clients FOR DELETE
USING (public.is_company_admin(auth.uid(), company_id) OR public.is_super_admin(auth.uid()));

-- Aggiornare le policy per machines
DROP POLICY IF EXISTS "Authenticated users can insert machines" ON public.machines;
DROP POLICY IF EXISTS "Authenticated users can update machines" ON public.machines;
DROP POLICY IF EXISTS "Authenticated users can view machines" ON public.machines;
DROP POLICY IF EXISTS "HR/Admin can delete machines" ON public.machines;

CREATE POLICY "Users can view company machines"
ON public.machines FOR SELECT
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can insert company machines"
ON public.machines FOR INSERT
WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can update company machines"
ON public.machines FOR UPDATE
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Company admins can delete machines"
ON public.machines FOR DELETE
USING (public.is_company_admin(auth.uid(), company_id) OR public.is_super_admin(auth.uid()));

-- Aggiornare le policy per contracts
DROP POLICY IF EXISTS "Authenticated users can insert contracts" ON public.contracts;
DROP POLICY IF EXISTS "Authenticated users can update contracts" ON public.contracts;
DROP POLICY IF EXISTS "Authenticated users can view contracts" ON public.contracts;
DROP POLICY IF EXISTS "HR/Admin can delete contracts" ON public.contracts;

CREATE POLICY "Users can view company contracts"
ON public.contracts FOR SELECT
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can insert company contracts"
ON public.contracts FOR INSERT
WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can update company contracts"
ON public.contracts FOR UPDATE
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Company admins can delete contracts"
ON public.contracts FOR DELETE
USING (public.is_company_admin(auth.uid(), company_id) OR public.is_super_admin(auth.uid()));

-- Aggiornare le policy per rental_quotes
DROP POLICY IF EXISTS "Authenticated users can delete quotes" ON public.rental_quotes;
DROP POLICY IF EXISTS "Authenticated users can insert quotes" ON public.rental_quotes;
DROP POLICY IF EXISTS "Authenticated users can update quotes" ON public.rental_quotes;
DROP POLICY IF EXISTS "Authenticated users can view quotes" ON public.rental_quotes;

CREATE POLICY "Users can view company rental quotes"
ON public.rental_quotes FOR SELECT
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can insert company rental quotes"
ON public.rental_quotes FOR INSERT
WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can update company rental quotes"
ON public.rental_quotes FOR UPDATE
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Company admins can delete rental quotes"
ON public.rental_quotes FOR DELETE
USING (public.is_company_admin(auth.uid(), company_id) OR public.is_super_admin(auth.uid()));

-- Aggiornare le policy per sales_quotes
DROP POLICY IF EXISTS "Authenticated users can insert sales quotes" ON public.sales_quotes;
DROP POLICY IF EXISTS "Authenticated users can update sales quotes" ON public.sales_quotes;
DROP POLICY IF EXISTS "Authenticated users can view sales quotes" ON public.sales_quotes;
DROP POLICY IF EXISTS "HR/Admin can delete sales quotes" ON public.sales_quotes;

CREATE POLICY "Users can view company sales quotes"
ON public.sales_quotes FOR SELECT
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can insert company sales quotes"
ON public.sales_quotes FOR INSERT
WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can update company sales quotes"
ON public.sales_quotes FOR UPDATE
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Company admins can delete sales quotes"
ON public.sales_quotes FOR DELETE
USING (public.is_company_admin(auth.uid(), company_id) OR public.is_super_admin(auth.uid()));

-- Aggiornare le policy per products
DROP POLICY IF EXISTS "Products are viewable by authenticated users" ON public.products;
DROP POLICY IF EXISTS "Products can be created by authenticated users" ON public.products;
DROP POLICY IF EXISTS "Products can be managed by admins" ON public.products;
DROP POLICY IF EXISTS "Products can be updated by authenticated users" ON public.products;

CREATE POLICY "Users can view company products"
ON public.products FOR SELECT
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can insert company products"
ON public.products FOR INSERT
WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can update company products"
ON public.products FOR UPDATE
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Company admins can delete products"
ON public.products FOR DELETE
USING (public.is_company_admin(auth.uid(), company_id) OR public.is_super_admin(auth.uid()));

-- Aggiornare le policy per consumables
DROP POLICY IF EXISTS "Authenticated users can insert consumables" ON public.consumables;
DROP POLICY IF EXISTS "Authenticated users can update consumables" ON public.consumables;
DROP POLICY IF EXISTS "Authenticated users can view consumables" ON public.consumables;
DROP POLICY IF EXISTS "HR/Admin can delete consumables" ON public.consumables;

CREATE POLICY "Users can view company consumables"
ON public.consumables FOR SELECT
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can insert company consumables"
ON public.consumables FOR INSERT
WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can update company consumables"
ON public.consumables FOR UPDATE
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Company admins can delete consumables"
ON public.consumables FOR DELETE
USING (public.is_company_admin(auth.uid(), company_id) OR public.is_super_admin(auth.uid()));

-- Aggiornare le policy per shipments
DROP POLICY IF EXISTS "Authenticated users can insert shipments" ON public.shipments;
DROP POLICY IF EXISTS "Authenticated users can view shipments" ON public.shipments;
DROP POLICY IF EXISTS "HR and Admins can delete shipments" ON public.shipments;
DROP POLICY IF EXISTS "Users can update own or HR/Admin all" ON public.shipments;

CREATE POLICY "Users can view company shipments"
ON public.shipments FOR SELECT
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can insert company shipments"
ON public.shipments FOR INSERT
WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can update company shipments"
ON public.shipments FOR UPDATE
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Company admins can delete shipments"
ON public.shipments FOR DELETE
USING (public.is_company_admin(auth.uid(), company_id) OR public.is_super_admin(auth.uid()));

-- Aggiornare le policy per shipment_history
DROP POLICY IF EXISTS "Authenticated users can insert shipment history" ON public.shipment_history;
DROP POLICY IF EXISTS "Authenticated users can view shipment history" ON public.shipment_history;
DROP POLICY IF EXISTS "HR and Admins can delete shipment history" ON public.shipment_history;

CREATE POLICY "Users can view company shipment history"
ON public.shipment_history FOR SELECT
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can insert company shipment history"
ON public.shipment_history FOR INSERT
WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Company admins can delete shipment history"
ON public.shipment_history FOR DELETE
USING (public.is_company_admin(auth.uid(), company_id) OR public.is_super_admin(auth.uid()));

-- Aggiornare le policy per shipping_zones
DROP POLICY IF EXISTS "Everyone can view shipping zones" ON public.shipping_zones;
DROP POLICY IF EXISTS "HR and Admins can delete shipping zones" ON public.shipping_zones;

CREATE POLICY "Users can view company shipping zones"
ON public.shipping_zones FOR SELECT
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can insert company shipping zones"
ON public.shipping_zones FOR INSERT
WITH CHECK (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Users can update company shipping zones"
ON public.shipping_zones FOR UPDATE
USING (public.user_belongs_to_company(auth.uid(), company_id));

CREATE POLICY "Company admins can delete shipping zones"
ON public.shipping_zones FOR DELETE
USING (public.is_company_admin(auth.uid(), company_id) OR public.is_super_admin(auth.uid()));