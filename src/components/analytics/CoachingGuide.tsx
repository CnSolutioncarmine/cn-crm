import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { HelpCircle, Target, CheckCircle2, Star, Calendar, ListChecks, TrendingUp } from "lucide-react";

export function CoachingGuide() {
  return (
    <div className="space-y-6">
      {/* Panoramica */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <HelpCircle className="w-5 h-5 text-primary" />
            </div>
            <div>
              <CardTitle>Guida al Business Coaching</CardTitle>
              <CardDescription>
                Istruzioni per la compilazione e utilizzo del sistema di coaching aziendale
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">
            Il sistema di Business Coaching ti permette di monitorare settimanalmente i progressi della tua azienda,
            definire azioni concrete nelle aree chiave e valutare l'avvicinamento agli obiettivi prefissati.
            Utilizza questa guida per compilare correttamente tutte le sezioni.
          </p>
        </CardContent>
      </Card>

      {/* Accordion con le sezioni */}
      <Card>
        <CardContent className="pt-6">
          <Accordion type="multiple" defaultValue={["sessions", "actions", "evaluations", "objectives"]} className="space-y-2">
            {/* Sessioni di Coaching */}
            <AccordionItem value="sessions" className="border rounded-lg px-4">
              <AccordionTrigger className="hover:no-underline">
                <div className="flex items-center gap-3">
                  <Calendar className="w-5 h-5 text-blue-500" />
                  <span className="font-semibold">Come Gestire le Sessioni di Coaching</span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="space-y-4 pt-2">
                <div className="space-y-3">
                  <h4 className="font-medium">Creare una Nuova Sessione</h4>
                  <ol className="list-decimal list-inside space-y-2 text-muted-foreground">
                    <li>Clicca su <strong>"Aggiungi Sessione"</strong> nella sezione Business Coaching</li>
                    <li>Il sistema genera automaticamente il <strong>numero sessione</strong> progressivo</li>
                    <li>Seleziona la <strong>settimana di riferimento</strong> (data inizio e fine)</li>
                    <li>Compila il campo <strong>"Successi della settimana"</strong> con i risultati ottenuti</li>
                    <li>Imposta la data del <strong>prossimo appuntamento</strong></li>
                  </ol>
                </div>

                <div className="space-y-3">
                  <h4 className="font-medium">Campi della Sessione</h4>
                  <ul className="space-y-2 text-muted-foreground">
                    <li><Badge variant="outline">Numero Sessione</Badge> - Identificativo progressivo (es. #1, #2, #3...)</li>
                    <li><Badge variant="outline">Settimana</Badge> - Periodo di riferimento della sessione</li>
                    <li><Badge variant="outline">Successi</Badge> - Risultati positivi ottenuti nella settimana</li>
                    <li><Badge variant="outline">Note</Badge> - Annotazioni aggiuntive e osservazioni</li>
                    <li><Badge variant="outline">Prossimo Appuntamento</Badge> - Data della prossima sessione</li>
                  </ul>
                </div>
              </AccordionContent>
            </AccordionItem>

            {/* Azioni */}
            <AccordionItem value="actions" className="border rounded-lg px-4">
              <AccordionTrigger className="hover:no-underline">
                <div className="flex items-center gap-3">
                  <ListChecks className="w-5 h-5 text-emerald-500" />
                  <span className="font-semibold">Come Aggiungere le Azioni</span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="space-y-4 pt-2">
                <p className="text-muted-foreground">
                  Le azioni sono suddivise in <strong>3 aree strategiche</strong>. Per ogni sessione, definisci azioni concrete e misurabili.
                </p>

                <div className="grid gap-4">
                  <div className="p-4 rounded-lg bg-blue-500/10 border border-blue-500/20">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge className="bg-blue-500">Area 1</Badge>
                      <span className="font-medium">Organizzazione</span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Azioni relative alla struttura aziendale, processi interni, gestione del personale, 
                      organizzazione del lavoro e miglioramento dell'efficienza operativa.
                    </p>
                    <p className="text-sm mt-2 italic">
                      Esempi: "Definire procedure standard per l'assistenza", "Creare organigramma aziendale", 
                      "Implementare meeting settimanali di team"
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-purple-500/10 border border-purple-500/20">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge className="bg-purple-500">Area 2</Badge>
                      <span className="font-medium">Gestione e Controllo</span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Azioni relative al controllo di gestione, analisi finanziaria, monitoraggio KPI, 
                      budgeting e reportistica aziendale.
                    </p>
                    <p className="text-sm mt-2 italic">
                      Esempi: "Completare conto economico mensile", "Analizzare margini per cliente", 
                      "Definire budget trimestrale"
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-amber-500/10 border border-amber-500/20">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge className="bg-amber-500">Area 3</Badge>
                      <span className="font-medium">Vendite e Scalare</span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      Azioni relative alla crescita commerciale, acquisizione clienti, strategie di vendita, 
                      marketing e scalabilità del business.
                    </p>
                    <p className="text-sm mt-2 italic">
                      Esempi: "Contattare 10 nuovi prospect", "Preparare offerta per gara d'appalto", 
                      "Definire piano marketing Q2"
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="font-medium">Completare le Azioni</h4>
                  <p className="text-muted-foreground">
                    Quando un'azione viene completata, spunta la checkbox corrispondente. 
                    Il sistema registrerà automaticamente la data di completamento.
                  </p>
                </div>
              </AccordionContent>
            </AccordionItem>

            {/* Valutazioni */}
            <AccordionItem value="evaluations" className="border rounded-lg px-4">
              <AccordionTrigger className="hover:no-underline">
                <div className="flex items-center gap-3">
                  <Star className="w-5 h-5 text-amber-500" />
                  <span className="font-semibold">Scale di Valutazione</span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="space-y-4 pt-2">
                <p className="text-muted-foreground">
                  Al termine di ogni sessione, rispondi a queste due domande di autovalutazione:
                </p>

                <div className="space-y-4">
                  <div className="p-4 rounded-lg border">
                    <h4 className="font-medium mb-3">📍 "Mi sto avvicinando all'obiettivo?"</h4>
                    <p className="text-sm text-muted-foreground mb-3">
                      Valuta quanto ti stai avvicinando agli obiettivi prefissati:
                    </p>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                      <div className="p-2 rounded bg-emerald-500/10 text-center">
                        <span className="text-emerald-600 font-medium">Molto</span>
                        <p className="text-xs text-muted-foreground">Progressi significativi</p>
                      </div>
                      <div className="p-2 rounded bg-blue-500/10 text-center">
                        <span className="text-blue-600 font-medium">Abbastanza</span>
                        <p className="text-xs text-muted-foreground">Buoni progressi</p>
                      </div>
                      <div className="p-2 rounded bg-amber-500/10 text-center">
                        <span className="text-amber-600 font-medium">Lentamente</span>
                        <p className="text-xs text-muted-foreground">Progressi lenti</p>
                      </div>
                      <div className="p-2 rounded bg-red-500/10 text-center">
                        <span className="text-red-600 font-medium">No</span>
                        <p className="text-xs text-muted-foreground">Nessun progresso</p>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-lg border">
                    <h4 className="font-medium mb-3">⭐ "Come valuti la settimana?"</h4>
                    <p className="text-sm text-muted-foreground mb-3">
                      Dai un voto complessivo alla tua settimana lavorativa:
                    </p>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                      <div className="p-2 rounded bg-emerald-500/10 text-center">
                        <span className="text-emerald-600 font-medium">Straordinario</span>
                        <p className="text-xs text-muted-foreground">Oltre le aspettative</p>
                      </div>
                      <div className="p-2 rounded bg-blue-500/10 text-center">
                        <span className="text-blue-600 font-medium">Ottimo</span>
                        <p className="text-xs text-muted-foreground">Molto soddisfacente</p>
                      </div>
                      <div className="p-2 rounded bg-amber-500/10 text-center">
                        <span className="text-amber-600 font-medium">Sufficiente</span>
                        <p className="text-xs text-muted-foreground">Nella media</p>
                      </div>
                      <div className="p-2 rounded bg-red-500/10 text-center">
                        <span className="text-red-600 font-medium">Insufficiente</span>
                        <p className="text-xs text-muted-foreground">Sotto le aspettative</p>
                      </div>
                    </div>
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>

            {/* Obiettivi */}
            <AccordionItem value="objectives" className="border rounded-lg px-4">
              <AccordionTrigger className="hover:no-underline">
                <div className="flex items-center gap-3">
                  <Target className="w-5 h-5 text-red-500" />
                  <span className="font-semibold">Come Definire gli Obiettivi</span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="space-y-4 pt-2">
                <p className="text-muted-foreground">
                  Gli obiettivi aziendali devono essere <strong>SMART</strong>: Specifici, Misurabili, Achievable (raggiungibili), Rilevanti e Time-bound (con scadenza).
                </p>

                <div className="space-y-3">
                  <h4 className="font-medium">Campi dell'Obiettivo</h4>
                  <ul className="space-y-2 text-muted-foreground">
                    <li><Badge variant="outline">Area</Badge> - Scegli tra: Organizzazione, Gestione e Controllo, Vendite e Scalare</li>
                    <li><Badge variant="outline">Obiettivo</Badge> - Descrizione chiara di cosa vuoi raggiungere</li>
                    <li><Badge variant="outline">Metrica</Badge> - Come misurerai il successo (es. "€", "%", "numero")</li>
                    <li><Badge variant="outline">Valore Target</Badge> - Il valore numerico da raggiungere</li>
                    <li><Badge variant="outline">Valore Attuale</Badge> - Il valore corrente (aggiorna periodicamente)</li>
                    <li><Badge variant="outline">Data Scadenza</Badge> - Entro quando vuoi raggiungerlo</li>
                    <li><Badge variant="outline">Priorità</Badge> - Livello di importanza (1 = massima)</li>
                  </ul>
                </div>

                <div className="p-4 rounded-lg bg-muted">
                  <h4 className="font-medium mb-2 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4" />
                    Esempio di Obiettivo Ben Definito
                  </h4>
                  <div className="text-sm space-y-1 text-muted-foreground">
                    <p><strong>Area:</strong> Vendite e Scalare</p>
                    <p><strong>Obiettivo:</strong> Aumentare il fatturato annuo</p>
                    <p><strong>Metrica:</strong> € (Euro)</p>
                    <p><strong>Target:</strong> 1.500.000</p>
                    <p><strong>Attuale:</strong> 1.200.000</p>
                    <p><strong>Scadenza:</strong> 31/12/2025</p>
                    <p><strong>Priorità:</strong> 1</p>
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>

            {/* Best Practices */}
            <AccordionItem value="tips" className="border rounded-lg px-4">
              <AccordionTrigger className="hover:no-underline">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  <span className="font-semibold">Suggerimenti e Best Practice</span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="space-y-4 pt-2">
                <ul className="space-y-3">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                    <span className="text-muted-foreground">
                      <strong>Costanza:</strong> Compila la sessione ogni settimana, preferibilmente nello stesso giorno
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                    <span className="text-muted-foreground">
                      <strong>Azioni concrete:</strong> Definisci massimo 2-3 azioni per area per evitare dispersione
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                    <span className="text-muted-foreground">
                      <strong>Celebra i successi:</strong> Anche i piccoli traguardi meritano di essere annotati
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                    <span className="text-muted-foreground">
                      <strong>Sii onesto:</strong> Le valutazioni servono a te, non a impressionare altri
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                    <span className="text-muted-foreground">
                      <strong>Rivedi periodicamente:</strong> Ogni mese, analizza le sessioni passate per identificare pattern
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                    <span className="text-muted-foreground">
                      <strong>Aggiorna gli obiettivi:</strong> Modifica il valore attuale ogni volta che ci sono progressi misurabili
                    </span>
                  </li>
                </ul>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </CardContent>
      </Card>
    </div>
  );
}
