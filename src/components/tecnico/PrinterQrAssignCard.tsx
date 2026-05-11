import { useEffect, useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  QrCode,
  Camera,
  Keyboard,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { QRScanner } from "./QRScanner";
import {
  useAssignPrinterQrToMachine,
  useCurrentPrinterQrForMachine,
  usePendingOfflineQrForMachine,
  usePrinterQrLookup,
  type AssignPrinterQrResult,
  type PrinterQrLookupResult,
} from "@/hooks/usePrinterQrAssignment";
import { toast } from "sonner";
import { CloudOff } from "lucide-react";

interface PrinterQrAssignCardProps {
  machineId: string;
  ticketId?: string | null;
  required?: boolean;
  /** Callback dopo associazione riuscita (anche caso idempotente). */
  onAssigned?: (info: { qrLabelId: string; shortCode: string }) => void;
}

const SHORT_CODE_REGEX = /^[A-Z0-9]{6}$/;

/** Estrae uno short code valido da un payload QR. */
function extractShortCode(raw: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();

  // URL pattern /p/<code>
  const urlMatch = trimmed.match(/\/p\/([A-Za-z0-9]{6})(?:[/?#]|$)/);
  if (urlMatch) {
    const code = urlMatch[1].toUpperCase();
    return SHORT_CODE_REGEX.test(code) ? code : null;
  }

  // Stringa diretta
  const direct = trimmed.toUpperCase();
  if (SHORT_CODE_REGEX.test(direct)) return direct;

  return null;
}

export function PrinterQrAssignCard({
  machineId,
  ticketId,
  required = false,
  onAssigned,
}: PrinterQrAssignCardProps) {
  const [scannerOpen, setScannerOpen] = useState(false);
  const [manualMode, setManualMode] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [pendingCode, setPendingCode] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<AssignPrinterQrResult | null>(null);
  const [forceDialogOpen, setForceDialogOpen] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const [lookupInfo, setLookupInfo] = useState<PrinterQrLookupResult | null>(null);

  const assignMutation = useAssignPrinterQrToMachine();
  const lookupMutation = usePrinterQrLookup();
  const { data: currentQr, isLoading: currentLoading } = useCurrentPrinterQrForMachine(machineId);
  const { data: pendingOffline } = usePendingOfflineQrForMachine(machineId);

  const isLoading = assignMutation.isPending || lookupMutation.isPending;

  // Quando il pendingCode coincide con il QR già attivo sulla macchina, non serve confermare
  const alreadyAssignedToThisMachine = useMemo(() => {
    if (!currentQr?.short_code) return false;
    if (lastResult?.ok && lastResult.machine_id === machineId) return true;
    if (pendingCode && currentQr.short_code.toUpperCase() === pendingCode) return true;
    return false;
  }, [currentQr, pendingCode, lastResult, machineId]);

  useEffect(() => {
    setManualCode("");
  }, [manualMode]);

  const runLookup = async (code: string) => {
    setLookupInfo(null);
    try {
      const info = await lookupMutation.mutateAsync({
        short_code: code,
        machine_id: machineId,
      });
      setLookupInfo(info);
      // Se il QR non esiste, segnalo subito
      if (!info.found) {
        setReadError(`QR ${code} non trovato nel sistema`);
      } else if (info.status === "disattivo") {
        setReadError(`QR ${code} disattivato — non utilizzabile`);
      }
    } catch {
      // ignoro errori di lookup: la RPC vera farà la validazione finale
      setLookupInfo(null);
    }
  };

  const handleScanResult = (raw: string) => {
    setScannerOpen(false);
    const code = extractShortCode(raw);
    if (!code) {
      setReadError("QR non valido — riprova o inserisci il codice manualmente");
      setPendingCode(null);
      return;
    }
    setReadError(null);
    setLastResult(null);
    setPendingCode(code);
    void runLookup(code);
  };

  const handleManualSubmit = () => {
    const code = manualCode.trim().toUpperCase();
    if (!SHORT_CODE_REGEX.test(code)) {
      setReadError("Codice non valido. Deve essere 6 caratteri (lettere/numeri).");
      return;
    }
    setReadError(null);
    setLastResult(null);
    setPendingCode(code);
    setManualMode(false);
    void runLookup(code);
  };

  const performAssign = async (force = false) => {
    if (!pendingCode) return;
    try {
      const res = await assignMutation.mutateAsync({
        short_code: pendingCode,
        machine_id: machineId,
        ticket_id: ticketId ?? null,
        force,
      });
      setLastResult(res);
      if (res.ok) {
        const code = res.short_code || pendingCode;
        if (res.already) {
          toast.success(`QR ${code} già associato a questa macchina`);
        } else if (res.reassigned) {
          toast.success(`QR ${code} riassegnato a questa MIF`);
        } else if (res.replaced && res.replaced_qr) {
          toast.success(`QR ${code} sostituisce ${res.replaced_qr.short_code}`, {
            description: "Il QR precedente è stato archiviato nella cronologia",
          });
        } else {
          toast.success(`QR ${code} associato`);
        }
        if (onAssigned && res.qr_label_id) {
          onAssigned({ qrLabelId: res.qr_label_id, shortCode: res.short_code || pendingCode });
        }
      } else {
        // gestito da render
        if (res.reason === "already_assigned" || res.reason === "machine_has_qr") {
          setForceDialogOpen(true);
        }
      }
    } catch (e: any) {
      toast.error(e?.message || "Errore associazione QR");
    }
  };

  const reset = () => {
    setPendingCode(null);
    setLastResult(null);
    setReadError(null);
    setManualMode(false);
    setManualCode("");
    setLookupInfo(null);
  };

  // ---- RENDER ----

  // Stato: richiesta in coda offline (dopo scansione mentre offline)
  if (pendingOffline && !pendingCode) {
    return (
      <Card className="border-2 border-amber-400/50 bg-amber-50 dark:bg-amber-950/20">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center gap-2">
            <CloudOff className="h-5 w-5 text-amber-600" />
            <span className="font-semibold text-sm">QR salvato offline</span>
            <Badge className="ml-auto bg-amber-500 text-white text-[10px]">In attesa di sync</Badge>
          </div>
          <div className="rounded-lg bg-background border p-3 flex items-center justify-between">
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Codice</p>
              <p className="text-lg font-mono font-bold">{pendingOffline.shortCode}</p>
            </div>
            <Loader2 className="h-5 w-5 text-amber-600 animate-spin" />
          </div>
          <p className="text-xs text-muted-foreground">
            L'associazione verrà completata automaticamente al ritorno della connessione.
          </p>
          {pendingOffline.lastError && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Sincronizzazione non riuscita</AlertTitle>
              <AlertDescription className="text-xs">
                {pendingOffline.lastError === "already_assigned"
                  ? "Il QR risulta già assegnato ad un'altra macchina. Riprova manualmente per forzare la riassegnazione."
                  : pendingOffline.lastError}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    );
  }

  // Stato già associato a questa macchina
  if (currentQr && !pendingCode && !lastResult) {
    return (
      <Card className="border-2 border-green-500/40 bg-green-500/5">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-green-600" />
            <span className="font-semibold text-sm">Etichetta QR Stampante</span>
            <Badge className="ml-auto bg-green-600 text-white text-[10px]">Associata</Badge>
          </div>
          <div className="rounded-lg bg-background border p-3 flex items-center justify-between">
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Codice</p>
              <p className="text-lg font-mono font-bold">{currentQr.short_code}</p>
            </div>
            <CheckCircle2 className="h-6 w-6 text-green-600" />
          </div>
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => {
              setManualMode(false);
              setPendingCode(null);
              setLastResult(null);
              setScannerOpen(true);
            }}
          >
            <RefreshCw className="h-4 w-4 mr-1.5" />
            Sostituisci con altro QR
          </Button>
          {scannerOpen && <QRScanner onScan={handleScanResult} onClose={() => setScannerOpen(false)} />}
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card className={required && !lastResult?.ok ? "border-2 border-amber-400/60" : ""}>
        <CardContent className="p-4 space-y-4">
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-primary" />
            <span className="font-semibold text-sm">Etichetta QR Stampante</span>
            {required && !lastResult?.ok && (
              <Badge variant="outline" className="ml-auto text-[10px] border-amber-500 text-amber-600">
                Obbligatorio
              </Badge>
            )}
          </div>

          {currentLoading && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" />
              Verifica QR esistente…
            </div>
          )}

          {/* Idle: scegli scanner o manuale */}
          {!pendingCode && !manualMode && !lastResult?.ok && (
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="default"
                className="h-14"
                onClick={() => {
                  setReadError(null);
                  setScannerOpen(true);
                }}
              >
                <Camera className="h-5 w-5 mr-2" />
                Scansiona
              </Button>
              <Button variant="outline" className="h-14" onClick={() => setManualMode(true)}>
                <Keyboard className="h-5 w-5 mr-2" />
                Inserisci
              </Button>
            </div>
          )}

          {/* Input manuale */}
          {manualMode && !pendingCode && (
            <div className="space-y-2">
              <Input
                autoFocus
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value.toUpperCase().slice(0, 6))}
                placeholder="Es. A2B7K9"
                maxLength={6}
                className="font-mono text-lg uppercase tracking-widest text-center h-12"
              />
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" className="flex-1" onClick={() => setManualMode(false)}>
                  Annulla
                </Button>
                <Button
                  size="sm"
                  className="flex-1"
                  onClick={handleManualSubmit}
                  disabled={manualCode.length !== 6}
                >
                  Conferma codice
                </Button>
              </div>
            </div>
          )}

          {/* Errore lettura */}
          {readError && (
            <Alert variant="destructive">
              <XCircle className="h-4 w-4" />
              <AlertDescription>{readError}</AlertDescription>
            </Alert>
          )}

          {/* Anteprima codice letto, in attesa di conferma */}
          {pendingCode && !lastResult?.ok && (
            <div className="space-y-3">
              <div className="rounded-lg border bg-muted/40 p-3">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Codice letto</p>
                <p className="text-2xl font-mono font-bold tracking-wider">{pendingCode}</p>
                {lookupMutation.isPending && (
                  <div className="flex items-center gap-1.5 mt-2 text-xs text-muted-foreground">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Verifica QR in corso…
                  </div>
                )}
              </div>

              {/* Pre-validation: conflitto rilevato ANCHE prima di chiamare la RPC */}
              {lookupInfo?.found && lookupInfo.conflict && !lastResult && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>QR già assegnato a un'altra macchina</AlertTitle>
                  <AlertDescription className="space-y-1 mt-1">
                    <div>Macchina attuale:</div>
                    <div className="font-medium">
                      {lookupInfo.current_machine?.brand || "—"} {lookupInfo.current_machine?.model || ""}
                      {lookupInfo.current_machine?.serial ? ` · S/N ${lookupInfo.current_machine.serial}` : ""}
                    </div>
                    {lookupInfo.current_machine?.client_name && (
                      <div className="text-xs opacity-80">{lookupInfo.current_machine.client_name}</div>
                    )}
                    <div className="text-xs mt-2">
                      Per procedere è richiesta la <b>conferma esplicita</b> della riassegnazione.
                    </div>
                  </AlertDescription>
                </Alert>
              )}

              {/* Pre-validation: la MIF ha già un altro QR → sostituzione */}
              {lookupInfo?.found &&
                !lookupInfo.conflict &&
                lookupInfo.replaces_existing &&
                !lastResult && (
                  <Alert className="border-amber-500/60 bg-amber-50 dark:bg-amber-950/20">
                    <RefreshCw className="h-4 w-4" />
                    <AlertTitle>Sostituzione QR sulla MIF</AlertTitle>
                    <AlertDescription className="space-y-1 mt-1 text-xs">
                      Questa MIF ha già il QR{" "}
                      <span className="font-mono font-bold">
                        {lookupInfo.replaces_existing.short_code}
                      </span>
                      . Procedendo, quel QR verrà archiviato come{" "}
                      <b>"sostituito"</b> e ne verrà conservata la cronologia.
                    </AlertDescription>
                  </Alert>
                )}

              {/* Offline: impossibile validare, avvisa il tecnico */}
              {typeof navigator !== "undefined" && !navigator.onLine && !lastResult && (
                <Alert>
                  <CloudOff className="h-4 w-4" />
                  <AlertTitle>Sei offline</AlertTitle>
                  <AlertDescription className="text-xs">
                    Non è possibile verificare in tempo reale se il QR è già assegnato.
                    L'associazione verrà accodata e validata alla riconnessione: in caso di
                    conflitto dovrai ripetere l'operazione confermando la riassegnazione.
                  </AlertDescription>
                </Alert>
              )}

              {/* Già assegnato ad altra macchina */}
              {lastResult && !lastResult.ok && lastResult.reason === "already_assigned" && (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>QR già assegnato</AlertTitle>
                  <AlertDescription className="space-y-1 mt-1">
                    <div>Macchina attuale:</div>
                    <div className="font-medium">
                      {lastResult.current_machine?.brand} {lastResult.current_machine?.model}
                      {lastResult.current_machine?.serial ? ` · S/N ${lastResult.current_machine.serial}` : ""}
                    </div>
                    {lastResult.current_machine?.client_name && (
                      <div className="text-xs opacity-80">{lastResult.current_machine.client_name}</div>
                    )}
                  </AlertDescription>
                </Alert>
              )}

              {lastResult && !lastResult.ok && lastResult.reason === "not_found" && (
                <Alert variant="destructive">
                  <XCircle className="h-4 w-4" />
                  <AlertDescription>QR non trovato — verifica il codice</AlertDescription>
                </Alert>
              )}
              {lastResult && !lastResult.ok && lastResult.reason === "inactive" && (
                <Alert variant="destructive">
                  <XCircle className="h-4 w-4" />
                  <AlertDescription>Etichetta disattivata</AlertDescription>
                </Alert>
              )}
              {lastResult && !lastResult.ok && lastResult.reason === "company_mismatch" && (
                <Alert variant="destructive">
                  <XCircle className="h-4 w-4" />
                  <AlertDescription>QR di un'altra azienda — non utilizzabile</AlertDescription>
                </Alert>
              )}
              {lastResult && !lastResult.ok && lastResult.reason === "machine_not_found" && (
                <Alert variant="destructive">
                  <XCircle className="h-4 w-4" />
                  <AlertDescription>Macchina non trovata</AlertDescription>
                </Alert>
              )}
              {lastResult && !lastResult.ok && lastResult.reason === "forbidden" && (
                <Alert variant="destructive">
                  <XCircle className="h-4 w-4" />
                  <AlertDescription>Permesso negato</AlertDescription>
                </Alert>
              )}

              {lastResult && !lastResult.ok && lastResult.reason === "machine_has_qr" && (
                <Alert className="border-amber-500/60 bg-amber-50 dark:bg-amber-950/20">
                  <RefreshCw className="h-4 w-4" />
                  <AlertTitle>Sostituire il QR esistente?</AlertTitle>
                  <AlertDescription className="text-xs mt-1">
                    La MIF ha già il QR{" "}
                    <span className="font-mono font-bold">
                      {lastResult.existing_qr?.short_code}
                    </span>
                    . Conferma per archiviarlo come "sostituito" e attivare il nuovo.
                  </AlertDescription>
                </Alert>
              )}

              {alreadyAssignedToThisMachine && (
                <Alert>
                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                  <AlertDescription>QR già associato a questa macchina ✓</AlertDescription>
                </Alert>
              )}

              <div className="flex gap-2">
                <Button variant="ghost" size="sm" className="flex-1" onClick={reset}>
                  Annulla
                </Button>
                {!lastResult ? (
                  lookupInfo?.found && lookupInfo.conflict ? (
                    // Conflitto noto in pre-validazione → richiedi conferma esplicita
                    <Button
                      size="sm"
                      variant="destructive"
                      className="flex-1"
                      onClick={() => setForceDialogOpen(true)}
                      disabled={isLoading}
                    >
                      Riassocia (richiede conferma)
                    </Button>
                  ) : lookupInfo?.found && lookupInfo.replaces_existing ? (
                    <Button
                      size="sm"
                      className="flex-1 bg-amber-600 hover:bg-amber-700 text-white"
                      onClick={() => setForceDialogOpen(true)}
                      disabled={isLoading}
                    >
                      <RefreshCw className="h-4 w-4 mr-1.5" />
                      Sostituisci QR esistente
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      className="flex-1"
                      onClick={() => performAssign(false)}
                      disabled={
                        isLoading ||
                        lookupMutation.isPending ||
                        (lookupInfo?.found === false) ||
                        lookupInfo?.status === "disattivo"
                      }
                    >
                      {isLoading ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : null}
                      Associa alla MIF
                    </Button>
                  )
                ) : lastResult.reason === "already_assigned" ? (
                  <Button
                    size="sm"
                    variant="destructive"
                    className="flex-1"
                    onClick={() => setForceDialogOpen(true)}
                    disabled={isLoading}
                  >
                    Riassocia (sovrascrivi)
                  </Button>
                ) : lastResult.reason === "machine_has_qr" ? (
                  <Button
                    size="sm"
                    className="flex-1 bg-amber-600 hover:bg-amber-700 text-white"
                    onClick={() => setForceDialogOpen(true)}
                    disabled={isLoading}
                  >
                    <RefreshCw className="h-4 w-4 mr-1.5" />
                    Conferma sostituzione
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    onClick={() => {
                      setLastResult(null);
                      setPendingCode(null);
                      setScannerOpen(true);
                    }}
                  >
                    Scansiona altro QR
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* Successo */}
          {lastResult?.ok && (
            <Alert className="border-green-500/50 bg-green-500/5">
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              <AlertTitle className="text-green-700 dark:text-green-400">
                QR {lastResult.short_code} associato correttamente
              </AlertTitle>
              <AlertDescription className="text-xs">
                {lastResult.reassigned
                  ? "L'etichetta è stata riassegnata da un'altra MIF a questa macchina."
                  : lastResult.replaced && lastResult.replaced_qr
                  ? `Sostituisce il QR ${lastResult.replaced_qr.short_code}, ora archiviato come "sostituito".`
                  : lastResult.already
                  ? "L'etichetta era già associata a questa macchina."
                  : "L'etichetta è ora collegata alla macchina."}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {scannerOpen && <QRScanner onScan={handleScanResult} onClose={() => setScannerOpen(false)} />}

      <AlertDialog open={forceDialogOpen} onOpenChange={setForceDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            {lookupInfo?.replaces_existing || lastResult?.reason === "machine_has_qr" ? (
              <>
                <AlertDialogTitle>Sostituire il QR sulla MIF?</AlertDialogTitle>
                <AlertDialogDescription>
                  La MIF ha già il QR{" "}
                  <span className="font-mono font-bold">
                    {lastResult?.existing_qr?.short_code ??
                      lookupInfo?.replaces_existing?.short_code}
                  </span>
                  . Procedendo verrà sostituito dal nuovo QR{" "}
                  <span className="font-mono font-bold">{pendingCode}</span>.
                  <br />
                  Il QR precedente passerà allo stato <b>"sostituito"</b> e la
                  cronologia di tutti i collegamenti sarà conservata nel registro.
                </AlertDialogDescription>
              </>
            ) : (
              <>
                <AlertDialogTitle>Riassociare il QR?</AlertDialogTitle>
                <AlertDialogDescription>
                  Il QR <span className="font-mono font-bold">{pendingCode}</span> è attualmente associato a{" "}
                  <span className="font-medium">
                    {lastResult?.current_machine?.brand ?? lookupInfo?.current_machine?.brand}{" "}
                    {lastResult?.current_machine?.model ?? lookupInfo?.current_machine?.model}
                  </span>
                  {(lastResult?.current_machine?.client_name ?? lookupInfo?.current_machine?.client_name)
                    ? ` (${lastResult?.current_machine?.client_name ?? lookupInfo?.current_machine?.client_name})`
                    : ""}.
                  <br />
                  Continuando, l'associazione precedente verrà rimossa.
                </AlertDialogDescription>
              </>
            )}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setForceDialogOpen(false);
                performAssign(true);
              }}
            >
              {lookupInfo?.replaces_existing || lastResult?.reason === "machine_has_qr"
                ? "Sì, sostituisci"
                : "Sì, riassocia"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
