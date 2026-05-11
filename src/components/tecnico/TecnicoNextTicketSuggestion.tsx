import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentEmployee } from "@/hooks/useCurrentEmployee";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MapPin, Navigation, Clock, CheckCircle, ArrowLeft } from "lucide-react";
import { format } from "date-fns";

interface TecnicoNextTicketSuggestionProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onNavigateToTicket: (ticketId: string) => void;
  onGoBack: () => void;
}

export function TecnicoNextTicketSuggestion({
  open,
  onOpenChange,
  onNavigateToTicket,
  onGoBack,
}: TecnicoNextTicketSuggestionProps) {
  const { data: employee } = useCurrentEmployee();
  const today = format(new Date(), "yyyy-MM-dd");

  const { data: nextTicket } = useQuery({
    queryKey: ["next_ticket_today", employee?.id, today],
    queryFn: async () => {
      const { data } = await supabase
        .from("tickets")
        .select("id, subject, scheduled_date, scheduled_time, client:clients(company_name, installation_address)")
        .eq("assigned_to", employee!.id)
        .in("status", ["aperto", "assegnato"])
        .eq("scheduled_date", today)
        .order("scheduled_time", { ascending: true, nullsFirst: false })
        .limit(1)
        .maybeSingle();
      return data;
    },
    enabled: !!employee?.id && open,
  });

  const handleNavigate = () => {
    if (nextTicket) {
      onOpenChange(false);
      onNavigateToTicket(nextTicket.id);
    }
  };

  const handleGoBack = () => {
    onOpenChange(false);
    onGoBack();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-green-500" />
            Intervento completato!
          </DialogTitle>
        </DialogHeader>

        {nextTicket ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Hai un altro intervento programmato per oggi:
            </p>

            <div className="p-4 rounded-lg border bg-muted/30 space-y-2">
              <p className="font-medium text-sm">{nextTicket.subject}</p>
              <p className="text-sm text-muted-foreground">
                {(nextTicket.client as any)?.company_name || "Cliente"}
              </p>

              {(nextTicket.client as any)?.installation_address && (
                <div className="flex items-start gap-2 text-sm">
                  <MapPin className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                  <span>{(nextTicket.client as any).installation_address}</span>
                </div>
              )}

              {nextTicket.scheduled_time && (
                <Badge variant="secondary" className="flex items-center gap-1 w-fit">
                  <Clock className="h-3 w-3" />
                  {(nextTicket.scheduled_time as string).slice(0, 5)}
                </Badge>
              )}
            </div>

            <DialogFooter className="flex-col gap-2 sm:flex-col">
              <Button onClick={handleNavigate} className="w-full">
                <Navigation className="h-4 w-4 mr-2" />
                Vai al prossimo intervento
              </Button>
              <Button variant="outline" onClick={handleGoBack} className="w-full">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Torna alla lista
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="space-y-4 text-center py-4">
            <CheckCircle className="h-12 w-12 mx-auto text-green-500 opacity-50" />
            <p className="text-sm text-muted-foreground">
              Nessun altro intervento programmato per oggi. Ottimo lavoro!
            </p>
            <Button onClick={handleGoBack} className="w-full">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Torna alla lista
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
