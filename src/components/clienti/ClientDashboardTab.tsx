import { 
  Building2, 
  Briefcase, 
  Receipt, 
  Users, 
  Network, 
  Phone, 
  Globe, 
  Mail,
  TrendingUp,
  TrendingDown,
  Minus,
  Calendar
} from "lucide-react";
import { DashboardSection } from "./DashboardSection";
import { EditableField } from "@/components/ui/EditableField";
import { useUpdateClient, type Client } from "@/hooks/useClients";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface ClientDashboardTabProps {
  client: Client;
}

const statusOptions = [
  { value: "lead", label: "Lead" },
  { value: "prospect", label: "Prospect" },
  { value: "attivo", label: "Attivo" },
  { value: "sospeso", label: "Sospeso" },
  { value: "cessato", label: "Cessato" },
];

const companySizeOptions = [
  { value: "micro", label: "Micro (<10)" },
  { value: "piccola", label: "Piccola (10-49)" },
  { value: "media", label: "Media (50-249)" },
  { value: "grande", label: "Grande (250+)" },
];

const revenueTrendOptions = [
  { value: "in_crescita", label: "In crescita" },
  { value: "stabile", label: "Stabile" },
  { value: "in_calo", label: "In calo" },
];

const revenueTrendIcons = {
  in_crescita: TrendingUp,
  stabile: Minus,
  in_calo: TrendingDown,
};

export const ClientDashboardTab = ({ client }: ClientDashboardTabProps) => {
  const updateClient = useUpdateClient();

  const handleFieldUpdate = async (value: any, fieldName: string) => {
    await updateClient.mutateAsync({
      id: client.id,
      [fieldName]: value
    });
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return null;
    try {
      return format(new Date(dateStr), "dd/MM/yyyy", { locale: it });
    } catch {
      return dateStr;
    }
  };

  const TrendIcon = client.revenue_trend ? revenueTrendIcons[client.revenue_trend as keyof typeof revenueTrendIcons] : null;

  return (
    <div className="space-y-6">
      {/* Riga 1: Dati Aziendali e Profilo Aziendale */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Dati Aziendali */}
        <DashboardSection title="Dati Aziendali" icon={Building2}>
          <EditableField 
            label="Ragione Sociale" 
            value={client.company_name} 
            onSave={(v) => handleFieldUpdate(v, "company_name")}
          />
          <EditableField 
            label="Insegna Azienda" 
            value={client.business_sign} 
            onSave={(v) => handleFieldUpdate(v, "business_sign")}
            placeholder="Insegna visibile dell'azienda"
          />
          <EditableField 
            label="Partita IVA" 
            value={client.vat_number} 
            onSave={(v) => handleFieldUpdate(v, "vat_number")}
            placeholder="00000000000"
          />
          <EditableField 
            label="Codice Fiscale" 
            value={client.fiscal_code} 
            onSave={(v) => handleFieldUpdate(v, "fiscal_code")}
          />
          <EditableField 
            label="PEC" 
            value={client.pec} 
            onSave={(v) => handleFieldUpdate(v, "pec")}
            placeholder="pec@example.it"
          />
          <EditableField 
            label="SDI" 
            value={client.sdi} 
            onSave={(v) => handleFieldUpdate(v, "sdi")}
            placeholder="XXXXXXX"
          />
          <EditableField 
            label="Telefono" 
            value={client.phone} 
            onSave={(v) => handleFieldUpdate(v, "phone")}
          />
          <EditableField 
            label="Telefono 2" 
            value={client.phone2} 
            onSave={(v) => handleFieldUpdate(v, "phone2")}
          />
          <EditableField 
            label="Email" 
            value={client.email} 
            onSave={(v) => handleFieldUpdate(v, "email")}
          />
          <EditableField 
            label="Sito Web" 
            value={client.website} 
            onSave={(v) => handleFieldUpdate(v, "website")}
            placeholder="https://..."
          />
          <EditableField 
            label="Stato" 
            value={client.status} 
            type="select"
            options={statusOptions}
            onSave={(v) => handleFieldUpdate(v, "status")}
          />
        </DashboardSection>

        {/* Profilo Aziendale */}
        <DashboardSection title="Profilo Aziendale" icon={Briefcase}>
          <EditableField 
            label="Settore" 
            value={client.sector} 
            onSave={(v) => handleFieldUpdate(v, "sector")}
          />
          <EditableField 
            label="Dimensione" 
            value={client.company_size} 
            type="select"
            options={companySizeOptions}
            onSave={(v) => handleFieldUpdate(v, "company_size")}
          />
          <EditableField 
            label="Codice ATECO" 
            value={client.ateco_code} 
            onSave={(v) => handleFieldUpdate(v, "ateco_code")}
            placeholder="00.00.00"
          />
          <EditableField 
            label="Data Costituzione" 
            value={client.foundation_date} 
            type="date"
            onSave={(v) => handleFieldUpdate(v, "foundation_date")}
            formatValue={formatDate}
          />
          <EditableField 
            label="Inizio Attività" 
            value={client.activity_start_date} 
            type="date"
            onSave={(v) => handleFieldUpdate(v, "activity_start_date")}
            formatValue={formatDate}
          />
          <EditableField 
            label="Numero Dipendenti" 
            value={client.employee_count} 
            type="number"
            onSave={(v) => handleFieldUpdate(v, "employee_count")}
          />
          <div className="pt-2 border-t">
            <p className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
              <TrendingUp className="w-3 h-3" />
              Fatturato
            </p>
            <div className="grid grid-cols-2 gap-2">
              <EditableField 
                label="Anno" 
                value={client.revenue_year} 
                type="number"
                onSave={(v) => handleFieldUpdate(v, "revenue_year")}
              />
              <EditableField 
                label="Importo" 
                value={client.revenue_amount} 
                type="currency"
                onSave={(v) => handleFieldUpdate(v, "revenue_amount")}
              />
            </div>
            <EditableField 
              label="Trend" 
              value={client.revenue_trend} 
              type="select"
              options={revenueTrendOptions}
              onSave={(v) => handleFieldUpdate(v, "revenue_trend")}
            />
          </div>
        </DashboardSection>
      </div>

      {/* Riga 2: Dati Fiscali e Esponenti */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Dati Fiscali */}
        <DashboardSection title="Dati Fiscali / REA" icon={Receipt}>
          <div className="space-y-3">
            <div className="p-3 rounded-lg bg-muted/50">
              <p className="text-xs font-medium text-muted-foreground mb-2">REA</p>
              <div className="grid grid-cols-3 gap-2">
                <EditableField 
                  label="Provincia" 
                  value={client.rea_province} 
                  onSave={(v) => handleFieldUpdate(v, "rea_province")}
                  placeholder="MI"
                />
                <EditableField 
                  label="Numero" 
                  value={client.rea_number} 
                  onSave={(v) => handleFieldUpdate(v, "rea_number")}
                />
                <EditableField 
                  label="Data" 
                  value={client.rea_date} 
                  type="date"
                  onSave={(v) => handleFieldUpdate(v, "rea_date")}
                  formatValue={formatDate}
                />
              </div>
            </div>
            
            <div className="p-3 rounded-lg bg-muted/50">
              <p className="text-xs font-medium text-muted-foreground mb-2">Capitale Sociale</p>
              <EditableField 
                label="Deliberato" 
                value={client.share_capital_approved} 
                type="currency"
                onSave={(v) => handleFieldUpdate(v, "share_capital_approved")}
              />
              <EditableField 
                label="Sottoscritto" 
                value={client.share_capital_subscribed} 
                type="currency"
                onSave={(v) => handleFieldUpdate(v, "share_capital_subscribed")}
              />
              <EditableField 
                label="Versato" 
                value={client.share_capital_paid} 
                type="currency"
                onSave={(v) => handleFieldUpdate(v, "share_capital_paid")}
              />
            </div>
          </div>
        </DashboardSection>

        {/* Esponenti */}
        <DashboardSection title="Esponenti" icon={Users}>
          <div className="space-y-4">
            <div className="p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-2 mb-2">
                <Badge variant="outline" className="text-[10px]">Rappresentante 1</Badge>
              </div>
              <EditableField 
                label="Nome" 
                value={client.representative1_name} 
                onSave={(v) => handleFieldUpdate(v, "representative1_name")}
              />
              <EditableField 
                label="Incarico" 
                value={client.representative1_role} 
                onSave={(v) => handleFieldUpdate(v, "representative1_role")}
                placeholder="Amministratore Unico"
              />
              <EditableField 
                label="Codice Fiscale" 
                value={client.representative1_fiscal_code} 
                onSave={(v) => handleFieldUpdate(v, "representative1_fiscal_code")}
              />
            </div>
            
            <div className="p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-2 mb-2">
                <Badge variant="outline" className="text-[10px]">Rappresentante 2</Badge>
              </div>
              <EditableField 
                label="Nome" 
                value={client.representative2_name} 
                onSave={(v) => handleFieldUpdate(v, "representative2_name")}
              />
              <EditableField 
                label="Incarico" 
                value={client.representative2_role} 
                onSave={(v) => handleFieldUpdate(v, "representative2_role")}
              />
              <EditableField 
                label="Codice Fiscale" 
                value={client.representative2_fiscal_code} 
                onSave={(v) => handleFieldUpdate(v, "representative2_fiscal_code")}
              />
            </div>
          </div>
        </DashboardSection>
      </div>

      {/* Riga 3: Gruppo e Note */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Gruppo */}
        <DashboardSection title="Gruppo Aziendale" icon={Network}>
          <EditableField 
            label="Appartiene a un gruppo" 
            value={client.belongs_to_group} 
            type="switch"
            onSave={(v) => handleFieldUpdate(v, "belongs_to_group")}
          />
          {client.belongs_to_group && (
            <EditableField 
              label="Nome Gruppo" 
              value={client.group_name} 
              onSave={(v) => handleFieldUpdate(v, "group_name")}
            />
          )}
        </DashboardSection>

        {/* Note */}
        <DashboardSection title="Note" icon={Briefcase}>
          <EditableField 
            label="Note generali" 
            value={client.notes} 
            type="textarea"
            onSave={(v) => handleFieldUpdate(v, "notes")}
            placeholder="Inserisci note sul cliente..."
          />
        </DashboardSection>
      </div>
    </div>
  );
};
