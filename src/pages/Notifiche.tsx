import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Bell, 
  Check, 
  CheckCheck, 
  Clock, 
  FileText, 
  Users, 
  AlertTriangle,
  Calendar,
  Trash2
} from "lucide-react";
import { cn } from "@/lib/utils";

interface Notifica {
  id: string;
  tipo: "ferie" | "spese" | "contratto" | "sistema" | "hr";
  titolo: string;
  messaggio: string;
  data: string;
  letta: boolean;
  priorita: "alta" | "media" | "bassa";
}

const mockNotifiche: Notifica[] = [
  { id: "1", tipo: "ferie", titolo: "Richiesta Ferie", messaggio: "Marco Rossi ha richiesto 5 giorni di ferie dal 15/01 al 19/01", data: "2026-01-06T10:30:00", letta: false, priorita: "alta" },
  { id: "2", tipo: "spese", titolo: "Nota Spese da Approvare", messaggio: "Anna Verdi ha presentato una nota spese di € 245,00", data: "2026-01-06T09:15:00", letta: false, priorita: "media" },
  { id: "3", tipo: "contratto", titolo: "Contratto in Scadenza", messaggio: "Il contratto CNT-2024-089 con Farmacia Centrale scade tra 30 giorni", data: "2026-01-05T16:00:00", letta: false, priorita: "alta" },
  { id: "4", tipo: "hr", titolo: "Nuovo Dipendente", messaggio: "È stato creato il profilo per Luca Bianchi", data: "2026-01-05T11:00:00", letta: true, priorita: "bassa" },
  { id: "5", tipo: "sistema", titolo: "Backup Completato", messaggio: "Il backup giornaliero è stato completato con successo", data: "2026-01-05T03:00:00", letta: true, priorita: "bassa" },
  { id: "6", tipo: "ferie", titolo: "Ferie Approvate", messaggio: "La tua richiesta ferie è stata approvata da Admin", data: "2026-01-04T14:30:00", letta: true, priorita: "media" },
];

const tipoConfig = {
  ferie: { label: "Ferie", icon: Calendar, className: "bg-blue-500/10 text-blue-500" },
  spese: { label: "Spese", icon: FileText, className: "bg-emerald-500/10 text-emerald-500" },
  contratto: { label: "Contratto", icon: FileText, className: "bg-purple-500/10 text-purple-500" },
  hr: { label: "HR", icon: Users, className: "bg-orange-500/10 text-orange-500" },
  sistema: { label: "Sistema", icon: Bell, className: "bg-gray-500/10 text-gray-500" },
};

const prioritaConfig = {
  alta: { label: "Alta", className: "bg-red-500/10 text-red-500 border-red-500/20" },
  media: { label: "Media", className: "bg-amber-500/10 text-amber-500 border-amber-500/20" },
  bassa: { label: "Bassa", className: "bg-gray-500/10 text-gray-500 border-gray-500/20" },
};

export default function Notifiche() {
  const [notifiche, setNotifiche] = useState<Notifica[]>(mockNotifiche);
  const [tab, setTab] = useState("tutte");

  const nonLette = notifiche.filter(n => !n.letta).length;

  const filteredNotifiche = tab === "tutte" 
    ? notifiche 
    : tab === "non_lette" 
      ? notifiche.filter(n => !n.letta)
      : notifiche.filter(n => n.letta);

  const segnaLetta = (id: string) => {
    setNotifiche(prev => prev.map(n => 
      n.id === id ? { ...n, letta: true } : n
    ));
  };

  const segnaTutteLette = () => {
    setNotifiche(prev => prev.map(n => ({ ...n, letta: true })));
  };

  const eliminaNotifica = (id: string) => {
    setNotifiche(prev => prev.filter(n => n.id !== id));
  };

  const formatData = (dataStr: string) => {
    const data = new Date(dataStr);
    const oggi = new Date();
    const diffMs = oggi.getTime() - data.getTime();
    const diffOre = Math.floor(diffMs / (1000 * 60 * 60));
    
    if (diffOre < 1) return "Adesso";
    if (diffOre < 24) return `${diffOre}h fa`;
    if (diffOre < 48) return "Ieri";
    return data.toLocaleDateString("it-IT", { day: "numeric", month: "short" });
  };

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between gap-3 md:gap-4">
        <div className="flex items-center gap-3">
          <div className="relative">
            <Bell className="h-5 w-5 md:h-6 md:w-6 text-primary" />
            {nonLette > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-destructive text-destructive-foreground text-xs font-bold rounded-full flex items-center justify-center">
                {nonLette}
              </span>
            )}
          </div>
          <div>
            <h2 className="text-base md:text-lg font-semibold">Centro Notifiche</h2>
            <p className="text-xs md:text-sm text-muted-foreground">
              {nonLette > 0 ? `${nonLette} da leggere` : "Nessuna nuova"}
            </p>
          </div>
        </div>
        {nonLette > 0 && (
          <Button variant="outline" onClick={segnaTutteLette} className="gap-2" size="sm">
            <CheckCheck className="h-4 w-4" />
            <span className="hidden sm:inline">Segna tutte come lette</span>
            <span className="sm:hidden">Segna lette</span>
          </Button>
        )}
      </div>

      {/* Tabs */}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="w-full grid grid-cols-3">
          <TabsTrigger value="tutte" className="text-xs md:text-sm">Tutte ({notifiche.length})</TabsTrigger>
          <TabsTrigger value="non_lette" className="text-xs md:text-sm">Non lette ({nonLette})</TabsTrigger>
          <TabsTrigger value="lette" className="text-xs md:text-sm">Già lette</TabsTrigger>
        </TabsList>

        <TabsContent value={tab} className="mt-4">
          <Card>
            <CardContent className="p-0 divide-y divide-border">
              {filteredNotifiche.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                  <Bell className="h-12 w-12 mb-4 opacity-50" />
                  <p>Nessuna notifica</p>
                </div>
              ) : (
                filteredNotifiche.map((notifica) => {
                  const tipo = tipoConfig[notifica.tipo];
                  const priorita = prioritaConfig[notifica.priorita];
                  return (
                    <div 
                      key={notifica.id}
                      className={cn(
                        "flex items-start gap-3 md:gap-4 p-3 md:p-4 transition-colors hover:bg-muted/50",
                        !notifica.letta && "bg-primary/5"
                      )}
                    >
                      <div className={cn("p-2 rounded-lg shrink-0", tipo.className)}>
                        <tipo.icon className="h-4 w-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1 sm:gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className={cn("font-medium text-sm md:text-base truncate", !notifica.letta && "font-semibold")}>
                                {notifica.titolo}
                              </p>
                              {!notifica.letta && (
                                <span className="w-2 h-2 bg-primary rounded-full shrink-0" />
                              )}
                            </div>
                            <p className="text-xs md:text-sm text-muted-foreground mt-1 line-clamp-2">
                              {notifica.messaggio}
                            </p>
                          </div>
                          <Badge variant="outline" className={cn("shrink-0 text-xs self-start", priorita.className)}>
                            {priorita.label}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 md:gap-4 mt-2 md:mt-3">
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {formatData(notifica.data)}
                          </span>
                          <div className="flex gap-1 md:gap-2 ml-auto sm:ml-0">
                            {!notifica.letta && (
                              <Button 
                                size="sm" 
                                variant="ghost" 
                                onClick={() => segnaLetta(notifica.id)}
                                className="h-7 text-xs px-2"
                              >
                                <Check className="h-3 w-3 md:mr-1" />
                                <span className="hidden md:inline">Segna letta</span>
                              </Button>
                            )}
                            <Button 
                              size="sm" 
                              variant="ghost" 
                              onClick={() => eliminaNotifica(notifica.id)}
                              className="h-7 text-xs text-destructive hover:text-destructive px-2"
                            >
                              <Trash2 className="h-3 w-3 md:mr-1" />
                              <span className="hidden md:inline">Elimina</span>
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
