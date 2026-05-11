-- Seed contract_default_clauses with existing hardcoded clauses for all companies
-- This will populate the table with the 11 default clauses

INSERT INTO contract_default_clauses (company_id, text, category, default_enabled, contract_types, sort_order)
SELECT 
  c.id,
  clause.text,
  clause.category,
  clause.default_enabled,
  clause.contract_types,
  clause.sort_order
FROM companies c
CROSS JOIN (
  VALUES
    -- SERVIZI INCLUSI (default: enabled)
    ('Prima Installazione & Configurazione della Stampante Multifunzione su tutti i Pc dell''azienda', 'included', true, ARRAY['noleggio', 'noleggio_finanziato']::text[], 1),
    ('Formazione Aziendale sull''utilizzo della Stampante Multifunzione', 'included', true, ARRAY['noleggio', 'noleggio_finanziato']::text[], 2),
    ('Assistenza tecnica On-site e Hotline sulla Stampante Multifunzione GRATUITA per l''intero noleggio entro 12h lavorative dalla chiamata (chiamata da effettuare tramite email, portale di assistenza o telefonata)', 'included', true, ARRAY['noleggio', 'noleggio_finanziato']::text[], 3),
    ('Trasporto, materiali di consumo, ricambi e schede elettroniche incluse (eccetto carta)', 'included', true, ARRAY['noleggio', 'noleggio_finanziato']::text[], 4),
    ('Installazione di MPS Monitor, sistema di monitoraggio del toner e letture copie in automatico', 'included', true, ARRAY['noleggio', 'noleggio_finanziato']::text[], 5),
    ('Stampante Multifunzione assicurata su Furto e atti atmosferici (SOLO NOLEGGIO FINANZIATO)', 'included', true, ARRAY['noleggio_finanziato']::text[], 6),
    ('Scansione costo 0', 'included', true, ARRAY['noleggio', 'noleggio_finanziato']::text[], 7),
    ('Muletto sostitutivo in caso di rottura o non riparazione entro 2gg', 'included', true, ARRAY['noleggio', 'noleggio_finanziato']::text[], 8),
    -- SERVIZI A PAGAMENTO (default: disabled)
    ('Interventi urgenti entro le 5 ore dalla chiamata tecnica €40+iva Extra dal noleggio', 'paid', false, ARRAY['noleggio', 'noleggio_finanziato']::text[], 9),
    ('Interventi effettuati per negligenza (spillette non tolte o incuria) €40+iva Extra dal noleggio', 'paid', false, ARRAY['noleggio', 'noleggio_finanziato']::text[], 10),
    ('Interventi effettuati per problematiche informatiche non imputabili alle apparecchiature (non stampa, non scansiona) €40+iva Extra dal noleggio', 'paid', false, ARRAY['noleggio', 'noleggio_finanziato']::text[], 11)
) AS clause(text, category, default_enabled, contract_types, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM contract_default_clauses cdc 
  WHERE cdc.company_id = c.id AND cdc.text = clause.text
);