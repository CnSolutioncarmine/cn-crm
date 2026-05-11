-- Crea profilo vendor "interno" per l'admin Carmine Zincone così può creare
-- preventivi di test sul Dottore senza dover usare un account vendor esterno reale.
INSERT INTO public.dottore_vendors (
  user_id,
  display_name,
  email,
  default_listino,
  extra_commission_pct,
  active,
  notes,
  created_by
)
VALUES (
  'c9dd07ba-75aa-4c8a-bfd9-2d217b0fc19f',
  'Carmine Zincone (Admin Test)',
  'carmine.zincone@cnsolution.it',
  'DLL',
  0,
  true,
  'Account admin abilitato per test interni del Dottore delle Stampanti',
  'c9dd07ba-75aa-4c8a-bfd9-2d217b0fc19f'
)
ON CONFLICT (user_id) DO UPDATE
SET active = true,
    display_name = EXCLUDED.display_name,
    updated_at = now();