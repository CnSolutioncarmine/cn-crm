import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { ChevronDown, FileText, Download, Check, Clock, Calendar, Euro, Shield } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { format, differenceInDays } from 'date-fns';
import { it } from 'date-fns/locale';
import { cn } from '@/lib/utils';

interface ContractClause {
  id: string;
  category: string;
  text: string;
  is_paid_extra: boolean;
}

interface ContractAttachment {
  id: string;
  file_name: string;
  description: string | null;
  file_url: string;
  visible_to_customer: boolean;
}

interface Contract {
  id: string;
  contract_number: string;
  contract_type: string;
  status: string;
  start_date: string;
  end_date: string;
  duration_months: number;
  monthly_fee: number;
  included_copies_bw: number | null;
  included_copies_color: number | null;
  extra_copy_cost_bw: number | null;
  extra_copy_cost_color: number | null;
  toner_included: boolean | null;
  assistance_included: boolean | null;
  parts_included: boolean | null;
  sla_type: string | null;
  auto_renewal: boolean | null;
  renewal_months: number | null;
  istat_indexed: boolean | null;
  istat_percentage: number | null;
  early_termination_penalty: number | null;
  billing_day: number | null;
  notes: string | null;
  machines?: {
    brand: string;
    model: string;
    serial_number: string;
  };
}

interface ContractClausesSectionProps {
  contract: Contract;
}

export function ContractClausesSection({ contract }: ContractClausesSectionProps) {
  const [clauses, setClauses] = useState<ContractClause[]>([]);
  const [attachments, setAttachments] = useState<ContractAttachment[]>([]);
  const [loading, setLoading] = useState(true);
  const [clausesOpen, setClausesOpen] = useState(false);
  const [attachmentsOpen, setAttachmentsOpen] = useState(false);

  useEffect(() => {
    loadContractDetails();
  }, [contract.id]);

  const loadContractDetails = async () => {
    try {
      // Load contract clauses from the contracts table JSON field or a simulated list
      // Since contract_clauses may not exist as a table, we'll use contract notes/features
      // For now, we simulate some clauses based on contract features
      const simulatedClauses: ContractClause[] = [];
      
      if (contract.toner_included) {
        simulatedClauses.push({ id: '1', category: 'Materiali', text: 'Toner originali inclusi nel canone', is_paid_extra: false });
      }
      if (contract.assistance_included) {
        simulatedClauses.push({ id: '2', category: 'Assistenza', text: 'Assistenza tecnica on-site inclusa', is_paid_extra: false });
      }
      if (contract.parts_included) {
        simulatedClauses.push({ id: '3', category: 'Ricambi', text: 'Sostituzione parti di usura inclusa', is_paid_extra: false });
      }
      if (contract.sla_type) {
        simulatedClauses.push({ id: '4', category: 'SLA', text: `Livello di servizio: ${contract.sla_type}`, is_paid_extra: false });
      }
      if (contract.auto_renewal) {
        simulatedClauses.push({ id: '5', category: 'Rinnovo', text: `Rinnovo automatico di ${contract.renewal_months} mesi`, is_paid_extra: false });
      }
      
      setClauses(simulatedClauses);

      // Load attachments visible to customer
      const { data: attachmentsData } = await supabase
        .from('contract_attachments')
        .select('id, file_name, description, file_url, visible_to_customer')
        .eq('contract_id', contract.id)
        .eq('visible_to_customer', true);

      setAttachments((attachmentsData as ContractAttachment[]) || []);
    } catch (error) {
      console.error('Error loading contract details:', error);
    } finally {
      setLoading(false);
    }
  };

  const daysRemaining = differenceInDays(new Date(contract.end_date), new Date());
  const isExpiringSoon = daysRemaining <= 30 && daysRemaining > 0;
  const isExpired = daysRemaining < 0;

  const getStatusBadge = () => {
    if (isExpired) return <Badge variant="destructive">Scaduto</Badge>;
    if (isExpiringSoon) return <Badge variant="secondary">In scadenza</Badge>;
    return <Badge variant="default">Attivo</Badge>;
  };

  // Group clauses by category
  const groupedClauses = clauses.reduce((acc, clause) => {
    const category = clause.is_paid_extra ? 'Servizi Aggiuntivi' : 'Servizi Inclusi';
    if (!acc[category]) acc[category] = [];
    acc[category].push(clause);
    return acc;
  }, {} as Record<string, ContractClause[]>);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <FileText className="h-5 w-5" />
              {contract.contract_number}
            </CardTitle>
            {contract.machines && (
              <p className="text-sm text-muted-foreground mt-1">
                {contract.machines.brand} {contract.machines.model} - S/N: {contract.machines.serial_number}
              </p>
            )}
          </div>
          {getStatusBadge()}
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Periodo e scadenza */}
        <div className="grid grid-cols-2 gap-3 p-3 bg-muted/50 rounded-lg">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">Periodo</p>
              <p className="text-sm font-medium">
                {format(new Date(contract.start_date), "dd/MM/yyyy", { locale: it })} → {format(new Date(contract.end_date), "dd/MM/yyyy", { locale: it })}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <div>
              <p className="text-xs text-muted-foreground">Scadenza</p>
              <p className={cn(
                "text-sm font-medium",
                isExpired ? "text-destructive" : isExpiringSoon ? "text-yellow-600" : ""
              )}>
                {isExpired ? `Scaduto da ${Math.abs(daysRemaining)} giorni` :
                 isExpiringSoon ? `Scade tra ${daysRemaining} giorni` :
                 `${daysRemaining} giorni rimanenti`}
              </p>
            </div>
          </div>
        </div>

        {/* Dettagli economici */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="p-3 bg-muted/30 rounded-lg">
            <p className="text-xs text-muted-foreground">Canone mensile</p>
            <p className="text-lg font-semibold flex items-center gap-1">
              <Euro className="h-4 w-4" />
              {contract.monthly_fee.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
            </p>
          </div>
          {contract.included_copies_bw !== null && (
            <div className="p-3 bg-muted/30 rounded-lg">
              <p className="text-xs text-muted-foreground">Copie B/N incluse</p>
              <p className="text-lg font-semibold">{contract.included_copies_bw.toLocaleString('it-IT')}</p>
              {contract.extra_copy_cost_bw && (
                <p className="text-xs text-muted-foreground">Extra: €{contract.extra_copy_cost_bw}/copia</p>
              )}
            </div>
          )}
          {contract.included_copies_color !== null && (
            <div className="p-3 bg-muted/30 rounded-lg">
              <p className="text-xs text-muted-foreground">Copie Colore incluse</p>
              <p className="text-lg font-semibold">{contract.included_copies_color.toLocaleString('it-IT')}</p>
              {contract.extra_copy_cost_color && (
                <p className="text-xs text-muted-foreground">Extra: €{contract.extra_copy_cost_color}/copia</p>
              )}
            </div>
          )}
          {contract.sla_type && (
            <div className="p-3 bg-muted/30 rounded-lg">
              <p className="text-xs text-muted-foreground">SLA</p>
              <p className="text-lg font-semibold flex items-center gap-1">
                <Shield className="h-4 w-4" />
                {contract.sla_type}
              </p>
            </div>
          )}
        </div>

        {/* Servizi inclusi */}
        <div className="flex flex-wrap gap-2">
          {contract.toner_included && (
            <Badge variant="outline" className="gap-1">
              <Check className="h-3 w-3" /> Toner incluso
            </Badge>
          )}
          {contract.assistance_included && (
            <Badge variant="outline" className="gap-1">
              <Check className="h-3 w-3" /> Assistenza inclusa
            </Badge>
          )}
          {contract.parts_included && (
            <Badge variant="outline" className="gap-1">
              <Check className="h-3 w-3" /> Ricambi inclusi
            </Badge>
          )}
          {contract.auto_renewal && (
            <Badge variant="outline" className="gap-1">
              <Check className="h-3 w-3" /> Rinnovo automatico ({contract.renewal_months} mesi)
            </Badge>
          )}
          {contract.istat_indexed && (
            <Badge variant="outline" className="gap-1">
              <Check className="h-3 w-3" /> Indicizzazione ISTAT ({contract.istat_percentage}%)
            </Badge>
          )}
        </div>

        {/* Clausole contrattuali */}
        {clauses.length > 0 && (
          <Collapsible open={clausesOpen} onOpenChange={setClausesOpen}>
            <CollapsibleTrigger className="flex items-center justify-between w-full py-2 text-sm font-medium hover:bg-muted/50 rounded-lg px-2 -mx-2">
              <span>Clausole Contrattuali ({clauses.length})</span>
              <ChevronDown className={cn(
                "h-4 w-4 transition-transform",
                clausesOpen && "rotate-180"
              )} />
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-3 pt-2">
              {Object.entries(groupedClauses).map(([category, categoryClauses]) => (
                <div key={category}>
                  <p className="text-sm font-medium text-muted-foreground mb-2">{category}</p>
                  <div className="space-y-2">
                    {categoryClauses.map((clause) => (
                      <div key={clause.id} className="flex items-start gap-2 p-2 bg-muted/30 rounded-lg">
                        <Check className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                        <p className="text-sm">{clause.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </CollapsibleContent>
          </Collapsible>
        )}

        {/* Allegati */}
        {attachments.length > 0 && (
          <Collapsible open={attachmentsOpen} onOpenChange={setAttachmentsOpen}>
            <CollapsibleTrigger className="flex items-center justify-between w-full py-2 text-sm font-medium hover:bg-muted/50 rounded-lg px-2 -mx-2">
              <span>Documenti ({attachments.length})</span>
              <ChevronDown className={cn(
                "h-4 w-4 transition-transform",
                attachmentsOpen && "rotate-180"
              )} />
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-2 pt-2">
              {attachments.map((attachment) => (
                <div key={attachment.id} className="flex items-center justify-between p-2 bg-muted/30 rounded-lg">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm font-medium">{attachment.file_name}</p>
                      {attachment.description && (
                        <p className="text-xs text-muted-foreground">{attachment.description}</p>
                      )}
                    </div>
                  </div>
                  <Button size="sm" variant="ghost" asChild>
                    <a href={attachment.file_url} target="_blank" rel="noopener noreferrer">
                      <Download className="h-4 w-4" />
                    </a>
                  </Button>
                </div>
              ))}
            </CollapsibleContent>
          </Collapsible>
        )}
      </CardContent>
    </Card>
  );
}
