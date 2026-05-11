import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TrendingUp, Plus, X, Loader2, Trash2 } from "lucide-react";
import { useTicketSalesLeads, useCreateSalesLead, useDeleteSalesLead } from "@/hooks/useTicketSalesLeads";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";

interface TecnicoSalesLeadProps {
  ticketId: string;
  clientId?: string | null;
  companyId: string;
  machineId?: string | null;
}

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

const STATUS_BADGES: Record<string, string> = {
  nuova: "bg-blue-100 text-blue-800",
  presa_in_carico: "bg-purple-100 text-purple-800",
  convertita: "bg-green-100 text-green-800",
  scartata: "bg-gray-100 text-gray-800",
};

export function TecnicoSalesLead({ ticketId, clientId, companyId, machineId }: TecnicoSalesLeadProps) {
  const { data: leads = [], isLoading } = useTicketSalesLeads(ticketId);
  const createLead = useCreateSalesLead();
  const deleteLead = useDeleteSalesLead();
  const [showForm, setShowForm] = useState(false);

  const { data: currentUserId } = useQuery({
    queryKey: ["current-user-id"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      return user?.id || null;
    },
    staleTime: Infinity,
  });

  const [leadType, setLeadType] = useState("altro");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [estimatedValue, setEstimatedValue] = useState("");
  const [urgency, setUrgency] = useState("media");

  const resetForm = () => {
    setLeadType("altro");
    setTitle("");
    setDescription("");
    setEstimatedValue("");
    setUrgency("media");
    setShowForm(false);
  };

  const handleSubmit = () => {
    if (!title.trim()) return;

    createLead.mutate(
      {
        ticket_id: ticketId,
        client_id: clientId,
        company_id: companyId,
        machine_id: machineId,
        lead_type: leadType,
        title: title.trim(),
        description: description.trim() || undefined,
        estimated_value: estimatedValue ? parseFloat(estimatedValue) : null,
        urgency,
      },
      { onSuccess: resetForm }
    );
  };

  const canDelete = (lead: typeof leads[0]) =>
    lead.status === "nuova" && lead.created_by === currentUserId;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            Segnalazioni Commerciali
            {leads.length > 0 && (
              <Badge variant="secondary" className="ml-1">{leads.length}</Badge>
            )}
          </CardTitle>
          {!showForm && (
            <Button size="sm" variant="outline" onClick={() => setShowForm(true)}>
              <Plus className="h-4 w-4 mr-1" />
              Segnala
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Form */}
        {showForm && (
          <div className="border rounded-lg p-3 space-y-3 bg-muted/30">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">Nuova Segnalazione</p>
              <Button size="icon" variant="ghost" className="h-6 w-6" onClick={resetForm}>
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="space-y-2">
              <Label className="text-xs">Tipo</Label>
              <Select value={leadType} onValueChange={setLeadType}>
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LEAD_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-xs">Titolo *</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Es: Cliente interessato a nuova stampante"
                className="h-9"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs">Descrizione</Label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Dettagli sull'opportunità..."
                className="min-h-[60px]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label className="text-xs">Valore stimato (€)</Label>
                <Input
                  type="number"
                  value={estimatedValue}
                  onChange={(e) => setEstimatedValue(e.target.value)}
                  placeholder="0.00"
                  className="h-9"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Urgenza</Label>
                <Select value={urgency} onValueChange={setUrgency}>
                  <SelectTrigger className="h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {URGENCY_OPTIONS.map((u) => (
                      <SelectItem key={u.value} value={u.value}>{u.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Button
              className="w-full"
              size="sm"
              onClick={handleSubmit}
              disabled={!title.trim() || createLead.isPending}
            >
              {createLead.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Salva Segnalazione
            </Button>
          </div>
        )}

        {/* List */}
        {isLoading ? (
          <div className="flex justify-center py-4">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : leads.length === 0 && !showForm ? (
          <p className="text-sm text-muted-foreground text-center py-2">
            Nessuna segnalazione commerciale per questo ticket.
          </p>
        ) : (
          leads.map((lead) => {
            const typeLabel = LEAD_TYPES.find((t) => t.value === lead.lead_type)?.label || lead.lead_type;
            const urgencyInfo = URGENCY_OPTIONS.find((u) => u.value === lead.urgency);
            return (
              <div key={lead.id} className="border rounded-lg p-3 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium">{lead.title}</p>
                  <div className="flex items-center gap-1">
                    {canDelete(lead) && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6 text-destructive hover:text-destructive"
                        onClick={() => deleteLead.mutate({ id: lead.id, ticketId })}
                        disabled={deleteLead.isPending}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    )}
                    <Badge className={STATUS_BADGES[lead.status] || "bg-gray-100 text-gray-800"} variant="secondary">
                      {lead.status.replace("_", " ")}
                    </Badge>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="outline" className="text-xs">{typeLabel}</Badge>
                  {urgencyInfo && (
                    <Badge className={`text-xs ${urgencyInfo.color}`} variant="secondary">
                      {urgencyInfo.label}
                    </Badge>
                  )}
                  {lead.estimated_value && (
                    <span className="text-xs text-muted-foreground">€{Number(lead.estimated_value).toLocaleString("it-IT")}</span>
                  )}
                </div>
                {lead.description && (
                  <p className="text-xs text-muted-foreground line-clamp-2">{lead.description}</p>
                )}
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
