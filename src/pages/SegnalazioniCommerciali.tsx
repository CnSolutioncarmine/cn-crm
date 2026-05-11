import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { TrendingUp, Filter, Loader2, ArrowRight, MessageSquare, ExternalLink, Repeat, Cpu } from "lucide-react";
import { useAllSalesLeads, useUpdateSalesLead, useConvertLeadToOpportunity } from "@/hooks/useTicketSalesLeads";
import { usePipelines } from "@/hooks/usePipelines";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { it } from "date-fns/locale";

const LEAD_TYPES = [
  { value: "nuova_macchina", label: "Nuova Macchina" },
  { value: "upgrade_contratto", label: "Upgrade Contratto" },
  { value: "consumabili", label: "Consumabili" },
  { value: "servizio_aggiuntivo", label: "Servizio Aggiuntivo" },
  { value: "altro", label: "Altro" },
];

const URGENCY_OPTIONS = [
  { value: "bassa", label: "Bassa", color: "bg-green-100 text-green-800" },
  { value: "media", label: "Media", color: "bg-yellow-100 text-yellow-800" },
  { value: "alta", label: "Alta", color: "bg-red-100 text-red-800" },
];

const STATUS_OPTIONS = [
  { value: "nuova", label: "Nuova", color: "bg-blue-100 text-blue-800" },
  { value: "presa_in_carico", label: "Presa in carico", color: "bg-purple-100 text-purple-800" },
  { value: "convertita", label: "Convertita", color: "bg-green-100 text-green-800" },
  { value: "scartata", label: "Scartata", color: "bg-gray-100 text-gray-800" },
];

export default function SegnalazioniCommerciali() {
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState("all");
  const [urgencyFilter, setUrgencyFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");

  const { data: leads = [], isLoading } = useAllSalesLeads({
    status: statusFilter,
    urgency: urgencyFilter,
    lead_type: typeFilter,
  });

  const { data: pipelines = [] } = usePipelines();
  const updateLead = useUpdateSalesLead();
  const convertLead = useConvertLeadToOpportunity();

  const [selectedLead, setSelectedLead] = useState<any>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [newNotes, setNewNotes] = useState("");
  const [newStatus, setNewStatus] = useState("");

  // Conversion dialog state
  const [showConvert, setShowConvert] = useState(false);
  const [convertPipelineId, setConvertPipelineId] = useState("");
  const [convertTitle, setConvertTitle] = useState("");
  const [convertValue, setConvertValue] = useState("");
  const [convertDescription, setConvertDescription] = useState("");
  const [convertProbability, setConvertProbability] = useState("50");

  const openDetail = (lead: any) => {
    setSelectedLead(lead);
    setNewNotes(lead.notes || "");
    setNewStatus(lead.status);
    setShowDetail(true);
  };

  const handleUpdateLead = () => {
    if (!selectedLead) return;
    updateLead.mutate(
      { id: selectedLead.id, status: newStatus, notes: newNotes || undefined },
      {
        onSuccess: () => {
          setShowDetail(false);
          setSelectedLead(null);
        },
      }
    );
  };

  const openConvertDialog = () => {
    if (!selectedLead) return;
    setConvertTitle(selectedLead.title);
    setConvertValue(selectedLead.estimated_value?.toString() || "");
    setConvertDescription(selectedLead.description || "");
    setConvertProbability("50");
    // Pre-select default pipeline
    const defaultPipeline = pipelines.find((p: any) => p.is_default);
    setConvertPipelineId(defaultPipeline?.id || pipelines[0]?.id || "");
    setShowConvert(true);
  };

  const handleConvert = () => {
    if (!selectedLead || !convertPipelineId) return;
    convertLead.mutate(
      {
        lead_id: selectedLead.id,
        pipeline_id: convertPipelineId,
        title: convertTitle,
        estimated_value: convertValue ? parseFloat(convertValue) : null,
        client_id: selectedLead.client_id,
        description: convertDescription || null,
        probability: parseInt(convertProbability) || 50,
        company_id: selectedLead.company_id,
      },
      {
        onSuccess: () => {
          setShowConvert(false);
          setShowDetail(false);
          setSelectedLead(null);
        },
      }
    );
  };

  const getStatusBadge = (status: string) => {
    const opt = STATUS_OPTIONS.find((s) => s.value === status);
    return (
      <Badge className={opt?.color || "bg-gray-100 text-gray-800"} variant="secondary">
        {opt?.label || status.replace("_", " ")}
      </Badge>
    );
  };

  const getUrgencyBadge = (urgency: string) => {
    const opt = URGENCY_OPTIONS.find((u) => u.value === urgency);
    return (
      <Badge className={`text-xs ${opt?.color || ""}`} variant="secondary">
        {opt?.label || urgency}
      </Badge>
    );
  };

  const getTypeLabel = (type: string) =>
    LEAD_TYPES.find((t) => t.value === type)?.label || type;

  const countByStatus = (status: string) =>
    leads.filter((l: any) => l.status === status).length;

  const canConvert = selectedLead && ["nuova", "presa_in_carico"].includes(selectedLead.status);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <TrendingUp className="h-6 w-6" />
            Segnalazioni Commerciali
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Opportunità segnalate dai tecnici durante gli interventi
          </p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {STATUS_OPTIONS.map((s) => (
          <Card key={s.value} className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setStatusFilter(s.value)}>
            <CardContent className="p-4 text-center">
              <p className="text-2xl font-bold">{countByStatus(s.value)}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Filter className="h-4 w-4" />
            Filtri
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Stato" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutti gli stati</SelectItem>
                {STATUS_OPTIONS.map((s) => (
                  <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={urgencyFilter} onValueChange={setUrgencyFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Urgenza" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutte le urgenze</SelectItem>
                {URGENCY_OPTIONS.map((u) => (
                  <SelectItem key={u.value} value={u.value}>{u.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Tipo" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tutti i tipi</SelectItem>
                {LEAD_TYPES.map((t) => (
                  <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : leads.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <TrendingUp className="h-10 w-10 mx-auto mb-3 opacity-40" />
              <p>Nessuna segnalazione trovata</p>
            </div>
          ) : (
            <div className="overflow-x-auto"><Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Titolo</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Urgenza</TableHead>
                  <TableHead>Valore</TableHead>
                  <TableHead>Ticket</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Stato</TableHead>
                  <TableHead className="w-10"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leads.map((lead: any) => (
                  <TableRow
                    key={lead.id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => openDetail(lead)}
                  >
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {format(new Date(lead.created_at), "dd/MM/yy", { locale: it })}
                    </TableCell>
                    <TableCell className="font-medium max-w-[200px] truncate">
                      {lead.title}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">{getTypeLabel(lead.lead_type)}</Badge>
                    </TableCell>
                    <TableCell>{getUrgencyBadge(lead.urgency)}</TableCell>
                    <TableCell className="text-sm">
                      {lead.estimated_value
                        ? `€${Number(lead.estimated_value).toLocaleString("it-IT")}`
                        : "—"}
                    </TableCell>
                    <TableCell>
                      {lead.tickets ? (
                        <Button
                          variant="link"
                          size="sm"
                          className="p-0 h-auto text-xs"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/ticket/${lead.tickets.id}`);
                          }}
                        >
                          {lead.tickets.ticket_number}
                          <ExternalLink className="h-3 w-3 ml-1" />
                        </Button>
                      ) : "—"}
                    </TableCell>
                    <TableCell className="text-sm truncate max-w-[150px]">
                      {lead.clients?.company_name || "—"}
                    </TableCell>
                    <TableCell>{getStatusBadge(lead.status)}</TableCell>
                    <TableCell>
                      <ArrowRight className="h-4 w-4 text-muted-foreground" />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table></div>
          )}
        </CardContent>
      </Card>

      {/* Detail Dialog */}
      <Dialog open={showDetail} onOpenChange={setShowDetail}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Dettaglio Segnalazione</DialogTitle>
            <DialogDescription>
              Gestisci la segnalazione commerciale e aggiorna lo stato
            </DialogDescription>
          </DialogHeader>
          {selectedLead && (
            <div className="space-y-4">
              <div>
                <p className="font-medium text-lg">{selectedLead.title}</p>
                {selectedLead.description && (
                  <p className="text-sm text-muted-foreground mt-1">{selectedLead.description}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-muted-foreground">Tipo:</span>{" "}
                  {getTypeLabel(selectedLead.lead_type)}
                </div>
                <div>
                  <span className="text-muted-foreground">Urgenza:</span>{" "}
                  {getUrgencyBadge(selectedLead.urgency)}
                </div>
                <div>
                  <span className="text-muted-foreground">Valore:</span>{" "}
                  {selectedLead.estimated_value
                    ? `€${Number(selectedLead.estimated_value).toLocaleString("it-IT")}`
                    : "N/D"}
                </div>
                <div>
                  <span className="text-muted-foreground">Data:</span>{" "}
                  {format(new Date(selectedLead.created_at), "dd/MM/yyyy HH:mm", { locale: it })}
                </div>
              </div>

              {/* Machine info */}
              {selectedLead.machines && (
                <div className="flex items-center gap-2 text-sm bg-muted/50 rounded-md p-2">
                  <Cpu className="h-4 w-4 text-muted-foreground shrink-0" />
                  <div>
                    <span className="text-muted-foreground">Macchina:</span>{" "}
                    <span className="font-medium">{selectedLead.machines.model}</span>
                    {selectedLead.machines.serial_number && (
                      <span className="text-muted-foreground ml-1">(S/N: {selectedLead.machines.serial_number})</span>
                    )}
                  </div>
                </div>
              )}

              {selectedLead.tickets && (
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-muted-foreground">Ticket:</span>
                  <Button
                    variant="link"
                    size="sm"
                    className="p-0 h-auto"
                    onClick={() => {
                      setShowDetail(false);
                      navigate(`/ticket/${selectedLead.tickets.id}`);
                    }}
                  >
                    {selectedLead.tickets.ticket_number} - {selectedLead.tickets.subject}
                    <ExternalLink className="h-3 w-3 ml-1" />
                  </Button>
                </div>
              )}

              {selectedLead.clients && (
                <div className="text-sm">
                  <span className="text-muted-foreground">Cliente:</span>{" "}
                  <Button
                    variant="link"
                    size="sm"
                    className="p-0 h-auto"
                    onClick={() => {
                      setShowDetail(false);
                      navigate(`/clienti/${selectedLead.clients.id}`);
                    }}
                  >
                    {selectedLead.clients.company_name}
                    <ExternalLink className="h-3 w-3 ml-1" />
                  </Button>
                </div>
              )}

              <div className="space-y-2">
                <Label>Stato</Label>
                <Select value={newStatus} onValueChange={setNewStatus}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map((s) => (
                      <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="flex items-center gap-1">
                  <MessageSquare className="h-3 w-3" />
                  Note commerciali
                </Label>
                <Textarea
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Aggiungi note..."
                  className="min-h-[80px]"
                />
              </div>
            </div>
          )}
          <DialogFooter className="flex-col sm:flex-row gap-2">
            {canConvert && (
              <Button variant="default" className="sm:mr-auto" onClick={openConvertDialog}>
                <Repeat className="h-4 w-4 mr-2" />
                Converti in Opportunità
              </Button>
            )}
            <Button variant="outline" onClick={() => setShowDetail(false)}>
              Annulla
            </Button>
            <Button onClick={handleUpdateLead} disabled={updateLead.isPending}>
              {updateLead.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Salva Modifiche
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Conversion Dialog */}
      <Dialog open={showConvert} onOpenChange={setShowConvert}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Converti in Opportunità</DialogTitle>
            <DialogDescription>
              Crea un'opportunità nella pipeline commerciale da questa segnalazione
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Pipeline *</Label>
              <Select value={convertPipelineId} onValueChange={setConvertPipelineId}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleziona pipeline" />
                </SelectTrigger>
                <SelectContent>
                  {pipelines.map((p: any) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} {p.is_default ? "(Default)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Titolo *</Label>
              <Input value={convertTitle} onChange={(e) => setConvertTitle(e.target.value)} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Valore stimato (€)</Label>
                <Input
                  type="number"
                  value={convertValue}
                  onChange={(e) => setConvertValue(e.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="space-y-2">
                <Label>Probabilità (%)</Label>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  value={convertProbability}
                  onChange={(e) => setConvertProbability(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Descrizione</Label>
              <Textarea
                value={convertDescription}
                onChange={(e) => setConvertDescription(e.target.value)}
                className="min-h-[60px]"
              />
            </div>

            {selectedLead?.clients && (
              <div className="text-sm text-muted-foreground">
                Cliente: <span className="font-medium text-foreground">{selectedLead.clients.company_name}</span>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowConvert(false)}>Annulla</Button>
            <Button
              onClick={handleConvert}
              disabled={convertLead.isPending || !convertPipelineId || !convertTitle}
            >
              {convertLead.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Crea Opportunità
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
