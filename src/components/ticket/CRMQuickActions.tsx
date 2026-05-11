import { useState } from "react";
import { CalendarIcon, Zap, Shield, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useCloseTicket } from "@/hooks/useTickets";
import { CRMQuickScheduleDialog } from "./CRMQuickScheduleDialog";
import { toast } from "sonner";
import { format } from "date-fns";

interface CRMQuickActionsProps {
  ticket: any;
  onQuickClose?: () => void;
}

export function CRMQuickActions({ ticket, onQuickClose }: CRMQuickActionsProps) {
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const closeTicket = useCloseTicket();
  const [closing, setClosing] = useState(false);

  const isResolved = ticket.status === "chiuso" || ticket.status === "risolto";
  const otpVerified = ticket.close_otp_verified_at;
  const canQuickClose = otpVerified && !isResolved;

  // Don't show if ticket is already closed
  if (isResolved) return null;

  const handleQuickClose = async () => {
    setClosing(true);
    try {
      await closeTicket.mutateAsync({
        ticketId: ticket.id,
      });
      toast.success("Ticket chiuso");
      onQuickClose?.();
    } catch {
      toast.error("Errore nella chiusura");
    } finally {
      setClosing(false);
    }
  };

  return (
    <>
      <Card>
        <CardContent className="py-2.5 px-4">
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setScheduleOpen(true)}
              className="gap-1.5"
            >
              <CalendarIcon className="h-3.5 w-3.5" />
              Pianifica
            </Button>

            {canQuickClose && (
              <Button
                variant="success"
                size="sm"
                onClick={handleQuickClose}
                disabled={closing}
                className="gap-1.5"
              >
                {closing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Zap className="h-3.5 w-3.5" />
                )}
                Chiudi Veloce
              </Button>
            )}

            {otpVerified && (
              <Badge variant="outline" className="text-xs border-green-300 text-green-700 bg-green-50 dark:bg-green-950/30 dark:text-green-400 dark:border-green-800">
                <Shield className="h-3 w-3 mr-1" />
                OTP verificato {format(new Date(otpVerified), "dd/MM HH:mm")}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>

      <CRMQuickScheduleDialog
        open={scheduleOpen}
        onOpenChange={setScheduleOpen}
        ticket={ticket}
      />
    </>
  );
}
