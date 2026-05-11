-- Update Art. 7
UPDATE contract_default_clauses SET text = 'Art. 7 - Lettura contatori e obblighi di comunicazione
Nei casi in cui le Apparecchiature siano dotate di sistemi di telemetria (MPS Monitor, ERS Epson, ecc.), le letture dei contatori avverranno automaticamente.
Qualora la telemetria non sia disponibile, il Cliente e'' tenuto a comunicare mensilmente i contatori a: assistenza@cnsolution.it
In mancanza di comunicazione, CN Solution potra'': stimare le copie/scansioni in base ai consumi storici; addebitare penali: prima mancata comunicazione Euro 50,00 + IVA; seconda mancata comunicazione Euro 100,00 + IVA; dalla terza in poi Euro 150,00 + IVA.
Oltre due mancate comunicazioni in 12 mesi, CN Solution potra'' risolvere il contratto ai sensi dell''art. 1456 c.c.'
WHERE category = 'article' AND sort_order = 107 AND contract_types::text LIKE '%noleggio%';

-- Update Art. 8
UPDATE contract_default_clauses SET text = 'Art. 8 - Fatturazione e pro-rata (noleggio diretto)
In caso di noleggio diretto (senza locataria), la fatturazione dei canoni e delle copie/scansioni avviene con cadenza quadrimestrale, il giorno 1 di: GENNAIO, APRILE, LUGLIO, OTTOBRE.
Se l''installazione avviene in corso di quadrimestre, al Cliente verra'' fatturato un prezzo pro-rata per: il canone e le copie/scansioni incluse nel periodo.
In caso di noleggio tramite locataria, le modalita'' di fatturazione saranno quelle previste dal contratto della locataria.'
WHERE category = 'article' AND sort_order = 108 AND contract_types::text LIKE '%noleggio%';

-- Update Art. 9
UPDATE contract_default_clauses SET text = 'Art. 9 - Copertura di stampa e variazione costo copia
I costi copia B/N e Colore sono calcolati sulla base di una copertura media del 5% del foglio A4.
Qualora dai report emerga una copertura media superiore al 5%, CN Solution avra'' facolta'' di adeguare il costo copia in misura proporzionata al maggiore consumo.
In caso di copertura costantemente superiore al 10%, CN Solution potra'': proporre un nuovo piano copie; aumentare ulteriormente il costo copia; proporre un contratto sostitutivo.
Eventuali variazioni saranno comunicate con preavviso minimo di 15 giorni.'
WHERE category = 'article' AND sort_order = 109 AND contract_types::text LIKE '%noleggio%';

-- Update Art. 10
UPDATE contract_default_clauses SET text = 'Art. 10 - Consumabili inclusi, esclusi e smarrimento
1. Per stampanti e multifunzioni sono normalmente inclusi (se previsto): toner B/N; toner colore; tamburi; kit di manutenzione standard.
2. Per plotter e stampanti grande formato NON sono inclusi: inchiostri; testine di stampa; vaschette di manutenzione; altri materiali di consumo speciali.
3. Per scanner professionali: la sostituzione di rulli ADF, vetri scanner, pad separatori per usura normale puo'' essere inclusa; elementi danneggiati da incuria restano a carico del Cliente.
4. Lo smaltimento di tutti i consumabili esausti e'' sempre a carico del Cliente, in conformita'' alle normative sui rifiuti speciali.
5. CN Solution puo'' offrire un servizio di ritiro e smaltimento a pagamento, secondo preventivo.'
WHERE category = 'article' AND sort_order = 110 AND contract_types::text LIKE '%noleggio%';

-- Update Art. 11
UPDATE contract_default_clauses SET text = 'Art. 11 - Monitoraggio toner e consumabili - MPS Monitor
1. CN Solution utilizza il software MPS Monitor per il monitoraggio remoto delle apparecchiature.
2. Per il funzionamento e'' necessaria l''installazione di un connettore su un PC del Cliente, che deve: rimanere acceso durante il normale orario di lavoro; rimanere connesso a Internet; essere collegato alla stessa rete delle apparecchiature.
3. Il Cliente deve comunicare tempestivamente variazioni (formattazione PC, sostituzione PC, modifiche rete) a: assistenza@cnsolution.it
4. La mancata comunicazione esonera CN Solution da qualsiasi responsabilita'' per mancato reintegro tempestivo dei consumabili.
5. Consumabili richiesti in urgenza per mancata telemetria: Euro 15,00 + IVA con consegna entro 2 giorni lavorativi.'
WHERE category = 'article' AND sort_order = 111 AND contract_types::text LIKE '%noleggio%';

-- Update Art. 12
UPDATE contract_default_clauses SET text = 'Art. 12 - Software ERS (Epson Remote Service)
1. Per le apparecchiature Epson, puo'' essere utilizzato il software ERS che consente: monitoraggio remoto; acquisizione contatori; gestione guasti; invio automatico inchiostri.
2. Le condizioni sono analoghe a quelle per MPS Monitor (art. 11).
3. CN Solution non risponde di ritardi dell''invio automatico per cause imputabili all''infrastruttura del Cliente.'
WHERE category = 'article' AND sort_order = 112 AND contract_types::text LIKE '%noleggio%';