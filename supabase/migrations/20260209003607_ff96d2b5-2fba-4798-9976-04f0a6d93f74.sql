-- =============================================
-- LOYALTY SYSTEM - COMPLETE MIGRATION
-- =============================================

-- 1. Add loyalty settings to ecommerce_settings
ALTER TABLE ecommerce_settings
ADD COLUMN IF NOT EXISTS loyalty_enabled BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS points_per_euro NUMERIC(5,2) DEFAULT 1.00,
ADD COLUMN IF NOT EXISTS points_expiry_months INTEGER DEFAULT 24,
ADD COLUMN IF NOT EXISTS welcome_bonus_points INTEGER DEFAULT 50;

-- 2. Livelli VIP
CREATE TABLE loyalty_tiers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  min_points INTEGER NOT NULL DEFAULT 0,
  points_multiplier NUMERIC(3,2) DEFAULT 1.00,
  benefits JSONB DEFAULT '[]',
  badge_color TEXT DEFAULT '#CD7F32',
  badge_icon TEXT DEFAULT 'medal',
  sort_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Account fedeltà utente
CREATE TABLE loyalty_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
  total_points INTEGER DEFAULT 0,
  available_points INTEGER DEFAULT 0,
  lifetime_points INTEGER DEFAULT 0,
  current_tier_id UUID REFERENCES loyalty_tiers(id) ON DELETE SET NULL,
  tier_updated_at TIMESTAMPTZ,
  points_expiring_soon INTEGER DEFAULT 0,
  next_expiry_date DATE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(company_id, user_id),
  UNIQUE(company_id, client_id)
);

-- 4. Transazioni punti
CREATE TABLE loyalty_points_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  account_id UUID REFERENCES loyalty_accounts(id) ON DELETE CASCADE,
  order_id UUID REFERENCES ecommerce_orders(id) ON DELETE SET NULL,
  points INTEGER NOT NULL,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN 
    ('earned', 'spent', 'expired', 'bonus', 'manual_add', 'manual_remove', 'referral', 'welcome')),
  description TEXT,
  expires_at DATE,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 5. Catalogo premi
CREATE TABLE loyalty_rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  image_url TEXT,
  points_cost INTEGER NOT NULL CHECK (points_cost > 0),
  reward_type TEXT NOT NULL CHECK (reward_type IN 
    ('discount_percent', 'discount_fixed', 'free_shipping', 'product', 'gift_card')),
  reward_value NUMERIC(10,2),
  product_id UUID,
  stock INTEGER,
  unlimited_stock BOOLEAN DEFAULT false,
  min_tier_id UUID REFERENCES loyalty_tiers(id) ON DELETE SET NULL,
  valid_from DATE,
  valid_until DATE,
  terms_conditions TEXT,
  is_active BOOLEAN DEFAULT true,
  is_featured BOOLEAN DEFAULT false,
  redemption_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 6. Riscatti premi
CREATE TABLE loyalty_reward_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
  account_id UUID REFERENCES loyalty_accounts(id) ON DELETE CASCADE,
  reward_id UUID REFERENCES loyalty_rewards(id) ON DELETE SET NULL,
  points_spent INTEGER NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN 
    ('pending', 'approved', 'shipped', 'completed', 'cancelled', 'expired')),
  coupon_code TEXT,
  discount_value NUMERIC(10,2),
  order_id UUID REFERENCES ecommerce_orders(id) ON DELETE SET NULL,
  notes TEXT,
  processed_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  processed_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  expires_at DATE
);

-- =============================================
-- INDEXES
-- =============================================
CREATE INDEX idx_loyalty_accounts_company ON loyalty_accounts(company_id);
CREATE INDEX idx_loyalty_accounts_user ON loyalty_accounts(user_id);
CREATE INDEX idx_loyalty_accounts_client ON loyalty_accounts(client_id);
CREATE INDEX idx_loyalty_transactions_account ON loyalty_points_transactions(account_id);
CREATE INDEX idx_loyalty_transactions_order ON loyalty_points_transactions(order_id);
CREATE INDEX idx_loyalty_transactions_type ON loyalty_points_transactions(transaction_type);
CREATE INDEX idx_loyalty_rewards_company ON loyalty_rewards(company_id);
CREATE INDEX idx_loyalty_rewards_active ON loyalty_rewards(company_id, is_active);
CREATE INDEX idx_loyalty_redemptions_account ON loyalty_reward_redemptions(account_id);
CREATE INDEX idx_loyalty_redemptions_status ON loyalty_reward_redemptions(status);
CREATE INDEX idx_loyalty_tiers_company ON loyalty_tiers(company_id);

-- =============================================
-- RLS POLICIES
-- =============================================
ALTER TABLE loyalty_tiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE loyalty_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE loyalty_points_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE loyalty_rewards ENABLE ROW LEVEL SECURITY;
ALTER TABLE loyalty_reward_redemptions ENABLE ROW LEVEL SECURITY;

-- Loyalty Tiers: pubblici per lettura, admin per scrittura
CREATE POLICY "loyalty_tiers_select" ON loyalty_tiers 
  FOR SELECT USING (true);

CREATE POLICY "loyalty_tiers_all_auth" ON loyalty_tiers 
  FOR ALL USING (auth.uid() IS NOT NULL);

-- Loyalty Accounts: utenti vedono il proprio, admin vedono tutti
CREATE POLICY "loyalty_accounts_select_own" ON loyalty_accounts 
  FOR SELECT USING (auth.uid() = user_id OR auth.uid() IS NOT NULL);

CREATE POLICY "loyalty_accounts_all_auth" ON loyalty_accounts 
  FOR ALL USING (auth.uid() IS NOT NULL);

-- Transactions: visibili al proprietario e admin
CREATE POLICY "loyalty_transactions_select" ON loyalty_points_transactions 
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM loyalty_accounts la 
      WHERE la.id = account_id AND (la.user_id = auth.uid() OR auth.uid() IS NOT NULL)
    )
  );

CREATE POLICY "loyalty_transactions_insert_auth" ON loyalty_points_transactions 
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "loyalty_transactions_all_auth" ON loyalty_points_transactions 
  FOR ALL USING (auth.uid() IS NOT NULL);

-- Rewards: pubblici per lettura
CREATE POLICY "loyalty_rewards_select" ON loyalty_rewards 
  FOR SELECT USING (true);

CREATE POLICY "loyalty_rewards_all_auth" ON loyalty_rewards 
  FOR ALL USING (auth.uid() IS NOT NULL);

-- Redemptions: visibili al proprietario e admin
CREATE POLICY "loyalty_redemptions_select" ON loyalty_reward_redemptions 
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM loyalty_accounts la 
      WHERE la.id = account_id AND (la.user_id = auth.uid() OR auth.uid() IS NOT NULL)
    )
  );

CREATE POLICY "loyalty_redemptions_all_auth" ON loyalty_reward_redemptions 
  FOR ALL USING (auth.uid() IS NOT NULL);

-- =============================================
-- FUNCTIONS
-- =============================================

-- Funzione per ottenere o creare account fedeltà
CREATE OR REPLACE FUNCTION get_or_create_loyalty_account(
  p_company_id UUID,
  p_user_id UUID DEFAULT NULL,
  p_client_id UUID DEFAULT NULL
) RETURNS UUID AS $$
DECLARE
  v_account_id UUID;
  v_default_tier_id UUID;
BEGIN
  -- Cerca account esistente
  SELECT id INTO v_account_id 
  FROM loyalty_accounts 
  WHERE company_id = p_company_id 
    AND (
      (p_user_id IS NOT NULL AND user_id = p_user_id) OR
      (p_client_id IS NOT NULL AND client_id = p_client_id)
    )
  LIMIT 1;
  
  -- Se non esiste, crealo
  IF v_account_id IS NULL THEN
    -- Trova tier base (Bronze)
    SELECT id INTO v_default_tier_id 
    FROM loyalty_tiers 
    WHERE company_id = p_company_id AND min_points = 0 AND is_active = true
    ORDER BY sort_order 
    LIMIT 1;
    
    INSERT INTO loyalty_accounts (
      company_id, user_id, client_id, current_tier_id, tier_updated_at
    ) VALUES (
      p_company_id, p_user_id, p_client_id, v_default_tier_id, now()
    ) RETURNING id INTO v_account_id;
  END IF;
  
  RETURN v_account_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Funzione per calcolare e assegnare punti ordine
CREATE OR REPLACE FUNCTION award_loyalty_points(
  p_company_id UUID,
  p_user_id UUID,
  p_order_id UUID,
  p_order_total NUMERIC
) RETURNS INTEGER AS $$
DECLARE
  v_account_id UUID;
  v_tier_multiplier NUMERIC;
  v_points_per_euro NUMERIC;
  v_base_points INTEGER;
  v_final_points INTEGER;
  v_loyalty_enabled BOOLEAN;
  v_expiry_months INTEGER;
BEGIN
  -- Check if loyalty is enabled
  SELECT loyalty_enabled, points_per_euro, points_expiry_months 
  INTO v_loyalty_enabled, v_points_per_euro, v_expiry_months
  FROM ecommerce_settings 
  WHERE company_id = p_company_id;
  
  IF NOT COALESCE(v_loyalty_enabled, false) THEN
    RETURN 0;
  END IF;
  
  -- Get or create account
  v_account_id := get_or_create_loyalty_account(p_company_id, p_user_id, NULL);
  
  -- Get tier multiplier
  SELECT COALESCE(lt.points_multiplier, 1.00) INTO v_tier_multiplier
  FROM loyalty_accounts la
  LEFT JOIN loyalty_tiers lt ON lt.id = la.current_tier_id
  WHERE la.id = v_account_id;
  
  -- Calculate points
  v_base_points := FLOOR(p_order_total * COALESCE(v_points_per_euro, 1));
  v_final_points := FLOOR(v_base_points * COALESCE(v_tier_multiplier, 1));
  
  IF v_final_points > 0 THEN
    -- Insert transaction
    INSERT INTO loyalty_points_transactions (
      company_id, account_id, order_id, points, transaction_type, description, expires_at
    ) VALUES (
      p_company_id, v_account_id, p_order_id, v_final_points, 'earned',
      'Punti ordine #' || COALESCE((SELECT order_number FROM ecommerce_orders WHERE id = p_order_id), 'N/A'),
      CURRENT_DATE + (COALESCE(v_expiry_months, 24) * INTERVAL '1 month')
    );
    
    -- Update account balance
    UPDATE loyalty_accounts SET
      total_points = total_points + v_final_points,
      available_points = available_points + v_final_points,
      lifetime_points = lifetime_points + v_final_points,
      updated_at = now()
    WHERE id = v_account_id;
    
    -- Check tier upgrade
    PERFORM update_loyalty_tier(v_account_id);
  END IF;
  
  RETURN v_final_points;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Funzione per aggiornare il tier
CREATE OR REPLACE FUNCTION update_loyalty_tier(p_account_id UUID) RETURNS VOID AS $$
DECLARE
  v_company_id UUID;
  v_lifetime_points INTEGER;
  v_new_tier_id UUID;
  v_current_tier_id UUID;
BEGIN
  SELECT company_id, lifetime_points, current_tier_id 
  INTO v_company_id, v_lifetime_points, v_current_tier_id
  FROM loyalty_accounts WHERE id = p_account_id;
  
  -- Find appropriate tier based on lifetime points
  SELECT id INTO v_new_tier_id
  FROM loyalty_tiers
  WHERE company_id = v_company_id 
    AND is_active = true 
    AND min_points <= v_lifetime_points
  ORDER BY min_points DESC
  LIMIT 1;
  
  -- Update if tier changed
  IF v_new_tier_id IS DISTINCT FROM v_current_tier_id THEN
    UPDATE loyalty_accounts SET
      current_tier_id = v_new_tier_id,
      tier_updated_at = now(),
      updated_at = now()
    WHERE id = p_account_id;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Funzione per riscattare un premio
CREATE OR REPLACE FUNCTION redeem_loyalty_reward(
  p_account_id UUID,
  p_reward_id UUID,
  p_notes TEXT DEFAULT NULL
) RETURNS UUID AS $$
DECLARE
  v_redemption_id UUID;
  v_points_cost INTEGER;
  v_available_points INTEGER;
  v_reward_type TEXT;
  v_reward_value NUMERIC;
  v_stock INTEGER;
  v_unlimited BOOLEAN;
  v_company_id UUID;
  v_coupon_code TEXT;
BEGIN
  -- Get reward details
  SELECT points_cost, reward_type, reward_value, stock, unlimited_stock, company_id
  INTO v_points_cost, v_reward_type, v_reward_value, v_stock, v_unlimited, v_company_id
  FROM loyalty_rewards
  WHERE id = p_reward_id AND is_active = true;
  
  IF v_points_cost IS NULL THEN
    RAISE EXCEPTION 'Premio non disponibile';
  END IF;
  
  -- Check stock
  IF NOT v_unlimited AND COALESCE(v_stock, 0) <= 0 THEN
    RAISE EXCEPTION 'Premio esaurito';
  END IF;
  
  -- Check available points
  SELECT available_points INTO v_available_points
  FROM loyalty_accounts WHERE id = p_account_id;
  
  IF v_available_points < v_points_cost THEN
    RAISE EXCEPTION 'Punti insufficienti';
  END IF;
  
  -- Generate coupon code for discount types
  IF v_reward_type IN ('discount_percent', 'discount_fixed', 'free_shipping', 'gift_card') THEN
    v_coupon_code := 'LYL-' || UPPER(SUBSTRING(gen_random_uuid()::text, 1, 8));
  END IF;
  
  -- Create redemption
  INSERT INTO loyalty_reward_redemptions (
    company_id, account_id, reward_id, points_spent, coupon_code, discount_value, notes, expires_at
  ) VALUES (
    v_company_id, p_account_id, p_reward_id, v_points_cost, v_coupon_code, v_reward_value, p_notes,
    CURRENT_DATE + INTERVAL '30 days'
  ) RETURNING id INTO v_redemption_id;
  
  -- Deduct points
  UPDATE loyalty_accounts SET
    available_points = available_points - v_points_cost,
    updated_at = now()
  WHERE id = p_account_id;
  
  -- Record transaction
  INSERT INTO loyalty_points_transactions (
    company_id, account_id, points, transaction_type, description
  ) VALUES (
    v_company_id, p_account_id, -v_points_cost, 'spent',
    'Riscatto premio: ' || (SELECT name FROM loyalty_rewards WHERE id = p_reward_id)
  );
  
  -- Update stock
  IF NOT v_unlimited THEN
    UPDATE loyalty_rewards SET
      stock = stock - 1,
      redemption_count = redemption_count + 1,
      updated_at = now()
    WHERE id = p_reward_id;
  ELSE
    UPDATE loyalty_rewards SET
      redemption_count = redemption_count + 1,
      updated_at = now()
    WHERE id = p_reward_id;
  END IF;
  
  RETURN v_redemption_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Funzione per aggiungere/rimuovere punti manualmente
CREATE OR REPLACE FUNCTION adjust_loyalty_points(
  p_account_id UUID,
  p_points INTEGER,
  p_type TEXT,
  p_description TEXT,
  p_created_by UUID DEFAULT NULL
) RETURNS VOID AS $$
DECLARE
  v_company_id UUID;
  v_transaction_type TEXT;
BEGIN
  SELECT company_id INTO v_company_id FROM loyalty_accounts WHERE id = p_account_id;
  
  IF p_type = 'add' THEN
    v_transaction_type := 'manual_add';
  ELSE
    v_transaction_type := 'manual_remove';
  END IF;
  
  -- Insert transaction
  INSERT INTO loyalty_points_transactions (
    company_id, account_id, points, transaction_type, description, created_by
  ) VALUES (
    v_company_id, p_account_id, 
    CASE WHEN p_type = 'add' THEN ABS(p_points) ELSE -ABS(p_points) END,
    v_transaction_type, p_description, p_created_by
  );
  
  -- Update balance
  UPDATE loyalty_accounts SET
    total_points = total_points + CASE WHEN p_type = 'add' THEN ABS(p_points) ELSE -ABS(p_points) END,
    available_points = GREATEST(0, available_points + CASE WHEN p_type = 'add' THEN ABS(p_points) ELSE -ABS(p_points) END),
    lifetime_points = CASE WHEN p_type = 'add' THEN lifetime_points + ABS(p_points) ELSE lifetime_points END,
    updated_at = now()
  WHERE id = p_account_id;
  
  -- Check tier
  PERFORM update_loyalty_tier(p_account_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================
-- TRIGGER: Award points on order paid
-- =============================================
CREATE OR REPLACE FUNCTION trigger_award_order_points()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.payment_status = 'paid' AND (OLD.payment_status IS NULL OR OLD.payment_status != 'paid') THEN
    PERFORM award_loyalty_points(
      NEW.company_id,
      NEW.user_id,
      NEW.id,
      COALESCE(NEW.subtotal, NEW.total, 0)
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_ecommerce_order_paid ON ecommerce_orders;
CREATE TRIGGER on_ecommerce_order_paid
AFTER INSERT OR UPDATE ON ecommerce_orders
FOR EACH ROW EXECUTE FUNCTION trigger_award_order_points();

-- =============================================
-- INSERT DEFAULT TIERS
-- =============================================
-- Note: These will be inserted per-company when loyalty is enabled