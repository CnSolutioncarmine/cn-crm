-- Sync detailed CARNET ORE legal articles (company: aaf43813-6d3c-471f-abe2-eeb95dd743aa)
-- Keep source of truth in contract_default_clauses so PDF uses dynamic clauses.

DELETE FROM public.contract_default_clauses
WHERE company_id = 'aaf43813-6d3c-471f-abe2-eeb95dd743aa'
  AND category = 'article'
  AND contract_types @> ARRAY['carnet_ore']::text[];

INSERT INTO public.contract_default_clauses (
  company_id,
  text,
  category,
  default_enabled,
  contract_types,
  sort_order,
  is_active
)
VALUES
(
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  $$**Art. 1 - Premesse**

Il Fornitore, Cn Solution S.r.l. (di seguito "Fornitore"), opera professionalmente nel settore dell'assistenza, manutenzione e supporto software, anche mediante teleassistenza.

Il Cliente manifesta la volonta' di usufruire dei servizi del Fornitore presso la/e propria/e sede/i operativa/e e/o mediante collegamento da remoto.

Le Parti intendono regolare il rapporto attraverso il presente contratto di assistenza software a carnet di ore prepagate a scalare, definendo diritti, obblighi, modalita' operative e limiti di responsabilita', nel rispetto della normativa vigente.

Le Premesse e gli eventuali allegati e documenti richiamati (offerta/preventivo accettato, listino vigente ove richiamato) costituiscono parte integrante e sostanziale del presente contratto.$$,
  'article', true, ARRAY['carnet_ore']::text[], 1, true
),
(
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  $$**Art. 2 - Definizioni**

Ai fini del presente contratto:

Fornitore: Cn Solution S.r.l.
Cliente: il soggetto contraente che usufruisce dei servizi.
Intervento / Ticket: qualsiasi attivita' di assistenza, manutenzione, teleassistenza, formazione o affiancamento avente ad oggetto la componente software e/o le attivita' incluse nel presente contratto.
Carnet / Ore acquistate: il monte ore/minuti di assistenza prepagato dal Cliente e utilizzabile a scalare.
Ore residue: il saldo disponibile del Carnet al netto dei tempi contabilizzati.
Software/Prodotti coperti: esclusivamente quelli sui quali il Fornitore puo' intervenire per competenza tecnica e liceita', limitatamente alla componente software e in presenza di licenze regolari.
Remoto: intervento svolto tramite strumenti di accesso remoto/teleassistenza.
On-site: intervento svolto presso una sede del Cliente.
Canali ufficiali: i canali indicati all'Art. 4.
Tempo contabilizzato: tempo scalato dal Carnet secondo Artt. 7 e 7-bis.$$,
  'article', true, ARRAY['carnet_ore']::text[], 2, true
),
(
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  $$**Art. 3 - Oggetto del contratto**

Con il presente contratto il Fornitore si impegna a fornire al Cliente servizi di assistenza software, da remoto o presso la sede del Cliente, esclusivamente su prodotti e software per i quali il Fornitore possiede competenza tecnica e limitatamente alla componente software.

Il Carnet e' intestato al Cliente e non alle macchine: le Ore acquistate sono utilizzabili su qualsiasi dispositivo/postazione/ambiente software del Cliente, purche' l'attivita' rientri nell'oggetto del contratto e non ricada nelle esclusioni.

Rientrano nell'oggetto del contratto: manutenzione, ripristino e configurazione software; teleassistenza; formazione e addestramento sull'utilizzo di software e periferiche limitatamente alla componente software; supporto all'uso di servizi Internet preventivamente concordati.

Sono esclusi, salvo accordo scritto separato:
- interventi su componenti hardware, fornitura ricambi/materiali/consumabili;
- licenze software e canoni di terzi;
- software non originale, privo di licenza o non compatibile;
- attivita' non espressamente previste o concordate per iscritto (es. sviluppo, progetti infrastrutturali, cybersecurity avanzata).$$,
  'article', true, ARRAY['carnet_ore']::text[], 3, true
),
(
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  $$**Art. 4 - Canali ufficiali per le richieste e apertura Ticket**

Le richieste devono essere inoltrate esclusivamente tramite i Canali ufficiali del Fornitore: assistenza@cnsolution.it (eventuali ulteriori canali solo se comunicati per iscritto dal Fornitore).

Le richieste pervenute tramite canali non ufficiali non garantiscono presa in carico, tracciabilita' o tempi di risposta e non producono obblighi in capo al Fornitore.

Il Cliente si impegna a fornire tutte le informazioni necessarie (descrizione del problema, riferimenti, eventuali credenziali/autorizzazioni, disponibilita'). Ritardi o impossibilita' dovuti a carenze informative non sono imputabili al Fornitore.$$,
  'article', true, ARRAY['carnet_ore']::text[], 4, true
),
(
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  $$**Art. 5 - Orari, modalita' e tempi di intervento**

Gli interventi sono erogati nei giorni lavorativi dal lunedi' al venerdi', 09:00-13:00 e 14:00-18:00, con esclusione delle festivita' e delle due settimane centrali di agosto.

Il Fornitore garantisce, in via standard, l'avvio dell'intervento entro 12 ore lavorative dalla presa in carico del Ticket.

Urgenze: su richiesta del Cliente e previa conferma del Fornitore, avvio entro 4 ore lavorative, con maggiorazione del Tempo contabilizzato e/o supplemento economico preventivamente comunicato e accettato dal Cliente.

Interventi fuori orario o in giorni non lavorativi: eseguibili solo su richiesta del Cliente e accettazione del Fornitore, con maggiorazione fino al 50% del Tempo contabilizzato.

La modalita' (remoto/on-site) e' stabilita dal Fornitore in base a tipologia del problema, priorita', sicurezza e fattibilita' tecnica.$$,
  'article', true, ARRAY['carnet_ore']::text[], 5, true
),
(
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  $$**Art. 6 - Responsabilita'**

Il Fornitore risponde esclusivamente della corretta esecuzione delle attivita' software richieste e concordate, nei limiti tecnici e legali.

E' esclusa ogni responsabilita' per danni diretti/indiretti, perdita dati, fermo attivita', mancato guadagno derivanti da: uso improprio dei sistemi; manomissioni/interventi di terzi; guasti elettrici; eventi naturali; incendi; virus/malware; software non compatibile o privo di licenza; configurazioni preesistenti non imputabili al Fornitore.

Il Cliente e' responsabile dei backup e della loro integrita', salvo diverso accordo scritto.

Fatti salvi dolo o colpa grave, nei limiti consentiti dalla legge, l'eventuale responsabilita' complessiva del Fornitore e' limitata all'importo effettivamente corrisposto dal Cliente per il Carnet oggetto del presente contratto (o alla quota parte residua).$$,
  'article', true, ARRAY['carnet_ore']::text[], 6, true
),
(
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  $$**Art. 6-bis - Limitazioni di responsabilita' su software non conforme, interventi di terzi e rete del Cliente**

Il Fornitore non potra' essere ritenuto responsabile ne' garantire l'esito degli interventi qualora il Cliente utilizzi software non originale, privo di licenza, contraffatto o non conforme. In tali circostanze il Fornitore potra' rifiutare o interrompere l'intervento e il tempo impiegato sara' comunque contabilizzato.

Il Fornitore non assume responsabilita' per problematiche, malfunzionamenti o incompatibilita' derivanti da interventi di soggetti terzi (tecnici/consulenti/fornitori diversi dal Fornitore) eseguiti prima, durante o dopo l'erogazione dei servizi.

E' esclusa ogni responsabilita' del Fornitore per configurazione, gestione, sicurezza, stabilita' e funzionamento della rete del Cliente (router, firewall, switch, Wi-Fi, cablaggi, Internet, indirizzamenti IP, policy), salvo specifico incarico scritto e distinto.$$,
  'article', true, ARRAY['carnet_ore']::text[], 7, true
),
(
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  $$**Art. 7 - Ore acquistate e condizioni economiche**

Le Ore acquistate costituiscono un Carnet di assistenza a scalare utilizzabile per interventi di assistenza tecnica software, teleassistenza, formazione e addestramento software.

Per interventi da remoto non e' previsto alcun costo aggiuntivo a titolo di diritto di chiamata, salvo urgenze/fuori orario.

Per interventi on-site presso sede del Cliente, potra' essere scalato dal monte ore un diritto fisso di chiamata espresso in minuti, secondo quanto previsto dal listino ufficiale vigente richiamato nell'offerta/preventivo accettato dal Cliente.

Le ore residue non sono rimborsabili ne' convertibili in denaro, anche in caso di recesso.$$,
  'article', true, ARRAY['carnet_ore']::text[], 8, true
),
(
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  $$**Art. 7-bis - Misurazione, contabilizzazione e consuntivazione del tempo**

Principio generale. Il tempo impiegato dal Fornitore per la gestione ed esecuzione di ogni Ticket/Intervento e' contabilizzato e scalato dal Carnet del Cliente come Tempo contabilizzato, secondo criteri tracciabili, indipendentemente dall'esito tecnico, ove l'attivita' sia stata regolarmente svolta o tentata nei limiti tecnici e legali.

Scatto minimo e arrotondamenti (valori fissi):
- Remoto: scatto minimo 15 (quindici) minuti, con arrotondamento per eccesso al multiplo di 15 minuti per ogni sessione.
- On-site: scatto minimo 30 (trenta) minuti, con arrotondamento per eccesso al multiplo di 30 minuti per ogni sessione.

Attivita' incluse. Sono inclusi nel Tempo contabilizzato: presa in carico; analisi/diagnosi; contatti e coordinamento; collegamento remoto; esecuzione; test; documentazione e report; attivita' di ripristino/rollback necessarie.

Analisi e diagnosi sempre contabilizzabili. Il tempo di analisi/diagnosi e' sempre scalabile anche se: problema non riproducibile; causa esterna (rete/provider/terzi/hardware/software non conforme); interruzione o rinvio richiesti dal Cliente.

Attese e indisponibilita' (soglia 10 minuti). Sono contabilizzabili i tempi di attesa dovuti a cause non imputabili al Fornitore (credenziali/permessi mancanti, utente assente, sistemi non raggiungibili, aggiornamenti, riavvii, processi di sistema, indisponibilita' servizi esterni).
Se l'attesa supera 10 (dieci) minuti continuativi, il Fornitore puo': (i) continuare contabilizzando; oppure (ii) sospendere e riprendere in altra fascia, contabilizzando comunque il tempo gia' impiegato.

Tentativi di contatto e "no show". Il tempo impiegato per tentativi di contatto, predisposizione sessione remota, coordinamento e gestione del Ticket e' contabilizzabile e scalabile quando il Cliente non risulta raggiungibile o non rende disponibili condizioni minime per operare.
In caso di on-site programmato non eseguibile per indisponibilita' del Cliente, restano applicabili l'eventuale diritto di chiamata e lo scatto minimo on-site.

Multi-sessione. Se un Ticket richiede piu' sessioni, il Tempo contabilizzato e' pari alla somma delle sessioni, applicando scatti e arrotondamenti per singola sessione.

Report. Per ogni Ticket/Intervento il Fornitore invia o rende disponibile un report (email/ticket) con: data/ora; attivita' svolte; esito; Tempo contabilizzato scalato; eventuale saldo Ore residue (se disponibile).

Contestazioni (3 giorni lavorativi) e tacita accettazione. Il Cliente puo' contestare per iscritto entro 3 (tre) giorni lavorativi dal ricevimento del report. Decorso tale termine senza contestazioni, il consuntivo si intende tacitamente accettato e non piu' contestabile.

Extra oggetto e sospensione. Se emergono attivita' extra o fuori oggetto, il Fornitore puo' richiedere autorizzazione scritta per proseguire o sospendere. Il tempo gia' impiegato resta contabilizzato.

Esaurimento ore. In caso di Ore residue insufficienti o pari a zero, il Fornitore puo' sospendere l'assistenza fino a reintegro del Carnet o autorizzazione a proseguire extra-carnet a consumo secondo listino.$$,
  'article', true, ARRAY['carnet_ore']::text[], 9, true
),
(
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  $$**Art. 8 - Decorrenza, durata e rinnovo**

Il contratto entra in vigore dalla data di pagamento (intero importo o prima tranche se prevista) e dalla prima presa in carico di Ticket tramite Canali ufficiali.

La durata standard del presente contratto e' fissata in 24 (ventiquattro) mesi, salvo eventuali clausole personalizzate e/o condizioni diverse espressamente indicate nell'offerta/preventivo accettato dal Cliente, che in tal caso prevalgono sul presente articolo.

Al termine del monte ore acquistato, l'erogazione potra' essere sospesa fino a rinnovo/riacquisto. Eventuale rinnovo automatico e' valido solo se espressamente previsto nell'offerta accettata; in tal caso, disdetta con preavviso di 30 giorni.

Variazioni tariffarie comunicate con preavviso minimo di 30 giorni.$$,
  'article', true, ARRAY['carnet_ore']::text[], 10, true
),
(
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  $$**Art. 9 - Recesso**

Il Cliente puo' recedere tramite PEC a Cnsolution@pec.it o raccomandata A/R, con preavviso di almeno 30 giorni.

Le Ore residue non danno diritto ad alcun rimborso.$$,
  'article', true, ARRAY['carnet_ore']::text[], 11, true
),
(
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  $$**Art. 10 - Trattamento dei dati personali**

Il Fornitore tratta i dati nel rispetto del GDPR e normativa italiana vigente, per finalita' connesse all'erogazione dei servizi.

In teleassistenza il Cliente autorizza l'accesso limitatamente alle attivita' richieste e garantisce le autorizzazioni interne necessarie.$$,
  'article', true, ARRAY['carnet_ore']::text[], 12, true
),
(
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  $$**Art. 11 - Cessione e subappalto**

Il contratto e le Ore acquistate non sono cedibili a terzi senza consenso scritto del Fornitore.

Il Fornitore puo' avvalersi di collaboratori sotto la propria organizzazione, restando responsabile del coordinamento e nel rispetto di riservatezza e normativa privacy.$$,
  'article', true, ARRAY['carnet_ore']::text[], 13, true
),
(
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  $$**Art. 12 - Foro competente**

Per qualsiasi controversia relativa all'interpretazione, esecuzione o validita' del presente contratto e' competente in via esclusiva il Foro di Napoli, salvo norme inderogabili.$$,
  'article', true, ARRAY['carnet_ore']::text[], 14, true
),
(
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  $$**Art. 13 - Clausole finali**

Il presente contratto sostituisce integralmente ogni precedente accordo tra le Parti avente il medesimo oggetto.

Qualsiasi modifica o integrazione e' valida solo se in forma scritta e sottoscritta da entrambe le Parti.

L'eventuale invalidita' o inefficacia di una clausola non pregiudica la validita' delle restanti.

Ogni tolleranza non costituisce rinuncia ai diritti.$$,
  'article', true, ARRAY['carnet_ore']::text[], 15, true
),
(
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  $$**Art. 14 - Corrispettivi, fatturazione e pagamenti**

I corrispettivi del Carnet (prezzo, quantita' ore, eventuali diritti di chiamata, maggiorazioni urgenza/fuori orario e ogni altra condizione economica) sono quelli indicati nell'offerta/preventivo accettato dal Cliente e/o nel listino vigente espressamente richiamato.

La fatturazione avverra' secondo quanto previsto nell'offerta accettata. In difetto, il Carnet si intende fatturato anticipatamente (prepagato).

I pagamenti dovranno essere effettuati entro le scadenze indicate in fattura. In caso di ritardo, saranno applicabili gli interessi moratori ai sensi del D.Lgs. 231/2002, oltre al rimborso degli eventuali costi di recupero.

In caso di mancato pagamento, anche parziale, il Fornitore potra' sospendere l'erogazione dei servizi fino a regolarizzazione, senza che cio' costituisca inadempimento e senza pregiudizio per il diritto del Fornitore al pagamento di quanto dovuto.$$,
  'article', true, ARRAY['carnet_ore']::text[], 16, true
),
(
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  $$**Art. 15 - Obblighi e responsabilita' operative del Cliente**

Il Cliente si impegna a collaborare diligentemente e a predisporre tutte le condizioni necessarie per l'esecuzione degli interventi, tra cui a titolo esemplificativo: accesso ai sistemi, connettivita', autorizzazioni interne, credenziali, disponibilita' degli utenti, e ogni informazione utile.

Il Cliente garantisce che i software oggetto di intervento siano regolarmente licenziati e utilizzati nel rispetto delle normative vigenti; in caso contrario si applicano le limitazioni di cui all'Art. 6-bis.

Il Cliente nomina uno o piu' referenti autorizzati a richiedere interventi e a fornire conferme operative (anche via email). Il Fornitore e' legittimato a considerare tali richieste/autorizzazioni come valide e vincolanti.

Il Cliente e' responsabile dell'integrita' dei propri sistemi e della disponibilita'/validita' dei backup, salvo specifico accordo scritto diverso.$$,
  'article', true, ARRAY['carnet_ore']::text[], 17, true
),
(
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  $$**Art. 16 - Autorizzazioni operative, rischio tecnico e interventi su richiesta**

Il Cliente riconosce che talune attivita' informatiche possono comportare, per loro natura, riavvii, aggiornamenti, temporanee indisponibilita', modifiche configurative e/o necessita' di ripristino.

Con la richiesta di intervento, il Cliente autorizza il Fornitore a compiere le attivita' tecniche ragionevolmente necessarie per perseguire la risoluzione o mitigazione del problema, nei limiti dell'oggetto contrattuale e delle best practice.

Resta inteso che il Fornitore non garantisce la risoluzione di problematiche dipendenti da fattori esterni (hardware, rete, servizi terzi, configurazioni pregresse, interventi di terzi, software non conforme). In tali casi il tempo impiegato resta comunque contabilizzato ai sensi dell'Art. 7-bis.

Qualora, per richiesta del Cliente, sia necessario operare in condizioni non ottimali (es. assenza di backup verificato), il Cliente se ne assume la responsabilita', manlevando il Fornitore per i danni non imputabili a dolo o colpa grave.$$,
  'article', true, ARRAY['carnet_ore']::text[], 18, true
),
(
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  $$**Art. 17 - Validita' delle ore, decadenza, sospensioni e inattivita'**

Le Ore acquistate sono utilizzabili entro la durata del contratto (Art. 8), salvo diversa previsione espressa nell'offerta/preventivo accettato.

Alla scadenza del contratto, eventuali Ore residue decadono e non sono rimborsabili ne' convertibili in altri servizi, salvo accordo scritto diverso.

In caso di impossibilita' di esecuzione degli interventi per cause imputabili al Cliente (mancata collaborazione, assenza di accessi/permessi, indisponibilita' ripetuta), il Fornitore potra' sospendere i Ticket aperti e riprogrammare l'attivita'; resta fermo il conteggio del tempo gia' impiegato e contabilizzato ai sensi dell'Art. 7-bis.

L'eventuale mancato utilizzo del Carnet da parte del Cliente non comporta proroghe automatiche ne' diritti a rimborsi.$$,
  'article', true, ARRAY['carnet_ore']::text[], 19, true
),
(
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  $$**Art. 18 - Riservatezza (NDA)**

Le Parti si impegnano a mantenere riservate tutte le informazioni confidenziali apprese nell'esecuzione del contratto, incluse a titolo esemplificativo: dati tecnici, configurazioni, credenziali, documentazione, procedure operative, informazioni commerciali e organizzative.

Il Fornitore potra' comunicare informazioni confidenziali ai soli collaboratori incaricati, vincolati da obblighi di riservatezza, esclusivamente per finalita' di esecuzione del contratto.

L'obbligo di riservatezza permane per 36 mesi dalla cessazione del contratto, salvo obblighi di legge o ordini dell'autorita'.

Sono escluse dall'obbligo di riservatezza le informazioni: (i) gia' di pubblico dominio; (ii) legittimamente ottenute da terzi; (iii) richieste da autorita' competenti.$$,
  'article', true, ARRAY['carnet_ore']::text[], 20, true
),
(
  'aaf43813-6d3c-471f-abe2-eeb95dd743aa',
  $$**Art. 19 - Trattamento dei dati personali (Privacy)**

Normativa applicabile. Il Fornitore tratta i dati personali nel rispetto del GDPR (UE 2016/679) e del D.Lgs. 196/2003 come modificato dal D.Lgs. 101/2018.

Ruoli. Il Cliente e' normalmente Titolare dei dati presenti nei propri sistemi. Il Fornitore opera quale soggetto autorizzato ad accedere ai sistemi per l'erogazione dei servizi. Qualora necessario, le Parti sottoscriveranno un accordo di nomina a Responsabile del trattamento (art. 28 GDPR) prima dell'avvio delle attivita' che lo richiedano.

Finalita' e base giuridica. I dati sono trattati per: esecuzione del contratto, gestione Ticket/interventi, adempimenti amministrativi-contabili-fiscali, tutela dei diritti del Fornitore. Base giuridica: esecuzione del contratto e obblighi di legge.

Teleassistenza. Il Cliente autorizza l'accesso remoto limitatamente alle attivita' richieste e garantisce di avere titoli e autorizzazioni interne necessarie, informando gli utenti interessati ove richiesto.

Sicurezza e credenziali. Il Cliente fornisce credenziali adeguate (preferibilmente temporanee o dedicate) e resta responsabile delle proprie policy interne. Il Fornitore adotta misure tecniche e organizzative adeguate.

Log e report. Il Fornitore puo' conservare log tecnici, report, evidenze strettamente necessarie alla tracciabilita' e tutela, con minimizzazione e adeguate misure di sicurezza.

Comunicazioni e trasferimenti. I dati non sono comunicati a terzi salvo obblighi di legge, necessita' tecniche (fornitori di strumenti) e tutela dei diritti. Eventuali trasferimenti extra-UE avvengono nel rispetto del GDPR (SCC/decisioni di adeguatezza ove applicabili).

Conservazione. I dati relativi ai Ticket/interventi sono conservati per il tempo necessario alle finalita' e secondo i termini civilistici/fiscali applicabili.

Data breach. In caso di violazione dati di cui il Fornitore venga a conoscenza nell'ambito del servizio, ne informa il Cliente senza ingiustificato ritardo nei limiti applicabili e coopera ragionevolmente.

Diritti interessati. Il Cliente gestisce le richieste degli interessati; il Fornitore coopera nei limiti delle attivita' svolte e della configurazione dei sistemi.

Prevalenza DPA. In presenza di DPA/nomina art. 28 GDPR, tale accordo prevale su quanto qui previsto per gli aspetti disciplinati.$$,
  'article', true, ARRAY['carnet_ore']::text[], 21, true
);