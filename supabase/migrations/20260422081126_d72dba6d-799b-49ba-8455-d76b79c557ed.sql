-- Rimuove duplicati esatti nella tabella oid_registry mantenendo
-- il record più vecchio (id minore). Necessario per evitare che l'agent
-- esegua più volte la stessa query SNMP per OID uguali.
DELETE FROM public.oid_registry a
USING public.oid_registry b
WHERE a.id > b.id
  AND a.oid = b.oid
  AND a.brand = b.brand
  AND a.field_name = b.field_name
  AND COALESCE(a.model_pattern,'*') = COALESCE(b.model_pattern,'*');