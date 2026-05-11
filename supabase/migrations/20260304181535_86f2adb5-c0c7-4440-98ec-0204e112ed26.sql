-- Update Art. 1 for both companies
UPDATE contract_default_clauses SET text = 'Art. 1 - Oggetto del contratto
1. Con il presente contratto il Locatore concede in noleggio al Conduttore, che accetta, le seguenti apparecchiature (di seguito anche "Beni" o "Apparecchiature"): Stampanti e multifunzioni (A4 e/o A3, B/N e/o Colore), dotate di funzioni di stampa, copia e scansione; Scanner professionali dedicati esclusivamente alla digitalizzazione di documenti; Plotter e stampanti di grande formato (stampa tecnica, grafica, poster, CAD, ecc.); eventuali accessori, moduli e componenti aggiuntive (finitori, alimentatori ADF, cassetti carta aggiuntivi, schede fax, ecc.).
2. I Beni sono identificati in apposito Allegato Tecnico (Allegato A), che riporta per ciascuna apparecchiatura: Marca e Modello; Matricola/Numero di serie; Tipologia (Multifunzione, Stampante, Scanner, Plotter); Formato (A4/A3/Grande formato); Colore o B/N; Data di consegna e installazione.
3. Il presente contratto disciplina: l''utilizzo dei Beni per la durata contrattuale; le condizioni economiche (canone, copie incluse, soglia assoluta, ecc.); la manutenzione ordinaria e straordinaria hardware; i servizi di monitoraggio (MPS Monitor, ERS Epson); le condizioni di assistenza tecnica remota e on-site; le responsabilita'' del Cliente; le condizioni in caso di noleggio operativo tramite locataria terza.'
WHERE category = 'article' AND sort_order = 101 AND contract_types::text LIKE '%noleggio%';

-- Update Art. 2
UPDATE contract_default_clauses SET text = 'Art. 2 - Consegna, installazione e collaudo
1. Le Apparecchiature saranno consegnate presso la sede operativa del Cliente.
2. CN Solution provvede a: a) consegna fisica del Bene; b) posizionamento e collegamento elettrico (presupponendo prese a norma gia'' presenti); c) collegamento di rete (se infrastruttura esistente e funzionante); d) prima installazione e configurazione dei driver di stampa/scansione su tutti i computer presenti al momento dell''installazione; e) test di stampa e scansione.
3. Il Cliente, all''atto del collaudo, sottoscrive il Verbale di Consegna e Collaudo dichiarando che: l''apparecchiatura e'' integra e funzionante; la configurazione iniziale sui PC presenti e'' stata effettuata; non vi sono vizi apparenti o difformita''.
4. Eventuali difformita'' o malfunzionamenti devono essere comunicati per iscritto entro 5 giorni lavorativi dalla data di consegna; in difetto, il Bene si intende accettato senza riserve.
5. Lo smaltimento degli imballaggi e'' a carico del Cliente; CN Solution non e'' tenuta a portar via gli imballi, salvo diverso accordo.'
WHERE category = 'article' AND sort_order = 102 AND contract_types::text LIKE '%noleggio%';

-- Update Art. 3
UPDATE contract_default_clauses SET text = 'Art. 3 - Durata, decorrenza e rinnovo
1. La durata del contratto e'' fissata in 60 mesi.
2. La decorrenza del contratto coincide con la data di consegna e collaudo indicata nel Verbale.
3. Alla scadenza naturale il contratto si rinnovera'' automaticamente per ulteriori 12 mesi alle stesse condizioni, salvo disdetta da comunicarsi con preavviso di almeno 60 giorni a mezzo PEC o raccomandata A/R.
4. In mancanza di disdetta, il Cliente sara'' tenuto al pagamento dei canoni anche per i periodi di rinnovo.'
WHERE category = 'article' AND sort_order = 103 AND contract_types::text LIKE '%noleggio%';

-- Update Art. 4
UPDATE contract_default_clauses SET text = 'Art. 4 - Canone di noleggio e corrispettivi
Il canone include: utilizzo del Bene per tutta la durata contrattuale; prima installazione sui PC presenti; carnet iniziale di 1 ora di assistenza tecnica; manutenzione hardware ordinaria e straordinaria (nei limiti di cui al contratto); consumabili inclusi, ove previsti; servizi di monitoraggio mediante MPS Monitor/ERS Epson.
Per i plotter grande formato, sono espressamente esclusi dal canone: gli inchiostri; le testine di stampa; le vaschette di manutenzione; altri materiali di consumo specifici. Tali elementi saranno fatturati a parte, secondo listino in vigore.'
WHERE category = 'article' AND sort_order = 104 AND contract_types::text LIKE '%noleggio%';

-- Update Art. 5
UPDATE contract_default_clauses SET text = 'Art. 5 - Modalita'' di pagamento, ritardi e penali
I canoni e gli altri corrispettivi saranno pagati con le seguenti modalita'': SDD SEPA (addebito diretto bancario) e/o bonifico bancario alle coordinate comunicate da CN Solution. La scadenza dei pagamenti e'' indicata in fattura.
In caso di ritardo superiore a 5 giorni rispetto alla scadenza: CN Solution potra'' sospendere immediatamente l''erogazione dei servizi, inclusa assistenza tecnica e invio consumabili; tale sospensione non libera il Cliente dall''obbligo di pagamento.
In caso di ritardo superiore a 10 giorni lavorativi: maturano interessi di mora nella misura del 9% annuo; si applica una penale fissa di Euro 20,00 + IVA per ogni fattura pagata oltre il decimo giorno; CN Solution potra'' esercitare la facolta'' di blocco remoto dell''apparecchiatura.
In caso di SDD insoluto: sara'' applicata una penale amministrativa di Euro 20,00 + IVA per ogni insoluto; in caso di piu'' di 2 insoluti in 12 mesi, CN Solution potra'' richiedere il pagamento anticipato dei canoni.'
WHERE category = 'article' AND sort_order = 105 AND contract_types::text LIKE '%noleggio%';

-- Update Art. 6
UPDATE contract_default_clauses SET text = 'Art. 6 - Copie e scansioni incluse, soglie periodiche e soglia assoluta
1. Il contratto puo'' prevedere copie e/o scansioni incluse, espresse in uno o piu'' intervalli: mensile, trimestrale, semestrale, annuale, soglia assoluta.
2. Le copie/scansioni incluse possono essere distinte in: Copie/Stampate B/N; Copie/Stampate Colore; Scansioni da multifunzione; Scansioni da scanner professionali.
3. Le eccedenze rispetto alle copie/scansioni incluse saranno fatturate secondo i costi unitari indicati nell''Allegato Economico.
4. In alternativa o in aggiunta alle copie periodiche, il contratto puo'' prevedere una Soglia Assoluta Cumulativa di copie e/o scansioni.
5. La Soglia Assoluta rappresenta il monte totale di copie/scansioni a disposizione del Cliente per l''intera durata contrattuale. Una volta esaurita, ogni ulteriore copia/scansione sara'' fatturata come eccedenza.
6. In caso di disdetta anticipata, si applica un calcolo pro-rata della Soglia Assoluta.'
WHERE category = 'article' AND sort_order = 106 AND contract_types::text LIKE '%noleggio%';