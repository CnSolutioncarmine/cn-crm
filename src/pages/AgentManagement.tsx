import { useState, useEffect, useMemo, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  Monitor, Wifi, WifiOff, Settings, Download, RefreshCw, Trash2, Printer,
  Bell, History, Package, AlertTriangle, CheckCircle2, XCircle, BarChart3,
  Activity, Key, Copy, Loader2, Eye, ArrowLeft, Plus, Mail, Truck, Box, Clock,
  ExternalLink, Globe, MoreVertical, LayoutGrid, LineChart as LineChartIcon,
  Sparkles, Users, Beaker, ShieldCheck, ChevronRight, Ticket as TicketIcon, Palette, Zap,
  BellOff, RotateCcw, Rocket,
} from "lucide-react";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent,
  DropdownMenuItem, DropdownMenuSeparator, DropdownMenuLabel
} from "@/components/ui/dropdown-menu";
import { formatDistanceToNow, format } from "date-fns";
import { it } from "date-fns/locale";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, AreaChart, Area } from "recharts";
import PredictionCards from "@/components/agent/PredictionCards";
import AnalyticsTab from "@/components/agent/AnalyticsTab";
import TCOCalculator from "@/components/agent/TCOCalculator";
import AlertSettingsTab from "@/components/agent/AlertSettingsTab";
import WolButton from "@/components/agent/WolButton";
import TopAccessDialog from "@/components/agent/TopAccessDialog";
import ExtendedTelemetryCards from "@/components/agent/ExtendedTelemetryCards";
import { CNAgentTechnicalDetails } from "@/components/agent/CNAgentTechnicalDetails";
import { ClientEmailCommunicationsPanel } from "@/components/agent/ClientEmailCommunicationsPanel";
import SupplyInstallationsCard from "@/components/agent/SupplyInstallationsCard";
import { FleetCoverageOverview } from "@/components/agent/FleetCoverageOverview";

import AgentStatsDashboard from "@/components/agent/AgentStatsDashboard";
import MQTTConfigPanel from "@/components/agent/MQTTConfigPanel";
import { DeviceCounterReadingsTable } from "@/components/agent/DeviceCounterReadingsTable";
import { AgentHealthBadge } from "@/components/agent/AgentHealthBadge";
import { AgentStatusBadge } from "@/components/cn-agent/AgentStatusBadge";
import { AgentHealthPanel } from "@/components/cn-agent/AgentHealthPanel";
import { getAgentLiveStatus, formatGap } from "@/lib/agentHealth";
import { AgentDeviceChangesTimeline } from "@/components/agent/AgentDeviceChangesTimeline";
import { GhostPrintersPanel } from "@/components/agent/GhostPrintersPanel";
import { ProxyAuditLogPanel } from "@/components/agent/ProxyAuditLogPanel";
import { AgentUpdateScheduleConfig } from "@/components/agent/AgentUpdateScheduleConfig";
import { AgentAdvancedControlsSection } from "@/components/agent/AgentAdvancedControlsSection";
import { TonerCoveragePanel } from "@/components/shared/TonerCoveragePanel";
import { DeviceHealthGauge } from "@/components/agent/DeviceHealthGauge";
import { AIDeviceSuggestions } from "@/components/agent/AIDeviceSuggestions";
import { CostPerPageCard } from "@/components/agent/CostPerPageCard";
import { UnifiedEventTimeline } from "@/components/agent/UnifiedEventTimeline";
import { AnomalyBadge } from "@/components/agent/AnomalyBadge";
import { InstallationBehaviorBadge } from "@/components/agent/InstallationBehaviorBadge";
import { TwinDeviceComparison } from "@/components/agent/TwinDeviceComparison";
import { DeviceLocationMap } from "@/components/agent/DeviceLocationMap";
import { InterventionImpactSnapshot } from "@/components/agent/InterventionImpactSnapshot";
import { SustainabilityCard } from "@/components/agent/SustainabilityCard";
import { DeviceStickyNote } from "@/components/agent/DeviceStickyNote";
import { ChartBookmarksManager, useChartBookmarks } from "@/components/agent/ChartBookmarks";
import { AskSaraButton } from "@/components/agent/AskSaraButton";
import { DeviceQRLabelDialog } from "@/components/agent/DeviceQRLabelDialog";
import { DeviceAuditTrail } from "@/components/agent/DeviceAuditTrail";
import { FirmwareTrackingCard } from "@/components/agent/FirmwareTrackingCard";
import { PrivacyModeToggle, usePrivacySettings, maskValue } from "@/components/agent/PrivacyModeToggle";
import { DeviceJobLog } from "@/components/agent/DeviceJobLog";
import { CustomerPortalPreview } from "@/components/agent/CustomerPortalPreview";
import { DeviceCustomerFeedback } from "@/components/agent/DeviceCustomerFeedback";
import { DeviceCommunicationsLog } from "@/components/agent/DeviceCommunicationsLog";
import { TonerWasteCard } from "@/components/agent/TonerWasteCard";
import { DeviceVoiceNotes } from "@/components/agent/DeviceVoiceNotes";
import { DigitalTwin3D } from "@/components/agent/DigitalTwin3D";
import { OverviewHeroBanner } from "@/components/agent/OverviewHeroBanner";
import { TicketFormDialog } from "@/components/ticket/TicketFormDialog";
import { PanelMessageHistory } from "@/components/agent/PanelMessageHistory";
import { OverviewKPIGrid } from "@/components/agent/OverviewKPIGrid";
import { TonerGaugeStrip } from "@/components/agent/TonerGaugeStrip";
import { logDeviceAction } from "@/lib/deviceAudit";
import { exportDeviceToExcel } from "@/lib/deviceExportExcel";
import { detectAnomalies } from "@/lib/anomalyDetection";
import { ReferenceLine, ReferenceDot } from "recharts";
import { QrCode, FileSpreadsheet } from "lucide-react";
import { useDeliveryAlertMatch } from "@/hooks/useDeliveryAlertMatch";
import { DeliveriesFilterBar, DEFAULT_FILTERS, type DeliveriesFilters } from "@/components/agent/DeliveriesFilterBar";
import { PendingDeliveriesCard } from "@/components/agent/PendingDeliveriesCard";
import { exportToExcel } from "@/utils/exportUtils";
import { useAnomalyReasons } from "@/hooks/useAnomalyReasons";
import { AlertMatchBadge } from "@/components/agent/AlertMatchBadge";
import { DeliveryAnomaliesPanel } from "@/components/agent/DeliveryAnomaliesPanel";
import { AlertsToManagePanel } from "@/components/agent/AlertsToManagePanel";
import { useEmployees } from "@/hooks/useEmployees";
import { Switch } from "@/components/ui/switch";
import { useNavigate } from "react-router-dom";

// ——— Toner bar helper ———
function TonerBar({ level, color, label }: { level: number | null; color: string; label?: string }) {
  if (level == null) return <span className="text-xs text-muted-foreground">—</span>;
  const barColor = level <= 5 ? "bg-destructive" : level <= 15 ? "bg-warning" : color;
  return (
    <div className="flex items-center gap-1.5 min-w-[80px]">
      {label && <span className="text-xs text-muted-foreground w-6">{label}</span>}
      <div className="flex-1 h-2.5 rounded-full bg-muted overflow-hidden">
        <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${Math.max(level, 2)}%` }} />
      </div>
      <span className="text-xs font-mono w-8 text-right">{level}%</span>
    </div>
  );
}

// ——— Delivery Dialog (used from alerts and standalone) ———
function DeliveryDialog({
  open,
  onOpenChange,
  prefill,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  prefill?: { serial_number?: string; device_model?: string; device_brand?: string; mps_device_id?: string; supply_type?: string; supply_name?: string; client_name?: string; alert_id?: string; alert_title?: string; alert_color?: string; alert_severity?: string };
}) {
  const queryClient = useQueryClient();
  const { currentCompany } = useCompanyContext();
  const { data: employees = [] } = useEmployees();
  const technicians = useMemo(
    () => employees.filter((e: any) => (e.is_technician === true || e.company_role === "tecnico") && e.status === "attivo"),
    [employees]
  );
  const { reasons: anomalyReasons, createReason: createAnomalyReason } = useAnomalyReasons(undefined);
  const [form, setForm] = useState({
    delivery_type: "anticipo" as string,
    supply_type: prefill?.supply_type || "toner",
    supply_name: prefill?.supply_name || "",
    serial_number: prefill?.serial_number || "",
    device_model: prefill?.device_model || "",
    device_brand: prefill?.device_brand || "",
    client_name: prefill?.client_name || "",
    quantity: 1,
    notes: "",
    scheduled_date: "",
    delivered_date: "",
    ddt_number: "",
    ddt_date: "",
    consumable_spec_id: "" as string,
    anomaly_reason_code: "" as string,
    anomaly_reason_text: "" as string,
    linked_alert_id: prefill?.alert_id || ("" as string),
    color: prefill?.alert_color || ("" as string),
    auto_create_ticket: !!prefill?.alert_id, // ON di default se da alert
    assigned_to: (typeof window !== "undefined" ? localStorage.getItem("delivery_last_assigned_to") || "" : "") as string,
    notify_email: "" as string,
    send_notification: true,
  });
  const [newReasonOpen, setNewReasonOpen] = useState(false);
  const [newReasonLabel, setNewReasonLabel] = useState("");

  useEffect(() => {
    if (open && prefill) {
      setForm(f => ({
        ...f,
        supply_type: prefill.supply_type || f.supply_type,
        supply_name: prefill.supply_name || f.supply_name,
        serial_number: prefill.serial_number || f.serial_number,
        device_model: prefill.device_model || f.device_model,
        device_brand: prefill.device_brand || f.device_brand,
        client_name: prefill.client_name || f.client_name,
        linked_alert_id: prefill.alert_id || "",
        color: prefill.alert_color || f.color,
        delivery_type: prefill.alert_id ? "anticipo" : f.delivery_type,
        // reset anomaly se da alert
        anomaly_reason_code: prefill.alert_id ? "" : f.anomaly_reason_code,
        anomaly_reason_text: prefill.alert_id ? "" : f.anomaly_reason_text,
        auto_create_ticket: !!prefill.alert_id, // ON automaticamente per alert
      }));
    }
    if (!open) {
      // reset alla chiusura
      setForm(f => ({ ...f, anomaly_reason_code: "", anomaly_reason_text: "", linked_alert_id: "" }));
      setNewReasonOpen(false);
      setNewReasonLabel("");
    }
  }, [open, prefill]);

  // Risoluzione automatica cliente+macchina dal MIF (mps_device_id → machine.client_id → clients)
  const { data: resolvedDevice } = useQuery({
    queryKey: ["delivery-device-resolve", prefill?.mps_device_id, prefill?.serial_number],
    queryFn: async () => {
      const clientSelect = "id, company_name, email, city, province, installation_address";
      // 1. Via mps_device_id → machine
      if (prefill?.mps_device_id) {
        const { data: dev } = await supabase
          .from("mps_device_cache")
          .select("machine_id, office_description")
          .eq("mps_device_id", prefill.mps_device_id)
          .maybeSingle();
        if (dev?.machine_id) {
          const { data: m } = await supabase
            .from("machines")
            .select(`id, client_id, installation_address, installation_city, installation_province, clients:client_id(${clientSelect})`)
            .eq("id", dev.machine_id)
            .maybeSingle();
          if (m) {
            const c: any = (m as any).clients || {};
            return {
              client_id: (m as any).client_id as string | null,
              machine_id: (m as any).id as string,
              client_name: (c.company_name as string | null) ?? null,
              client_email: (c.email as string | null) ?? null,
              city: (m as any).installation_city ?? c.city ?? null,
              province: (m as any).installation_province ?? c.province ?? null,
              indirizzo: (m as any).installation_address ?? c.installation_address ?? null,
              ubicazione: (dev as any).office_description ?? null,
            };
          }
        }
      }
      // 2. Fallback via serial_number → machines
      if (prefill?.serial_number) {
        const { data: m } = await supabase
          .from("machines")
          .select(`id, client_id, installation_address, installation_city, installation_province, clients:client_id(${clientSelect})`)
          .eq("serial_number", prefill.serial_number)
          .maybeSingle();
        if (m) {
          const c: any = (m as any).clients || {};
          return {
            client_id: (m as any).client_id as string | null,
            machine_id: (m as any).id as string,
            client_name: (c.company_name as string | null) ?? null,
            client_email: (c.email as string | null) ?? null,
            city: (m as any).installation_city ?? c.city ?? null,
            province: (m as any).installation_province ?? c.province ?? null,
            indirizzo: (m as any).installation_address ?? c.installation_address ?? null,
            ubicazione: (m as any).installation_address ?? null,
          };
        }
      }
      return null;
    },
    enabled: open && (!!prefill?.mps_device_id || !!prefill?.serial_number),
    staleTime: 60_000,
  });

  const resolvedClientName = resolvedDevice?.client_name ?? null;
  const resolvedClientId = resolvedDevice?.client_id ?? null;
  const resolvedMachineId = resolvedDevice?.machine_id ?? null;

  // Auto-popola client_name quando risolto, senza sovrascrivere modifiche manuali esplicite
  const clientAutoResolved = !!resolvedClientName;
  useEffect(() => {
    if (resolvedClientName) {
      setForm(f => ({ ...f, client_name: resolvedClientName }));
    }
    const email = (resolvedDevice as any)?.client_email as string | null | undefined;
    if (email) {
      setForm(f => (f.notify_email ? f : { ...f, notify_email: email }));
    }
  }, [resolvedClientName, resolvedDevice]);

  // Mappa consumable_type (catalogo) → supply_type (consegne)
  const mapConsumableToSupplyType = (ct: string | null | undefined): string => {
    const map: Record<string, string> = {
      toner: "toner",
      drum: "drum",
      tamburo: "drum",
      waste_toner: "waste_toner",
      vaschetta: "waste_toner",
      fuser: "fuser",
      fusore: "fuser",
      belt: "transfer_belt",
      transfer_belt: "transfer_belt",
      maintenance_kit: "maintenance_kit",
      kit_manutenzione: "maintenance_kit",
      rullo: "maintenance_kit",
    };
    return map[(ct || "").toLowerCase()] || "altro";
  };

  // Query consumabili compatibili col modello
  const { data: compatibleConsumables = [], isLoading: loadingConsumables } = useQuery({
    queryKey: ["compatible-consumables", form.device_brand, form.device_model],
    queryFn: async () => {
      if (!form.device_model) return [];
      let q = supabase
        .from("consumable_specifications")
        .select("id, part_number, description, color, consumable_type, yield_pages, brand, compatible_models")
        .eq("is_active", true);
      if (form.device_brand) q = q.ilike("brand", form.device_brand);
      const { data, error } = await q;
      if (error) throw error;
      const target = form.device_model.trim().toLowerCase();
      return (data || []).filter(c => {
        const models = (c.compatible_models || []) as string[];
        return models.some(m => {
          const ml = (m || "").toLowerCase();
          return ml === target || ml.includes(target) || target.includes(ml);
        });
      });
    },
    enabled: open && !!form.device_model,
    staleTime: 60_000,
  });

  // Auto-selezione consumabile quando si apre da alert: matcha supply_type (+ color se presente)
  useEffect(() => {
    if (!open || !prefill?.alert_id) return;
    if (form.consumable_spec_id) return; // già scelto
    if (!compatibleConsumables.length) return;
    const targetType = (prefill.supply_type || form.supply_type || "").toLowerCase();
    const targetColor = (prefill.alert_color || "").toLowerCase();
    const reverseMap: Record<string, string[]> = {
      toner: ["toner", "ink_cartridge", "cartuccia"],
      ink_cartridge: ["ink_cartridge", "cartuccia", "toner"],
      drum: ["drum", "tamburo"],
      waste_toner: ["waste_toner", "vaschetta", "maintenance_kit", "maintenance_box", "kit_manutenzione"],
      fuser: ["fuser", "fusore"],
      transfer_belt: ["belt", "transfer_belt"],
      maintenance_kit: ["maintenance_kit", "maintenance_box", "kit_manutenzione", "rullo", "waste_toner"],
    };
    const allowedTypes = reverseMap[targetType] || [targetType];
    const candidates = (compatibleConsumables as any[]).filter(c =>
      allowedTypes.includes((c.consumable_type || "").toLowerCase())
    );
    let chosen = candidates[0];
    if (targetColor && targetColor !== "none" && candidates.length > 1) {
      const colorMatch = candidates.find(c => {
        const cc = (c.color || "").toLowerCase();
        return cc === targetColor || cc.startsWith(targetColor) || targetColor.startsWith(cc);
      });
      if (colorMatch) chosen = colorMatch;
    }
    if (chosen) {
      setForm(f => ({
        ...f,
        consumable_spec_id: chosen.id,
        supply_type: mapConsumableToSupplyType(chosen.consumable_type),
        supply_name: `${chosen.part_number}${chosen.description ? " — " + chosen.description : ""}`,
      }));
    }
  }, [open, prefill?.alert_id, prefill?.supply_type, prefill?.alert_color, compatibleConsumables, form.consumable_spec_id]);

  const handleSelectConsumable = (id: string) => {
    if (id === "__custom__") {
      setForm(f => ({ ...f, consumable_spec_id: "" }));
      return;
    }
    const c = compatibleConsumables.find((x: any) => x.id === id);
    if (!c) return;
    setForm(f => ({
      ...f,
      consumable_spec_id: id,
      supply_type: mapConsumableToSupplyType((c as any).consumable_type),
      supply_name: `${(c as any).part_number}${(c as any).description ? " — " + (c as any).description : ""}`,
    }));
  };

  // Detection alert compatibili (solo quando NON arrivo da un alert e ho device + materiale)
  const { matchingAlert } = useDeliveryAlertMatch({
    mps_device_id: prefill?.mps_device_id,
    serial_number: form.serial_number,
    supply_type: form.supply_type,
    color: form.color,
    enabled: open && !form.linked_alert_id,
  });

  const fromAlert = !!form.linked_alert_id;
  // Anomalia = nessun alert collegato e nessun match trovato
  const isAnomaly = !fromAlert && !matchingAlert;
  // Submit valido se: viene da alert OPPURE non è anomalia OPPURE è anomalia con motivazione completa
  const anomalyValid = !isAnomaly || (
    !!form.anomaly_reason_code &&
    (form.anomaly_reason_code !== "other" || !!form.anomaly_reason_text.trim())
  );

  const linkSuggestedAlert = () => {
    if (!matchingAlert) return;
    setForm(f => ({
      ...f,
      linked_alert_id: matchingAlert.id,
      delivery_type: "anticipo",
      anomaly_reason_code: "",
      anomaly_reason_text: "",
    }));
  };

  const handleSaveNewReason = async () => {
    const label = newReasonLabel.trim();
    if (!label) return;
    const code = label.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 40) || `custom_${Date.now()}`;
    try {
      const created = await createAnomalyReason.mutateAsync({ code, label });
      setForm(f => ({ ...f, anomaly_reason_code: (created as any).code }));
      setNewReasonLabel("");
      setNewReasonOpen(false);
      toast.success("Motivazione salvata");
    } catch (e: any) {
      toast.error(e.message || "Errore salvataggio motivazione");
    }
  };

  // Computed: anteprima ticket (calcolata sempre, usata se auto_create_ticket attivo)
  const ticketCanBeCreated = !!resolvedClientId && !!currentCompany?.id;
  const ticketPriority = prefill?.alert_severity === "critical" ? "alta" : "normale";
  const ticketSubject = useMemo(() => {
    const supply = form.supply_name || form.supply_type;
    const dev = `${form.device_brand || ""} ${form.device_model || ""}`.trim() || "dispositivo";
    const sn = form.serial_number ? ` (S/N ${form.serial_number})` : "";
    return `Consegna ${supply} — ${dev}${sn}`.slice(0, 200);
  }, [form.supply_name, form.supply_type, form.device_brand, form.device_model, form.serial_number]);

  const createDelivery = useMutation({
    mutationFn: async () => {
      // Validazione: se status sarà "delivered", DDT obbligatorio
      const isDelivered = !!form.delivered_date;
      if (isDelivered && !form.ddt_number) {
        throw new Error("Il numero DDT è obbligatorio quando si imposta una data di consegna effettiva");
      }
      if (isAnomaly && !anomalyValid) {
        throw new Error("Selezionare una motivazione per l'anomalia (e specificare il testo se 'Altro')");
      }

      const reasonLabel = anomalyReasons.find(r => r.code === form.anomaly_reason_code)?.label || null;
      const finalReasonText = form.anomaly_reason_code === "other"
        ? form.anomaly_reason_text.trim()
        : (form.anomaly_reason_text.trim() || reasonLabel);

      const { data: insertedDelivery, error } = await supabase.from("agent_supply_deliveries").insert({
        company_id: currentCompany?.id || null,
        delivery_type: form.delivery_type,
        supply_type: form.supply_type,
        supply_name: form.supply_name || null,
        serial_number: form.serial_number || null,
        device_model: form.device_model || null,
        device_brand: form.device_brand || null,
        client_name: form.client_name || null,
        quantity: form.quantity,
        notes: form.notes || null,
        scheduled_date: form.scheduled_date || null,
        delivered_date: form.delivered_date || null,
        ddt_number: form.ddt_number || null,
        ddt_date: form.ddt_date || null,
        consumable_spec_id: form.consumable_spec_id || null,
        status: isDelivered ? "delivered" : "pending",
        mps_device_id: prefill?.mps_device_id || null,
        linked_alert_id: form.linked_alert_id || null,
        is_anomaly: isAnomaly,
        anomaly_reason_code: isAnomaly ? form.anomaly_reason_code : null,
        anomaly_reason: isAnomaly ? finalReasonText : null,
      } as any).select("id").single();
      if (error) throw error;

      // Se collegato a un alert (originale o linkato), risolvilo
      const alertToResolve = form.linked_alert_id;
      if (alertToResolve) {
        await supabase.from("agent_alerts").update({ resolved_at: new Date().toISOString(), is_read: true } as any).eq("id", alertToResolve);
      }

      // Auto-creazione ticket
      let createdTicketNumber: string | null = null;
      let ticketWarning: string | null = null;
      if (form.auto_create_ticket && insertedDelivery?.id) {
        if (!ticketCanBeCreated) {
          ticketWarning = "Cliente non risolto dal MIF: ticket non creato.";
        } else {
          try {
            const supplyDetails = [
              `Tipo materiale: ${form.supply_type}`,
              form.supply_name ? `Codice/Nome: ${form.supply_name}` : null,
              form.color ? `Colore: ${form.color}` : null,
              `Quantità: ${form.quantity}`,
              prefill?.alert_title ? `Alert origine: ${prefill.alert_title}` : null,
              form.ddt_number ? `DDT: ${form.ddt_number}${form.ddt_date ? " del " + form.ddt_date : ""}` : null,
              form.notes ? `Note consegna: ${form.notes}` : null,
            ].filter(Boolean).join("\n");

            const { data: rpcRes, error: rpcErr } = await supabase.rpc("create_log_with_activity", {
              p_company_id: currentCompany!.id,
              p_client_id: resolvedClientId!,
              p_machine_id: resolvedMachineId || null,
              p_ticket_type: "installazione",
              p_priority: ticketPriority,
              p_subject: ticketSubject,
              p_description: supplyDetails,
              p_assigned_to: form.assigned_to || null,
              p_intervention_type: "on_site",
              p_notes: `[Auto] Generato da consegna #${insertedDelivery.id}${prefill?.alert_title ? ` per alert: ${prefill.alert_title}` : ""}`,
              p_status: "aperto",
            } as any);
            if (rpcErr) throw rpcErr;
            const result = rpcRes as any;
            if (result?.log_id) {
              await supabase.from("agent_supply_deliveries").update({ ticket_id: result.log_id } as any).eq("id", insertedDelivery.id);
              createdTicketNumber = result.log_number || null;
            }
            // Persisti tecnico scelto
            if (form.assigned_to && typeof window !== "undefined") {
              localStorage.setItem("delivery_last_assigned_to", form.assigned_to);
            }
          } catch (e: any) {
            ticketWarning = e?.message || "Errore creazione ticket";
          }
        }
      }

      // === Invio email automatico al cliente ===
      let emailWarning: string | null = null;
      if (form.send_notification && form.notify_email) {
        try {
          const selectedConsumable = compatibleConsumables.find((x: any) => x.id === form.consumable_spec_id) as any;
          const partNumber = selectedConsumable?.part_number || (form.supply_name?.split("—")[0]?.trim() ?? "");
          const description = selectedConsumable?.description
            || form.supply_name?.split("—")[1]?.trim()
            || form.supply_type;
          const rd: any = resolvedDevice || {};
          const cityProv = [rd.city, rd.province].filter(Boolean).join(" ");
          const sede = [form.client_name, cityProv].filter(Boolean).join(" — ");
          await supabase.functions.invoke("send-delivery-notification-email", {
            body: {
              to: form.notify_email,
              client_name: form.client_name,
              device_brand: form.device_brand,
              device_model: form.device_model,
              serial_number: form.serial_number,
              ubicazione: rd.ubicazione || "",
              supply_description: description,
              part_number: partNumber,
              sede,
              indirizzo: rd.indirizzo || "",
              citta: rd.city || "",
              cap: "",
              provincia: rd.province || "",
            },
          });
        } catch (e: any) {
          emailWarning = e?.message || "Errore invio email";
        }
      }

      return { createdTicketNumber, ticketWarning, emailWarning };
    },
    onSuccess: ({ createdTicketNumber, ticketWarning, emailWarning }) => {
      queryClient.invalidateQueries({ queryKey: ["agent-deliveries"] });
      queryClient.invalidateQueries({ queryKey: ["agent-alerts"] });
      queryClient.invalidateQueries({ queryKey: ["device-deliveries"] });
      queryClient.invalidateQueries({ queryKey: ["delivery-anomalies"] });
      queryClient.invalidateQueries({ queryKey: ["logs"] });
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      if (ticketWarning) {
        toast.warning("Consegna salvata, ticket NON creato", { description: ticketWarning });
      } else if (createdTicketNumber) {
        toast.success(`Consegna creata + Ticket ${createdTicketNumber} generato`);
      } else {
        toast.success(isAnomaly ? "Consegna registrata come anomalia" : "Consegna creata");
      }
      if (emailWarning) {
        toast.warning("Email cliente NON inviata", { description: emailWarning });
      } else if (form.send_notification && form.notify_email) {
        toast.success(`Email inviata a ${form.notify_email}`);
      }
      onOpenChange(false);
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Package className="h-5 w-5" />Nuova consegna materiale</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          {/* Banner: consegna giustificata da alert */}
          {fromAlert && (
            <div className="rounded-lg border border-success/30 bg-success/5 p-3 flex items-start gap-2">
              <CheckCircle2 className="h-5 w-5 text-success flex-shrink-0 mt-0.5" />
              <div className="text-sm">
                <div className="font-medium text-success">Consegna giustificata da alert</div>
                {prefill?.alert_title && <div className="text-xs text-muted-foreground mt-0.5">{prefill.alert_title}</div>}
                {form.color && <div className="text-xs text-muted-foreground mt-0.5">Colore: {form.color}</div>}
              </div>
            </div>
          )}

          {/* Suggerimento: alert compatibile trovato (non da alert) */}
          {!fromAlert && matchingAlert && (
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 flex items-start justify-between gap-2">
              <div className="flex items-start gap-2 flex-1">
                <Bell className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                <div className="text-sm">
                  <div className="font-medium text-primary">Esiste un alert attivo per questo dispositivo</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{matchingAlert.title}</div>
                </div>
              </div>
              <Button size="sm" variant="outline" onClick={linkSuggestedAlert}>
                Collega alert
              </Button>
            </div>
          )}

          {/* Banner anomalia */}
          {isAnomaly && (
            <div className="rounded-lg border border-warning/30 bg-warning/5 p-3 space-y-3">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-5 w-5 text-warning flex-shrink-0 mt-0.5" />
                <div className="text-sm">
                  <div className="font-medium text-warning">Anomalia: nessun alert attivo per questo materiale</div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    Selezionare una motivazione obbligatoria. Verrà tracciata nello storico anomalie.
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Motivazione *</Label>
                <Select
                  value={form.anomaly_reason_code}
                  onValueChange={v => setForm(f => ({ ...f, anomaly_reason_code: v }))}
                >
                  <SelectTrigger><SelectValue placeholder="Seleziona motivazione..." /></SelectTrigger>
                  <SelectContent>
                    {anomalyReasons.map(r => (
                      <SelectItem key={r.code} value={r.code}>{r.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {form.anomaly_reason_code === "other" && (
                  <Textarea
                    value={form.anomaly_reason_text}
                    onChange={e => setForm(f => ({ ...f, anomaly_reason_text: e.target.value }))}
                    placeholder="Specifica il motivo..."
                    rows={2}
                  />
                )}
                {!newReasonOpen ? (
                  <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => setNewReasonOpen(true)}>
                    <Plus className="h-3 w-3 mr-1" />Salva nuovo motivo
                  </Button>
                ) : (
                  <div className="flex items-center gap-2">
                    <Input
                      value={newReasonLabel}
                      onChange={e => setNewReasonLabel(e.target.value)}
                      placeholder="Etichetta nuovo motivo..."
                      className="h-8 text-xs"
                    />
                    <Button size="sm" className="h-8" onClick={handleSaveNewReason} disabled={!newReasonLabel.trim() || createAnomalyReason.isPending}>
                      Salva
                    </Button>
                    <Button size="sm" variant="ghost" className="h-8" onClick={() => { setNewReasonOpen(false); setNewReasonLabel(""); }}>
                      Annulla
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Tipo consegna</Label>
              <Select value={form.delivery_type} onValueChange={v => setForm(f => ({ ...f, delivery_type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="anticipo">🚀 Anticipo</SelectItem>
                  <SelectItem value="scorta">📦 Scorta</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Tipo materiale</Label>
              <Select value={form.supply_type} onValueChange={v => setForm(f => ({ ...f, supply_type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="toner">Toner</SelectItem>
                  <SelectItem value="drum">Tamburo</SelectItem>
                  <SelectItem value="waste_toner">Vaschetta recupero</SelectItem>
                  <SelectItem value="fuser">Fusore</SelectItem>
                  <SelectItem value="transfer_belt">Cinghia trasferimento</SelectItem>
                  <SelectItem value="maintenance_kit">Kit manutenzione</SelectItem>
                  <SelectItem value="altro">Altro</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Selettore catalogo consumabili compatibili */}
          <div>
            <Label className="flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              Consumabile a catalogo {form.device_model && <span className="text-xs text-muted-foreground">— compatibili con {form.device_model}</span>}
            </Label>
            <Select
              value={form.consumable_spec_id || "__custom__"}
              onValueChange={handleSelectConsumable}
              disabled={!form.device_model || loadingConsumables}
            >
              <SelectTrigger>
                <SelectValue placeholder={
                  !form.device_model ? "Inserisci prima il modello" :
                  loadingConsumables ? "Ricerca..." :
                  compatibleConsumables.length === 0 ? "Nessun consumabile a catalogo per questo modello" :
                  "Seleziona dal catalogo..."
                } />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__custom__">✏️ Inserimento manuale</SelectItem>
                {compatibleConsumables.map((c: any) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.part_number}
                    {c.color ? ` • ${c.color}` : ""}
                    {c.yield_pages ? ` • ${c.yield_pages.toLocaleString()} pg` : ""}
                    {c.description ? ` — ${c.description}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Nome materiale</Label>
            <Input value={form.supply_name} onChange={e => setForm(f => ({ ...f, supply_name: e.target.value, consumable_spec_id: "" }))} placeholder="es. TK-5240K, CF400X..." />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Seriale stampante</Label>
              <Input value={form.serial_number} onChange={e => setForm(f => ({ ...f, serial_number: e.target.value }))} />
            </div>
            <div>
              <Label>Modello</Label>
              <Input value={form.device_model} onChange={e => setForm(f => ({ ...f, device_model: e.target.value, consumable_spec_id: "" }))} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="flex items-center gap-1.5">
                Cliente
                {clientAutoResolved && (
                  <span className="text-[10px] font-normal text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                    auto da MIF
                  </span>
                )}
              </Label>
              <Input
                value={form.client_name}
                onChange={e => setForm(f => ({ ...f, client_name: e.target.value }))}
                readOnly={clientAutoResolved}
                className={clientAutoResolved ? "bg-muted cursor-not-allowed" : ""}
                placeholder={clientAutoResolved ? "" : "Inserisci cliente"}
              />
            </div>
            <div>
              <Label>Quantità</Label>
              <Input type="number" min={1} value={form.quantity} onChange={e => setForm(f => ({ ...f, quantity: parseInt(e.target.value) || 1 }))} />
            </div>
          </div>

          {/* DDT */}
          <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/30 p-3">
            <div>
              <Label className="flex items-center gap-1.5"><Truck className="h-3.5 w-3.5" />Numero DDT</Label>
              <Input
                value={form.ddt_number}
                onChange={e => setForm(f => ({ ...f, ddt_number: e.target.value }))}
                placeholder="es. 2025/0123"
              />
            </div>
            <div>
              <Label>Data DDT</Label>
              <Input type="date" value={form.ddt_date} onChange={e => setForm(f => ({ ...f, ddt_date: e.target.value }))} />
            </div>
          </div>

          {/* Date pianificazione/consegna */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Data prevista</Label>
              <Input type="date" value={form.scheduled_date} onChange={e => setForm(f => ({ ...f, scheduled_date: e.target.value }))} />
            </div>
            <div>
              <Label className="flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                Data consegna effettiva
              </Label>
              <Input type="date" value={form.delivered_date} onChange={e => setForm(f => ({ ...f, delivered_date: e.target.value }))} />
              {form.delivered_date && !form.ddt_number && (
                <p className="text-xs text-warning mt-1">⚠ Numero DDT obbligatorio per la consegna</p>
              )}
            </div>
          </div>

          <div>
            <Label>Note</Label>
            <Textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={2} />
          </div>

          {/* === Sezione: Notifica email cliente === */}
          <div className="rounded-lg border bg-muted/20 p-3 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2">
                <Mail className="h-5 w-5 text-primary mt-0.5" />
                <div>
                  <Label htmlFor="send_notification" className="font-medium cursor-pointer">
                    Invia email di notifica al cliente
                  </Label>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Comunicazione automatica con dettagli del materiale spedito e indirizzo di consegna.
                  </p>
                </div>
              </div>
              <Switch
                id="send_notification"
                checked={form.send_notification}
                onCheckedChange={(v) => setForm(f => ({ ...f, send_notification: v }))}
              />
            </div>
            {form.send_notification && (
              <div className="pt-2 border-t">
                <Label htmlFor="notify_email" className="text-xs">Email destinatario</Label>
                <Input
                  id="notify_email"
                  type="email"
                  placeholder="cliente@esempio.it"
                  value={form.notify_email}
                  onChange={e => setForm(f => ({ ...f, notify_email: e.target.value }))}
                />
                {!form.notify_email && (
                  <p className="text-xs text-warning mt-1">⚠ Inserisci un'email per inviare la notifica</p>
                )}
              </div>
            )}
          </div>

          {/* === Sezione: Apertura Ticket Tecnico === */}
          <div className="rounded-lg border bg-muted/20 p-3 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2">
                <TicketIcon className="h-5 w-5 text-primary mt-0.5" />
                <div>
                  <Label htmlFor="auto_create_ticket" className="font-medium cursor-pointer">
                    Apri ticket tecnico per installazione
                  </Label>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {fromAlert
                      ? "Consigliato: alert collegato → tecnico programmato per installare il materiale"
                      : isAnomaly
                      ? "Consegna senza alert: ticket non generato di default"
                      : "Genera automaticamente un LOG/Ticket di tipo installazione"}
                  </p>
                </div>
              </div>
              <Switch
                id="auto_create_ticket"
                checked={form.auto_create_ticket}
                onCheckedChange={(v) => setForm(f => ({ ...f, auto_create_ticket: v }))}
              />
            </div>

            {form.auto_create_ticket && (
              <div className="space-y-2 pt-2 border-t">
                {!ticketCanBeCreated ? (
                  <div className="text-xs text-warning flex items-start gap-1.5">
                    <AlertTriangle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                    <span>Cliente non risolto dal MIF — il ticket non verrà creato. Imposta un dispositivo collegato a un cliente.</span>
                  </div>
                ) : (
                  <div className="text-xs text-success flex items-start gap-1.5">
                    <CheckCircle2 className="h-4 w-4 flex-shrink-0 mt-0.5" />
                    <span>Ticket verrà creato per <strong>{resolvedClientName}</strong> con priorità <strong>{ticketPriority}</strong></span>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2 text-xs bg-background/60 rounded-md p-2 border">
                  <div className="flex gap-1.5"><span className="text-muted-foreground min-w-[80px]">Oggetto:</span><span className="font-medium truncate" title={ticketSubject}>{ticketSubject}</span></div>
                  <div className="flex gap-1.5"><span className="text-muted-foreground min-w-[80px]">Tipo:</span><span>installazione · on-site</span></div>
                  <div className="flex gap-1.5"><span className="text-muted-foreground min-w-[80px]">Priorità:</span><span className="capitalize">{ticketPriority}</span></div>
                </div>

                <div>
                  <Label className="text-xs">Assegna al tecnico (opzionale)</Label>
                  <Select
                    value={form.assigned_to || "__none__"}
                    onValueChange={(v) => setForm(f => ({ ...f, assigned_to: v === "__none__" ? "" : v }))}
                  >
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Lascia vuoto per assegnazione successiva" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">— Non assegnato —</SelectItem>
                      {technicians.map((t: any) => (
                        <SelectItem key={t.id} value={t.id}>
                          {t.first_name} {t.last_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Annulla</Button>
          <Button onClick={() => createDelivery.mutate()} disabled={createDelivery.isPending || (isAnomaly && !anomalyValid)}>
            {createDelivery.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Plus className="h-4 w-4 mr-2" />}
            {form.delivered_date ? "Registra consegna" : "Crea consegna"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ——— Compact toner strip (inline helper) ———
function TonerStrip({ device, consumptionStats }: { device: any; consumptionStats?: { monoPerDay: number | null; colorPerDay: number | null; totalMono?: number | null; totalColor?: number | null; daysDiff?: number | null } | null }) {
  // Conta sostituzioni per colore + waste dal log installazioni
  const { data: installations = [] } = useQuery({
    queryKey: ["device-installations-summary", device?.mps_device_id],
    queryFn: async () => {
      if (!device?.mps_device_id) return [];
      const { data } = await supabase
        .from("device_supply_installations")
        .select("supply_color, supply_type, installed_at")
        .eq("mps_device_id", device.mps_device_id)
        .order("installed_at", { ascending: false });
      return data || [];
    },
    enabled: !!device?.mps_device_id,
    staleTime: 5 * 60 * 1000,
  });

  // Resa nominale PER SINGOLO consumabile (pagine al 5% copertura)
  // Specifica per modello: toner K/C/M/Y, vaschetta, drum, fusore, kit manutenzione
  const yieldMap = useMemo(() => {
    const fullName = `${device?.product_brand || device?.brand || ""} ${device?.product_model || device?.model || ""}`.toUpperCase();
    // Default cauto: null = sconosciuto, non stimare
    type YieldSet = { black?: number; cyan?: number; magenta?: number; yellow?: number; waste?: number; drum?: number; fuser?: number; belt?: number; maintenance?: number };
    const presets: Array<{ match: string; y: YieldSet }> = [
      // Epson WorkForce inkjet enterprise
      { match: "WF-C17590", y: { black: 50000, cyan: 50000, magenta: 50000, yellow: 50000, waste: 75000 } },
      { match: "WF-C20590", y: { black: 50000, cyan: 50000, magenta: 50000, yellow: 50000, waste: 75000 } },
      { match: "WF-C5790",  y: { black: 5000,  cyan: 5000,  magenta: 5000,  yellow: 5000,  waste: 50000 } },
      { match: "WF-C5710",  y: { black: 5000,  cyan: 5000,  magenta: 5000,  yellow: 5000,  waste: 50000 } },
      { match: "WF-M5799",  y: { black: 40000, waste: 50000 } },
      { match: "WF-M5299",  y: { black: 10000, waste: 50000 } },
      // Kyocera
      { match: "ECOSYS",    y: { black: 15000, cyan: 12000, magenta: 12000, yellow: 12000, drum: 100000, waste: 40000 } },
      { match: "TASKALFA",  y: { black: 25000, cyan: 20000, magenta: 20000, yellow: 20000, drum: 200000, waste: 80000 } },
      // Ricoh
      { match: "RICOH IM C", y: { black: 33000, cyan: 22500, magenta: 22500, yellow: 22500, waste: 110000 } },
      { match: "RICOH MP C", y: { black: 33000, cyan: 22500, magenta: 22500, yellow: 22500, waste: 110000 } },
    ];
    for (const p of presets) if (fullName.includes(p.match)) return p.y;
    return {} as YieldSet;
  }, [device?.brand, device?.model, device?.product_brand, device?.product_model]);

  // Volume mensile REALE — calcolato separatamente per mono e colore
  const monthlyMono = useMemo(() => {
    if (device?.monthly_mono_volume > 0) return Math.round(device.monthly_mono_volume);
    const est = (consumptionStats?.monoPerDay || 0) * 30;
    return est > 0 ? Math.round(est) : null;
  }, [device, consumptionStats]);

  const monthlyColor = useMemo(() => {
    if (device?.monthly_color_volume > 0) return Math.round(device.monthly_color_volume);
    const est = (consumptionStats?.colorPerDay || 0) * 30;
    return est > 0 ? Math.round(est) : null;
  }, [device, consumptionStats]);

  // Media mensile storica = totale pagine / giorni osservati × 30
  const avgMonthlyMono = useMemo(() => {
    if (!consumptionStats?.totalMono || !consumptionStats?.daysDiff) return null;
    const v = (consumptionStats.totalMono / consumptionStats.daysDiff) * 30;
    return v > 0 ? Math.round(v) : null;
  }, [consumptionStats]);

  const avgMonthlyColor = useMemo(() => {
    if (!consumptionStats?.totalColor || !consumptionStats?.daysDiff) return null;
    const v = (consumptionStats.totalColor / consumptionStats.daysDiff) * 30;
    return v > 0 ? Math.round(v) : null;
  }, [consumptionStats]);

  // Volume aggregato (per stima esaurimento generica)
  const monthlyVolume = useMemo(() => {
    const v = Math.max(monthlyMono || 0, monthlyColor || 0);
    return v > 0 ? v : null;
  }, [monthlyMono, monthlyColor]);

  // Stima esaurimento per uno specifico consumabile usando la sua resa nominale
  const formatExhaustion = (level: number | null, yieldPages: number | undefined) => {
    if (level == null || !yieldPages || yieldPages <= 0) return null;
    const pagesRemaining = Math.round((level / 100) * yieldPages);
    if (!monthlyVolume || monthlyVolume <= 0) {
      // Senza volume reale, mostriamo solo le pagine residue
      return { pages: pagesRemaining, days: null as number | null, date: "—" };
    }
    const days = Math.round((pagesRemaining / monthlyVolume) * 30);
    if (days <= 0) return { pages: pagesRemaining, days: 0, date: "Esaurito" };
    const d = new Date();
    d.setDate(d.getDate() + days);
    return { pages: pagesRemaining, days, date: format(d, "d MMM yyyy", { locale: it }) };
  };

  const countReplacements = (color: string, type: string = "toner") =>
    installations.filter(i => i.supply_type === type && (i.supply_color || "").toLowerCase() === color).length;

  const items: Array<{ key: string; label: string; full: string; level: number | null; pn?: string | null; cls: string; replacements: number; yieldPages?: number }> = [
    { key: "black", label: "K", full: "Nero",    level: device.toner_black,   pn: device.toner_black_pn,   cls: "bg-foreground", replacements: countReplacements("black"),   yieldPages: yieldMap.black },
    { key: "cyan",  label: "C", full: "Ciano",   level: device.toner_cyan,    pn: device.toner_cyan_pn,    cls: "bg-cyan-500",   replacements: countReplacements("cyan"),    yieldPages: yieldMap.cyan },
    { key: "magenta", label: "M", full: "Magenta", level: device.toner_magenta, pn: device.toner_magenta_pn, cls: "bg-pink-500",   replacements: countReplacements("magenta"), yieldPages: yieldMap.magenta },
    { key: "yellow", label: "Y", full: "Giallo",  level: device.toner_yellow,  pn: device.toner_yellow_pn,  cls: "bg-yellow-400", replacements: countReplacements("yellow"),  yieldPages: yieldMap.yellow },
  ];

  const wasteLevel = device.waste_toner;
  const wasteReplacements = installations.filter(i => i.supply_type === "waste_toner" || i.supply_type === "waste").length;
  const wasteIsCritical = wasteLevel != null && wasteLevel <= 10;
  const wasteIsWarn = wasteLevel != null && wasteLevel <= 25;

  const otherComponents: Array<{ label: string; value: number | null; yieldPages?: number }> = [
    { label: "Drum K", value: device.drum_black, yieldPages: yieldMap.drum },
    { label: "Fusore", value: device.fuser_unit, yieldPages: yieldMap.fuser },
    { label: "Cinghia", value: device.transfer_belt, yieldPages: yieldMap.belt },
    { label: "Kit manut.", value: device.maintenance_kit_level, yieldPages: yieldMap.maintenance },
  ].filter(c => c.value != null);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Package className="h-4 w-4" />Toner & Consumabili
          </span>
          <span className="text-xs font-normal text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 justify-end">
            {monthlyMono != null ? (
              <span className="text-sm">Vol. reale B/N: <span className="font-mono font-semibold text-foreground">{monthlyMono.toLocaleString()}</span>/mese</span>
            ) : null}
            {monthlyColor != null ? (
              <span className="text-sm">Vol. reale Col: <span className="font-mono font-semibold text-foreground">{monthlyColor.toLocaleString()}</span>/mese</span>
            ) : null}
            {avgMonthlyMono != null ? (
              <span className="text-sm">Media B/N: <span className="font-mono font-semibold text-foreground">{avgMonthlyMono.toLocaleString()}</span>/mese</span>
            ) : null}
            {avgMonthlyColor != null ? (
              <span className="text-sm">Media Col: <span className="font-mono font-semibold text-foreground">{avgMonthlyColor.toLocaleString()}</span>/mese</span>
            ) : null}
            {monthlyMono == null && monthlyColor == null && avgMonthlyMono == null && avgMonthlyColor == null && (
              <span className="italic">Volume mensile non ancora calcolabile</span>
            )}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="pb-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {items.map(it => {
            const lvl = it.level;
            const isCritical = lvl != null && lvl <= 5;
            const isWarn = lvl != null && lvl <= 15;
            const barCls = isCritical ? "bg-destructive" : isWarn ? "bg-warning" : it.cls;
            const exh = formatExhaustion(lvl, it.yieldPages);
            return (
              <div key={it.key} className="rounded-lg border bg-card/50 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-muted font-bold text-xs">{it.label}</span>
                    <span className="text-xs font-medium">{it.full}</span>
                  </div>
                  <span className={`text-sm font-mono font-bold ${isCritical ? "text-destructive" : isWarn ? "text-warning" : ""}`}>
                    {lvl != null ? `${lvl}%` : "—"}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-muted overflow-hidden">
                  {lvl != null && (
                    <div className={`h-full ${barCls} transition-all`} style={{ width: `${Math.max(lvl, 2)}%` }} />
                  )}
                </div>
                <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] pt-1 border-t">
                  <div className="text-muted-foreground text-sm">Resa nom.</div>
                  <div className="text-right font-mono text-sm">{it.yieldPages ? `${it.yieldPages.toLocaleString()} pag.` : "—"}</div>

                  <div className="text-muted-foreground text-sm">Sostituz.</div>
                  <div className="text-right font-mono font-semibold text-sm">{it.replacements}</div>

                  <div className="text-muted-foreground text-sm">Pag. residue</div>
                  <div className="text-right font-mono text-sm">{exh ? exh.pages.toLocaleString() : "—"}</div>

                  <div className="text-muted-foreground text-sm">Esaurim.</div>
                  <div className={`text-right font-medium text-sm ${exh && exh.days != null && exh.days <= 7 ? "text-destructive" : exh && exh.days != null && exh.days <= 30 ? "text-warning" : ""}`}>
                    {exh ? exh.date : "—"}
                  </div>
                </div>
                {it.pn && <p className="text-[10px] text-muted-foreground truncate" title={it.pn}>P/N: {it.pn}</p>}
              </div>
            );
          })}
        </div>

        {/* Vaschetta recupero (waste toner) — card dedicata */}
        {wasteLevel != null && (() => {
          const wasteExh = formatExhaustion(wasteLevel, yieldMap.waste);
          return (
            <div className="rounded-lg border bg-card/50 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Box className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs font-semibold">Vaschetta recupero toner</span>
                </div>
                <span className={`text-sm font-mono font-bold ${wasteIsCritical ? "text-destructive" : wasteIsWarn ? "text-warning" : ""}`}>
                  {wasteLevel}% <span className="font-normal text-muted-foreground text-sm">capacità residua</span>
                </span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div className={`h-full ${wasteIsCritical ? "bg-destructive" : wasteIsWarn ? "bg-warning" : "bg-primary"} transition-all`} style={{ width: `${Math.max(wasteLevel, 2)}%` }} />
              </div>
              <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] pt-1 border-t">
                <div className="text-muted-foreground text-sm">Resa nom.</div>
                <div className="text-right font-mono text-sm">{yieldMap.waste ? `${yieldMap.waste.toLocaleString()} pag.` : "—"}</div>

                <div className="text-muted-foreground text-sm">Sostituz.</div>
                <div className="text-right font-mono font-semibold text-sm">{wasteReplacements}</div>

                <div className="text-muted-foreground text-sm">Pag. residue</div>
                <div className="text-right font-mono text-sm">{wasteExh ? wasteExh.pages.toLocaleString() : "—"}</div>

                <div className="text-muted-foreground text-sm">Esaurim.</div>
                <div className={`text-right font-medium text-sm ${wasteExh && wasteExh.days != null && wasteExh.days <= 7 ? "text-destructive" : wasteExh && wasteExh.days != null && wasteExh.days <= 30 ? "text-warning" : ""}`}>
                  {wasteExh ? wasteExh.date : "—"}
                </div>
              </div>
              {wasteIsCritical && <p className="text-destructive font-medium text-xs">⚠ Sostituzione imminente</p>}
            </div>
          );
        })()}

        {otherComponents.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t">
            {otherComponents.map(c => {
              const lvl = c.value as number;
              const isCritical = lvl <= 5;
              const isWarn = lvl <= 15;
              const barCls = isCritical ? "bg-destructive" : isWarn ? "bg-warning" : "bg-primary";
              const exh = formatExhaustion(lvl, c.yieldPages);
              const labelKey = c.label.toLowerCase().split(" ")[0];
              const replacementsCount = installations.filter(i =>
                (i.supply_type || "").toLowerCase().includes(labelKey)
              ).length;
              return (
                <div key={c.label} className="rounded-lg border bg-card/50 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">{c.label}</span>
                    <span className={`text-sm font-mono font-bold ${isCritical ? "text-destructive" : isWarn ? "text-warning" : ""}`}>
                      {lvl}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-muted overflow-hidden">
                    <div className={`h-full ${barCls} transition-all`} style={{ width: `${Math.max(lvl, 2)}%` }} />
                  </div>
                  <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] pt-1 border-t">
                    <div className="text-muted-foreground text-sm">Resa nom.</div>
                    <div className="text-right font-mono text-sm">{c.yieldPages ? `${c.yieldPages.toLocaleString()} pag.` : "—"}</div>

                    <div className="text-muted-foreground text-sm">Sostituz.</div>
                    <div className="text-right font-mono font-semibold text-sm">{replacementsCount}</div>

                    <div className="text-muted-foreground text-sm">Pag. residue</div>
                    <div className="text-right font-mono text-sm">{exh ? exh.pages.toLocaleString() : "—"}</div>

                    <div className="text-muted-foreground text-sm">Esaurim.</div>
                    <div className={`text-right font-medium text-sm ${exh && exh.days != null && exh.days <= 7 ? "text-destructive" : exh && exh.days != null && exh.days <= 30 ? "text-warning" : ""}`}>
                      {exh ? exh.date : "—"}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ——— "Next action" summary card (inline helper) ———
function NextActionCard({ mpsDeviceId, openTickets, openAlerts, nextDeliveryDays }: {
  mpsDeviceId: string;
  openTickets: number;
  openAlerts: number;
  nextDeliveryDays: number | null;
}) {
  const { data } = useQuery({
    queryKey: ["ai-device-suggestions", mpsDeviceId],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("mps-ai-suggestions", {
        body: { mps_device_id: mpsDeviceId },
      });
      if (error) throw error;
      return data as { suggestions: Array<{ title: string; description: string; severity: string; action_label: string }> };
    },
    staleTime: 10 * 60 * 1000,
  });

  const top = data?.suggestions?.[0];
  const severity = top?.severity || "info";
  const tone = severity === "critical" ? "border-destructive/40 bg-destructive/5"
    : severity === "warning" ? "border-warning/40 bg-warning/5"
    : "border-border bg-muted/30";

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
      {/* Health placeholder card — gauge is rendered in header; this is the "operational" card */}
      <Card className={`${tone} border`}>
        <CardContent className="pt-4 pb-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground uppercase tracking-wider mb-2">
            <Sparkles className="h-3.5 w-3.5" />Prossima azione (AI)
          </div>
          {top ? (
            <>
              <div className="font-semibold text-sm leading-tight">{top.title}</div>
              <div className="text-xs text-muted-foreground mt-1 line-clamp-2">{top.description}</div>
            </>
          ) : (
            <div className="text-sm text-muted-foreground">Tutto sotto controllo. Nessuna azione richiesta.</div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground uppercase tracking-wider mb-2">
            <TicketIcon className="h-3.5 w-3.5" />Stato operativo
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Ticket aperti</span>
              <span className={`font-bold ${openTickets > 0 ? "text-destructive" : ""}`}>{openTickets}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Alert non risolti</span>
              <span className={`font-bold ${openAlerts > 0 ? "text-warning" : ""}`}>{openAlerts}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Prossima consegna</span>
              <span className="font-bold">{nextDeliveryDays != null ? `${nextDeliveryDays}g` : "—"}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground uppercase tracking-wider mb-2">
            <Activity className="h-3.5 w-3.5" />Suggerimenti totali
          </div>
          <div className="text-3xl font-bold leading-none">{data?.suggestions?.length ?? 0}</div>
          <div className="text-xs text-muted-foreground mt-1">Vedi tab "AI & Analisi" per dettagli</div>
        </CardContent>
      </Card>
    </div>
  );
}

// ——— Device Detail Page ———
function DeviceDetailView({ deviceId, onBack }: { deviceId: string; onBack: () => void }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [days, setDays] = useState("30");
  const [refreshing, setRefreshing] = useState(false);
  const [triggeringScan, setTriggeringScan] = useState(false);
  const [deliveryOpen, setDeliveryOpen] = useState(false);
  const [deliveryPrefill, setDeliveryPrefill] = useState<any>(null);
  const [ticketDialogOpen, setTicketDialogOpen] = useState(false);
  const [topAccessOpen, setTopAccessOpen] = useState(false);
  const [qrLabelOpen, setQrLabelOpen] = useState(false);
  const [showResolvedAlerts, setShowResolvedAlerts] = useState(false);
  const tabKey = `mif-tab-${deviceId}`;
  const [activeTab, setActiveTab] = useState<string>(() => sessionStorage.getItem(tabKey) || "panoramica");
  useEffect(() => { sessionStorage.setItem(tabKey, activeTab); }, [tabKey, activeTab]);

  const { data: device } = useQuery({
    queryKey: ["device-detail", deviceId],
    queryFn: async () => {
      const { data } = await supabase.from("mps_device_cache").select("*").eq("mps_device_id", deviceId).single();
      return data;
    },
    refetchInterval: 15000,
  });

  const { data: readings = [] } = useQuery({
    queryKey: ["device-readings", deviceId, days],
    queryFn: async () => {
      const since = new Date();
      since.setDate(since.getDate() - parseInt(days));
      const { data } = await supabase
        .from("agent_readings_history")
        .select("*")
        .eq("mps_device_id", deviceId)
        .gte("reading_at", since.toISOString())
        .order("reading_at", { ascending: true })
        .limit(500);
      return data || [];
    },
  });

  const { data: deliveries = [] } = useQuery({
    queryKey: ["device-deliveries", deviceId],
    queryFn: async () => {
      if (!device?.serial_number) return [];
      const { data } = await supabase
        .from("agent_supply_deliveries")
        .select("*, tickets(id, ticket_number, status)")
        .or(`serial_number.eq.${device.serial_number},mps_device_id.eq.${deviceId}`)
        .order("created_at", { ascending: false })
        .limit(20);
      return data || [];
    },
    enabled: !!device,
  });

  // Mappa user_id -> nome operatore per Storico consegne dispositivo
  const { data: deviceEmployeesMap = {} } = useQuery({
    queryKey: ["device-employees-name-map"],
    queryFn: async () => {
      const { data } = await supabase.from("employees").select("user_id, first_name, last_name");
      const map: Record<string, string> = {};
      (data || []).forEach((e: any) => {
        if (e.user_id) map[e.user_id] = `${e.first_name || ""} ${e.last_name || ""}`.trim();
      });
      return map;
    },
  });

  const { data: alerts = [] } = useQuery({
    queryKey: ["device-alerts", deviceId],
    queryFn: async () => {
      const { data } = await supabase
        .from("agent_alerts")
        .select("*")
        .eq("mps_device_id", deviceId)
        .order("created_at", { ascending: false })
        .limit(50);
      return data || [];
    },
  });

  // Mutation: risolvi alert (riusabile dal panel)
  const resolveDeviceAlert = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("agent_alerts")
        .update({ resolved_at: new Date().toISOString(), is_read: true } as any)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["device-alerts", deviceId] });
      queryClient.invalidateQueries({ queryKey: ["agent-alerts"] });
      toast.success("Alert risolto");
    },
    onError: (e: any) => toast.error("Errore", { description: e?.message }),
  });

  // Mutation: posticipa alert (per tempo e/o per percentuale)
  const muteDeviceAlert = useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: { muted_until: string | null; mute_below_percent: number | null; mute_reason: string | null } }) => {
      const { error } = await supabase
        .from("agent_alerts")
        .update({
          muted_until: payload.muted_until,
          mute_below_percent: payload.mute_below_percent,
          mute_reason: payload.mute_reason,
        } as any)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["device-alerts", deviceId] });
      queryClient.invalidateQueries({ queryKey: ["agent-alerts"] });
      toast.success("Alert posticipato");
    },
    onError: (e: any) => toast.error("Errore", { description: e?.message }),
  });

  // Mutation: rimuovi posticipo (riattiva alert)
  const unmuteDeviceAlert = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("agent_alerts")
        .update({ muted_until: null, mute_below_percent: null, mute_reason: null } as any)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["device-alerts", deviceId] });
      queryClient.invalidateQueries({ queryKey: ["agent-alerts"] });
      toast.success("Alert riattivato");
    },
    onError: (e: any) => toast.error("Errore", { description: e?.message }),
  });

  // Apri DeliveryDialog precompilato dall'alert (giustifica la consegna)
  const openDeliveryFromDeviceAlert = useCallback((alert: any) => {
    const details = alert.details || {};
    const supplyType = alert.alert_type === "toner_low" || alert.alert_type === "toner_critical"
      ? "toner"
      : alert.alert_type === "waste_full"
      ? "waste_toner"
      : alert.alert_type?.includes("drum")
      ? "drum"
      : "altro";
    setDeliveryPrefill({
      serial_number: alert.serial_number || device?.serial_number || "",
      device_model: details.device_model || device?.product_model || "",
      device_brand: device?.product_brand || "",
      mps_device_id: alert.mps_device_id || deviceId,
      supply_type: supplyType,
      supply_name: details.toner_color ? `Toner ${details.toner_color}` : "",
      alert_id: alert.id,
      alert_title: alert.title,
      alert_color: details.toner_color || details.color || "",
      alert_severity: alert.severity || "warning",
    });
    setDeliveryOpen(true);
  }, [device, deviceId]);


  const { data: openTicketsCount = 0 } = useQuery({
    queryKey: ["device-open-tickets", deviceId, device?.serial_number, device?.machine_id],
    queryFn: async () => {
      if (!device) return 0;
      let q: any = supabase.from("tickets").select("id", { count: "exact", head: true }).not("status", "in", "(chiuso,risolto)");
      if (device.machine_id) q = q.eq("machine_id", device.machine_id);
      else if (device.serial_number) q = q.eq("serial_number", device.serial_number);
      else return 0;
      const { count } = await q;
      return count || 0;
    },
    enabled: !!device,
  });

  const chartData = useMemo(() => readings.map((r: any) => ({
    date: format(new Date(r.reading_at), "dd/MM HH:mm"),
    counter_mono: r.counter_mono,
    counter_color: r.counter_color,
    toner_black: r.toner_black,
    toner_cyan: r.toner_cyan,
    toner_magenta: r.toner_magenta,
    toner_yellow: r.toner_yellow,
    drum_black: r.drum_black,
    drum_cyan: r.drum_cyan,
    drum_magenta: r.drum_magenta,
    drum_yellow: r.drum_yellow,
  })), [readings]);

  const consumptionStats = useMemo(() => {
    if (readings.length < 2) return null;
    // Filtro robusto: tieni solo letture con contatori monotoni crescenti
    // (ignora outlier dove il contatore va all'indietro = errore SNMP/rollover)
    const cleanMono: { t: number; v: number }[] = [];
    const cleanColor: { t: number; v: number }[] = [];
    for (const r of readings as any[]) {
      const t = new Date(r.reading_at).getTime();
      if (r.counter_mono != null) {
        const lastV = cleanMono[cleanMono.length - 1]?.v ?? -Infinity;
        if (r.counter_mono >= lastV) cleanMono.push({ t, v: r.counter_mono });
      }
      if (r.counter_color != null) {
        const lastV = cleanColor[cleanColor.length - 1]?.v ?? -Infinity;
        if (r.counter_color >= lastV) cleanColor.push({ t, v: r.counter_color });
      }
    }
    const calcPerDay = (arr: { t: number; v: number }[]) => {
      if (arr.length < 2) return null;
      const first = arr[0];
      const last = arr[arr.length - 1];
      const days = Math.max(1 / 24, (last.t - first.t) / (1000 * 60 * 60 * 24));
      const delta = last.v - first.v;
      return delta > 0 ? Math.round(delta / days) : 0;
    };
    const monoPerDay = calcPerDay(cleanMono);
    const colorPerDay = calcPerDay(cleanColor);
    const firstT = Math.min(cleanMono[0]?.t ?? Infinity, cleanColor[0]?.t ?? Infinity);
    const lastT = Math.max(cleanMono[cleanMono.length - 1]?.t ?? 0, cleanColor[cleanColor.length - 1]?.t ?? 0);
    const daysDiff = Math.max(1, Math.round((lastT - firstT) / (1000 * 60 * 60 * 24)));
    const totalMono = cleanMono.length >= 2 ? cleanMono[cleanMono.length - 1].v - cleanMono[0].v : 0;
    const totalColor = cleanColor.length >= 2 ? cleanColor[cleanColor.length - 1].v - cleanColor[0].v : 0;
    return { monoPerDay, colorPerDay, totalMono, totalColor, daysDiff };
  }, [readings]);

  const anomalies = useMemo(() => detectAnomalies(readings as any), [readings]);
  const counterAnomalies = useMemo(() => anomalies.filter((a) => a.field.startsWith("counter_")), [anomalies]);
  const tonerAnomalies = useMemo(() => anomalies.filter((a) => a.field.startsWith("toner_")), [anomalies]);

  const { data: bookmarks = [] } = useChartBookmarks(deviceId);
  const bookmarksInRange = useMemo(() => {
    const cutoff = Date.now() - parseInt(days) * 24 * 60 * 60 * 1000;
    return bookmarks.filter((b) => new Date(b.bookmark_date).getTime() >= cutoff);
  }, [bookmarks, days]);

  const { data: privacy } = usePrivacySettings(deviceId);

  // Open alerts + next delivery day count for the "operational status" card
  const isAlertMuted = (a: any) => {
    const nowMs = Date.now();
    const mutedByTime = a.muted_until && new Date(a.muted_until).getTime() > nowMs;
    const mutedByPercent = a.mute_below_percent !== null && a.mute_below_percent !== undefined;
    return mutedByTime || mutedByPercent;
  };
  const unresolvedDeviceAlerts = useMemo(
    () => (alerts as any[]).filter(a => !a.resolved_at && !isAlertMuted(a)),
    [alerts],
  );
  const mutedDeviceAlerts = useMemo(
    () => (alerts as any[]).filter(a => !a.resolved_at && isAlertMuted(a)),
    [alerts],
  );
  const resolvedDeviceAlerts = useMemo(() => (alerts as any[]).filter(a => !!a.resolved_at), [alerts]);
  const openAlertsCount = unresolvedDeviceAlerts.length;
  const nextDeliveryDays = useMemo(() => {
    const upcoming = (deliveries as any[])
      .filter(d => d.scheduled_date && d.status !== "delivered")
      .map(d => Math.ceil((new Date(d.scheduled_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
      .filter(n => n >= 0)
      .sort((a, b) => a - b);
    return upcoming[0] ?? null;
  }, [deliveries]);

  useEffect(() => {
    if (!device) return;
    const key = `audit-view-${deviceId}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    logDeviceAction({
      mpsDeviceId: deviceId,
      companyId: device.company_id,
      action: "view",
      details: { brand: device.product_brand, model: device.product_model },
    });
  }, [device, deviceId]);

  if (!device) return <p className="text-muted-foreground p-4">Caricamento...</p>;

  const maskedSerial = maskValue(device.serial_number, !!privacy?.privacy_mode_enabled && !!privacy?.mask_user_names);
  const maskedIp = maskValue(device.ip_address, !!privacy?.privacy_mode_enabled && !!privacy?.mask_ip_addresses);

  return (
    <div className="space-y-4">
      {/* === SIMPLIFIED HEADER === */}
      <div className="flex items-start gap-2 sm:gap-3 flex-wrap">
        <Button variant="ghost" size="sm" onClick={onBack} className="mt-1 px-2 sm:px-3"><ArrowLeft className="h-4 w-4 sm:mr-1" /><span className="hidden sm:inline">Indietro</span></Button>
        <div className="flex-1 min-w-0">
          <h2 className="text-base sm:text-xl font-bold truncate">{device.product_brand} {device.product_model}</h2>
          <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
            {maskedSerial && <span><span className="font-medium">S/N:</span> {maskedSerial}</span>}
            {maskedIp && <span className="hidden sm:inline"><span className="font-medium">IP:</span> {maskedIp}</span>}
            {device.customer_description && <span className="truncate max-w-full"><span className="font-medium">Cliente:</span> {device.customer_description}</span>}
          </p>
        </div>
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap w-full sm:w-auto justify-between sm:justify-end">
          <div className="hidden sm:block">
            <DeviceHealthGauge mpsDeviceId={deviceId} />
          </div>
          <div className="flex flex-col items-start sm:items-end gap-1">
            <Badge className={device.is_offline ? "bg-muted text-muted-foreground" : "bg-green-600 text-white"}>
              {device.is_offline ? <><WifiOff className="h-3 w-3 mr-1" />Offline</> : <><Wifi className="h-3 w-3 mr-1" />Online</>}
            </Badge>
            {device.last_update && (
              <span className="text-[10px] text-muted-foreground">
                Sync: {formatDistanceToNow(new Date(device.last_update), { addSuffix: true, locale: it })}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 ml-auto sm:ml-0">
            <Button size="sm" onClick={() => setDeliveryOpen(true)}>
              <Plus className="h-4 w-4 sm:mr-1" /><span className="hidden sm:inline">Consegna</span>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon" variant="outline" aria-label="Altre azioni">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 bg-popover">
                <DropdownMenuLabel>Azioni dispositivo</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <div className="px-1 py-0.5">
                  <WolButton mpsDeviceId={deviceId} macAddress={device.mac_address} isOffline={device.is_offline} />
                </div>
                {device.ip_address && (
                  <DropdownMenuItem onSelect={() => setTopAccessOpen(true)}>
                    <Globe className="h-4 w-4 mr-2" />Top Access
                  </DropdownMenuItem>
                )}
                <div className="px-1 py-0.5">
                  <AskSaraButton device={{ ...device, mps_device_id: deviceId }} />
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => {
                  logDeviceAction({ mpsDeviceId: deviceId, companyId: device.company_id, action: "export_qr" });
                  setQrLabelOpen(true);
                }}>
                  <QrCode className="h-4 w-4 mr-2" />Etichetta QR
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => {
                  logDeviceAction({ mpsDeviceId: deviceId, companyId: device.company_id, action: "export_excel", details: { rows: readings.length } });
                  exportDeviceToExcel({
                    deviceLabel: `${device.product_brand || ""} ${device.product_model || ""}`.trim(),
                    serialNumber: device.serial_number,
                    ipAddress: device.ip_address,
                    customer: device.customer_description,
                    readings: readings as any,
                    deliveries: deliveries as any,
                    alerts: alerts as any,
                  });
                }}>
                  <FileSpreadsheet className="h-4 w-4 mr-2" />Esporta Excel
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      {/* Sticky note (operativa, sempre visibile sopra strip toner) */}
      <DeviceStickyNote mpsDeviceId={deviceId} companyId={device.company_id} />

      {/* === AT A GLANCE: 3 KPI cards === */}
      <NextActionCard
        mpsDeviceId={deviceId}
        openTickets={openTicketsCount}
        openAlerts={openAlertsCount}
        nextDeliveryDays={nextDeliveryDays}
      />

      {/* === COMPACT TONER STRIP (always visible) === */}
      <TonerStrip device={device} consumptionStats={consumptionStats} />

      {/* === 7 TABS === */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="w-full justify-start overflow-x-auto flex-nowrap h-auto p-1">
          <TabsTrigger value="panoramica" className="gap-1.5"><LayoutGrid className="h-4 w-4" /><span className="hidden sm:inline">Panoramica</span></TabsTrigger>
          <TabsTrigger value="alerts" className="gap-1.5">
            <Bell className="h-4 w-4" />
            <span className="hidden sm:inline">Alert</span>
            {openAlertsCount > 0 && (
              <Badge variant="destructive" className="h-4 px-1.5 text-[10px] ml-0.5">{openAlertsCount}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="storico" className="gap-1.5"><LineChartIcon className="h-4 w-4" /><span className="hidden sm:inline">Storico</span></TabsTrigger>
          <TabsTrigger value="consegne" className="gap-1.5"><Truck className="h-4 w-4" /><span className="hidden sm:inline">Consegne</span></TabsTrigger>
          <TabsTrigger value="ai" className="gap-1.5"><Sparkles className="h-4 w-4" /><span className="hidden sm:inline">AI &amp; Analisi</span></TabsTrigger>
          <TabsTrigger value="cliente" className="gap-1.5"><Users className="h-4 w-4" /><span className="hidden sm:inline">Cliente</span></TabsTrigger>
          <TabsTrigger value="avanzate" className="gap-1.5"><Beaker className="h-4 w-4" /><span className="hidden sm:inline">Avanzate</span></TabsTrigger>
          <TabsTrigger value="sicurezza" className="gap-1.5"><ShieldCheck className="h-4 w-4" /><span className="hidden sm:inline">Sicurezza</span></TabsTrigger>
        </TabsList>

        {/* === TAB: PANORAMICA === */}
        <TabsContent value="panoramica" className="space-y-4 mt-4">
          {/* Hero status banner with quick actions */}
          <OverviewHeroBanner
            isOffline={!!device.is_offline}
            lastUpdate={device.last_update}
            panelMessage={device.panel_message}
            errorMessage={device.last_error_message}
            openAlerts={openAlertsCount}
            openTickets={openTicketsCount}
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await Promise.all([
                queryClient.invalidateQueries({ queryKey: ["device-detail", deviceId] }),
                queryClient.invalidateQueries({ queryKey: ["device-readings", deviceId] }),
                queryClient.invalidateQueries({ queryKey: ["device-installations-summary"] }),
              ]);
              setTimeout(() => setRefreshing(false), 800);
              toast.success("Dati aggiornati");
            }}
            onNewTicket={() => setTicketDialogOpen(true)}
            onNewDelivery={() => setDeliveryOpen(true)}
            onAskSara={() => setActiveTab("ai")}
            triggeringScan={triggeringScan}
            onTriggerScan={async () => {
              setTriggeringScan(true);
              try {
                const { data, error } = await supabase.functions.invoke("agent-trigger-scan", {
                  body: { mps_device_id: deviceId, serial_number: device.serial_number },
                });
                if (error) throw error;
                if ((data as any)?.error) throw new Error((data as any).error);
                toast.success("Comando inviato all'agent", {
                  description: "Aggiornamento letture in corso (entro ~60s).",
                });
                setTimeout(() => {
                  queryClient.invalidateQueries({ queryKey: ["device-detail", deviceId] });
                  queryClient.invalidateQueries({ queryKey: ["device-readings", deviceId] });
                }, 30000);
              } catch (e: any) {
                toast.error("Impossibile inviare il comando", { description: e?.message });
              } finally {
                setTriggeringScan(false);
              }
            }}
          />

          {/* Riepilogo alert da gestire (solo se presenti) */}
          {unresolvedDeviceAlerts.length > 0 && (
            <AlertsToManagePanel
              alerts={unresolvedDeviceAlerts as any}
              compact
              maxItems={3}
              onResolve={(id) => resolveDeviceAlert.mutate(id)}
              onCreateDelivery={openDeliveryFromDeviceAlert}
              onMute={(id, payload) => muteDeviceAlert.mutate({ id, payload })}
              onViewAll={() => setActiveTab("alerts")}
              title="Alert da Gestire"
            />
          )}

          {/* KPI grid with sparklines */}
          <OverviewKPIGrid
            monoTotal={device.counter_mono}
            colorTotal={device.counter_color}
            monoPerDay={consumptionStats?.monoPerDay ?? null}
            colorPerDay={consumptionStats?.colorPerDay ?? null}
            pageCoverage={device.page_coverage != null ? Number(device.page_coverage) : null}
            colorCoverage={device.color_coverage != null ? Number(device.color_coverage) : null}
            daysSpan={consumptionStats?.daysDiff}
            chartData={chartData}
            coverageSource={(device as any).coverage_source ?? null}
          />

          {/* Toner gauges */}
          <TonerGaugeStrip
            toners={{
              black: device.toner_black,
              cyan: device.toner_cyan,
              magenta: device.toner_magenta,
              yellow: device.toner_yellow,
            }}
            waste={device.waste_toner}
          />

          <CostPerPageCard
            mpsDeviceId={deviceId}
            deviceBrand={device.product_brand}
            deviceModel={device.product_model}
            companyId={device.company_id}
          />

          <SustainabilityCard
            monthlyMono={device.monthly_mono_volume}
            monthlyColor={device.monthly_color_volume}
            installDate={device.created_at}
          />

          {/* Toner Coverage panel */}
          <TonerCoveragePanel mpsDeviceId={deviceId} serialNumber={device.serial_number} />

          {/* CN Agent Technical Details (MIF) */}
          <CNAgentTechnicalDetails device={device} />

          {/* Storico Email automatiche inviate al cliente */}
          <ClientEmailCommunicationsPanel
            companyId={device.company_id}
            title="Email automatiche inviate al cliente"
          />

          {/* Extended Telemetry (HTTP scraping) */}
          <ExtendedTelemetryCards
            telemetry={(device as any).extended_telemetry}
            allSupplies={(device as any).extended_telemetry?.all_supplies}
          />
        </TabsContent>

        {/* === TAB: ALERT === */}
        <TabsContent value="alerts" className="space-y-4 mt-4">
          <AlertsToManagePanel
            alerts={unresolvedDeviceAlerts as any}
            onResolve={(id) => resolveDeviceAlert.mutate(id)}
            onCreateDelivery={openDeliveryFromDeviceAlert}
            onMute={(id, payload) => muteDeviceAlert.mutate({ id, payload })}
            title={`Alert da Gestire (${unresolvedDeviceAlerts.length})`}
            emptyMessage="Nessun alert da gestire per questo dispositivo"
          />

          {/* === Alert posticipati (muted) === */}
          {mutedDeviceAlerts.length > 0 && (
            <Card className="border-dashed">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2 text-muted-foreground">
                  <BellOff className="h-4 w-4" />
                  Alert posticipati ({mutedDeviceAlerts.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {mutedDeviceAlerts.map((a: any) => (
                    <div
                      key={a.id}
                      className="flex items-start gap-3 p-3 rounded-md border bg-muted/40"
                    >
                      <BellOff className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium">{a.title}</span>
                          <Badge variant="outline" className="text-xs">{a.severity}</Badge>
                          {a.alert_type && (
                            <Badge variant="secondary" className="text-[10px]">{a.alert_type}</Badge>
                          )}
                        </div>
                        {a.message && (
                          <p className="text-xs text-muted-foreground mt-0.5">{a.message}</p>
                        )}
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {a.muted_until && (
                            <Badge variant="outline" className="text-[10px] font-normal">
                              🔕 Fino al {format(new Date(a.muted_until), "dd/MM HH:mm", { locale: it })}
                            </Badge>
                          )}
                          {a.mute_below_percent !== null && a.mute_below_percent !== undefined && (
                            <Badge variant="outline" className="text-[10px] font-normal">
                              🔕 Sotto il {a.mute_below_percent}%
                            </Badge>
                          )}
                        </div>
                        {a.mute_reason && (
                          <p className="text-xs text-muted-foreground mt-1 italic">
                            "{a.mute_reason}"
                          </p>
                        )}
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => unmuteDeviceAlert.mutate(a.id)}
                        title="Riattiva alert ora"
                      >
                        <RotateCcw className="h-3 w-3 mr-1" />Riattiva
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {resolvedDeviceAlerts.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <button
                  type="button"
                  onClick={() => setShowResolvedAlerts((v) => !v)}
                  className="flex items-center justify-between w-full text-left hover:opacity-80 transition-opacity"
                >
                  <CardTitle className="text-sm flex items-center gap-2 text-muted-foreground">
                    <History className="h-4 w-4" />
                    Storico alert risolti ({resolvedDeviceAlerts.length})
                  </CardTitle>
                  <ChevronRight
                    className={cn(
                      "h-4 w-4 text-muted-foreground transition-transform",
                      showResolvedAlerts && "rotate-90",
                    )}
                  />
                </button>
              </CardHeader>
              {showResolvedAlerts && (
                <CardContent>
                  <div className="space-y-2">
                    {resolvedDeviceAlerts.map((a: any) => (
                      <div
                        key={a.id}
                        className="flex items-start gap-3 p-2.5 rounded-md border bg-muted/30 opacity-80"
                      >
                        <CheckCircle2 className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-medium">{a.title}</span>
                            <Badge variant="outline" className="text-xs">{a.severity}</Badge>
                          </div>
                          {a.message && (
                            <p className="text-xs text-muted-foreground mt-0.5">{a.message}</p>
                          )}
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Creato: {format(new Date(a.created_at), "dd/MM/yyyy HH:mm", { locale: it })}
                            {a.resolved_at && (
                              <> • Risolto: {format(new Date(a.resolved_at), "dd/MM/yyyy HH:mm", { locale: it })}</>
                            )}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              )}
            </Card>
          )}
        </TabsContent>

        {/* === TAB: STORICO === */}
        <TabsContent value="storico" className="space-y-4 mt-4">
          {/* 1. Letture contatori (tabella dettagliata) */}
          <DeviceCounterReadingsTable deviceId={deviceId} />

          {/* 2. Storico contatori (grafico) */}
          <Card className="border-2 shadow-md">
            <CardHeader className="pb-3 bg-gradient-to-r from-primary/10 to-transparent border-b">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <CardTitle className="text-base font-bold flex items-center gap-2">
                  <Activity className="h-5 w-5 text-primary" />
                  Storico contatori
                  <AnomalyBadge anomalies={counterAnomalies} />
                </CardTitle>
                <div className="flex items-center gap-2">
                  <ChartBookmarksManager mpsDeviceId={deviceId} companyId={device.company_id} />
                  <Select value={days} onValueChange={setDays}>
                    <SelectTrigger className="w-[110px] h-9 font-semibold"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="7">7 giorni</SelectItem>
                      <SelectItem value="30">30 giorni</SelectItem>
                      <SelectItem value="90">90 giorni</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              {chartData.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">Nessun dato storico</p>
              ) : (
                <>
                  {(() => {
                    const firstMono = chartData.find((d: any) => d.counter_mono != null)?.counter_mono ?? null;
                    const lastMono = [...chartData].reverse().find((d: any) => d.counter_mono != null)?.counter_mono ?? null;
                    const firstColor = chartData.find((d: any) => d.counter_color != null)?.counter_color ?? null;
                    const lastColor = [...chartData].reverse().find((d: any) => d.counter_color != null)?.counter_color ?? null;
                    const deltaMono = firstMono != null && lastMono != null ? lastMono - firstMono : null;
                    const deltaColor = firstColor != null && lastColor != null ? lastColor - firstColor : null;
                    return (
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                        <div className="rounded-lg border-2 border-foreground/20 bg-foreground/5 p-3">
                          <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Mono attuale</div>
                          <div className="text-xl font-mono font-bold text-foreground mt-1">{lastMono?.toLocaleString() ?? "—"}</div>
                        </div>
                        <div className="rounded-lg border-2 border-foreground/20 bg-foreground/5 p-3">
                          <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Δ Mono periodo</div>
                          <div className="text-xl font-mono font-bold text-foreground mt-1">+{deltaMono?.toLocaleString() ?? "—"}</div>
                        </div>
                        <div className="rounded-lg border-2 border-primary/30 bg-primary/5 p-3">
                          <div className="text-xs font-bold uppercase tracking-wide text-primary">Colore attuale</div>
                          <div className="text-xl font-mono font-bold text-primary mt-1">{lastColor?.toLocaleString() ?? "—"}</div>
                        </div>
                        <div className="rounded-lg border-2 border-primary/30 bg-primary/5 p-3">
                          <div className="text-xs font-bold uppercase tracking-wide text-primary">Δ Colore periodo</div>
                          <div className="text-xl font-mono font-bold text-primary mt-1">+{deltaColor?.toLocaleString() ?? "—"}</div>
                        </div>
                      </div>
                    );
                  })()}
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fontWeight: 600 }} />
                      <YAxis tick={{ fontSize: 11, fontWeight: 600 }} tickFormatter={(v: number) => v >= 1000 ? `${(v/1000).toFixed(0)}k` : String(v)} />
                      <Tooltip
                        contentStyle={{ background: "hsl(var(--card))", border: "2px solid hsl(var(--border))", borderRadius: 8, fontSize: 13, fontWeight: 600 }}
                        formatter={(value: any) => value?.toLocaleString()}
                      />
                      <Legend wrapperStyle={{ fontSize: 13, fontWeight: 700, paddingTop: 8 }} />
                      <Line type="monotone" dataKey="counter_mono" name="Mono (B/N)" stroke="hsl(var(--foreground))" strokeWidth={3} dot={{ r: 3 }} activeDot={{ r: 6 }} />
                      <Line type="monotone" dataKey="counter_color" name="Colore" stroke="hsl(var(--primary))" strokeWidth={3} dot={{ r: 3 }} activeDot={{ r: 6 }} />
                      {bookmarksInRange.map((b) => {
                        const target = new Date(b.bookmark_date).getTime();
                        let closest = chartData[0];
                        let minDiff = Infinity;
                        for (const d of chartData) {
                          const t = new Date(readings.find((r: any) => format(new Date(r.reading_at), "dd/MM HH:mm") === d.date)?.reading_at || 0).getTime();
                          const diff = Math.abs(t - target);
                          if (diff < minDiff) { minDiff = diff; closest = d; }
                        }
                        return (
                          <ReferenceLine
                            key={b.id}
                            x={closest?.date}
                            stroke="hsl(var(--primary))"
                            strokeDasharray="4 2"
                            strokeWidth={2}
                            label={{ value: `📌 ${b.label.substring(0, 18)}`, position: "top", fontSize: 11, fontWeight: 700, fill: "hsl(var(--primary))" }}
                          />
                        );
                      })}
                    </LineChart>
                  </ResponsiveContainer>
                </>
              )}
            </CardContent>
          </Card>

          {/* 3. Storico livelli toner */}
          <Card className="border-2 shadow-md">
            <CardHeader className="pb-3 bg-gradient-to-r from-primary/10 to-transparent border-b">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Palette className="h-5 w-5 text-primary" />
                Storico livelli toner
                <AnomalyBadge anomalies={tonerAnomalies} />
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              {chartData.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">Nessun dato</p>
              ) : (
                <>
                  {(() => {
                    const last: any = [...chartData].reverse().find((d: any) => d.toner_black != null || d.toner_cyan != null || d.toner_magenta != null || d.toner_yellow != null) || chartData[chartData.length - 1];
                    const tonerInfo = [
                      { key: "toner_black", label: "K (Nero)", color: "hsl(0 0% 15%)" },
                      { key: "toner_cyan", label: "C (Ciano)", color: "hsl(190 90% 45%)" },
                      { key: "toner_magenta", label: "M (Magenta)", color: "hsl(325 85% 55%)" },
                      { key: "toner_yellow", label: "Y (Giallo)", color: "hsl(48 100% 50%)" },
                    ];
                    return (
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                        {tonerInfo.map(t => {
                          const lvl = last?.[t.key];
                          const isLow = lvl != null && lvl <= 15;
                          return (
                            <div key={t.key} className={`rounded-lg border-2 p-3 ${isLow ? "border-destructive bg-destructive/10" : "border-foreground/15 bg-muted/30"}`}>
                              <div className="flex items-center gap-2 mb-1">
                                <div className="h-3 w-3 rounded-full ring-2 ring-foreground/20" style={{ background: t.color }} />
                                <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{t.label}</div>
                              </div>
                              <div className={`text-xl font-mono font-bold ${isLow ? "text-destructive" : "text-foreground"}`}>
                                {lvl != null ? `${lvl}%` : "—"}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                  <ResponsiveContainer width="100%" height={300}>
                    <AreaChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                      <defs>
                        <linearGradient id="tk" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="hsl(0 0% 15%)" stopOpacity={0.5}/><stop offset="95%" stopColor="hsl(0 0% 15%)" stopOpacity={0.05}/></linearGradient>
                        <linearGradient id="tc" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="hsl(190 90% 45%)" stopOpacity={0.5}/><stop offset="95%" stopColor="hsl(190 90% 45%)" stopOpacity={0.05}/></linearGradient>
                        <linearGradient id="tm" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="hsl(325 85% 55%)" stopOpacity={0.5}/><stop offset="95%" stopColor="hsl(325 85% 55%)" stopOpacity={0.05}/></linearGradient>
                        <linearGradient id="ty" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="hsl(48 100% 50%)" stopOpacity={0.5}/><stop offset="95%" stopColor="hsl(48 100% 50%)" stopOpacity={0.05}/></linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fontWeight: 600 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11, fontWeight: 600 }} tickFormatter={(v: number) => `${v}%`} />
                      <Tooltip
                        contentStyle={{ background: "hsl(var(--card))", border: "2px solid hsl(var(--border))", borderRadius: 8, fontSize: 13, fontWeight: 600 }}
                        formatter={(value: any) => value != null ? `${value}%` : "—"}
                      />
                      <Legend wrapperStyle={{ fontSize: 13, fontWeight: 700, paddingTop: 8 }} />
                      <ReferenceLine y={15} stroke="hsl(var(--destructive))" strokeDasharray="4 2" strokeWidth={2} label={{ value: "Soglia critica 15%", position: "right", fontSize: 11, fontWeight: 700, fill: "hsl(var(--destructive))" }} />
                      <Area type="monotone" dataKey="toner_black" name="Nero (K)" stroke="hsl(0 0% 15%)" fill="url(#tk)" strokeWidth={2.5} dot={false} />
                      <Area type="monotone" dataKey="toner_cyan" name="Ciano (C)" stroke="hsl(190 90% 45%)" fill="url(#tc)" strokeWidth={2.5} dot={false} />
                      <Area type="monotone" dataKey="toner_magenta" name="Magenta (M)" stroke="hsl(325 85% 55%)" fill="url(#tm)" strokeWidth={2.5} dot={false} />
                      <Area type="monotone" dataKey="toner_yellow" name="Giallo (Y)" stroke="hsl(48 100% 50%)" fill="url(#ty)" strokeWidth={2.5} dot={false} />
                    </AreaChart>
                  </ResponsiveContainer>
                </>
              )}
            </CardContent>
          </Card>

          {/* 4. Timeline eventi */}
          <UnifiedEventTimeline mpsDeviceId={deviceId} serialNumber={device.serial_number} days={parseInt(days)} />

          {/* 5. Storico messaggi pannello */}
          <PanelMessageHistory
            mpsDeviceId={deviceId}
            machineId={device.machine_id}
            serialNumber={device.serial_number}
            limit={150}
          />
        </TabsContent>

        {/* === TAB: CONSEGNE === */}
        <TabsContent value="consegne" className="space-y-4 mt-4">

          <SupplyInstallationsCard mpsDeviceId={deviceId} companyId={device.company_id} />

          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm flex items-center gap-2"><Truck className="h-4 w-4" />Storico consegne</CardTitle>
                <Button size="sm" variant="outline" onClick={() => setDeliveryOpen(true)}><Plus className="h-3 w-3 mr-1" />Aggiungi</Button>
              </div>
            </CardHeader>
            <CardContent>
              {deliveries.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">Nessuna consegna</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tipo</TableHead>
                      <TableHead>Materiale</TableHead>
                      <TableHead>Qtà</TableHead>
                      <TableHead>Ticket</TableHead>
                      <TableHead>Stato</TableHead>
                      <TableHead>Installato</TableHead>
                      <TableHead>Comportamento</TableHead>
                      <TableHead>DDT</TableHead>
                      <TableHead>Operatore</TableHead>
                      <TableHead>Data e ora</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {deliveries.map((d: any) => (
                      <TableRow key={d.id}>
                        <TableCell><Badge variant="outline">{(d as any).delivery_type === "scorta" ? "📦 Scorta" : "🚀 Anticipo"}</Badge></TableCell>
                        <TableCell className="text-sm">{d.supply_name || d.supply_type}</TableCell>
                        <TableCell>{d.quantity}</TableCell>
                        <TableCell>
                          {(d as any).tickets ? (
                            <Badge
                              variant="outline"
                              className="text-xs font-mono cursor-pointer hover:bg-primary/10"
                              onClick={() => navigate(`/ticket/${(d as any).tickets.id}`)}
                              title="Apri ticket"
                            >
                              🎫 {(d as any).tickets.ticket_number}
                            </Badge>
                          ) : <span className="text-xs text-muted-foreground">—</span>}
                        </TableCell>
                        <TableCell>
                          <Badge variant={d.status === "delivered" ? "default" : d.status === "shipped" ? "secondary" : "outline"}>
                            {d.status === "pending" ? "In attesa" : d.status === "shipped" ? "Spedito" : "Consegnato"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {(d as any).toner_installed ? (
                            <Badge
                              className="bg-success text-success-foreground text-xs cursor-help"
                              title={(d as any).installed_at
                                ? `Auto-rilevato dal sistema il ${format(new Date((d as any).installed_at), "dd/MM/yyyy HH:mm")}`
                                : "Installato"}
                            >
                              ✓ {(d as any).installed_at ? "Auto-rilevato" : "Installato"}
                            </Badge>
                          ) : <span className="text-xs text-muted-foreground">Da installare</span>}
                        </TableCell>
                        <TableCell>
                          <InstallationBehaviorBadge
                            behavior={(d as any).installation_behavior}
                            levelBefore={(d as any).level_before_install}
                            levelAfter={(d as any).level_after_install}
                          />
                        </TableCell>
                        <TableCell className="text-xs">
                          {d.ddt_number ? (
                            <div className="flex flex-col">
                              <span className="font-mono">📄 {d.ddt_number}</span>
                              {d.ddt_date && <span className="text-muted-foreground">{format(new Date(d.ddt_date), "dd/MM/yyyy")}</span>}
                            </div>
                          ) : <span className="text-muted-foreground">—</span>}
                        </TableCell>
                        <TableCell className="text-xs">
                          {d.created_by && deviceEmployeesMap[d.created_by]
                            ? <span className="text-foreground">👤 {deviceEmployeesMap[d.created_by]}</span>
                            : <span className="text-muted-foreground">—</span>}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {d.created_at ? (
                            <div className="flex flex-col">
                              <span>{format(new Date(d.created_at), "dd/MM/yyyy")}</span>
                              <span className="text-[10px]">{format(new Date(d.created_at), "HH:mm")}</span>
                            </div>
                          ) : "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <TonerWasteCard mpsDeviceId={deviceId} />
        </TabsContent>

        {/* === TAB: AI & ANALISI === */}
        <TabsContent value="ai" className="space-y-4 mt-4">
          <AIDeviceSuggestions mpsDeviceId={deviceId} />
          <div className="grid lg:grid-cols-2 gap-4">
            <TwinDeviceComparison
              mpsDeviceId={deviceId}
              productBrand={device.product_brand}
              productModel={device.product_model}
              monthlyMono={device.monthly_mono_volume}
              monthlyColor={device.monthly_color_volume}
              pageCoverage={device.page_coverage != null ? Number(device.page_coverage) : null}
              colorCoverage={device.color_coverage != null ? Number(device.color_coverage) : null}
            />
            <InterventionImpactSnapshot machineId={device.machine_id} mpsDeviceId={deviceId} />
          </div>
        </TabsContent>

        {/* === TAB: CLIENTE === */}
        <TabsContent value="cliente" className="space-y-4 mt-4">
          <div className="grid lg:grid-cols-2 gap-4">
            <CustomerPortalPreview
              machineId={device.machine_id}
              serialNumber={device.serial_number}
              brand={device.product_brand}
              model={device.product_model}
              customerDescription={device.customer_description}
              monthlyMono={device.monthly_mono_volume}
              monthlyColor={device.monthly_color_volume}
              tonerLevels={{
                black: device.toner_black,
                cyan: device.toner_cyan,
                magenta: device.toner_magenta,
                yellow: device.toner_yellow,
              }}
              status={(device as any).status || (device as any).device_status || null}
            />
            <DeviceCustomerFeedback machineId={device.machine_id} />
          </div>
          <DeviceCommunicationsLog
            machineId={device.machine_id}
            serialNumber={device.serial_number}
          />
          <DeviceLocationMap machineId={device.machine_id} clientId={null} />
        </TabsContent>

        {/* === TAB: AVANZATE === */}
        <TabsContent value="avanzate" className="space-y-4 mt-4">
          <DigitalTwin3D
            brand={device.product_brand}
            model={device.product_model}
            toner={{
              black: device.toner_black,
              cyan: device.toner_cyan,
              magenta: device.toner_magenta,
              yellow: device.toner_yellow,
            }}
            drum={{
              black: (device as any).drum_black,
              cyan: (device as any).drum_cyan,
              magenta: (device as any).drum_magenta,
              yellow: (device as any).drum_yellow,
            }}
            wasteToner={(device as any).waste_toner}
            status={(device as any).status || (device as any).device_status || null}
          />
          <DeviceVoiceNotes mpsDeviceId={deviceId} serialNumber={device.serial_number} />
          <DeviceJobLog serialNumber={device.serial_number} mpsDeviceId={deviceId} />
        </TabsContent>

        {/* === TAB: SICUREZZA === */}
        <TabsContent value="sicurezza" className="space-y-4 mt-4">
          <div className="grid lg:grid-cols-3 gap-4">
            <FirmwareTrackingCard
              mpsDeviceId={deviceId}
              brand={device.product_brand}
              model={device.product_model}
              firmwareVersion={(device as any).firmware_version || (device as any).firmware || null}
              companyId={device.company_id}
            />
            <PrivacyModeToggle mpsDeviceId={deviceId} companyId={device.company_id} />
            <DeviceAuditTrail mpsDeviceId={deviceId} />
          </div>
        </TabsContent>
      </Tabs>

      {/* === DIALOGS === */}
      <TopAccessDialog
        open={topAccessOpen}
        onOpenChange={setTopAccessOpen}
        ipAddress={device.ip_address || ""}
        deviceName={`${device.product_brand} ${device.product_model}`}
        mpsDeviceId={deviceId}
      />

      <DeliveryDialog
        open={deliveryOpen}
        onOpenChange={(o) => { setDeliveryOpen(o); if (!o) setDeliveryPrefill(null); }}
        prefill={deliveryPrefill ?? { serial_number: device.serial_number || "", device_model: device.product_model || "", device_brand: device.product_brand || "", mps_device_id: deviceId }}
      />

      <TicketFormDialog
        open={ticketDialogOpen}
        onOpenChange={setTicketDialogOpen}
        prefill={{
          machineId: device.machine_id || null,
          serialNumber: device.serial_number || null,
          subject: device.serial_number
            ? `Intervento dispositivo ${device.product_brand || ""} ${device.product_model || ""} (S/N ${device.serial_number})`.trim()
            : undefined,
        }}
      />

      <DeviceQRLabelDialog
        open={qrLabelOpen}
        onOpenChange={setQrLabelOpen}
        device={{
          mps_device_id: deviceId,
          serial_number: device.serial_number,
          product_brand: device.product_brand,
          product_model: device.product_model,
          customer_description: device.customer_description,
          ip_address: device.ip_address,
        }}
      />
    </div>
  );
}

// ——— Dashboard Tab ———
function DashboardTab({ onDeviceClick }: { onDeviceClick: (id: string) => void }) {
  const [sourceFilter, setSourceFilter] = useState<"all" | "agent" | "mps" | "offline" | "no-comm">("all");
  const [topAccessDevice, setTopAccessDevice] = useState<{ ip: string; name: string; mpsId: string } | null>(null);

  const { data: devices = [], isLoading } = useQuery({
    queryKey: ["mps-devices-dashboard"],
    queryFn: async () => {
      const { data, error } = await supabase.from("mps_device_cache").select("*").order("last_update", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    refetchInterval: 15000,
  });

  const { data: agents = [] } = useQuery({
    queryKey: ["agent-instances-dash"],
    queryFn: async () => {
      const { data } = await supabase.from("agent_instances").select("id, hostname, status, last_heartbeat, scan_interval_minutes");
      return data || [];
    },
    refetchInterval: 30000,
  });

  // Classify devices
  const classifiedDevices = useMemo(() => {
    const now = Date.now();
    return devices.map((d: any) => {
      const isFromAgent = d.mps_device_id?.startsWith("agent-");
      const lastUpdate = d.last_update ? new Date(d.last_update).getTime() : 0;
      const minutesSinceUpdate = (now - lastUpdate) / (1000 * 60);
      // Not communicating if last update > 60 min for agent devices, or is_offline
      const isNotCommunicating = d.is_offline || (isFromAgent && minutesSinceUpdate > 60) || (!isFromAgent && minutesSinceUpdate > 120);

      // Find which agent owns it
      let agentInfo = null;
      if (isFromAgent) {
        const agentIdFromDevice = d.mps_device_id.split("-").slice(1, 6).join("-");
        agentInfo = agents.find((a: any) => d.mps_device_id.includes(a.id));
      }

      return {
        ...d,
        source: isFromAgent ? "agent" as const : "mps" as const,
        isNotCommunicating,
        agentInfo,
        minutesSinceUpdate: Math.round(minutesSinceUpdate),
      };
    });
  }, [devices, agents]);

  const agentDevices = classifiedDevices.filter(d => d.source === "agent");
  const mpsDevices = classifiedDevices.filter(d => d.source === "mps");
  const offlineDevices = classifiedDevices.filter(d => d.is_offline);
  const notCommDevices = classifiedDevices.filter(d => d.isNotCommunicating && !d.is_offline);
  const lowToner = classifiedDevices.filter(d => [d.toner_black, d.toner_cyan, d.toner_magenta, d.toner_yellow].some((v: any) => v != null && v <= 10));

  const filteredDevices = sourceFilter === "all" ? classifiedDevices
    : sourceFilter === "agent" ? agentDevices
    : sourceFilter === "mps" ? mpsDevices
    : sourceFilter === "offline" ? offlineDevices
    : notCommDevices;

  if (isLoading) return <p className="text-muted-foreground p-4">Caricamento dashboard...</p>;

  return (
    <div className="space-y-4">
      {/* Stats cards */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        <Card className={`cursor-pointer transition-all ${sourceFilter === "all" ? "ring-2 ring-primary" : "hover:bg-accent/50"}`} onClick={() => setSourceFilter("all")}>
          <CardContent className="pt-4 pb-3">
            <div className="text-2xl font-bold">{classifiedDevices.length}</div>
            <div className="text-xs text-muted-foreground">Totale dispositivi</div>
          </CardContent>
        </Card>
        <Card className={`cursor-pointer transition-all ${sourceFilter === "agent" ? "ring-2 ring-primary" : "hover:bg-accent/50"}`} onClick={() => setSourceFilter("agent")}>
          <CardContent className="pt-4 pb-3">
            <div className="text-2xl font-bold text-blue-600">{agentDevices.length}</div>
            <div className="text-xs text-muted-foreground">🖥️ CN Agent</div>
          </CardContent>
        </Card>
        <Card className={`cursor-pointer transition-all ${sourceFilter === "mps" ? "ring-2 ring-primary" : "hover:bg-accent/50"}`} onClick={() => setSourceFilter("mps")}>
          <CardContent className="pt-4 pb-3">
            <div className="text-2xl font-bold text-purple-600">{mpsDevices.length}</div>
            <div className="text-xs text-muted-foreground">☁️ MPS Monitor</div>
          </CardContent>
        </Card>
        <Card className={`cursor-pointer transition-all ${sourceFilter === "offline" ? "ring-2 ring-primary" : "hover:bg-accent/50"}`} onClick={() => setSourceFilter("offline")}>
          <CardContent className="pt-4 pb-3">
            <div className="text-2xl font-bold text-destructive">{offlineDevices.length}</div>
            <div className="text-xs text-muted-foreground">Offline</div>
          </CardContent>
        </Card>
        <Card className={`cursor-pointer transition-all ${sourceFilter === "no-comm" ? "ring-2 ring-primary" : "hover:bg-accent/50"}`} onClick={() => setSourceFilter("no-comm")}>
          <CardContent className="pt-4 pb-3">
            <div className="text-2xl font-bold text-orange-500">{notCommDevices.length}</div>
            <div className="text-xs text-muted-foreground">⚠ Non comunica</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="text-2xl font-bold text-yellow-600">{lowToner.length}</div>
            <div className="text-xs text-muted-foreground">Toner basso</div>
          </CardContent>
        </Card>
      </div>

      {filteredDevices.length === 0 ? (
        <Card><CardContent className="py-8 text-center text-muted-foreground">
          <Printer className="h-12 w-12 mx-auto mb-2 opacity-30" />
          <p>{sourceFilter === "all" ? "Nessun dispositivo. Installa un agent per iniziare." : "Nessun dispositivo in questa categoria."}</p>
        </CardContent></Card>
      ) : (
        <Card><CardContent className="pt-4">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Stato</TableHead>
                  <TableHead>Sorgente</TableHead>
                  <TableHead>Modello</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>IP</TableHead>
                  <TableHead>Seriale</TableHead>
                  <TableHead>Mono</TableHead>
                  <TableHead>Colore</TableHead>
                  <TableHead>K</TableHead><TableHead>C</TableHead><TableHead>M</TableHead><TableHead>Y</TableHead>
                  <TableHead>Aggiornato</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredDevices.map((d: any) => (
                  <TableRow
                    key={d.mps_device_id}
                    className={`cursor-pointer hover:bg-accent/50 ${d.isNotCommunicating ? "opacity-60" : ""}`}
                    onClick={() => onDeviceClick(d.mps_device_id)}
                  >
                    <TableCell>
                      {d.is_offline ? (
                        <Badge variant="destructive" className="text-xs"><WifiOff className="h-3 w-3 mr-1" />Offline</Badge>
                      ) : d.isNotCommunicating ? (
                        <Badge variant="secondary" className="text-xs bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400"><AlertTriangle className="h-3 w-3 mr-1" />No comm</Badge>
                      ) : (
                        <Badge className="bg-green-600 text-white text-xs"><Wifi className="h-3 w-3 mr-1" />Online</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {d.source === "agent" ? (
                        <Badge variant="outline" className="text-xs border-blue-300 text-blue-700 dark:text-blue-400">
                          <Monitor className="h-3 w-3 mr-1" />Agent
                          {d.agentInfo?.hostname && <span className="ml-1 opacity-70">({d.agentInfo.hostname})</span>}
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-xs border-purple-300 text-purple-700 dark:text-purple-400">
                          <Activity className="h-3 w-3 mr-1" />MPS
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="font-medium text-sm max-w-[180px] truncate">{d.product_model || "—"}</TableCell>
                    <TableCell className="text-xs max-w-[140px] truncate text-muted-foreground">{d.customer_description || "—"}</TableCell>
                    <TableCell className="font-mono text-xs">{d.ip_address || "—"}</TableCell>
                    <TableCell className="font-mono text-xs">{d.serial_number || "—"}</TableCell>
                    <TableCell className="text-sm">{d.counter_mono?.toLocaleString() ?? "—"}</TableCell>
                    <TableCell className="text-sm">{d.counter_color?.toLocaleString() ?? "—"}</TableCell>
                    <TableCell><TonerBar level={d.toner_black} color="bg-gray-800" /></TableCell>
                    <TableCell><TonerBar level={d.toner_cyan} color="bg-cyan-500" /></TableCell>
                    <TableCell><TonerBar level={d.toner_magenta} color="bg-pink-500" /></TableCell>
                    <TableCell><TonerBar level={d.toner_yellow} color="bg-yellow-400" /></TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {d.last_update ? formatDistanceToNow(new Date(d.last_update), { addSuffix: true, locale: it }) : "—"}
                    </TableCell>
                    <TableCell className="flex gap-1">
                      {d.ip_address && (
                        <Button size="icon" variant="ghost" title="Top Access" onClick={(e) => { e.stopPropagation(); setTopAccessDevice({ ip: d.ip_address, name: `${d.product_brand} ${d.product_model}`, mpsId: d.mps_device_id }); }}>
                          <Globe className="h-4 w-4" />
                        </Button>
                      )}
                      <Button size="icon" variant="ghost" onClick={(e) => { e.stopPropagation(); onDeviceClick(d.mps_device_id); }}>
                        <Eye className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent></Card>
      )}

      {topAccessDevice && (
        <TopAccessDialog
          open={!!topAccessDevice}
          onOpenChange={(open) => { if (!open) setTopAccessDevice(null); }}
          ipAddress={topAccessDevice.ip}
          deviceName={topAccessDevice.name}
          mpsDeviceId={topAccessDevice.mpsId}
        />
      )}
    </div>
  );
}

// ——— Generate Code Button ———
function GenerateCodeButton() {
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const generateCode = async () => {
    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke("agent-data-ingest/generate-code", { method: "POST" });
      if (error) throw error;
      if (data?.code) { setGeneratedCode(data.code); toast.success("Codice generato!"); }
      else throw new Error(data?.error || "Errore");
    } catch (err: any) { toast.error(err.message); }
    setIsGenerating(false);
  };

  return (
    <div className="space-y-3">
      {!generatedCode ? (
        <Button onClick={generateCode} disabled={isGenerating} className="w-full">
          {isGenerating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Key className="h-4 w-4 mr-2" />}
          {isGenerating ? "Generazione..." : "Genera codice attivazione"}
        </Button>
      ) : (
        <div className="space-y-3">
          <div className="bg-muted rounded-xl p-4 text-center">
            <p className="text-xs text-muted-foreground mb-1">Codice attivazione</p>
            <p className="text-3xl font-mono font-bold tracking-widest">{generatedCode}</p>
            <p className="text-xs text-muted-foreground mt-2">Valido 24 ore • Uso singolo</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => { navigator.clipboard.writeText(generatedCode); setCopied(true); toast.success("Copiato!"); setTimeout(() => setCopied(false), 2000); }}>
              <Copy className="h-4 w-4 mr-2" />{copied ? "Copiato!" : "Copia"}
            </Button>
            <Button variant="outline" onClick={() => setGeneratedCode(null)}><Key className="h-4 w-4 mr-2" />Nuovo</Button>
          </div>
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => {
              const cmd = `CN-Agent-Headless-Setup-latest.exe /S /CODE=${generatedCode}`;
              navigator.clipboard.writeText(cmd);
              setCopiedCmd(true);
              toast.success("Comando installer copiato!");
              setTimeout(() => setCopiedCmd(false), 2000);
            }}
            title="Copia il comando di installazione silenziosa con pre-attivazione (utile per RMM/GPO)"
          >
            <Copy className="h-4 w-4 mr-2" />
            {copiedCmd ? "Comando copiato!" : "Copia comando installer (silent + pre-attivazione)"}
          </Button>
          <p className="text-[11px] text-muted-foreground text-center leading-relaxed px-1">
            Il cliente esegue l'installer con questo comando: l'agent si attiva da solo,
            nessun codice da inserire manualmente.
          </p>
        </div>
      )}
    </div>
  );
}

// ——— Email Settings for Agent ———
function AgentEmailSettings({ agent }: { agent: any }) {
  const queryClient = useQueryClient();
  const [emails, setEmails] = useState((agent.alert_notification_emails || []).join("\n"));

  const save = useMutation({
    mutationFn: async () => {
      const emailList = emails.split("\n").map(e => e.trim()).filter(Boolean);
      const { error } = await supabase.from("agent_instances").update({ alert_notification_emails: emailList } as any).eq("id", agent.id);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["agent-instances"] }); toast.success("Email di alert aggiornate!"); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="space-y-2">
      <Label className="flex items-center gap-2"><Mail className="h-4 w-4" />Email notifiche offline (una per riga)</Label>
      <Textarea value={emails} onChange={e => setEmails(e.target.value)} rows={3} placeholder="tecnico@azienda.it&#10;admin@azienda.it" className="font-mono text-sm" />
      <Button size="sm" onClick={() => save.mutate()} disabled={save.isPending}>
        {save.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Mail className="h-4 w-4 mr-2" />}
        Salva email alert
      </Button>
    </div>
  );
}

// ——— Main Component ———
export default function AgentManagement() {
  const { currentCompany } = useCompanyContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [selectedAgent, setSelectedAgent] = useState<any | null>(null);
  const [configOpen, setConfigOpen] = useState(false);
  const [scanInterval, setScanInterval] = useState(15);
  const [manualIps, setManualIps] = useState("");
  const [deliveryOpen, setDeliveryOpen] = useState(false);
  const [deliveryPrefill, setDeliveryPrefill] = useState<any>(null);
  const [globalScanLoading, setGlobalScanLoading] = useState(false);
  const [deliveriesFilters, setDeliveriesFilters] = useState<DeliveriesFilters>(DEFAULT_FILTERS);

  const { data: agents = [], isLoading } = useQuery({
    queryKey: ["agent-instances", currentCompany?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("agent_instances").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!currentCompany?.id,
    refetchInterval: 30000,
  });

  const { data: alerts = [] } = useQuery({
    queryKey: ["agent-alerts", currentCompany?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("agent_alerts").select("*").is("resolved_at", null).order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      return data || [];
    },
    enabled: !!currentCompany?.id,
    refetchInterval: 30000,
  });

  const { data: deliveries = [] } = useQuery({
    queryKey: ["agent-deliveries", currentCompany?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("agent_supply_deliveries").select("*, tickets(id, ticket_number, status)").order("created_at", { ascending: false }).limit(500);
      if (error) throw error;
      return data || [];
    },
    enabled: !!currentCompany?.id,
  });

  // Mappa user_id -> nome operatore (per visualizzare il responsabile della consegna)
  const { data: employeesMap = {} } = useQuery({
    queryKey: ["employees-name-map"],
    queryFn: async () => {
      const { data } = await supabase.from("employees").select("user_id, first_name, last_name");
      const map: Record<string, string> = {};
      (data || []).forEach((e: any) => {
        if (e.user_id) map[e.user_id] = `${e.first_name || ""} ${e.last_name || ""}`.trim();
      });
      return map;
    },
  });

  const { data: latestAgentVersion } = useQuery({
    queryKey: ["agent-latest-version"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agent_versions")
        .select("version, download_url, created_at, release_notes")
        .eq("channel", "stable")
        .eq("is_latest", true)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (!currentCompany?.id) return;
    const channel = supabase.channel("agent-alerts-realtime")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "agent_alerts" }, () => {
        queryClient.invalidateQueries({ queryKey: ["agent-alerts"] });
      }).subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [currentCompany?.id, queryClient]);

  const deleteAgent = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("agent_instances").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["agent-instances"] }); toast.success("Agent rimosso"); },
  });

  const resolveAlert = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("agent_alerts").update({ resolved_at: new Date().toISOString(), is_read: true } as any).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["agent-alerts"] }); toast.success("Alert risolto"); },
  });

  const updateDeliveryStatus = useMutation({
    mutationFn: async ({ id, status, toner_installed }: { id: string; status?: string; toner_installed?: boolean }) => {
      const update: any = {};
      if (status) update.status = status;
      if (toner_installed !== undefined) {
        update.toner_installed = toner_installed;
        if (toner_installed) update.installed_at = new Date().toISOString();
      }
      if (status === "delivered") update.delivered_date = new Date().toISOString();
      const { error } = await supabase.from("agent_supply_deliveries").update(update).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["agent-deliveries"] }); queryClient.invalidateQueries({ queryKey: ["device-deliveries"] }); toast.success("Aggiornato!"); },
  });

  const updateConfig = useMutation({
    mutationFn: async ({ id, scan_interval_minutes, manual_ips }: { id: string; scan_interval_minutes: number; manual_ips: string[] }) => {
      const { error } = await supabase.from("agent_instances").update({ scan_interval_minutes, manual_ips } as any).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["agent-instances"] }); toast.success("Configurazione aggiornata"); setConfigOpen(false); },
  });

  const isOnline = (agent: any) => {
    return getAgentLiveStatus(agent) === "online";
  };

  const openDeliveryFromAlert = (alert: any) => {
    const details = alert.details || {};
    const supplyType = alert.alert_type === "toner_low" || alert.alert_type === "toner_critical"
      ? "toner"
      : alert.alert_type === "waste_full"
      ? "waste_toner"
      : alert.alert_type?.includes("drum")
      ? "drum"
      : "altro";
    setDeliveryPrefill({
      serial_number: alert.serial_number || "",
      device_model: details.device_model || "",
      mps_device_id: alert.mps_device_id || "",
      supply_type: supplyType,
      supply_name: details.toner_color ? `Toner ${details.toner_color}` : "",
      alert_id: alert.id,
      alert_title: alert.title,
      alert_color: details.toner_color || details.color || "",
      alert_severity: alert.severity || "warning",
    });
    setDeliveryOpen(true);
  };

  const isAlertMutedGlobal = (a: any) => {
    const nowMs = Date.now();
    const mutedByTime = a.muted_until && new Date(a.muted_until).getTime() > nowMs;
    const mutedByPercent = a.mute_below_percent !== null && a.mute_below_percent !== undefined;
    return mutedByTime || mutedByPercent;
  };
  const unresolvedAlerts = alerts.filter((a: any) => !a.resolved_at && !isAlertMutedGlobal(a));
  const mutedAlerts = alerts.filter((a: any) => !a.resolved_at && isAlertMutedGlobal(a));
  const criticalAlerts = unresolvedAlerts.filter((a: any) => a.severity === "critical");
  const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

  const triggerScanAllAgents = async () => {
    const onlineAgents = agents.filter(isOnline);
    if (onlineAgents.length === 0) {
      toast.error("Nessun agent online");
      return;
    }
    setGlobalScanLoading(true);
    try {
      const results = await Promise.allSettled(
        onlineAgents.map((a: any) =>
          supabase.functions.invoke("agent-trigger-scan", {
            body: { agent_instance_id: a.id },
          })
        )
      );
      const ok = results.filter((r) => r.status === "fulfilled" && !(r.value as any)?.error).length;
      toast.success(`Scan richiesto a ${ok}/${onlineAgents.length} agent`, {
        description: "Gli agent eseguiranno lo scan al prossimo heartbeat (~60s).",
      });
      setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: ["agent-instances"] });
        queryClient.invalidateQueries({ queryKey: ["mps-devices-dashboard"] });
      }, 30000);
    } catch (e: any) {
      toast.error("Errore invio comando", { description: e.message });
    } finally {
      setGlobalScanLoading(false);
    }
  };

  // If viewing a device detail, show that instead
  if (selectedDeviceId) {
    return <DeviceDetailView deviceId={selectedDeviceId} onBack={() => setSelectedDeviceId(null)} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2"><Monitor className="h-5 w-5 sm:h-6 sm:w-6 flex-shrink-0" /><span className="truncate">CN Agent</span></h1>
          <p className="text-xs sm:text-sm text-muted-foreground">Monitoraggio stampanti, alert, consegne e storico</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button
            onClick={triggerScanAllAgents}
            disabled={globalScanLoading}
            size="sm"
            className="font-semibold gap-1.5 bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:opacity-90 shadow-[0_0_20px_hsl(38,92%,50%,0.4)] flex-1 sm:flex-none"
            title="Forza scan immediato a tutti gli agent online (letture, stato, supplies)"
          >
            <Zap className={cn("h-4 w-4", globalScanLoading && "animate-pulse")} />
            <span className="truncate">{globalScanLoading ? "Invio..." : "Scan ora"}</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="flex-1 sm:flex-none gap-1.5"
            onClick={() => navigate("/admin/agent-releases")}
            title="Pubblica nuove versioni, gestisci rollout e channel"
          >
            <Rocket className="h-4 w-4" />
            <span className="hidden sm:inline">Gestione Release</span>
          </Button>
          <Button variant="outline" size="sm" className="flex-1 sm:flex-none" onClick={() => {
            queryClient.invalidateQueries({ queryKey: ["agent-instances"] });
            queryClient.invalidateQueries({ queryKey: ["agent-alerts"] });
            queryClient.invalidateQueries({ queryKey: ["mps-devices-dashboard"] });
          }}><RefreshCw className="h-4 w-4 sm:mr-2" /><span className="hidden sm:inline">Aggiorna</span></Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><CardContent className="pt-4 pb-3"><div className="text-2xl font-bold">{agents.length}</div><div className="text-xs text-muted-foreground">Agent installati</div></CardContent></Card>
        <Card><CardContent className="pt-4 pb-3"><div className="text-2xl font-bold text-green-600">{agents.filter(isOnline).length}</div><div className="text-xs text-muted-foreground">Online</div></CardContent></Card>
        <Card><CardContent className="pt-4 pb-3"><div className="text-2xl font-bold text-yellow-600">{unresolvedAlerts.length}</div><div className="text-xs text-muted-foreground">Alert attivi</div></CardContent></Card>
        <Card><CardContent className="pt-4 pb-3"><div className="text-2xl font-bold text-destructive">{criticalAlerts.length}</div><div className="text-xs text-muted-foreground">Critici</div></CardContent></Card>
      </div>

      <Tabs defaultValue="dashboard" className="space-y-4">
        <div className="-mx-2 px-2 sm:mx-0 sm:px-0">
          <TabsList className="w-full justify-start overflow-x-auto flex-nowrap h-auto p-1 scrollbar-thin">
            <TabsTrigger value="dashboard" className="gap-1 whitespace-nowrap"><Activity className="h-4 w-4" /><span className="hidden sm:inline">Dashboard</span></TabsTrigger>
            <TabsTrigger value="analytics" className="gap-1 whitespace-nowrap"><BarChart3 className="h-4 w-4" /><span className="hidden sm:inline">Analisi</span></TabsTrigger>
            <TabsTrigger value="tco" className="whitespace-nowrap">📈<span className="hidden sm:inline ml-1">TCO</span></TabsTrigger>
            <TabsTrigger value="agents" className="gap-1 whitespace-nowrap"><Monitor className="h-4 w-4" /><span className="hidden sm:inline">Agent</span></TabsTrigger>
            <TabsTrigger value="alerts" className="gap-1 whitespace-nowrap">
              <Bell className="h-4 w-4" /><span className="hidden sm:inline">Alert</span>
              {unresolvedAlerts.length > 0 && <Badge variant="destructive" className="ml-0.5 h-4 px-1 text-[10px]">{unresolvedAlerts.length}</Badge>}
            </TabsTrigger>
            <TabsTrigger value="deliveries" className="gap-1 whitespace-nowrap"><Package className="h-4 w-4" /><span className="hidden sm:inline">Consegne</span></TabsTrigger>
            <TabsTrigger value="anomalies" className="gap-1 whitespace-nowrap"><AlertTriangle className="h-4 w-4" /><span className="hidden sm:inline">Anomalie</span></TabsTrigger>
            <TabsTrigger value="statistics" className="gap-1 whitespace-nowrap"><BarChart3 className="h-4 w-4" /><span className="hidden sm:inline">Statistiche</span></TabsTrigger>
            <TabsTrigger value="mqtt" className="gap-1 whitespace-nowrap"><Wifi className="h-4 w-4" /><span className="hidden sm:inline">MQTT</span></TabsTrigger>
            <TabsTrigger value="settings" className="gap-1 whitespace-nowrap"><Settings className="h-4 w-4" /><span className="hidden sm:inline">Soglie</span></TabsTrigger>
            <TabsTrigger value="download" className="gap-1 whitespace-nowrap"><Download className="h-4 w-4" /><span className="hidden sm:inline">Download</span></TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="dashboard">
          <div className="space-y-4">
            <PredictionCards onDeviceClick={setSelectedDeviceId} />
            <FleetCoverageOverview />
            <DashboardTab onDeviceClick={setSelectedDeviceId} />
          </div>
        </TabsContent>

        <TabsContent value="analytics">
          <AnalyticsTab />
        </TabsContent>

        <TabsContent value="tco">
          <TCOCalculator />
        </TabsContent>

        {/* AGENTS TAB */}
        <TabsContent value="agents" className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-lg">Agent installati ({agents.length})</CardTitle></CardHeader>
            <CardContent>
              {isLoading ? <p className="text-muted-foreground">Caricamento...</p> : agents.length === 0 ? (
                <p className="text-muted-foreground">Nessun agent installato.</p>
              ) : (
                <div className="space-y-4">
                  {agents.map((agent: any) => (
                    <div key={agent.id} className="border rounded-lg p-4 space-y-3">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-3 flex-wrap">
                          <AgentStatusBadge agent={agent} />
                          <span className="font-medium">{agent.hostname || "Agent"}</span>
                          <span className="text-sm text-muted-foreground">{agent.os_info || ""}</span>
                          <AgentHealthBadge agentId={agent.id} />
                        </div>
                        <div className="flex gap-1 items-center">
                          <Button size="sm" variant="default" className="h-8" onClick={() => navigate(`/agent-control-center/${agent.id}`)}>
                            <Monitor className="h-3.5 w-3.5 mr-1.5" />
                            Centro Controllo
                          </Button>
                          <Button size="icon" variant="ghost" onClick={() => {
                            setSelectedAgent(agent);
                            setScanInterval(agent.scan_interval_minutes);
                            setManualIps((agent.manual_ips || []).join("\n"));
                            setConfigOpen(true);
                          }}><Settings className="h-4 w-4" /></Button>
                          <Button size="icon" variant="ghost" className="text-destructive" onClick={() => deleteAgent.mutate(agent.id)}><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm text-muted-foreground">
                        <div>Versione: {agent.agent_version || "—"}</div>
                        <div>Intervallo: {agent.scan_interval_minutes} min</div>
                        <div>Stampanti: {(agent.discovered_printers || []).length}</div>
                        <div>Heartbeat: {formatGap(agent.last_heartbeat)}</div>
                      </div>
                      <AgentHealthPanel agent={agent} />
                      <AgentEmailSettings agent={agent} />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Sprint 1: Network changes timeline + Ghost printers */}
          <div className="grid lg:grid-cols-2 gap-4">
            <AgentDeviceChangesTimeline companyId={currentCompany?.id} />
            <GhostPrintersPanel companyId={currentCompany?.id} />
          </div>

          {/* Sprint 1: Proxy audit log (GDPR) */}
          <ProxyAuditLogPanel companyId={currentCompany?.id} />

          {/* Sprint 2: Comandi remoti, log live, whitelist (richiede agent v4.4.0+) */}
          <AgentAdvancedControlsSection companyId={currentCompany?.id} />
        </TabsContent>

        {/* ALERTS TAB */}
        <TabsContent value="alerts">
          <AlertsToManagePanel
            alerts={unresolvedAlerts as any}
            onResolve={(id) => resolveAlert.mutate(id)}
            onCreateDelivery={openDeliveryFromAlert}
            onMute={async (id, payload) => {
              const { error } = await supabase
                .from("agent_alerts")
                .update({
                  muted_until: payload.muted_until,
                  mute_below_percent: payload.mute_below_percent,
                  mute_reason: payload.mute_reason,
                } as any)
                .eq("id", id);
              if (error) {
                toast.error("Impossibile posticipare", { description: error.message });
                return;
              }
              queryClient.invalidateQueries({ queryKey: ["agent-alerts"] });
              toast.success("Alert posticipato");
            }}
            groupByDevice
            showDeviceInfo
            title={`Alert da Gestire (${unresolvedAlerts.length})`}
            emptyMessage="Nessun alert attivo. Tutto nella norma!"
          />
        </TabsContent>

        {/* DELIVERIES TAB */}
        <TabsContent value="deliveries">
          {/* Card consegne pending */}
          <PendingDeliveriesCard />

          {/* Barra filtri + export */}
          {(() => {
            // Operatori: unione tra mappa employees e created_by effettivamente presenti nelle consegne
            const operatorIds = new Set<string>();
            (deliveries as any[]).forEach((d: any) => { if (d.created_by) operatorIds.add(d.created_by); });
            Object.keys(employeesMap).forEach((id) => operatorIds.add(id));
            const operators = Array.from(operatorIds)
              .map((id) => ({ id, name: (employeesMap as any)[id] || `Utente ${id.slice(0, 8)}` }))
              .sort((a, b) => a.name.localeCompare(b.name));
            const f = deliveriesFilters;
            const filtered = (deliveries as any[]).filter((d: any) => {
              if (f.search) {
                const s = f.search.toLowerCase();
                const hay = [d.serial_number, d.ddt_number, d.supply_name, d.supply_type, d.client_name, d.device_model].filter(Boolean).join(" ").toLowerCase();
                if (!hay.includes(s)) return false;
              }
              if (f.status !== "all" && d.status !== f.status) return false;
              if (f.behavior !== "all") {
                if (f.behavior === "not_installed") { if (d.toner_installed) return false; }
                else if (d.installation_behavior !== f.behavior) return false;
              }
              if (f.operatorId !== "all" && d.created_by !== f.operatorId) return false;
              if (f.supplyType !== "all" && d.supply_type !== f.supplyType) return false;
              if (f.dateFrom && new Date(d.created_at) < new Date(f.dateFrom)) return false;
              if (f.dateTo && new Date(d.created_at) > new Date(f.dateTo + "T23:59:59")) return false;
              return true;
            });

            const handleExport = () => {
              const rows = filtered.map((d: any) => ({
                Data: d.created_at ? format(new Date(d.created_at), "dd/MM/yyyy HH:mm") : "",
                Tipo: d.delivery_type === "scorta" ? "Scorta" : "Anticipo",
                Cliente: d.client_name || "",
                Dispositivo: d.device_model || "",
                Seriale: d.serial_number || "",
                Materiale: d.supply_name || d.supply_type,
                Quantità: d.quantity,
                Stato: d.status,
                Installato: d.toner_installed ? "Sì" : "No",
                Comportamento: d.installation_behavior || "",
                "Livello pre-install (%)": d.level_before_install ?? "",
                "Costo spreco stimato (€)": d.estimated_waste_cost ?? "",
                DDT: d.ddt_number || "",
                "Data DDT": d.ddt_date || "",
                Operatore: d.created_by ? employeesMap[d.created_by] || "" : "",
                Note: d.notes || "",
              }));
              exportToExcel(rows, `consegne_${format(new Date(), "yyyyMMdd_HHmm")}`, "Consegne");
              toast.success(`Esportate ${rows.length} consegne`);
            };

            // Stats aggregate filtrate
            const installed = filtered.filter((d: any) => d.toner_installed && d.installation_behavior);
            const totalWaste = filtered.reduce((s: number, d: any) => s + (Number(d.estimated_waste_cost) || 0), 0);
            const puntuale = installed.filter((d: any) => d.installation_behavior === "puntuale").length;
            const anticipata = installed.filter((d: any) => d.installation_behavior === "anticipata").length;
            const moltoAnt = installed.filter((d: any) => d.installation_behavior === "molto_anticipata").length;
            const pct = (n: number) => installed.length ? Math.round((n / installed.length) * 100) : 0;

            return (
              <>
                <DeliveriesFilterBar
                  filters={deliveriesFilters}
                  onChange={setDeliveriesFilters}
                  operators={operators}
                  onExport={handleExport}
                  resultCount={filtered.length}
                />

                {installed.length > 0 && (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                    <Card>
                      <CardContent className="pt-4">
                        <div className="text-xs text-muted-foreground">🟢 Puntuali</div>
                        <div className="text-2xl font-bold text-success">{pct(puntuale)}%</div>
                        <div className="text-xs text-muted-foreground">{puntuale} su {installed.length}</div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="pt-4">
                        <div className="text-xs text-muted-foreground">🟡 Anticipate</div>
                        <div className="text-2xl font-bold text-warning">{pct(anticipata)}%</div>
                        <div className="text-xs text-muted-foreground">{anticipata} su {installed.length}</div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="pt-4">
                        <div className="text-xs text-muted-foreground">🔴 Molto Anticipate</div>
                        <div className="text-2xl font-bold text-destructive">{pct(moltoAnt)}%</div>
                        <div className="text-xs text-muted-foreground">{moltoAnt} su {installed.length}</div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="pt-4">
                        <div className="text-xs text-muted-foreground">💰 Spreco totale stimato</div>
                        <div className="text-2xl font-bold">€{totalWaste.toFixed(2)}</div>
                        <div className="text-xs text-muted-foreground">consumabile residuo</div>
                      </CardContent>
                    </Card>
                  </div>
                )}

                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg flex items-center gap-2"><Package className="h-5 w-5" />Consegne materiali</CardTitle>
                      <Button size="sm" onClick={() => { setDeliveryPrefill(null); setDeliveryOpen(true); }}><Plus className="h-4 w-4 mr-1" />Nuova consegna</Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {filtered.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <Package className="h-12 w-12 mx-auto mb-2 opacity-30" /><p>Nessuna consegna corrispondente ai filtri.</p>
                      </div>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Tipo</TableHead><TableHead>Dispositivo</TableHead><TableHead>Materiale</TableHead>
                            <TableHead>Qtà</TableHead><TableHead>Ticket</TableHead><TableHead>Stato</TableHead><TableHead>Installato</TableHead><TableHead>Comportamento</TableHead><TableHead>Spreco</TableHead><TableHead>DDT</TableHead><TableHead>Operatore</TableHead><TableHead>Data e ora</TableHead><TableHead>Azioni</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filtered.map((d: any) => (
                      <TableRow key={d.id}>
                        <TableCell><Badge variant="outline">{d.delivery_type === "scorta" ? "📦 Scorta" : "🚀 Anticipo"}</Badge></TableCell>
                        <TableCell className="text-sm">{d.device_model || d.serial_number || "—"}</TableCell>
                        <TableCell className="text-sm">
                          <div className="flex flex-col gap-1">
                            <span>{d.supply_name || d.supply_type}</span>
                            <AlertMatchBadge fromAlert={!!d.linked_alert_id} isAnomaly={!!d.is_anomaly} reasonLabel={d.anomaly_reason} />
                          </div>
                        </TableCell>
                        <TableCell>{d.quantity}</TableCell>
                        <TableCell>
                          {(d as any).tickets ? (
                            <div className="flex items-center gap-1">
                              <Badge
                                variant="outline"
                                className="text-xs font-mono cursor-pointer hover:bg-primary/10"
                                onClick={() => navigate(`/ticket/${(d as any).tickets.id}`)}
                                title="Apri ticket"
                              >
                                🎫 {(d as any).tickets.ticket_number}
                              </Badge>
                              <Badge variant={(d as any).tickets.status === 'chiuso' || (d as any).tickets.status === 'risolto' ? 'default' : 'secondary'} className="text-xs">
                                {(d as any).tickets.status}
                              </Badge>
                            </div>
                          ) : <span className="text-xs text-muted-foreground">—</span>}
                        </TableCell>
                        <TableCell>
                          <Select value={d.status} onValueChange={v => updateDeliveryStatus.mutate({ id: d.id, status: v })}>
                            <SelectTrigger className="w-[120px] h-8"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="pending">In attesa</SelectItem>
                              <SelectItem value="shipped">Spedito</SelectItem>
                              <SelectItem value="delivered">Consegnato</SelectItem>
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          {d.toner_installed ? (
                            <Badge
                              className="bg-green-600 text-white text-xs cursor-help"
                              title={(d as any).installed_at
                                ? `Auto-rilevato dal sistema il ${format(new Date((d as any).installed_at), "dd/MM/yyyy HH:mm")}`
                                : "Installato manualmente"}
                            >
                              ✓ {(d as any).installed_at ? "Auto-rilevato" : "Installato"}
                            </Badge>
                          ) : (
                            <Button size="sm" variant="outline" onClick={() => updateDeliveryStatus.mutate({ id: d.id, toner_installed: true })}>
                              <Box className="h-3 w-3 mr-1" />Installa
                            </Button>
                          )}
                        </TableCell>
                        <TableCell>
                          <InstallationBehaviorBadge
                            behavior={(d as any).installation_behavior}
                            levelBefore={(d as any).level_before_install}
                            levelAfter={(d as any).level_after_install}
                          />
                        </TableCell>
                        <TableCell className="text-xs">
                          {d.ddt_number ? (
                            <div className="flex flex-col">
                              <span className="font-mono">📄 {d.ddt_number}</span>
                              {d.ddt_date && <span className="text-muted-foreground">{format(new Date(d.ddt_date), "dd/MM/yyyy")}</span>}
                            </div>
                          ) : <span className="text-muted-foreground">—</span>}
                        </TableCell>
                        <TableCell className="text-xs">
                          {d.created_by && employeesMap[d.created_by]
                            ? <span className="text-foreground">👤 {employeesMap[d.created_by]}</span>
                            : <span className="text-muted-foreground">—</span>}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {d.created_at ? (
                            <div className="flex flex-col">
                              <span>{format(new Date(d.created_at), "dd/MM/yyyy")}</span>
                              <span className="text-[10px]">{format(new Date(d.created_at), "HH:mm")}</span>
                            </div>
                          ) : "—"}
                        </TableCell>
                        <TableCell>
                          {d.mps_device_id && (
                            <Button size="icon" variant="ghost" onClick={() => setSelectedDeviceId(d.mps_device_id)} title="Vai al dispositivo">
                              <Eye className="h-4 w-4" />
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
              </>
            );
          })()}
        </TabsContent>

        {/* ANOMALIES TAB */}
        <TabsContent value="anomalies">
          <DeliveryAnomaliesPanel />
        </TabsContent>

        {/* STATISTICS TAB */}
        <TabsContent value="statistics">
          {agents.length > 0 ? (
            <div className="space-y-6">
              {agents.map((agent: any) => (
                <div key={agent.id}>
                  <h3 className="text-sm font-medium mb-2">{agent.hostname || "Agent"}</h3>
                  <AgentStatsDashboard agent={agent} />
                </div>
              ))}
            </div>
          ) : (
            <Card><CardContent className="py-8 text-center text-muted-foreground">Nessun agent installato.</CardContent></Card>
          )}
        </TabsContent>

        {/* MQTT TAB */}
        <TabsContent value="mqtt">
          {agents.length > 0 ? (
            <div className="space-y-4">
              {agents.map((agent: any) => (
                <MQTTConfigPanel key={agent.id} agent={agent} />
              ))}
            </div>
          ) : (
            <Card><CardContent className="py-8 text-center text-muted-foreground">Nessun agent installato.</CardContent></Card>
          )}
        </TabsContent>

        {/* SETTINGS TAB */}
        <TabsContent value="settings">
          <AlertSettingsTab />
        </TabsContent>

        {/* DOWNLOAD TAB */}
        <TabsContent value="download">
          <div className="grid md:grid-cols-2 gap-4">
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2 text-lg"><Key className="h-5 w-5" />1. Genera codice attivazione</CardTitle></CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">Genera un codice univoco da dare al tecnico. Valido 24 ore.</p>
                <GenerateCodeButton />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg"><Download className="h-5 w-5" />2. Scarica CN Agent</CardTitle>
                <div className="flex items-center gap-2 mt-1">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary">
                    {latestAgentVersion?.version ? `v${latestAgentVersion.version}` : "v4.2.0"}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Ultimo aggiornamento: {latestAgentVersion?.created_at ? format(new Date(latestAgentVersion.created_at), "d MMMM yyyy", { locale: it }) : "13 Aprile 2026"}
                  </span>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">Scarica ed estrai l'agent sul PC del cliente.</p>
                <div className="flex flex-wrap gap-3">
                  <Button variant="default" size="sm" asChild>
                    <a href={latestAgentVersion?.download_url ?? `${SUPABASE_URL}/storage/v1/object/public/agent-releases/CN-Agent-Setup-latest.exe`} download><Download className="h-4 w-4 mr-2" />Windows (.exe) — ~110 MB</a>
                  </Button>
                  <Button variant="outline" size="sm" asChild>
                    <a href="/download-agent" target="_blank"><ExternalLink className="h-4 w-4 mr-2" />Link pubblico download</a>
                  </Button>
                </div>
                <div className="mt-4 p-3 rounded-md bg-muted/50 text-xs text-muted-foreground">
                  <p className="font-medium mb-1">Novità {latestAgentVersion?.version ? `v${latestAgentVersion.version}` : "v4.2.0"}:</p>
                  {latestAgentVersion?.release_notes ? (
                    <ul className="list-disc list-inside space-y-0.5">
                      {latestAgentVersion.release_notes.split(";").map((note) => (
                        <li key={note.trim()}>{note.trim()}</li>
                      ))}
                    </ul>
                  ) : (
                    <p>Fix scan rete: se non ci sono IP noti nel DB locale, l'agent forza automaticamente una full scan.</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
          <Card className="mt-4">
            <CardContent className="pt-6">
              <div className="p-4 rounded-lg bg-muted/50">
                <h4 className="font-semibold text-sm mb-2">Come funziona (3 passi)</h4>
                <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
                  <li>Clicca <strong>"Genera codice"</strong> — ottieni un codice tipo <code className="px-1 py-0.5 bg-muted rounded text-xs">AB3K-M7NP</code></li>
                  <li>Scarica l'agent e installalo sul PC del cliente</li>
                  <li>Il tecnico inserisce il codice — <strong>fine!</strong></li>
                </ol>
              </div>
              <div className="mt-4 p-4 rounded-lg border border-yellow-500/30 bg-yellow-50/50 dark:bg-yellow-900/10">
                <h4 className="font-semibold text-sm mb-1 flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-yellow-600" />Troubleshooting</h4>
                <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
                  <li><strong>Antivirus</strong>: Aggiungi CN Agent alle eccezioni</li>
                  <li><strong>Firewall</strong>: Porta UDP 161 (SNMP) aperta</li>
                  <li><strong>Formattazione PC</strong>: Reinstalla e riattiva con un nuovo codice</li>
                  <li><strong>Agent offline</strong>: Si riconnette al riavvio del PC</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Config dialog */}
      <Dialog open={configOpen} onOpenChange={setConfigOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Configurazione Agent — {selectedAgent?.hostname}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Intervallo scansione (minuti)</Label>
              <Input type="number" min={5} max={120} value={scanInterval} onChange={e => setScanInterval(Number(e.target.value))} />
            </div>
            <div>
              <Label>IP stampanti manuali (uno per riga)</Label>
              <Textarea value={manualIps} onChange={e => setManualIps(e.target.value)} rows={4} placeholder="192.168.1.100&#10;192.168.1.101" className="font-mono text-sm" />
            </div>
            <Button onClick={() => selectedAgent && updateConfig.mutate({
              id: selectedAgent.id,
              scan_interval_minutes: scanInterval,
              manual_ips: manualIps.split("\n").map(s => s.trim()).filter(Boolean),
            })}>Salva configurazione</Button>

            {/* Sprint 1: Update schedule */}
            {selectedAgent && (
              <AgentUpdateScheduleConfig
                agentId={selectedAgent.id}
                initial={selectedAgent.update_schedule as never}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Delivery dialog */}
      <DeliveryDialog open={deliveryOpen} onOpenChange={setDeliveryOpen} prefill={deliveryPrefill} />
    </div>
  );
}
