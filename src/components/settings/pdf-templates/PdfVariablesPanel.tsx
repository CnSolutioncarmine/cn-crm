import { useState } from "react";
import { 
  Search, 
  Copy, 
  Building2, 
  User, 
  FileText, 
  Printer, 
  Calendar,
  CreditCard,
  MapPin,
  Phone,
  Mail,
  Hash,
  Clock,
  Euro,
  Percent,
  Users,
  Truck,
  Settings,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Collapsible, 
  CollapsibleContent, 
  CollapsibleTrigger 
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export interface CrmVariable {
  key: string;
  label: string;
  description: string;
  example?: string;
}

export interface VariableCategory {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  variables: CrmVariable[];
}

// Definizione completa delle variabili CRM
export const CRM_VARIABLE_CATEGORIES: VariableCategory[] = [
  {
    id: "company",
    label: "Azienda (Tua)",
    icon: Building2,
    variables: [
      { key: "{{company.name}}", label: "Nome Azienda", description: "Ragione sociale dell'azienda", example: "CN Solution Srl" },
      { key: "{{company.address}}", label: "Indirizzo", description: "Indirizzo sede legale", example: "Via Roma 123" },
      { key: "{{company.city}}", label: "Città", description: "Città sede legale", example: "Milano" },
      { key: "{{company.postal_code}}", label: "CAP", description: "Codice postale", example: "20100" },
      { key: "{{company.province}}", label: "Provincia", description: "Sigla provincia", example: "MI" },
      { key: "{{company.vat_number}}", label: "P.IVA", description: "Partita IVA", example: "IT12345678901" },
      { key: "{{company.fiscal_code}}", label: "Codice Fiscale", description: "Codice fiscale azienda", example: "12345678901" },
      { key: "{{company.phone}}", label: "Telefono", description: "Numero telefono", example: "+39 02 1234567" },
      { key: "{{company.email}}", label: "Email", description: "Email aziendale", example: "info@azienda.it" },
      { key: "{{company.pec}}", label: "PEC", description: "Email certificata", example: "azienda@pec.it" },
      { key: "{{company.sdi}}", label: "Codice SDI", description: "Codice destinatario SDI", example: "ABCDEFG" },
      { key: "{{company.website}}", label: "Sito Web", description: "URL sito web", example: "www.azienda.it" },
      { key: "{{company.logo_url}}", label: "URL Logo", description: "URL del logo aziendale" },
    ],
  },
  {
    id: "client",
    label: "Cliente",
    icon: Users,
    variables: [
      { key: "{{client.company_name}}", label: "Ragione Sociale", description: "Nome azienda cliente", example: "Cliente Srl" },
      { key: "{{client.vat_number}}", label: "P.IVA", description: "Partita IVA cliente", example: "IT98765432101" },
      { key: "{{client.fiscal_code}}", label: "Codice Fiscale", description: "Codice fiscale cliente", example: "98765432101" },
      { key: "{{client.legal_address}}", label: "Sede Legale", description: "Indirizzo sede legale", example: "Via Verdi 456" },
      { key: "{{client.installation_address}}", label: "Sede Installazione", description: "Indirizzo di installazione", example: "Via Bianchi 789" },
      { key: "{{client.email}}", label: "Email", description: "Email principale", example: "info@cliente.it" },
      { key: "{{client.pec}}", label: "PEC", description: "Email certificata", example: "cliente@pec.it" },
      { key: "{{client.phone}}", label: "Telefono", description: "Telefono principale", example: "+39 02 9876543" },
      { key: "{{client.phone2}}", label: "Telefono 2", description: "Telefono secondario" },
      { key: "{{client.sdi}}", label: "Codice SDI", description: "Codice SDI cliente", example: "ZYXWVUT" },
      { key: "{{client.sector}}", label: "Settore", description: "Settore merceologico", example: "Manifatturiero" },
      { key: "{{client.notes}}", label: "Note", description: "Note sul cliente" },
      { key: "{{client.legacy_code}}", label: "Codice Legacy", description: "Codice cliente da sistema precedente" },
      { key: "{{client.status}}", label: "Stato", description: "Stato cliente (attivo/lead/ecc.)", example: "active" },
    ],
  },
  {
    id: "client_contacts",
    label: "Contatti Cliente",
    icon: User,
    variables: [
      { key: "{{client.admin_contact_name}}", label: "Referente Amm.", description: "Nome referente amministrativo" },
      { key: "{{client.admin_contact_email}}", label: "Email Amm.", description: "Email referente amministrativo" },
      { key: "{{client.admin_contact_phone}}", label: "Tel. Amm.", description: "Telefono referente amministrativo" },
      { key: "{{client.tech_contact_name}}", label: "Referente Tecnico", description: "Nome referente tecnico" },
      { key: "{{client.tech_contact_email}}", label: "Email Tecnico", description: "Email referente tecnico" },
      { key: "{{client.tech_contact_phone}}", label: "Tel. Tecnico", description: "Telefono referente tecnico" },
      { key: "{{client.decision_maker_name}}", label: "Decision Maker", description: "Nome responsabile decisioni" },
      { key: "{{client.decision_maker_email}}", label: "Email Decision Maker", description: "Email responsabile decisioni" },
      { key: "{{client.decision_maker_phone}}", label: "Tel. Decision Maker", description: "Telefono responsabile decisioni" },
      { key: "{{client.representative1_name}}", label: "Legale Rappr. 1", description: "Nome primo rappresentante legale" },
      { key: "{{client.representative1_role}}", label: "Ruolo Rappr. 1", description: "Ruolo primo rappresentante" },
      { key: "{{client.representative1_fiscal_code}}", label: "CF Rappr. 1", description: "Codice fiscale primo rappresentante" },
      { key: "{{client.representative2_name}}", label: "Legale Rappr. 2", description: "Nome secondo rappresentante legale" },
      { key: "{{client.representative2_role}}", label: "Ruolo Rappr. 2", description: "Ruolo secondo rappresentante" },
    ],
  },
  {
    id: "contract",
    label: "Contratto",
    icon: FileText,
    variables: [
      { key: "{{contract.contract_number}}", label: "Numero Contratto", description: "Numero identificativo contratto", example: "CNT-2024-001" },
      { key: "{{contract.contract_type}}", label: "Tipo Contratto", description: "Tipologia contrattuale", example: "Noleggio" },
      { key: "{{contract.status}}", label: "Stato", description: "Stato del contratto", example: "active" },
      { key: "{{contract.start_date}}", label: "Data Inizio", description: "Data inizio validità", example: "01/01/2024" },
      { key: "{{contract.end_date}}", label: "Data Fine", description: "Data fine validità", example: "31/12/2028" },
      { key: "{{contract.duration_months}}", label: "Durata (mesi)", description: "Durata in mesi", example: "60" },
      { key: "{{contract.monthly_fee}}", label: "Canone Mensile", description: "Importo canone mensile", example: "€ 150,00" },
      { key: "{{contract.quarterly_fee}}", label: "Canone Trimestrale", description: "Importo canone trimestrale", example: "€ 450,00" },
      { key: "{{contract.annual_fee}}", label: "Canone Annuale", description: "Importo canone annuale", example: "€ 1.800,00" },
      { key: "{{contract.total_value}}", label: "Valore Totale", description: "Valore totale contratto", example: "€ 9.000,00" },
      { key: "{{contract.billing_frequency}}", label: "Frequenza Fatt.", description: "Frequenza fatturazione", example: "Trimestrale" },
      { key: "{{contract.payment_method}}", label: "Metodo Pagamento", description: "Modalità di pagamento", example: "RID Bancario" },
      { key: "{{contract.notes}}", label: "Note", description: "Note contrattuali" },
    ],
  },
  {
    id: "contract_copies",
    label: "Costo Copia",
    icon: Printer,
    variables: [
      { key: "{{contract.mono_included}}", label: "Copie Mono Incluse", description: "Numero copie B/N incluse", example: "5.000" },
      { key: "{{contract.color_included}}", label: "Copie Colore Incluse", description: "Numero copie colore incluse", example: "500" },
      { key: "{{contract.mono_price}}", label: "Prezzo Copia Mono", description: "Costo per copia B/N eccedente", example: "€ 0,008" },
      { key: "{{contract.color_price}}", label: "Prezzo Copia Colore", description: "Costo per copia colore eccedente", example: "€ 0,08" },
      { key: "{{contract.current_mono}}", label: "Copie Mono Attuali", description: "Contatore B/N attuale" },
      { key: "{{contract.current_color}}", label: "Copie Colore Attuali", description: "Contatore colore attuale" },
      { key: "{{contract.excess_mono}}", label: "Eccedenze Mono", description: "Copie B/N in eccedenza" },
      { key: "{{contract.excess_color}}", label: "Eccedenze Colore", description: "Copie colore in eccedenza" },
    ],
  },
  {
    id: "machine",
    label: "Macchina/MIF",
    icon: Printer,
    variables: [
      { key: "{{machine.brand}}", label: "Marca", description: "Marca della macchina", example: "Kyocera" },
      { key: "{{machine.model}}", label: "Modello", description: "Modello della macchina", example: "TASKalfa 3554ci" },
      { key: "{{machine.serial_number}}", label: "Matricola", description: "Numero di serie", example: "VNZ1234567" },
      { key: "{{machine.installation_address}}", label: "Indirizzo Installazione", description: "Dove è installata" },
      { key: "{{machine.installation_date}}", label: "Data Installazione", description: "Quando è stata installata" },
      { key: "{{machine.status}}", label: "Stato", description: "Stato macchina", example: "installed" },
      { key: "{{machine.current_mono}}", label: "Contatore Mono", description: "Lettura contatore B/N" },
      { key: "{{machine.current_color}}", label: "Contatore Colore", description: "Lettura contatore colore" },
      { key: "{{machine.last_reading_date}}", label: "Data Ultima Lettura", description: "Quando è stata letta" },
      { key: "{{machine.is_primary}}", label: "È Primaria", description: "Se è la macchina principale", example: "Sì" },
    ],
  },
  {
    id: "machines_list",
    label: "Lista Macchine",
    icon: Truck,
    variables: [
      { key: "{{machines_table}}", label: "Tabella Macchine", description: "Tabella completa di tutte le macchine del contratto" },
      { key: "{{machines_count}}", label: "Numero Macchine", description: "Conteggio totale macchine", example: "3" },
      { key: "{{machines_list}}", label: "Elenco Macchine", description: "Lista testuale delle macchine" },
    ],
  },
  {
    id: "delivery",
    label: "Verbale Consegna",
    icon: Truck,
    variables: [
      { key: "{{delivery.date}}", label: "Data Consegna", description: "Data del verbale", example: "15/01/2024" },
      { key: "{{delivery.technician}}", label: "Tecnico", description: "Nome del tecnico", example: "Mario Rossi" },
      { key: "{{delivery.initial_mono}}", label: "Contatore Mono Iniziale", description: "Lettura B/N alla consegna", example: "0" },
      { key: "{{delivery.initial_color}}", label: "Contatore Colore Iniziale", description: "Lettura colore alla consegna", example: "0" },
      { key: "{{delivery.notes}}", label: "Note Consegna", description: "Annotazioni del verbale" },
      { key: "{{delivery.customer_signature}}", label: "Firma Cliente", description: "Placeholder per firma cliente" },
      { key: "{{delivery.technician_signature}}", label: "Firma Tecnico", description: "Placeholder per firma tecnico" },
    ],
  },
  {
    id: "quote",
    label: "Preventivo",
    icon: Euro,
    variables: [
      { key: "{{quote.number}}", label: "Numero Preventivo", description: "Numero identificativo", example: "PRV-2024-001" },
      { key: "{{quote.date}}", label: "Data Preventivo", description: "Data emissione", example: "01/01/2024" },
      { key: "{{quote.valid_until}}", label: "Validità", description: "Data scadenza validità", example: "31/01/2024" },
      { key: "{{quote.subtotal}}", label: "Subtotale", description: "Totale imponibile", example: "€ 1.000,00" },
      { key: "{{quote.vat_amount}}", label: "Importo IVA", description: "Totale IVA", example: "€ 220,00" },
      { key: "{{quote.total}}", label: "Totale", description: "Totale documento", example: "€ 1.220,00" },
      { key: "{{quote.items_table}}", label: "Tabella Articoli", description: "Tabella dettaglio articoli" },
      { key: "{{quote.notes}}", label: "Note", description: "Note del preventivo" },
    ],
  },
  {
    id: "invoice",
    label: "Fattura",
    icon: CreditCard,
    variables: [
      { key: "{{invoice.number}}", label: "Numero Fattura", description: "Numero documento", example: "FT-2024/001" },
      { key: "{{invoice.date}}", label: "Data Fattura", description: "Data emissione", example: "01/02/2024" },
      { key: "{{invoice.due_date}}", label: "Scadenza", description: "Data scadenza pagamento", example: "02/03/2024" },
      { key: "{{invoice.subtotal}}", label: "Imponibile", description: "Totale imponibile", example: "€ 500,00" },
      { key: "{{invoice.vat_rate}}", label: "Aliquota IVA", description: "Percentuale IVA", example: "22%" },
      { key: "{{invoice.vat_amount}}", label: "Importo IVA", description: "Totale IVA", example: "€ 110,00" },
      { key: "{{invoice.total}}", label: "Totale", description: "Totale fattura", example: "€ 610,00" },
      { key: "{{invoice.items_table}}", label: "Tabella Righe", description: "Dettaglio righe fattura" },
      { key: "{{invoice.payment_status}}", label: "Stato Pagamento", description: "Pagato/Non pagato", example: "Da pagare" },
    ],
  },
  {
    id: "dates",
    label: "Date",
    icon: Calendar,
    variables: [
      { key: "{{today}}", label: "Data Odierna", description: "Data corrente", example: "05/02/2025" },
      { key: "{{today_long}}", label: "Data Odierna Estesa", description: "Data in formato lungo", example: "5 Febbraio 2025" },
      { key: "{{current_month}}", label: "Mese Corrente", description: "Mese attuale", example: "Febbraio" },
      { key: "{{current_year}}", label: "Anno Corrente", description: "Anno attuale", example: "2025" },
      { key: "{{current_quarter}}", label: "Trimestre", description: "Trimestre corrente", example: "Q1" },
    ],
  },
  {
    id: "user",
    label: "Utente/Operatore",
    icon: User,
    variables: [
      { key: "{{user.name}}", label: "Nome Operatore", description: "Nome dell'utente loggato", example: "Mario Rossi" },
      { key: "{{user.email}}", label: "Email Operatore", description: "Email dell'utente", example: "mario.rossi@azienda.it" },
      { key: "{{user.role}}", label: "Ruolo", description: "Ruolo dell'utente", example: "Amministratore" },
    ],
  },
  {
    id: "misc",
    label: "Altro",
    icon: Settings,
    variables: [
      { key: "{{page_number}}", label: "Numero Pagina", description: "Numero della pagina corrente" },
      { key: "{{total_pages}}", label: "Totale Pagine", description: "Numero totale di pagine" },
      { key: "{{document_title}}", label: "Titolo Documento", description: "Titolo del documento PDF" },
      { key: "{{qr_code}}", label: "QR Code", description: "QR code per verifica documento" },
      { key: "{{barcode}}", label: "Barcode", description: "Codice a barre documento" },
    ],
  },
];

interface PdfVariablesPanelProps {
  onInsertVariable?: (variable: string) => void;
}

export function PdfVariablesPanel({ onInsertVariable }: PdfVariablesPanelProps) {
  const [search, setSearch] = useState("");
  const [expandedCategories, setExpandedCategories] = useState<string[]>(["client", "contract"]);

  const toggleCategory = (categoryId: string) => {
    setExpandedCategories(prev => 
      prev.includes(categoryId) 
        ? prev.filter(id => id !== categoryId)
        : [...prev, categoryId]
    );
  };

  const handleCopyVariable = (variable: CrmVariable) => {
    navigator.clipboard.writeText(variable.key);
    toast.success(`Variabile ${variable.key} copiata!`);
    onInsertVariable?.(variable.key);
  };

  const filteredCategories = CRM_VARIABLE_CATEGORIES.map(category => ({
    ...category,
    variables: category.variables.filter(v => 
      search === "" ||
      v.key.toLowerCase().includes(search.toLowerCase()) ||
      v.label.toLowerCase().includes(search.toLowerCase()) ||
      v.description.toLowerCase().includes(search.toLowerCase())
    ),
  })).filter(category => category.variables.length > 0);

  const totalVariables = CRM_VARIABLE_CATEGORIES.reduce(
    (acc, cat) => acc + cat.variables.length, 0
  );

  return (
    <div className="h-full flex flex-col">
      <div className="p-4 border-b space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm">Variabili CRM</h3>
          <Badge variant="secondary" className="text-xs">
            {totalVariables}
          </Badge>
        </div>
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Cerca variabile..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9"
          />
        </div>
        <p className="text-xs text-muted-foreground">
          Clicca su una variabile per copiarla
        </p>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1">
          {filteredCategories.map((category) => {
            const Icon = category.icon;
            const isExpanded = expandedCategories.includes(category.id);

            return (
              <Collapsible
                key={category.id}
                open={isExpanded}
                onOpenChange={() => toggleCategory(category.id)}
              >
                <CollapsibleTrigger asChild>
                  <Button
                    variant="ghost"
                    className="w-full justify-between h-9 px-2 font-medium"
                  >
                    <div className="flex items-center gap-2">
                      <Icon className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm">{category.label}</span>
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                        {category.variables.length}
                      </Badge>
                    </div>
                    {isExpanded ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="pl-2 pr-1 py-1 space-y-1">
                    {category.variables.map((variable) => (
                      <button
                        key={variable.key}
                        onClick={() => handleCopyVariable(variable)}
                        className={cn(
                          "w-full text-left p-2 rounded-md hover:bg-accent transition-colors",
                          "group flex flex-col gap-0.5"
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <code className="text-xs font-mono text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                            {variable.key}
                          </code>
                          <Copy className="h-3 w-3 opacity-0 group-hover:opacity-50 transition-opacity" />
                        </div>
                        <span className="text-xs font-medium">{variable.label}</span>
                        <span className="text-[11px] text-muted-foreground line-clamp-1">
                          {variable.description}
                        </span>
                        {variable.example && (
                          <span className="text-[10px] text-muted-foreground/70 italic">
                            Es: {variable.example}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            );
          })}

          {filteredCategories.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              <Search className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">Nessuna variabile trovata</p>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
