-- Update Art. 13
UPDATE contract_default_clauses SET text = 'Art. 13 - Responsabilita'' informatica e aggiornamenti di sistema
1. Il Cliente e'' unico responsabile della propria infrastruttura informatica: PC, server, rete, sistemi operativi, software gestionali, antivirus, VPN.
2. Aggiornamenti automatici dei sistemi operativi possono: modificare la gestione dei driver; impedire stampa o scansione; alterare la resa colore.
3. In caso di problemi generati da tali aggiornamenti: CN Solution non e'' responsabile; eventuali interventi saranno a pagamento.
4. Il cliente resta comunque obbligato al pagamento dei canoni e delle copie/scansioni prodotte.
5. Se il Cliente incarica terzi per configurazioni, CN Solution non potra'' essere ritenuta responsabile per problemi derivanti.'
WHERE category = 'article' AND sort_order = 113 AND contract_types::text LIKE '%noleggio%';

-- Update Art. 14
UPDATE contract_default_clauses SET text = 'Art. 14 - Assistenza tecnica hardware e software
1. Compresa nel canone: assistenza hardware ordinaria e straordinaria per guasti non imputabili a incuria; interventi on-site e da remoto per ripristino del corretto funzionamento.
2. Non compresa nel canone: configurazioni di rete; problemi legati a PC, server, NAS; configurazioni di software gestionali; problemi nelle scansioni verso cartelle di rete; problemi legati ad aggiornamenti di sistemi operativi.
Tali interventi saranno tariffati secondo listino vigente, salvo utilizzo di carnet.'
WHERE category = 'article' AND sort_order = 114 AND contract_types::text LIKE '%noleggio%';

-- Update Art. 15
UPDATE contract_default_clauses SET text = 'Art. 15 - Installazioni successive, formattazioni e carnet di assistenza
Il contratto include la prima installazione dei driver su tutti i PC presenti al momento dell''installazione iniziale.
Il Cliente riceve un carnet di 1 ora di assistenza tecnica aggiuntiva, utilizzabile per: installazione driver su nuovi PC; installazione driver dopo formattazione; riprogrammazione della macchina; piccoli interventi di ottimizzazione.
Le ore saranno scalate in base al tempo effettivo impiegato (minimo 30 minuti per interventi on-site).
Una volta esaurito il carnet, il Cliente potra'': acquistare un nuovo carnet; richiedere interventi una tantum a pagamento; affidare la configurazione a terzi (a proprio rischio).'
WHERE category = 'article' AND sort_order = 115 AND contract_types::text LIKE '%noleggio%';

-- Update Art. 16
UPDATE contract_default_clauses SET text = 'Art. 16 - Chiamate urgenti
Il Cliente puo'' richiedere interventi in modalita'' urgente o consegna urgente consumabili.
In tali casi: puo'' essere applicata una maggiorazione fino al 30% sulle tariffe orarie; per consegna toner/inchiostri urgente: Euro 15,00 + IVA con consegna entro 2 giorni lavorativi, ove logisticamente possibile.'
WHERE category = 'article' AND sort_order = 116 AND contract_types::text LIKE '%noleggio%';

-- Update Art. 17
UPDATE contract_default_clauses SET text = 'Art. 17 - Blocco remoto della macchina per mancato pagamento
1. In caso di mancato pagamento: superiore a 5 giorni: sospensione servizi; superiore a 10 giorni lavorativi: CN Solution puo'' limitare o bloccare il funzionamento della macchina da remoto.
2. Il Cliente accetta che il blocco: non costituisce inadempimento da parte di CN Solution; non legittima sospensione dei pagamenti; e'' una misura di autotutela proporzionata.
3. Il blocco verra'' rimosso entro 24-48 ore lavorative dall''effettivo incasso.'
WHERE category = 'article' AND sort_order = 117 AND contract_types::text LIKE '%noleggio%';

-- Update Art. 18
UPDATE contract_default_clauses SET text = 'Art. 18 - Clausola di autotutela - Ritiro immediato del bene
1. Nel caso di noleggio diretto (proprieta'' CN Solution), in presenza di: reiterato mancato pagamento; uso improprio; violazioni gravi; situazioni di rischio per il bene; CN Solution potra'' ritirare immediatamente il Bene.
2. Il Cliente si impegna a consentire l''accesso ai locali per il ritiro.
3. Il ritiro non esclude il diritto di CN Solution a richiedere i canoni dovuti e il risarcimento per danni.'
WHERE category = 'article' AND sort_order = 118 AND contract_types::text LIKE '%noleggio%';