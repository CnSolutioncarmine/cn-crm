import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Loader2, CheckCircle, ListTodo, Shield, Mail, AlertCircle } from "lucide-react";
import { LogTicket } from "@/hooks/useLogs";
import { useCloseTicketOTP } from "@/hooks/useCloseTicketOTP";

export type CloseAction = "chiudi_log" | "da_ultimare";

interface CloseActivityDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activity: LogTicket | null;
  onClose: (action: CloseAction, notes?: string, nextActivitySubject?: string) => Promise<void>;
  isPending?: boolean;
}

export function CloseActivityDialog({
  open,
  onOpenChange,
  activity,
  onClose,
  isPending = false,
}: CloseActivityDialogProps) {
  const [action, setAction] = useState<CloseAction>("chiudi_log");
  const [notes, setNotes] = useState("");
  const [nextActivitySubject, setNextActivitySubject] = useState("");
  
  // OTP state for "chiudi_log" action
  const [otpStep, setOtpStep] = useState(false);
  const [otpValue, setOtpValue] = useState("");
  const { sendOTP, verifyOTP, otpVerified, recipientInfo, reset: resetOtp } = useCloseTicketOTP();

  const handleReset = () => {
    setAction("chiudi_log");
    setNotes("");
    setNextActivitySubject("");
    setOtpStep(false);
    setOtpValue("");
    resetOtp();
  };

  const handleOpenChange = (open: boolean) => {
    if (!open) handleReset();
    onOpenChange(open);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activity) return;

    if (action === "chiudi_log" && !otpVerified) {
      // Need OTP verification first - send OTP to client admin
      setOtpStep(true);
      if (activity.parent_ticket_id) {
        sendOTP.mutate({
          ticketId: activity.parent_ticket_id,
        });
      }
      return;
    }

    await onClose(
      action, 
      notes.trim() || undefined,
      action === "da_ultimare" ? nextActivitySubject.trim() || "Completamento attività" : undefined
    );

    handleReset();
    onOpenChange(false);
  };

  const handleVerifyOtp = () => {
    if (!activity?.parent_ticket_id || !otpValue) return;
    verifyOTP.mutate({
      ticketId: activity.parent_ticket_id,
      otpCode: otpValue,
    });
  };

  const handleConfirmWithOtp = async () => {
    if (!activity || !otpVerified) return;
    
    await onClose(
      "chiudi_log",
      notes.trim() || undefined,
      undefined
    );
    
    handleReset();
    onOpenChange(false);
  };

  // OTP verification step
  if (otpStep && action === "chiudi_log") {
    return (
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Verifica OTP per Chiusura LOG
            </DialogTitle>
            {activity && (
              <DialogDescription>
                {activity.ticket_number} - Chiusura LOG padre
              </DialogDescription>
            )}
          </DialogHeader>

          <div className="space-y-4">
            {!otpVerified ? (
              <>
                {sendOTP.isPending ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground py-4 justify-center">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Invio codice OTP...
                  </div>
                ) : recipientInfo ? (
                  <div className="space-y-4">
                    <div className="p-3 rounded-lg bg-muted/50 border text-sm">
                      <div className="flex items-center gap-2 text-muted-foreground mb-1">
                        <Mail className="h-4 w-4" />
                        Codice inviato a:
                      </div>
                      <p className="font-medium">{recipientInfo.name}</p>
                      <p className="text-xs text-muted-foreground">{recipientInfo.email}</p>
                    </div>

                    <div className="space-y-2">
                      <Label>Inserisci codice OTP</Label>
                      <div className="flex justify-center">
                        <InputOTP maxLength={6} value={otpValue} onChange={setOtpValue}>
                          <InputOTPGroup>
                            <InputOTPSlot index={0} />
                            <InputOTPSlot index={1} />
                            <InputOTPSlot index={2} />
                            <InputOTPSlot index={3} />
                            <InputOTPSlot index={4} />
                            <InputOTPSlot index={5} />
                          </InputOTPGroup>
                        </InputOTP>
                      </div>
                    </div>

                    <Button 
                      className="w-full" 
                      onClick={handleVerifyOtp}
                      disabled={otpValue.length < 6 || verifyOTP.isPending}
                    >
                      {verifyOTP.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                      Verifica OTP
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full"
                      onClick={() => {
                        if (activity?.parent_ticket_id) {
                          sendOTP.mutate({ ticketId: activity.parent_ticket_id });
                        }
                      }}
                      disabled={sendOTP.isPending}
                    >
                      Reinvia codice
                    </Button>
                  </div>
                ) : sendOTP.isError ? (
                  <div className="text-center py-4 space-y-3">
                    <AlertCircle className="h-8 w-8 text-destructive mx-auto" />
                    <p className="text-sm text-destructive">
                      Errore nell'invio del codice OTP. Verifica che il cliente abbia un contatto amministrativo configurato.
                    </p>
                    <Button variant="outline" onClick={() => setOtpStep(false)}>
                      Torna indietro
                    </Button>
                  </div>
                ) : null}
              </>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-2 p-3 rounded-lg bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-300">
                  <CheckCircle className="h-5 w-5" />
                  <span className="text-sm font-medium">OTP verificato con successo!</span>
                </div>

                {notes && (
                  <div className="p-3 rounded-lg bg-muted/50 border">
                    <p className="text-xs text-muted-foreground mb-1">Note di chiusura:</p>
                    <p className="text-sm">{notes}</p>
                  </div>
                )}

                <Button
                  className="w-full bg-green-600 hover:bg-green-700"
                  onClick={handleConfirmWithOtp}
                  disabled={isPending}
                >
                  {isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Chiudi LOG Definitivamente
                </Button>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => {
              if (otpVerified) {
                handleOpenChange(false);
              } else {
                setOtpStep(false);
                setOtpValue("");
              }
            }}>
              {otpVerified ? "Annulla" : "Indietro"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  // Main form
  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Chiudi Attività</DialogTitle>
          {activity && (
            <DialogDescription>
              {activity.ticket_number} - {activity.subject}
            </DialogDescription>
          )}
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <RadioGroup
            value={action}
            onValueChange={(v) => setAction(v as CloseAction)}
            className="space-y-3"
          >
            <div className="flex items-start space-x-3 p-3 rounded-lg border hover:bg-muted/50 transition-colors">
              <RadioGroupItem value="chiudi_log" id="chiudi_log" className="mt-1" />
              <div className="flex-1">
                <Label htmlFor="chiudi_log" className="flex items-center gap-2 cursor-pointer font-medium">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  Chiudi LOG
                </Label>
                <p className="text-sm text-muted-foreground mt-1">
                  Questa attività conclude l'intervento. Il LOG verrà chiuso (richiede OTP).
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3 p-3 rounded-lg border hover:bg-muted/50 transition-colors">
              <RadioGroupItem value="da_ultimare" id="da_ultimare" className="mt-1" />
              <div className="flex-1">
                <Label htmlFor="da_ultimare" className="flex items-center gap-2 cursor-pointer font-medium">
                  <ListTodo className="h-4 w-4 text-orange-600" />
                  Da Ultimare
                </Label>
                <p className="text-sm text-muted-foreground mt-1">
                  Serve un altro intervento. Verrà creata una nuova attività.
                </p>
              </div>
            </div>
          </RadioGroup>

          {/* Next activity subject - only shown for "da_ultimare" */}
          {action === "da_ultimare" && (
            <div className="space-y-2">
              <Label htmlFor="nextSubject">Oggetto nuova attività</Label>
              <Textarea
                id="nextSubject"
                value={nextActivitySubject}
                onChange={(e) => setNextActivitySubject(e.target.value)}
                placeholder="Descrivi cosa resta da fare..."
                rows={2}
              />
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="notes">Note di chiusura</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Lavoro eseguito, osservazioni..."
              rows={3}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
            >
              Annulla
            </Button>
            <Button 
              type="submit" 
              disabled={isPending}
              className={action === "chiudi_log" ? "bg-green-600 hover:bg-green-700" : "bg-orange-600 hover:bg-orange-700"}
            >
              {isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {action === "chiudi_log" ? "Procedi con OTP" : "Da Ultimare"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
