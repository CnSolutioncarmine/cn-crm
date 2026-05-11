import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { CheckCircle, XCircle, MinusCircle, ClipboardList, AlertTriangle, FileX } from "lucide-react";
import { useFirewallChecklist, CHECKLIST_ATTIVAZIONE_ITEMS, CHECKLIST_VERIFICA_ANNUALE, CHECKLIST_CHIUSURA } from "@/hooks/useFirewallChecklist";
import { useContractTermination } from "@/hooks/useContractTermination";

interface FirewallChecklistTabProps {
  contractId: string;
}

const resultIcon = (result: string) => {
  if (result === "conforme") return <CheckCircle className="h-4 w-4 text-emerald-500" />;
  if (result === "non_conforme") return <XCircle className="h-4 w-4 text-destructive" />;
  return <MinusCircle className="h-4 w-4 text-muted-foreground" />;
};

const resultLabel: Record<string, string> = {
  conforme: "Conforme",
  non_conforme: "Non conforme",
  na: "N/A",
};

export function FirewallChecklistTab({ contractId }: FirewallChecklistTabProps) {
  const { items, isLoading, initChecklist, updateItem } = useFirewallChecklist(contractId);
  const { termination, saveTermination, isSaving } = useContractTermination(contractId);

  const attivazione = items.filter(i => i.checklist_type === "attivazione");
  const verificaAnnuale = items.filter(i => i.checklist_type === "verifica_annuale");
  const chiusura = items.filter(i => i.checklist_type === "chiusura");

  const [terminationForm, setTerminationForm] = useState({
    termination_reason: "",
    termination_date: "",
    notes: "",
    signed_by_cn: "",
    signed_by_client: "",
  });

  useEffect(() => {
    if (termination) {
      setTerminationForm({
        termination_reason: termination.termination_reason || "",
        termination_date: termination.termination_date || "",
        notes: termination.notes || "",
        signed_by_cn: termination.signed_by_cn || "",
        signed_by_client: termination.signed_by_client || "",
      });
    }
  }, [termination]);

  const renderChecklist = (checklistItems: typeof items, type: string, templateItems: string[]) => {
    if (checklistItems.length === 0) {
      return (
        <div className="text-center py-8 space-y-3">
          <ClipboardList className="h-10 w-10 mx-auto text-muted-foreground" />
          <p className="text-muted-foreground">Checklist non ancora inizializzata</p>
          <Button onClick={() => initChecklist(type)} size="sm">
            Inizializza Checklist ({templateItems.length} voci)
          </Button>
        </div>
      );
    }

    const conformi = checklistItems.filter(i => i.result === "conforme").length;
    const nonConformi = checklistItems.filter(i => i.result === "non_conforme").length;

    return (
      <div className="space-y-4">
        <div className="flex gap-3 text-sm">
          <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
            {conformi} conformi
          </Badge>
          <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/20">
            {nonConformi} non conformi
          </Badge>
          <Badge variant="outline">
            {checklistItems.length - conformi - nonConformi} N/A
          </Badge>
        </div>
        <div className="space-y-2">
          {checklistItems.map(item => (
            <div key={item.id} className="flex items-start gap-3 p-3 border rounded-lg hover:bg-muted/30 transition-colors">
              {resultIcon(item.result)}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">{item.item_label}</p>
                {item.notes && <p className="text-xs text-muted-foreground mt-1">{item.notes}</p>}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Select
                  value={item.result}
                  onValueChange={(val) => updateItem({
                    id: item.id,
                    result: val,
                    verified_at: val !== "na" ? new Date().toISOString() : null,
                  })}
                >
                  <SelectTrigger className="w-[140px] h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="na">N/A</SelectItem>
                    <SelectItem value="conforme">Conforme</SelectItem>
                    <SelectItem value="non_conforme">Non conforme</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  placeholder="Note..."
                  className="w-[180px] h-8 text-xs"
                  defaultValue={item.notes || ""}
                  onBlur={(e) => {
                    if (e.target.value !== (item.notes || "")) {
                      updateItem({ id: item.id, notes: e.target.value });
                    }
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  if (isLoading) return <div className="p-8 text-center text-muted-foreground">Caricamento...</div>;

  return (
    <Tabs defaultValue="attivazione">
      <TabsList className="mb-4">
        <TabsTrigger value="attivazione" className="gap-1">
          <CheckCircle className="h-3.5 w-3.5" />
          Attivazione
        </TabsTrigger>
        <TabsTrigger value="verifica" className="gap-1">
          <ClipboardList className="h-3.5 w-3.5" />
          Verifica Annuale
        </TabsTrigger>
        <TabsTrigger value="cessazione" className="gap-1">
          <FileX className="h-3.5 w-3.5" />
          Cessazione
        </TabsTrigger>
      </TabsList>

      <TabsContent value="attivazione">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CheckCircle className="h-5 w-5 text-emerald-500" />
              Checklist Attivazione Servizio
            </CardTitle>
          </CardHeader>
          <CardContent>
            {renderChecklist(attivazione, "attivazione", CHECKLIST_ATTIVAZIONE_ITEMS)}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="verifica">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardList className="h-5 w-5 text-primary" />
              Checklist Verifica Annuale
            </CardTitle>
          </CardHeader>
          <CardContent>
            {renderChecklist(verificaAnnuale, "verifica_annuale", CHECKLIST_VERIFICA_ANNUALE)}
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="cessazione">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <AlertTriangle className="h-5 w-5 text-amber-500" />
                Checklist Chiusura Servizio
              </CardTitle>
            </CardHeader>
            <CardContent>
              {renderChecklist(chiusura, "chiusura", CHECKLIST_CHIUSURA)}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <FileX className="h-5 w-5 text-destructive" />
                Verbale Cessazione Servizio
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Motivo Cessazione</Label>
                  <Textarea
                    value={terminationForm.termination_reason}
                    onChange={e => setTerminationForm(f => ({ ...f, termination_reason: e.target.value }))}
                    placeholder="Scadenza naturale, disdetta cliente, ecc."
                    rows={3}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Data Cessazione</Label>
                  <Input
                    type="date"
                    value={terminationForm.termination_date}
                    onChange={e => setTerminationForm(f => ({ ...f, termination_date: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Firma CN Solution</Label>
                  <Input
                    value={terminationForm.signed_by_cn}
                    onChange={e => setTerminationForm(f => ({ ...f, signed_by_cn: e.target.value }))}
                    placeholder="Nome e cognome"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Firma Cliente</Label>
                  <Input
                    value={terminationForm.signed_by_client}
                    onChange={e => setTerminationForm(f => ({ ...f, signed_by_client: e.target.value }))}
                    placeholder="Nome e cognome"
                  />
                </div>
                <div className="col-span-full space-y-2">
                  <Label>Note</Label>
                  <Textarea
                    value={terminationForm.notes}
                    onChange={e => setTerminationForm(f => ({ ...f, notes: e.target.value }))}
                    placeholder="Eventuali note aggiuntive..."
                    rows={3}
                  />
                </div>
              </div>
              <Separator className="my-4" />
              <Button
                onClick={() => saveTermination(terminationForm)}
                disabled={isSaving}
              >
                {isSaving ? "Salvataggio..." : "Salva Cessazione"}
              </Button>
            </CardContent>
          </Card>
        </div>
      </TabsContent>
    </Tabs>
  );
}
