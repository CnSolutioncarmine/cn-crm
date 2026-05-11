import { sanitizeHtml } from '@/lib/sanitize';
import { ArrowLeft, Ticket, CalendarDays, MessageSquare, BookOpen, QrCode, Car, BarChart3, Receipt, Route, Camera, Wrench, ClipboardCheck, Clock, CalendarOff, Bell, StickyNote, GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

interface TecnicoPlatformTutorialProps {
  onBack: () => void;
}

const tutorials = [
  {
    id: "ticket",
    icon: Ticket,
    title: "Ticket",
    description: "Gestisci i ticket di assistenza assegnati a te.",
    steps: [
      "Dalla tab **Ticket** nella barra inferiore, visualizzi tutti i ticket assegnati a te.",
      "Usa i **filtri** in alto per filtrare per stato (Aperti, In corso, Completati), priorità o cliente.",
      "Tocca un ticket per aprire il **dettaglio**: troverai descrizione del problema, dati macchina, cliente e storico interventi.",
      "Per avviare un intervento, premi il pulsante **\"Avvia Intervento\"**. Il sistema registrerà automaticamente l'ora di inizio.",
      "Durante l'intervento puoi aggiungere **note**, **foto**, **ricambi utilizzati** e aggiornare lo stato.",
      "Al termine, premi **\"Completa Intervento\"**, compila il rapportino con le ore lavorate e le attività svolte.",
      "Il cliente potrà firmare digitalmente il rapporto direttamente sul tuo dispositivo.",
    ],
  },
  {
    id: "pianificazione",
    icon: CalendarDays,
    title: "Pianificazione Giornata",
    description: "Organizza la tua giornata lavorativa con il day planner.",
    steps: [
      "Accedi alla sezione **Pianificazione** dalla tab dedicata.",
      "Visualizzi la **lista degli interventi** previsti per oggi, ordinati per orario.",
      "Ogni intervento mostra: **cliente**, **indirizzo**, **orario previsto** e **priorità**.",
      "Puoi **riordinare** gli interventi trascinandoli per ottimizzare il percorso.",
      "Tocca un intervento per vedere i **dettagli** e navigare al ticket corrispondente.",
      "Il planner si aggiorna in tempo reale se il dispatcher modifica la tua agenda.",
    ],
  },
  {
    id: "chat",
    icon: MessageSquare,
    title: "Chat",
    description: "Comunica con il team e i colleghi in tempo reale.",
    steps: [
      "Apri la **Chat** dalla tab nella barra inferiore.",
      "Visualizzi le **conversazioni attive** con colleghi, dispatcher e team.",
      "Tocca una conversazione per aprirla e **inviare messaggi** di testo.",
      "Puoi **allegare foto** toccando l'icona della fotocamera nel campo messaggio.",
      "Le notifiche di nuovi messaggi appaiono come **badge** sull'icona della chat.",
      "Usa la chat per chiedere supporto su un intervento o coordinare con il team.",
    ],
  },
  {
    id: "kb",
    icon: BookOpen,
    title: "Knowledge Base",
    description: "Cerca articoli, manuali e guide tecniche per risolvere problemi.",
    steps: [
      "Dalla tab **KB** accedi alla Knowledge Base aziendale.",
      "Usa la **barra di ricerca** in alto per cercare per parola chiave.",
      "Le sezioni sono organizzate in: **Troubleshooting** (articoli), **Guide Intervento**, **Manuali** e **FAQ**.",
      "Tocca una sezione per **sfogliare tutti i contenuti** di quel tipo.",
      "Apri un articolo/guida per leggere le **istruzioni dettagliate** passo-passo.",
      "Usa l'**Assistente AI** per porre domande in linguaggio naturale e ottenere risposte basate sulla KB.",
      "Puoi segnare un articolo come **utile** per aiutare i colleghi a trovare le informazioni migliori.",
    ],
  },
  {
    id: "qr",
    icon: QrCode,
    title: "Scanner QR",
    description: "Scansiona il QR code di una macchina per accedere alla scheda rapida.",
    steps: [
      "Tocca l'icona **Scanner QR** nella barra superiore o nella sezione dedicata.",
      "Inquadra il **codice QR** presente sulla macchina con la fotocamera.",
      "Il sistema riconosce automaticamente la macchina e apre la **scheda rapida**.",
      "Nella scheda trovi: **modello**, **numero di serie**, **contratto attivo**, **storico interventi** e **documenti**.",
      "Da qui puoi **aprire un nuovo ticket** direttamente collegato alla macchina.",
      "Se il QR non è leggibile, puoi cercare la macchina manualmente inserendo il **numero di serie**.",
    ],
  },
  {
    id: "veicolo",
    icon: Car,
    title: "Veicolo Aziendale",
    description: "Gestisci il veicolo aziendale: rifornimenti e segnalazione guasti.",
    steps: [
      "Accedi alla sezione **Veicolo** dal menu.",
      "Visualizzi i **dati del veicolo** assegnato: targa, modello, chilometraggio.",
      "Per registrare un **rifornimento**: tocca \"Nuovo Rifornimento\", inserisci litri, importo e chilometri attuali.",
      "Per **segnalare un guasto**: tocca \"Segnala Guasto\", descrivi il problema e allega foto se necessario.",
      "Lo storico rifornimenti e segnalazioni è sempre consultabile dalla sezione.",
      "I dati vengono inviati automaticamente all'amministrazione per il monitoraggio della flotta.",
    ],
  },
  {
    id: "kpi",
    icon: BarChart3,
    title: "Statistiche e KPI",
    description: "Monitora le tue performance con la dashboard KPI.",
    steps: [
      "Accedi alla sezione **Statistiche** per visualizzare i tuoi KPI personali.",
      "La dashboard mostra: **SLA rispettati**, **First-Time Fix Rate**, **tempo medio di intervento**.",
      "I grafici mostrano l'andamento nel tempo (settimana, mese, trimestre).",
      "Confronta le tue performance con gli **obiettivi aziendali** indicati nelle barre di progresso.",
      "Tocca un KPI per vedere il **dettaglio** e gli interventi che hanno contribuito al risultato.",
      "I dati si aggiornano automaticamente al completamento di ogni intervento.",
    ],
  },
  {
    id: "spese",
    icon: Receipt,
    title: "Note Spese",
    description: "Inserisci e gestisci le note spese con scontrino obbligatorio.",
    steps: [
      "Dalla sezione **Note Spese**, tocca **\"Nuova Spesa\"** per inserire una voce.",
      "Seleziona la **categoria**: carburante, parcheggio, pedaggio, materiale, vitto, altro.",
      "Inserisci l'**importo** e una **descrizione** della spesa.",
      "**Scatta o allega la foto dello scontrino**: è obbligatorio per la validazione.",
      "Collega la spesa a un **ticket/intervento** specifico se applicabile.",
      "Le spese vengono inviate all'**approvazione** del responsabile.",
      "Puoi consultare lo **storico** e lo stato (in attesa, approvata, rifiutata) nella lista.",
    ],
  },
  {
    id: "percorsi",
    icon: Route,
    title: "Ottimizzazione Percorsi",
    description: "Pianifica il percorso ottimale tra gli interventi della giornata.",
    steps: [
      "Accedi alla sezione **Ottimizzazione Percorsi** dal menu.",
      "Il sistema mostra sulla **mappa** tutti gli interventi pianificati per la giornata.",
      "Tocca **\"Ottimizza Percorso\"** per calcolare l'ordine ottimale degli interventi.",
      "L'algoritmo considera: **distanze**, **finestre temporali** e **priorità** dei ticket.",
      "Il percorso ottimizzato mostra **tempi di viaggio stimati** tra ogni tappa.",
      "Tocca **\"Naviga\"** su un intervento per aprire il navigatore con le indicazioni stradali.",
    ],
  },
  {
    id: "report-foto",
    icon: Camera,
    title: "Report Prima/Dopo",
    description: "Crea report fotografici comparativi degli interventi.",
    steps: [
      "Durante un intervento, accedi alla sezione **Report Prima/Dopo** dal dettaglio ticket.",
      "Scatta le foto **\"Prima\"** all'arrivo, documentando lo stato iniziale della macchina.",
      "Al termine dell'intervento, scatta le foto **\"Dopo\"** per documentare il risultato.",
      "Il sistema crea automaticamente un **confronto visivo** affiancato.",
      "Aggiungi **note e commenti** a ogni foto per descrivere cosa è stato fatto.",
      "Il report viene allegato al ticket e può essere condiviso con il cliente.",
    ],
  },
  {
    id: "attrezzi",
    icon: ClipboardCheck,
    title: "Verifica Attrezzi",
    description: "Completa la checklist giornaliera degli attrezzi e strumenti.",
    steps: [
      "All'inizio della giornata, apri la sezione **Verifica Attrezzi**.",
      "Viene mostrata la **checklist** degli strumenti necessari per gli interventi del giorno.",
      "Spunta ogni attrezzo **presente e funzionante** nel tuo kit.",
      "Se un attrezzo è **mancante o guasto**, segnalalo toccando l'apposito pulsante.",
      "La segnalazione viene inviata al magazzino per il **ripristino o la sostituzione**.",
      "La verifica completata viene registrata e visibile al responsabile.",
    ],
  },
  {
    id: "riepilogo",
    icon: ClipboardCheck,
    title: "Riepilogo Giornata",
    description: "Genera il riepilogo di fine giornata con tutte le attività svolte.",
    steps: [
      "A fine giornata, accedi alla sezione **Riepilogo Giornata**.",
      "Il sistema raccoglie automaticamente: **interventi completati**, **ore lavorate**, **km percorsi**.",
      "Verifica che tutti i dati siano corretti e aggiungi eventuali **note aggiuntive**.",
      "Tocca **\"Genera Riepilogo\"** per creare il report giornaliero.",
      "Il riepilogo viene inviato automaticamente al dispatcher e al responsabile.",
      "Puoi consultare i **riepiloghi passati** dallo storico.",
    ],
  },
  {
    id: "timbrature",
    icon: Clock,
    title: "Timbrature e Presenze",
    description: "Timbra l'ingresso/uscita e consulta il calendario presenze.",
    steps: [
      "Dalla sezione **Timbrature**, tocca **\"Timbra Ingresso\"** all'inizio del turno.",
      "Il sistema registra **ora e posizione GPS** della timbratura.",
      "A fine turno, tocca **\"Timbra Uscita\"** per chiudere la giornata.",
      "Puoi aggiungere **pause** intermedie (pranzo, pausa) con i relativi pulsanti.",
      "Il **calendario presenze** mostra il riepilogo mensile con ore lavorate, straordinari e assenze.",
      "Le anomalie (timbrature mancanti) vengono evidenziate in **rosso** per la correzione.",
    ],
  },
  {
    id: "ferie",
    icon: CalendarOff,
    title: "Ferie e Permessi",
    description: "Richiedi ferie e permessi e controlla il saldo residuo.",
    steps: [
      "Dalla sezione **Ferie e Permessi**, visualizzi il **saldo residuo** (ferie, permessi, ROL).",
      "Tocca **\"Nuova Richiesta\"** per inserire una richiesta di ferie o permesso.",
      "Seleziona il **tipo** (ferie, permesso, ROL, malattia) e le **date** di inizio e fine.",
      "Aggiungi una **motivazione** se richiesto.",
      "La richiesta viene inviata al responsabile per l'**approvazione**.",
      "Puoi controllare lo **stato** della richiesta (in attesa, approvata, rifiutata) nella lista.",
      "Il **calendario** mostra le ferie approvate di tutto il team per evitare sovrapposizioni.",
    ],
  },
  {
    id: "notifiche",
    icon: Bell,
    title: "Notifiche",
    description: "Gestisci le notifiche push e il centro notifiche.",
    steps: [
      "Tocca l'icona **campana** nella barra superiore per aprire il **Centro Notifiche**.",
      "Le notifiche sono organizzate per tipo: **ticket**, **chat**, **sistema**, **approvazioni**.",
      "Tocca una notifica per andare direttamente alla **sezione corrispondente**.",
      "Per attivare le **notifiche push**: vai in Impostazioni > Notifiche e abilita i permessi.",
      "Puoi personalizzare quali notifiche ricevere: **nuovi ticket**, **messaggi chat**, **approvazioni**, ecc.",
      "Le notifiche non lette sono evidenziate con un **badge numerico** sull'icona.",
    ],
  },
  {
    id: "note-rapide",
    icon: StickyNote,
    title: "Note Rapide",
    description: "Prendi appunti veloci durante gli interventi.",
    steps: [
      "Accedi alle **Note Rapide** dal menu o dal dettaglio di un intervento.",
      "Tocca **\"Nuova Nota\"** per creare un appunto veloce.",
      "Puoi scrivere **testo libero** o usare la funzione **vocale** per dettare.",
      "Le note possono essere **collegate a un ticket** specifico per tenerle organizzate.",
      "Le note rapide sono utili per annotare **codici errore**, **misurazioni**, **numeri di serie** durante il lavoro.",
      "Puoi **consultare e modificare** le note in qualsiasi momento dalla lista.",
    ],
  },
];

export function TecnicoPlatformTutorial({ onBack }: TecnicoPlatformTutorialProps) {
  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <div className="p-4 border-b border-border bg-card flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={onBack}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex items-center gap-2">
          <GraduationCap className="h-5 w-5 text-primary" />
          <h1 className="font-semibold text-lg">Tutorial Piattaforma</h1>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4">
          <p className="text-sm text-muted-foreground">
            Scopri come utilizzare tutte le funzionalità della piattaforma tecnica. Tocca una sezione per espandere la guida dettagliata.
          </p>

          <Accordion type="single" collapsible className="space-y-2">
            {tutorials.map((t) => (
              <AccordionItem key={t.id} value={t.id} className="border rounded-lg px-4">
                <AccordionTrigger className="hover:no-underline gap-3">
                  <div className="flex items-center gap-3 text-left">
                    <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <t.icon className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <span className="font-medium text-sm">{t.title}</span>
                      <p className="text-xs text-muted-foreground">{t.description}</p>
                    </div>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <ol className="space-y-2 pl-12">
                    {t.steps.map((step, i) => (
                      <li key={i} className="text-sm text-muted-foreground flex gap-2">
                        <span className="font-semibold text-foreground shrink-0">{i + 1}.</span>
                        <span dangerouslySetInnerHTML={{ __html: sanitizeHtml(step.replace(/\*\*(.*?)\*\*/g, '<strong class="text-foreground">$1</strong>')) }} />
                      </li>
                    ))}
                  </ol>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </ScrollArea>
    </div>
  );
}
