import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { AlertTriangle, ArrowRight, CheckCircle2, ChevronLeft, ChevronRight } from "lucide-react";
import { useMachines } from "@/hooks/useMachines";
import { useClients } from "@/hooks/useClients";
import {
  useTransferMachine,
  useMachineActiveContracts,
  useTransferBlockers,
} from "@/hooks/useMachineTransfers";
import { QuickContractCloneDialog } from "@/components/contratti/QuickContractCloneDialog";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  defaultMachineId?: string;
}

const REASONS = [
  { value: "cessione_attivita", label: "Cessione attività" },
  { value: "richiesta_cliente", label: "Richiesta cliente" },
  { value: "cliente_moroso", label: "Sostituzione cliente moroso" },
  { value: "trasloco_gruppo", label: "Trasloco interno gruppo aziendale" },
  { value: "errore_anagrafica", label: "Correzione anagrafica" },
  { value: "altro", label: "Altro" },
];

type ContractAction = "subentro" | "termina" | "lascia" | "stacca";

export function TransferMifDialog({ open, onOpenChange, defaultMachineId }: Props) {
  const { data: machines = [] } = useMachines();
  const { data: clients = [] } = useClients();
  const transferMachine = useTransferMachine();

  const [step, setStep] = useState(1);
  const [machineId, setMachineId] = useState<string>(defaultMachineId || "");
  const [toClientId, setToClientId] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [province, setProvince] = useState("");
  const [cap, setCap] = useState("");
  const [reasonCode, setReasonCode] = useState("richiesta_cliente");
  const [reasonNotes, setReasonNotes] = useState("");
  const [eventDate, setEventDate] = useState(new Date().toISOString().slice(0, 10));
  const [resetCounters, setResetCounters] = useState<boolean | null>(null); // null = auto per modalità
  const [searchMachine, setSearchMachine] = useState("");
  const [searchClient, setSearchClient] = useState("");

  // Per-contract action map: contract_id -> action
  const [contractActions, setContractActions] = useState<Record<string, ContractAction>>({});
  // For 'termina' contracts: optional new contract id created via QuickContractCloneDialog
  const [newContractIds, setNewContractIds] = useState<Record<string, string>>({});
  const [cloneDialogFor, setCloneDialogFor] = useState<string | null>(null);

  const { data: activeContracts = [] } = useMachineActiveContracts(machineId);
  const { data: blockers } = useTransferBlockers(machineId);

  const machine = useMemo(() => machines.find((m: any) => m.id === machineId), [machines, machineId]);
  const fromClient = useMemo(() => clients.find((c: any) => c.id === machine?.client_id), [clients, machine]);
  const toClient = useMemo(() => clients.find((c: any) => c.id === toClientId), [clients, toClientId]);

  const filteredMachines = useMemo(() => {
    const q = searchMachine.toLowerCase().trim();
    const list = q
      ? machines.filter((m: any) =>
          [m.brand, m.model, m.serial_number, (m as any).client?.company_name].filter(Boolean).join(" ").toLowerCase().includes(q),
        )
      : machines;
    return list.slice(0, 100);
  }, [machines, searchMachine]);

  const filteredClients = useMemo(() => {
    const q = searchClient.toLowerCase().trim();
    const list = q ? clients.filter((c: any) => (c.company_name || "").toLowerCase().includes(q)) : clients;
    return list.slice(0, 100);
  }, [clients, searchClient]);

  // Initialize contract actions when active contracts load
  useEffect(() => {
    if (activeContracts.length === 0) return;
    setContractActions((prev) => {
      const next = { ...prev };
      activeContracts.forEach((c) => {
        if (!next[c.contract_id]) next[c.contract_id] = "subentro";
      });
      return next;
    });
  }, [activeContracts]);

  const resetState = () => {
    setStep(1);
    setMachineId(defaultMachineId || "");
    setToClientId(""); setAddress(""); setCity(""); setProvince(""); setCap("");
    setReasonNotes(""); setResetCounters(null);
    setContractActions({}); setNewContractIds({});
  };

  const handleClose = (o: boolean) => {
    if (!o) resetState();
    onOpenChange(o);
  };

  // Determine global mode based on per-contract actions
  const globalMode = useMemo<"subentro" | "termina_e_nuovo" | "solo_macchina" | "stacca_e_conguaglia">(() => {
    const actions = activeContracts.map((c) => contractActions[c.contract_id]).filter(Boolean);
    if (actions.length === 0) return "solo_macchina";
    if (actions.some((a) => a === "termina")) return "termina_e_nuovo";
    if (actions.some((a) => a === "stacca")) return "stacca_e_conguaglia";
    if (actions.some((a) => a === "subentro")) return "subentro";
    return "solo_macchina";
  }, [activeContracts, contractActions]);

  const involvedContractIds = useMemo(() => {
    return activeContracts
      .filter((c) => contractActions[c.contract_id] && contractActions[c.contract_id] !== "lascia")
      .map((c) => c.contract_id);
  }, [activeContracts, contractActions]);

  const canGoStep2 = !!machineId && !!toClientId && toClientId !== machine?.client_id;
  const canSubmit = !!reasonNotes.trim() && !!reasonCode;

  // Effective baseline reset: subentro = explicit (default false), others = explicit or true
  const effectiveResetCounters = useMemo(() => {
    if (resetCounters !== null) return resetCounters;
    return globalMode !== "subentro";
  }, [resetCounters, globalMode]);

  const handleSubmit = async () => {
    if (!canSubmit) return toast.error("Compila motivazione");

    // Pick a single new_contract_id if exactly one terminating contract has one
    const terminating = activeContracts.filter((c) => contractActions[c.contract_id] === "termina");
    const newContractId = terminating.length === 1 ? newContractIds[terminating[0].contract_id] : undefined;

    await transferMachine.mutateAsync({
      machine_id: machineId,
      to_client_id: toClientId,
      to_address: address || undefined,
      to_city: city || undefined,
      to_province: province || undefined,
      to_cap: cap || undefined,
      reason_code: reasonCode,
      reason_notes: reasonNotes,
      event_date: new Date(eventDate).toISOString(),
      reset_counters: effectiveResetCounters,
      mode: globalMode,
      contract_ids: involvedContractIds.length ? involvedContractIds : undefined,
      new_contract_id: newContractId,
    });
    handleClose(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Trasferimento MIF — Step {step} di 3</DialogTitle>
          <DialogDescription>
            {step === 1 && "Seleziona macchina, cliente di destinazione e nuova sede."}
            {step === 2 && "Decidi cosa fare dei contratti attivi sulla macchina."}
            {step === 3 && "Motiva il trasferimento e conferma."}
          </DialogDescription>
        </DialogHeader>

        {/* STEP 1 */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Macchina *</Label>
              <Input
                placeholder="Cerca per brand, modello o serial..."
                value={searchMachine}
                onChange={(e) => setSearchMachine(e.target.value)}
              />
              <Select value={machineId} onValueChange={setMachineId}>
                <SelectTrigger><SelectValue placeholder="Seleziona macchina" /></SelectTrigger>
                <SelectContent>
                  {filteredMachines.map((m: any) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.brand} {m.model} — SN: {m.serial_number}
                      {m.client?.company_name ? ` · ${m.client.company_name}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {machine && (
              <div className="flex items-center gap-3 p-3 rounded-md bg-muted text-sm">
                <span className="font-medium">{fromClient?.company_name || "—"}</span>
                <ArrowRight className="h-4 w-4" />
                <span className="font-medium">{toClient?.company_name || "(seleziona destinatario)"}</span>
              </div>
            )}

            <div className="space-y-2">
              <Label>Cliente Destinazione *</Label>
              <Input
                placeholder="Cerca cliente..."
                value={searchClient}
                onChange={(e) => setSearchClient(e.target.value)}
              />
              <Select value={toClientId} onValueChange={setToClientId}>
                <SelectTrigger><SelectValue placeholder="Seleziona cliente destinazione" /></SelectTrigger>
                <SelectContent>
                  {filteredClients.map((c: any) => (
                    <SelectItem key={c.id} value={c.id}>{c.company_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Indirizzo nuova sede</Label>
                <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Via..." />
              </div>
              <div className="space-y-2">
                <Label>Città</Label>
                <Input value={city} onChange={(e) => setCity(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Provincia</Label>
                <Input value={province} onChange={(e) => setProvince(e.target.value.toUpperCase())} maxLength={2} />
              </div>
              <div className="space-y-2">
                <Label>CAP</Label>
                <Input value={cap} onChange={(e) => setCap(e.target.value)} maxLength={5} />
              </div>
            </div>
          </div>
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <div className="space-y-4">
            {blockers?.warnings && blockers.warnings.length > 0 && (
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  <p className="font-medium mb-1">Avvisi pre-trasferimento</p>
                  <ul className="list-disc ml-5 space-y-1 text-sm">
                    {blockers.warnings.map((w, i) => (
                      <li key={i}>{w.message}</li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            )}

            {activeContracts.length === 0 ? (
              <Alert>
                <CheckCircle2 className="h-4 w-4" />
                <AlertDescription>
                  Nessun contratto attivo collegato. Verrà eseguito solo lo spostamento anagrafica macchina.
                </AlertDescription>
              </Alert>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Per ciascun contratto attivo scegli l'azione da eseguire.
                </p>
                {activeContracts.map((c) => {
                  const action = contractActions[c.contract_id] || "subentro";
                  return (
                    <div key={c.contract_id} className="rounded-md border p-3 space-y-3">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div>
                          <div className="font-medium">{c.contract_number}</div>
                          <div className="text-xs text-muted-foreground">
                            {c.contract_type || "—"} · canone {c.monthly_fee?.toFixed(2) ?? "—"} €
                          </div>
                        </div>
                        <Badge variant="outline">Attivo</Badge>
                      </div>
                      <RadioGroup
                        value={action}
                        onValueChange={(v) =>
                          setContractActions((prev) => ({ ...prev, [c.contract_id]: v as ContractAction }))
                        }
                      >
                        <div className="flex items-start gap-2">
                          <RadioGroupItem value="subentro" id={`sub-${c.contract_id}`} />
                          <Label htmlFor={`sub-${c.contract_id}`} className="font-normal cursor-pointer">
                            <strong>Subentro</strong>: il contratto passa a {toClient?.company_name || "nuovo cliente"} (stesse condizioni)
                          </Label>
                        </div>
                        <div className="flex items-start gap-2">
                          <RadioGroupItem value="termina" id={`term-${c.contract_id}`} />
                          <Label htmlFor={`term-${c.contract_id}`} className="font-normal cursor-pointer">
                            <strong>Risolvi e crea nuovo</strong> contratto su {toClient?.company_name || "nuovo cliente"}
                          </Label>
                        </div>
                        <div className="flex items-start gap-2">
                          <RadioGroupItem value="lascia" id={`stay-${c.contract_id}`} />
                          <Label htmlFor={`stay-${c.contract_id}`} className="font-normal cursor-pointer">
                            <strong>Lascia invariato</strong> (resta su {fromClient?.company_name || "cliente origine"})
                          </Label>
                        </div>
                        <div className="flex items-start gap-2">
                          <RadioGroupItem value="stacca" id={`detach-${c.contract_id}`} />
                          <Label htmlFor={`detach-${c.contract_id}`} className="font-normal cursor-pointer">
                            <strong>Stacca dal contratto</strong>: il contratto resta su {fromClient?.company_name || "cliente origine"}, la MIF esce e le copie del periodo verranno conguagliate nella prossima fatturazione.
                          </Label>
                        </div>
                      </RadioGroup>

                      {action === "termina" && (
                        <div className="ml-6 pt-2 border-t">
                          {newContractIds[c.contract_id] ? (
                            <div className="text-xs text-emerald-600 flex items-center gap-1">
                              <CheckCircle2 className="h-3 w-3" /> Nuovo contratto pronto
                            </div>
                          ) : (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setCloneDialogFor(c.contract_id)}
                              disabled={!toClientId}
                            >
                              Crea contratto successore ora
                            </Button>
                          )}
                          <p className="text-xs text-muted-foreground mt-1">
                            Puoi anche crearlo manualmente dopo il trasferimento.
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* STEP 3 */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Motivazione *</Label>
                <Select value={reasonCode} onValueChange={setReasonCode}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {REASONS.map(r => (
                      <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Data effettiva trasferimento</Label>
                <Input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Note / dettagli motivazione *</Label>
              <Textarea
                value={reasonNotes}
                onChange={(e) => setReasonNotes(e.target.value)}
                rows={3}
                placeholder="Es. Subentro nuovo affittuario, accordo del 12/03..."
              />
            </div>

            <div className="flex items-center justify-between p-3 rounded-md border">
              <div>
                <p className="font-medium text-sm">Resetta baseline contatori</p>
                <p className="text-xs text-muted-foreground">
                  {globalMode === "subentro"
                    ? "Subentro: di default i baseline sono mantenuti per continuità di fatturazione copie."
                    : "Modalità " + globalMode + ": di default i baseline vengono azzerati per il nuovo cliente."}
                </p>
              </div>
              <Switch
                checked={effectiveResetCounters}
                onCheckedChange={(v) => setResetCounters(v)}
              />
            </div>

            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>
                <p className="font-medium mb-2">Riepilogo azioni</p>
                <ul className="list-disc ml-5 text-sm space-y-1">
                  <li>Spostamento macchina <strong>{machine?.brand} {machine?.model}</strong> → <strong>{toClient?.company_name}</strong></li>
                  {globalMode === "subentro" && <li>Subentro su {involvedContractIds.length} contratto/i</li>}
                  {globalMode === "termina_e_nuovo" && <li>Risoluzione di {involvedContractIds.length} contratto/i</li>}
                  {globalMode === "stacca_e_conguaglia" && <li>MIF staccata da {involvedContractIds.length} contratto/i: copie del periodo conguagliate nel prossimo ciclo di fatturazione</li>}
                  {globalMode === "solo_macchina" && <li>Nessuna modifica ai contratti</li>}
                  <li>Snapshot contatori salvato + lettura di chiusura registrata</li>
                  {effectiveResetCounters
                    ? <li>Baseline azzerati al valore corrente (il nuovo cliente parte da 0)</li>
                    : <li>Baseline mantenuti (continuità di fatturazione)</li>}
                </ul>
              </AlertDescription>
            </Alert>
          </div>
        )}

        <DialogFooter className="flex justify-between sm:justify-between gap-2">
          <div>
            {step > 1 && (
              <Button variant="outline" onClick={() => setStep(step - 1)} disabled={transferMachine.isPending}>
                <ChevronLeft className="h-4 w-4 mr-1" /> Indietro
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => handleClose(false)} disabled={transferMachine.isPending}>
              Annulla
            </Button>
            {step < 3 ? (
              <Button
                onClick={() => setStep(step + 1)}
                disabled={(step === 1 && !canGoStep2)}
              >
                Avanti <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            ) : (
              <Button onClick={handleSubmit} disabled={transferMachine.isPending || !canSubmit}>
                {transferMachine.isPending ? "Trasferimento..." : "Conferma trasferimento"}
              </Button>
            )}
          </div>
        </DialogFooter>

        {cloneDialogFor && (
          <QuickContractCloneDialog
            open={!!cloneDialogFor}
            onOpenChange={(o) => !o && setCloneDialogFor(null)}
            sourceContractId={cloneDialogFor}
            toClientId={toClientId}
            machineId={machineId}
            startDate={eventDate}
            onCreated={(newId) => {
              setNewContractIds((prev) => ({ ...prev, [cloneDialogFor!]: newId }));
              setCloneDialogFor(null);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}