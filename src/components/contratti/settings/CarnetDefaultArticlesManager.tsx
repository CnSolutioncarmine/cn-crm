import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ClipboardList, Upload, CheckCircle } from "lucide-react";
import { useContractDefaultClauses, useCreateDefaultClause } from "@/hooks/useContractDefaultClauses";
import { toast } from "sonner";
import { useState } from "react";

const CARNET_ARTICLES = [
  { title: "Art. 1 – Premesse", text: `Il Fornitore, Cn Solution S.r.l., opera professionalmente nel settore dell'assistenza, manutenzione e supporto software.\nIl Cliente manifesta la volontà di usufruire dei servizi del Fornitore esclusivamente presso la propria sede operativa o mediante collegamento da remoto.\nLe parti intendono regolare il rapporto attraverso il presente contratto di assistenza software a carnet di ore prepagate a scalare, definendo in modo chiaro e vincolante diritti, obblighi e limiti di responsabilità, nel rispetto della normativa vigente.\nLe premesse costituiscono parte integrante e sostanziale del presente contratto.` },
  { title: "Art. 2 – Definizioni", text: `Ai fini del presente contratto, per Fornitore si intende Cn Solution S.r.l.; per Cliente il soggetto contraente che usufruisce dei servizi; per Intervento qualsiasi attività di assistenza, manutenzione, formazione o teleassistenza avente ad oggetto esclusivamente la componente software; per Ore acquistate il monte ore di assistenza prepagato dal Cliente e utilizzabile a scalare; per Prodotti o software coperti esclusivamente quelli sui quali il Fornitore può intervenire limitatamente alla parte software.` },
  { title: "Art. 3 – Oggetto del contratto", text: `Con il presente contratto il Fornitore si impegna a fornire al Cliente servizi di assistenza software, da remoto o presso la sede del Cliente, esclusivamente su prodotti e software per i quali il Fornitore possiede competenza tecnica e limitatamente alla componente software.\nRientrano nell'oggetto del contratto le attività di manutenzione, ripristino e configurazione software, la teleassistenza, la formazione e l'addestramento sull'utilizzo di software e periferiche fornite, nonché il supporto all'uso di servizi Internet preventivamente concordati.\nSono espressamente esclusi dal presente contratto gli interventi su componenti hardware, la fornitura di ricambi o materiali di consumo, le licenze software, i software non originali o non compatibili e qualsiasi attività non espressamente prevista o concordata per iscritto.` },
  { title: "Art. 4 – Canali ufficiali per le richieste e decorrenza ore", text: `Le richieste di intervento dovranno essere inoltrate esclusivamente tramite i canali ufficiali del Fornitore, ovvero mediante email all'indirizzo assistenza@cnsolution.it.\nIl conteggio delle ore acquistate decorre dal momento in cui il Fornitore riceve la richiesta attraverso uno dei suddetti canali ufficiali.` },
  { title: "Art. 5 – Orari, modalità e tempi di intervento", text: `Gli interventi vengono erogati nei giorni lavorativi, dal lunedì al venerdì, nella fascia oraria 9:00–13:00 e 14:00–18:00, con esclusione delle festività nazionali e infrasettimanali e delle due settimane centrali del mese di agosto.\nIn base al contratto standard, il Fornitore garantisce l'avvio dell'intervento entro 12 ore lavorative dalla ricezione della richiesta.\nQualora il Cliente richieda un intervento con carattere di urgenza, il Fornitore potrà intervenire entro 4 ore lavorative dalla chiamata, previa accettazione da parte del Cliente di un supplemento sull'abbonamento o sul consumo delle ore.\nEventuali interventi effettuati fuori orario lavorativo o in giorni non lavorativi potranno comportare una maggiorazione fino al 50% del tempo conteggiato.\nLa modalità dell'intervento, in presenza o da remoto, sarà stabilita dal Fornitore in base alla tipologia del problema, alla priorità e alla disponibilità operativa.` },
  { title: "Art. 6 – Responsabilità", text: `Il Fornitore è responsabile esclusivamente della corretta esecuzione degli interventi software richiesti e concordati.\nÈ espressamente esclusa qualsiasi responsabilità per danni diretti o indiretti derivanti da uso improprio dei sistemi, mancata osservanza delle istruzioni fornite, manomissioni, interventi di terzi non autorizzati, irregolarità dell'alimentazione elettrica, eventi naturali, incendi, utilizzo di software non compatibile o privo di licenza, nonché per perdite di dati causate da virus, malware o malfunzionamenti non direttamente imputabili al Fornitore.\nIl Cliente resta responsabile della corretta esecuzione e conservazione dei backup dei propri dati, salvo diverso accordo scritto.` },
  { title: "Art. 6-bis – Limitazioni di responsabilità", text: `Il Fornitore non potrà in alcun caso essere ritenuto responsabile, né potrà garantire il buon esito degli interventi effettuati, qualora il Cliente utilizzi software non originale, privo di regolare licenza, contraffatto o comunque non conforme alle normative vigenti.\nParimenti, il Fornitore non assume alcuna responsabilità per problematiche derivanti da interventi effettuati da soggetti terzi.\nResta inoltre espressamente esclusa ogni responsabilità del Fornitore in merito alla configurazione, gestione, sicurezza, stabilità e funzionamento della rete informatica del Cliente.` },
  { title: "Art. 7 – Ore acquistate e tariffazione", text: `Le ore acquistate costituiscono un carnet di assistenza a scalare e possono essere utilizzate per interventi di assistenza tecnica, teleassistenza, formazione e addestramento software.\nPer gli interventi effettuati in modalità remota non è previsto alcun costo aggiuntivo a titolo di diritto di chiamata.\nPer gli interventi eseguiti presso la sede del Cliente, verrà scalato dal monte ore un diritto fisso di chiamata calcolato come segue: 1 minuto per ogni km di distanza dalla sede operativa del Fornitore, considerando il percorso di andata più metà del percorso di ritorno (formula: km andata + km andata / 2). Per i clienti ubicati nella provincia di Napoli (NA), il diritto di chiamata non è previsto.\nLe ore residue eventualmente non utilizzate non sono rimborsabili, neppure in caso di recesso anticipato.` },
  { title: "Art. 8 – Decorrenza, durata e rinnovo", text: `Il contratto entra in vigore dalla data di avvenuto pagamento dell'intero importo o della prima tranche e dalla data di ricezione della prima richiesta ufficiale di intervento.\nLa durata del contratto è fissata in 24 mesi.\nAl termine del monte ore acquistato, il contratto si intenderà rinnovato automaticamente, salvo disdetta scritta da parte del Cliente da inviarsi con almeno 30 giorni di preavviso.\nEventuali variazioni tariffarie saranno comunicate con un preavviso minimo di 30 giorni.` },
  { title: "Art. 9 – Recesso", text: `Il Cliente potrà recedere dal contratto inviando comunicazione tramite PEC all'indirizzo Cnsolution@pec.it o mediante raccomandata A/R con un preavviso di almeno 30 giorni rispetto alla scadenza naturale del contratto.\nLe ore non utilizzate non daranno diritto ad alcun rimborso.` },
  { title: "Art. 10 – Trattamento dei dati personali", text: `Il Fornitore tratterà i dati personali del Cliente nel rispetto del Regolamento UE 2016/679 (GDPR) e della normativa italiana vigente, esclusivamente per finalità connesse all'erogazione dei servizi oggetto del presente contratto.` },
  { title: "Art. 11 – Cessione e subappalto", text: `Il presente contratto non potrà essere ceduto o subappaltato, in tutto o in parte, senza il preventivo consenso scritto di entrambe le parti.` },
  { title: "Art. 12 – Foro competente", text: `Per qualsiasi controversia relativa all'interpretazione o esecuzione del presente contratto sarà esclusivamente competente il Foro di Napoli.` },
  { title: "Art. 13 – Clausole finali", text: `Il presente contratto sostituisce integralmente ogni precedente accordo, scritto o verbale, intercorso tra le parti.\nQualsiasi modifica o integrazione dovrà risultare da atto scritto e sottoscritto da entrambe le parti.\nL'eventuale invalidità o inefficacia di una clausola non pregiudicherà la validità delle restanti disposizioni contrattuali.` },
];

export function CarnetDefaultArticlesManager() {
  const { data: clauses = [] } = useContractDefaultClauses();
  const createClause = useCreateDefaultClause();
  const [importing, setImporting] = useState(false);

  const carnetArticles = clauses.filter(
    (c) => c.category === "article" && c.contract_types?.includes("carnet_ore")
  );

  const handleImport = async () => {
    setImporting(true);
    try {
      for (let i = 0; i < CARNET_ARTICLES.length; i++) {
        const art = CARNET_ARTICLES[i];
        await createClause.mutateAsync({
          text: `**${art.title}**\n\n${art.text}`,
          category: "article",
          default_enabled: true,
          contract_types: ["carnet_ore"],
          sort_order: i + 1,
        });
      }
      toast.success(`${CARNET_ARTICLES.length} articoli carnet importati con successo`);
    } catch (error) {
      toast.error("Errore durante l'importazione degli articoli");
    } finally {
      setImporting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ClipboardList className="h-5 w-5 text-primary" />
          Articoli Predefiniti Carnet
        </CardTitle>
        <CardDescription>
          I 13 articoli standard del contratto carnet ore. Verranno inseriti nella sezione Clausole con categoria "Articolo".
        </CardDescription>
      </CardHeader>
      <CardContent>
        {carnetArticles.length > 0 ? (
          <div className="flex items-center gap-3 p-4 bg-emerald-500/10 rounded-lg border border-emerald-500/20">
            <CheckCircle className="h-5 w-5 text-emerald-500" />
            <div>
              <p className="font-medium text-emerald-700 dark:text-emerald-400">
                {carnetArticles.length} articoli carnet presenti
              </p>
              <p className="text-sm text-muted-foreground">
                Gli articoli sono configurati nella sezione "Clausole".
              </p>
            </div>
          </div>
        ) : (
          <div className="text-center py-6 space-y-4">
            <p className="text-muted-foreground">
              Nessun articolo carnet trovato. Importa i 13 articoli standard del contratto carnet ore.
            </p>
            <Button onClick={handleImport} disabled={importing} className="gap-2">
              <Upload className="h-4 w-4" />
              {importing ? "Importazione in corso..." : "Importa Articoli Carnet Predefiniti"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
