-- Fix: award_loyalty_points should link to client-based account when possible
CREATE OR REPLACE FUNCTION public.award_loyalty_points(p_company_id uuid, p_user_id uuid, p_order_id uuid, p_order_total numeric)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_account_id UUID;
  v_tier_multiplier NUMERIC;
  v_points_per_euro NUMERIC;
  v_base_points INTEGER;
  v_final_points INTEGER;
  v_loyalty_enabled BOOLEAN;
  v_expiry_months INTEGER;
  v_client_id UUID;
BEGIN
  -- Check if loyalty is enabled
  SELECT loyalty_enabled, points_per_euro, points_expiry_months 
  INTO v_loyalty_enabled, v_points_per_euro, v_expiry_months
  FROM ecommerce_settings 
  WHERE company_id = p_company_id;
  
  IF NOT COALESCE(v_loyalty_enabled, false) THEN
    RETURN 0;
  END IF;
  
  -- Try to find client_id from customer_users
  SELECT client_id INTO v_client_id
  FROM customer_users
  WHERE user_id = p_user_id AND is_active = true
  LIMIT 1;
  
  -- Get or create account - prefer client_id if available
  IF v_client_id IS NOT NULL THEN
    v_account_id := get_or_create_loyalty_account(p_company_id, NULL, v_client_id);
    -- Also ensure user_id is linked to this account
    UPDATE loyalty_accounts SET user_id = p_user_id WHERE id = v_account_id AND user_id IS NULL;
  ELSE
    v_account_id := get_or_create_loyalty_account(p_company_id, p_user_id, NULL);
  END IF;
  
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
$function$;

-- Merge duplicate loyalty accounts: move user_id account points into client_id account
-- and delete the orphan user-only account
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN 
    SELECT 
      ua.id as user_account_id,
      ca.id as client_account_id,
      ua.total_points as user_points,
      ua.available_points as user_avail,
      ua.lifetime_points as user_lifetime,
      ua.user_id
    FROM loyalty_accounts ua
    JOIN customer_users cu ON cu.user_id = ua.user_id
    JOIN loyalty_accounts ca ON ca.client_id = cu.client_id
    WHERE ua.client_id IS NULL 
      AND ca.user_id IS NULL
      AND ua.id != ca.id
  LOOP
    -- Merge points into client account
    UPDATE loyalty_accounts SET
      user_id = r.user_id,
      total_points = total_points + r.user_points,
      available_points = available_points + r.user_avail,
      lifetime_points = lifetime_points + r.user_lifetime,
      updated_at = now()
    WHERE id = r.client_account_id;
    
    -- Move transactions to client account
    UPDATE loyalty_points_transactions SET account_id = r.client_account_id
    WHERE account_id = r.user_account_id;
    
    -- Delete orphan user account
    DELETE FROM loyalty_accounts WHERE id = r.user_account_id;
  END LOOP;
END;
$$;