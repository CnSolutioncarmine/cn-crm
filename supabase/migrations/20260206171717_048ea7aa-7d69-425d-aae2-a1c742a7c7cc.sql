-- Aggiungere i pacchetti Carnet mancanti (1h, 3h, 20h)
-- Usando la stessa company_id dei pacchetti esistenti

-- Carnet 1 ora (nuovo)
INSERT INTO assistance_package_templates (
  company_id,
  name,
  description,
  features,
  price_display,
  is_active,
  is_highlighted,
  sort_order
)
SELECT 
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  'Carnet Pacchetto Software da 1 ora',
  '🧩 Carnet Pacchetto Software – 1 Ora

Il Carnet Software da 1 ora è la soluzione ideale per piccoli interventi occasionali o per chi vuole provare il servizio senza impegno.

🔧 Cosa include
1 ora di assistenza tecnica specializzata, utilizzabile da remoto, per attività come:
- Installazione e configurazione software
- Assistenza su sistemi operativi Windows / macOS
- Supporto su applicativi, posta elettronica e backup
- Risoluzione problemi software e anomalie di sistema
- Configurazioni di rete lato software

💡 Vantaggi principali
✅ Costo orario conveniente rispetto all''intervento singolo
✅ Nessun diritto fisso di chiamata
✅ Priorità nella gestione delle richieste
✅ Nessun rinnovo automatico
✅ Validità 12 mesi',
  ARRAY[]::text[],
  'Ricarica da 55€ + IVA',
  true,
  false,
  1
WHERE NOT EXISTS (
  SELECT 1 FROM assistance_package_templates 
  WHERE name = 'Carnet Pacchetto Software da 1 ora'
);

-- Carnet 3 ore (nuovo)
INSERT INTO assistance_package_templates (
  company_id,
  name,
  description,
  features,
  price_display,
  is_active,
  is_highlighted,
  sort_order
)
SELECT 
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  'Carnet Pacchetto Software da 3 ore',
  '🧩 Carnet Pacchetto Software – 3 Ore

Il Carnet Software da 3 ore è una soluzione intermedia per aziende che necessitano di assistenza occasionale ma vogliono avere un monte ore di riserva.

🔧 Cosa include
3 ore di assistenza tecnica specializzata, utilizzabili sia da remoto che on-site, per attività come:
- Installazione e configurazione software
- Assistenza su sistemi operativi Windows / macOS
- Supporto su applicativi gestionali, posta elettronica e backup
- Risoluzione problemi software e anomalie di sistema
- Configurazioni di rete lato software

💡 Vantaggi principali
✅ Costo orario più conveniente rispetto al singolo intervento
✅ Nessun diritto fisso di chiamata
✅ Priorità nella gestione delle richieste
✅ Nessun rinnovo automatico
✅ Validità 12 mesi',
  ARRAY[]::text[],
  'Ricarica da 150€ + IVA',
  true,
  false,
  2
WHERE NOT EXISTS (
  SELECT 1 FROM assistance_package_templates 
  WHERE name = 'Carnet Pacchetto Software da 3 ore'
);

-- Aggiornare sort_order dei pacchetti esistenti
UPDATE assistance_package_templates 
SET sort_order = 3 
WHERE name = 'Carnet Pacchetto Software da 5 ore';

UPDATE assistance_package_templates 
SET sort_order = 4 
WHERE name = 'Carnet Pacchetto Software da 10 ore';

-- Carnet 20 ore (nuovo)
INSERT INTO assistance_package_templates (
  company_id,
  name,
  description,
  features,
  price_display,
  is_active,
  is_highlighted,
  sort_order
)
SELECT 
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  'Carnet Pacchetto Software da 20 ore',
  '🧩 Carnet Pacchetto Software – 20 Ore

Il Carnet Software da 20 ore è la soluzione PREMIUM per aziende con esigenze di assistenza continuativa e che vogliono il miglior rapporto qualità/prezzo.

🔧 Cosa include
20 ore di assistenza tecnica specializzata, utilizzabili sia da remoto che on-site, per attività come:
- Installazione e configurazione software
- Assistenza su sistemi operativi Windows / macOS
- Supporto su applicativi gestionali, posta elettronica e backup
- Risoluzione problemi software e anomalie di sistema
- Configurazioni di rete lato software
- Supporto a e-commerce, CMS, database e ambienti web
- Aggiornamenti, ottimizzazioni e manutenzione ordinaria

💡 Vantaggi principali
✅ MIGLIOR costo orario (€42,50/ora - il più conveniente!)
✅ Nessun diritto fisso di chiamata per interventi coperti
✅ MASSIMA priorità nella gestione delle richieste
✅ Nessun rinnovo automatico
✅ Validità 12 mesi

👥 Consigliato per
Aziende con infrastruttura IT complessa, studi professionali con molte postazioni, e-commerce.',
  ARRAY[]::text[],
  'Ricarica da 850€ + IVA',
  true,
  true,
  5
WHERE NOT EXISTS (
  SELECT 1 FROM assistance_package_templates 
  WHERE name = 'Carnet Pacchetto Software da 20 ore'
);