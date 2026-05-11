-- Update Art. 19
UPDATE contract_default_clauses SET text = 'Art. 19 - Facolta'' di chiusura del contratto da parte di CN Solution
1. CN Solution potra'' risolvere il contratto senza pretendere i canoni residui, nei casi in cui: la macchina presenta rotture gravi antieconomiche; i ricambi non siano piu'' disponibili; la tecnologia sia obsoleta; la prosecuzione non sia conveniente.
2. In tali casi, CN Solution potra'': ritirare il bene; chiudere senza addebito di canoni futuri; proporre un nuovo contratto con apparecchiatura aggiornata.
Il Cliente riconosce che si tratta di una facolta'' di CN Solution, non di un diritto del Cliente.'
WHERE category = 'article' AND sort_order = 119 AND contract_types::text LIKE '%noleggio%';

-- Update Art. 20
UPDATE contract_default_clauses SET text = 'Art. 20 - Assistenza Clienti
Per ogni problematica relativa alle macchine noleggiate e'' possibile effettuare richieste tramite mail: assistenza@cnsolution.it
Uffici aperti: lunedi-venerdi, ore 9:00-13:00 e 15:00-18:00.'
WHERE category = 'article' AND sort_order = 120 AND contract_types::text LIKE '%noleggio%';

-- Update Art. 21
UPDATE contract_default_clauses SET text = 'Art. 21 - Prelazione di CN Solution sull''acquisto del bene
In caso di: mancati pagamenti verso la locataria; risoluzione del contratto di noleggio operativo; volonta'' della locataria di vendere o dismettere il bene; CN Solution ha diritto di prelazione sull''acquisto rispetto al Cliente e a terzi.'
WHERE category = 'article' AND sort_order = 121 AND contract_types::text LIKE '%noleggio%';

-- Update Art. 22
UPDATE contract_default_clauses SET text = 'Art. 22 - Cessione del contratto
CN Solution ha facolta'' di cedere il presente contratto, in tutto o in parte, a: altre societa'' del gruppo; partner tecnici; societa'' specializzate nel settore.
La cessione avverra'' senza modifica delle condizioni economiche a carico del Cliente, che sin d''ora acconsente.'
WHERE category = 'article' AND sort_order = 122 AND contract_types::text LIKE '%noleggio%';

-- Update Art. 23
UPDATE contract_default_clauses SET text = 'Art. 23 - Furto, smarrimento e sottrazione del bene
1. In caso di furto, smarrimento o rapina del Bene, il Cliente deve: sporgere denuncia alle autorita'' entro 24 ore; inviarne copia a CN Solution via PEC: cnsolution@pec.it
2. Il Cliente sara'' tenuto a: pagare tutte le rate residue fino alla scadenza naturale; oppure corrispondere il valore attuale del bene.
3. Importi minimi: Euro 1.000,00 + IVA per apparecchiature A4; Euro 2.000,00 + IVA per apparecchiature A3.
4. Per scanner e plotter: valore commerciale residuo stimato da CN Solution.
5. In presenza di locataria, si applicano inoltre le condizioni previste dal contratto della stessa.'
WHERE category = 'article' AND sort_order = 123 AND contract_types::text LIKE '%noleggio%';

-- Update Art. 24
UPDATE contract_default_clauses SET text = 'Art. 24 - Danni da incuria, scariche elettriche e danni ambientali
1. In caso di danni dovuti a incuria, manomissioni, urti, cadute, liquidi, uso improprio, la riparazione e'' a carico del Cliente.
2. In caso di danni da: scariche elettriche; sbalzi di corrente; fulmini; allagamenti; incendi; condizioni ambientali non idonee; CN Solution redigera'' un preventivo di riparazione.
L''eventuale mancata riparazione non libera il Cliente dagli obblighi di pagamento dei canoni.'
WHERE category = 'article' AND sort_order = 124 AND contract_types::text LIKE '%noleggio%';

-- Update Art. 25
UPDATE contract_default_clauses SET text = 'Art. 25 - Disdetta anticipata e canoni residui
1. In caso di disdetta anticipata per motivo non imputabile a CN Solution, il Cliente sara'' obbligato a: corrispondere tutti i canoni residui; pagare tutte le eccedenze copie/scansioni; pagare i servizi tecnici gia'' erogati.
2. Se prevista una Soglia Assoluta, verra'' calcolata la soglia pro-rata; eventuali eccedenze saranno fatturate come extra.
3. In caso di noleggio tramite locataria, valgono le condizioni del contratto con la locataria.'
WHERE category = 'article' AND sort_order = 125 AND contract_types::text LIKE '%noleggio%';

-- Update Art. 26
UPDATE contract_default_clauses SET text = 'Art. 26 - Restituzione del bene
1. Alla scadenza o risoluzione del contratto, il Cliente dovra'' restituire il Bene: in normali condizioni di usura; completo di tutti gli accessori.
2. Le spese di trasporto e ritiro sono a carico del Cliente, salvo diverso accordo.'
WHERE category = 'article' AND sort_order = 126 AND contract_types::text LIKE '%noleggio%';

-- Update Art. 27
UPDATE contract_default_clauses SET text = 'Art. 27 - Legge applicabile e foro competente
1. Il presente contratto e'' regolato dalla legge italiana.
2. Per qualsiasi controversia sara'' competente in via esclusiva il Foro di Napoli, con espressa rinuncia a qualsiasi altro foro concorrente.'
WHERE category = 'article' AND sort_order = 127 AND contract_types::text LIKE '%noleggio%';

-- Update Art. 28
UPDATE contract_default_clauses SET text = 'Art. 28 - Trattamento dei dati personali (GDPR)
Il Cliente dichiara che i dati personali forniti si riferiscono a referenti aziendali autorizzati e di averli informati ai sensi del Regolamento (UE) 2016/679 (GDPR).
Il Cliente dichiara di aver ricevuto l''informativa sul trattamento dei dati personali e di prestare il proprio consenso per finalita'' di marketing e contatto commerciale.
Il consenso potra'' essere revocato in qualsiasi momento. Il mancato conferimento del consenso per le finalita'' di marketing non pregiudica la conclusione e l''esecuzione del presente contratto.'
WHERE category = 'article' AND sort_order = 128 AND contract_types::text LIKE '%noleggio%';

-- Update Art. 29
UPDATE contract_default_clauses SET text = 'Art. 29 - Approvazione delle clausole vessatorie
Ai sensi degli artt. 1341 e 1342 c.c., il Cliente dichiara di aver letto e di approvare specificamente le seguenti clausole:
- Art. 3-4 (Durata, decorrenza, rinnovo, canone)
- Art. 5-6 (Pagamento, penali, copie, soglie)
- Art. 7-8-9-10 (Lettura contatori, fatturazione, copertura, consumabili)
- Art. 11-12-13-14-15-16-17-18-19-20 (Monitoraggio, responsabilita'', assistenza, carnet, urgenze, blocco remoto, autotutela, chiusura, assistenza clienti)
- Art. 21-22-23 (Prelazione, cessione, furto)
- Art. 24-25-26-27-28 (Danni, disdetta, restituzione, foro competente, GDPR)'
WHERE category = 'article' AND sort_order = 129 AND contract_types::text LIKE '%noleggio%';

-- Update Art. 30
UPDATE contract_default_clauses SET text = 'Art. 30 - Privacy
Le Parti si prestano vicendevolmente il consenso al trattamento dei rispettivi dati personali, secondo i principi del Regolamento UE 679/2016.
Le Parti si impegnano al rigoroso rispetto della normativa con riferimento a qualunque dato personale raccolto, conservato, comunicato, diffuso o comunque trattato in adempimento o in conseguenza del presente contratto.'
WHERE category = 'article' AND sort_order = 130 AND contract_types::text LIKE '%noleggio%';