-- Elimina il vecchio trigger che genera CTR-YYYY-XXXX
DROP TRIGGER IF EXISTS generate_contract_number_trigger ON contracts;

-- Elimina la vecchia funzione senza parametri
DROP FUNCTION IF EXISTS generate_contract_number();