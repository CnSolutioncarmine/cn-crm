
-- Disattiva quelle ancora referenziate da preventivi (FK)
UPDATE public.dottore_rental_rates
SET is_active = false
WHERE needs_review = true
  AND id IN (SELECT rate_id FROM public.dottore_preventivi WHERE rate_id IS NOT NULL);

-- Elimina definitivamente quelle non referenziate
DELETE FROM public.dottore_rental_rates
WHERE needs_review = true
  AND id NOT IN (SELECT rate_id FROM public.dottore_preventivi WHERE rate_id IS NOT NULL);
