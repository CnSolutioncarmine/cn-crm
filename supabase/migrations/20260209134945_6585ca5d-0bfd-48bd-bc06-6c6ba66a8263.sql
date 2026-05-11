
-- Create site_pages table
CREATE TABLE IF NOT EXISTS public.site_pages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  seo_title TEXT,
  seo_description TEXT,
  content JSONB NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  company_id UUID REFERENCES public.companies(id)
);

-- Unique constraint per company
CREATE UNIQUE INDEX idx_site_pages_slug_company ON public.site_pages(slug, company_id);
CREATE INDEX idx_site_pages_company ON public.site_pages(company_id);

-- Trigger for updated_at
CREATE TRIGGER update_site_pages_updated_at
  BEFORE UPDATE ON public.site_pages
  FOR EACH ROW
  EXECUTE FUNCTION public.update_remote_agents_updated_at();

-- Enable RLS
ALTER TABLE public.site_pages ENABLE ROW LEVEL SECURITY;

-- Public read for active pages
CREATE POLICY "Anyone can read active pages"
  ON public.site_pages FOR SELECT
  USING (is_active = true);

-- Admins can manage all pages
CREATE POLICY "Admins can manage pages"
  ON public.site_pages FOR ALL
  USING (public.has_role(auth.uid(), 'admin'));

-- Seed data
INSERT INTO public.site_pages (slug, title, seo_title, seo_description, company_id, sort_order, content) VALUES
('contact', 'Contattaci', 'Contattaci - Zinconeoffice', 'Contatta Zinconeoffice per informazioni su forniture ufficio B2B, ordini e assistenza.', 'aaf43813-6d3c-471f-abe2-eeb95dd743aa', 1,
 '{"intro":"Siamo a tua disposizione per qualsiasi domanda o richiesta.","email_commerciale":"ordini@zinconeoffice.it","email_assistenza":"assistenza@zinconeoffice.it","email_privacy":"privacy@zinconeoffice.it","telefono":"+39 0XX XXXXXXX","fax":"+39 0XX XXXXXXX","cellulare":null,"ragione_sociale":"Zinconeoffice S.r.l.","indirizzo":"Via Roma 1","cap":"00100","citta":"Roma","provincia":"RM","paese":"Italia","partita_iva":"IT12345678901","codice_fiscale":"12345678901","codice_sdi":"XXXXXXX","pec":"zinconeoffice@pec.it","rea":"RM-123456","capitale_sociale":"10.000,00 €","orari":{"lun_ven":"09:00 - 18:00","sabato":"Chiuso","domenica":"Chiuso"},"mappa_url":null}'::jsonb),

('faq', 'Domande Frequenti', 'FAQ - Domande Frequenti - Zinconeoffice', 'Risposte alle domande più frequenti su ordini, spedizioni, pagamenti e resi.', 'aaf43813-6d3c-471f-abe2-eeb95dd743aa', 2,
 '{"intro":"Trova le risposte alle domande più comuni sui nostri servizi.","items":[{"question":"Come posso effettuare un ordine?","answer":"Puoi navigare il catalogo, aggiungere i prodotti al carrello e procedere al checkout.","sort_order":1},{"question":"Quali metodi di pagamento accettate?","answer":"Accettiamo bonifico bancario anticipato, carte di credito (Visa, Mastercard).","sort_order":2},{"question":"Quali sono i tempi di consegna?","answer":"Le consegne standard avvengono in 2-5 giorni lavorativi.","sort_order":3}]}'::jsonb),

('shipping', 'Informazioni Spedizioni', 'Informazioni Spedizioni - Zinconeoffice', 'Informazioni su spedizioni, tempi di consegna e costi di trasporto.', 'aaf43813-6d3c-471f-abe2-eeb95dd743aa', 3,
 '{"intro":"Informazioni su spedizioni, tempi di consegna e costi di trasporto.","metodi_spedizione":[{"nome":"Spedizione Standard","tempi":"2-5 giorni lavorativi","costo":"€ 7,90","soglia_gratuita":"€ 100,00","note":"Gratuita per ordini superiori a € 100,00"},{"nome":"Spedizione Espressa","tempi":"24-48 ore","costo":"€ 14,90","soglia_gratuita":null,"note":"Disponibile su richiesta"}],"zone_consegna":"Effettuiamo consegne su tutto il territorio italiano, isole comprese.","tracciamento":"Al momento della spedizione riceverai un''email con il numero di tracking.","orari_consegna":"Le consegne vengono effettuate dal lunedì al venerdì, dalle 9:00 alle 18:00.","problemi_consegna":"In caso di problemi con la consegna, contattaci immediatamente."}'::jsonb),

('privacy', 'Informativa sulla Privacy', 'Privacy Policy - Zinconeoffice', 'Informativa sulla privacy di Zinconeoffice.', 'aaf43813-6d3c-471f-abe2-eeb95dd743aa', 4,
 '{"ultimo_aggiornamento":"2025-01-15","sections":[{"title":"1. Titolare del Trattamento","content":"Il titolare del trattamento dei dati personali è Zinconeoffice S.r.l., con sede legale in Via Roma 1, 00100 Roma (RM), P.IVA IT12345678901, email: privacy@zinconeoffice.it, PEC: zinconeoffice@pec.it.","sort_order":1},{"title":"2. Dati Raccolti","content":"Raccogliamo le seguenti categorie di dati personali:\n- Dati identificativi: nome, cognome, ragione sociale, partita IVA\n- Dati di contatto: indirizzo email, numero di telefono\n- Dati di navigazione: indirizzo IP, tipo di browser, pagine visitate\n- Dati relativi agli acquisti: storico ordini, metodi di pagamento","sort_order":2}]}'::jsonb),

('terms', 'Termini e Condizioni Generali di Vendita', 'Termini e Condizioni - Zinconeoffice', 'Termini e condizioni generali di vendita B2B.', 'aaf43813-6d3c-471f-abe2-eeb95dd743aa', 5,
 '{"ultimo_aggiornamento":"2025-01-15","sections":[{"title":"1. Premesse","content":"Le presenti Condizioni Generali di Vendita disciplinano la vendita dei prodotti commercializzati da Zinconeoffice S.r.l. attraverso il sito web zinconeoffice.it.","sort_order":1},{"title":"2. Ordini","content":"L''ordine di acquisto costituisce proposta contrattuale.","sort_order":2}]}'::jsonb),

('sales-conditions', 'Condizioni di Vendita', 'Condizioni di Vendita - Zinconeoffice', 'Condizioni generali di vendita per forniture ufficio B2B.', 'aaf43813-6d3c-471f-abe2-eeb95dd743aa', 6,
 '{"ultimo_aggiornamento":"2025-01-15","intro":"Le seguenti condizioni regolano i rapporti commerciali tra Zinconeoffice S.r.l. e i propri clienti.","sections":[{"title":"1. Ambito di Applicazione","content":"Le presenti condizioni si applicano a tutti gli ordini di acquisto.","sort_order":1},{"title":"2. Prezzi e Listini","content":"I prezzi indicati nel catalogo si intendono IVA esclusa. I listini personalizzati sono soggetti ad approvazione.","sort_order":2},{"title":"3. Condizioni di Pagamento","content":"Il pagamento può avvenire tramite: bonifico bancario anticipato, carta di credito, pagamento a 30/60/90 giorni (previa approvazione creditizia).","sort_order":3},{"title":"4. Modalità di Consegna","content":"Le consegne vengono effettuate tramite corriere espresso.","sort_order":4},{"title":"5. Resi e Contestazioni","content":"Eventuali contestazioni devono essere comunicate entro 8 giorni dalla ricezione della merce.","sort_order":5},{"title":"6. Garanzia sui Prodotti","content":"I prodotti sono coperti dalla garanzia legale di conformità.","sort_order":6},{"title":"7. Limitazione di Responsabilità","content":"Zinconeoffice non sarà responsabile per danni derivanti dall''uso improprio dei prodotti.","sort_order":7},{"title":"8. Proprietà Intellettuale","content":"Tutti i contenuti del sito (testi, immagini, marchi) sono di proprietà di Zinconeoffice S.r.l.","sort_order":8},{"title":"9. Foro Competente","content":"Per qualsiasi controversia sarà competente in via esclusiva il Foro di Roma.","sort_order":9}]}'::jsonb);
