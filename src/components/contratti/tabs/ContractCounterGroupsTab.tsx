import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Plus, Pencil, Trash2, Settings, ChevronDown, ChevronRight } from "lucide-react";
import { useCopyCounterGroups, useCopyPriceTiers, CopyCounterGroup, useUpdateCopyCounterGroup } from "@/hooks/useCopyCounterGroups";
import { useContractMachines } from "@/hooks/useContractMachines";
import { CounterGroupDialog } from "../CounterGroupDialog";
import { PriceTierEditor } from "../PriceTierEditor";
import { CounterGroupOptionsTab } from "./CounterGroupOptionsTab";
import { CounterGroupReadingValidityTab } from "./CounterGroupReadingValidityTab";
import { CounterGroupAccountingTab } from "./CounterGroupAccountingTab";

interface ContractCounterGroupsTabProps {
  contractId: string;
}

export function ContractCounterGroupsTab({ contractId }: ContractCounterGroupsTabProps) {
  const { groups, isLoading, deleteGroup } = useCopyCounterGroups(contractId);
  const contractMachinesQuery = useContractMachines(contractId);
  const machines = contractMachinesQuery.data || [];
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<CopyCounterGroup | null>(null);
  const [tiersDialogOpen, setTiersDialogOpen] = useState(false);
  const [selectedGroupForTiers, setSelectedGroupForTiers] = useState<string | null>(null);
  const [expandedGroups, setExpandedGroups] = useState<string[]>([]);

  const updateGroup = useUpdateCopyCounterGroup();

  const handleEdit = (group: CopyCounterGroup) => {
    setSelectedGroup(group);
    setDialogOpen(true);
  };

  const handleNew = () => {
    setSelectedGroup(null);
    setDialogOpen(true);
  };

  const handleConfigureTiers = (groupId: string) => {
    setSelectedGroupForTiers(groupId);
    setTiersDialogOpen(true);
  };

  const toggleExpanded = (groupId: string) => {
    setExpandedGroups((prev) =>
      prev.includes(groupId)
        ? prev.filter((id) => id !== groupId)
        : [...prev, groupId]
    );
  };

  const handleUpdateGroup = (groupId: string, data: Partial<CopyCounterGroup>) => {
    updateGroup.mutate({ id: groupId, ...data });
  };

  const frequencyLabels: Record<string, string> = {
    mensile: "Mensile",
    bimestrale: "Bimestrale",
    trimestrale: "Trimestrale",
    quadrimestrale: "Quadrimestrale",
    semestrale: "Semestrale",
    annuale: "Annuale",
  };

  if (isLoading) {
    return <div className="p-4">Caricamento...</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-semibold">Gruppi Contatori</h3>
        <Button onClick={handleNew} size="sm">
          <Plus className="h-4 w-4 mr-2" />
          Nuovo Gruppo
        </Button>
      </div>

      {groups.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            Nessun gruppo contatori configurato. Crea un gruppo per gestire i costi copia.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => {
            const isExpanded = expandedGroups.includes(group.id);
            const assignedMachine = group.machine_id 
              ? machines.find(m => m.id === group.machine_id)
              : null;
            const machineLabel = assignedMachine 
              ? `${assignedMachine.machine?.brand || ''} ${assignedMachine.machine?.model || ''} — ${assignedMachine.machine?.serial_number || 'N/D'}`
              : null;
            
            return (
              <Collapsible key={group.id} open={isExpanded} onOpenChange={() => toggleExpanded(group.id)}>
                <Card>
                  <CardHeader className="pb-2">
                    <div className="flex justify-between items-start">
                      <CollapsibleTrigger className="flex items-center gap-2 hover:text-primary cursor-pointer">
                        {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                        <CardTitle className="text-base flex items-center gap-2">
                          {group.name}
                          <Badge variant={group.counter_type === 'bw' ? 'secondary' : 'default'}>
                            {group.counter_type === 'bw' ? 'B/N' : 'Colore'}
                          </Badge>
                          {(group as any).page_format === 'a5' && (
                            <Badge variant="outline" className="text-xs font-semibold border-amber-500 text-amber-700 dark:text-amber-400">
                              Formato A5
                            </Badge>
                          )}
                          {machineLabel && (
                            <Badge variant="outline" className="text-xs font-normal">
                              🖨 {machineLabel}
                            </Badge>
                          )}
                          {!group.machine_id && (
                            <Badge variant="outline" className="text-xs font-normal text-muted-foreground">
                              Tutte le macchine
                            </Badge>
                          )}
                        </CardTitle>
                      </CollapsibleTrigger>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => handleConfigureTiers(group.id)}>
                          <Settings className="h-4 w-4 mr-1" />
                          Fasce Prezzo
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => handleEdit(group)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="text-destructive"
                          onClick={() => deleteGroup.mutate(group.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1 ml-6">
                      Elaborazione: {frequencyLabels[group.processing_frequency] || group.processing_frequency} | 
                      Fatturazione: {frequencyLabels[group.billing_frequency] || group.billing_frequency}
                      {group.solar_year && " | Anno Solare"}
                      {group.threshold_type === "absolute" && group.absolute_threshold 
                        ? ` | Soglia Assoluta: ${group.absolute_threshold.toLocaleString("it-IT")} copie ${(group as any).page_format === 'a5' ? 'A5' : 'A4'}`
                        : group.threshold_type === "none" 
                          ? " | Ogni copia fatturata"
                          : " | Soglia per periodo"}
                    </p>
                  </CardHeader>
                  <CollapsibleContent>
                    <CardContent>
                      <CounterGroupDetails 
                        group={group} 
                        contractMachines={machines} 
                        onUpdate={(data) => handleUpdateGroup(group.id, data)}
                      />
                    </CardContent>
                  </CollapsibleContent>
                </Card>
              </Collapsible>
            );
          })}
        </div>
      )}

      <CounterGroupDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        contractId={contractId}
        group={selectedGroup}
      />

      {selectedGroupForTiers && (
        <PriceTierEditor
          open={tiersDialogOpen}
          onOpenChange={setTiersDialogOpen}
          counterGroupId={selectedGroupForTiers}
        />
      )}
    </div>
  );
}

interface CounterGroupDetailsProps {
  group: CopyCounterGroup;
  contractMachines: any[];
  onUpdate: (data: Partial<CopyCounterGroup>) => void;
}

function CounterGroupDetails({ group, contractMachines, onUpdate }: CounterGroupDetailsProps) {
  const { tiers } = useCopyPriceTiers(group.id);

  return (
    <Tabs defaultValue="tiers" className="w-full">
      <TabsList className="grid w-full grid-cols-5">
        <TabsTrigger value="tiers">Fasce Prezzo</TabsTrigger>
        <TabsTrigger value="machines">Macchine</TabsTrigger>
        <TabsTrigger value="options">Opzioni Calcolo</TabsTrigger>
        <TabsTrigger value="validity">Validità Letture</TabsTrigger>
        <TabsTrigger value="accounting">Gestionale</TabsTrigger>
      </TabsList>
      
      <TabsContent value="tiers" className="mt-4">
        {tiers.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nessuna fascia prezzo configurata</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Da Copie</TableHead>
                <TableHead>A Copie</TableHead>
                <TableHead className="text-right">Prezzo/Copia</TableHead>
                <TableHead>Descrizione Fattura</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tiers.map((tier) => (
                <TableRow key={tier.id}>
                  <TableCell>{tier.from_copies.toLocaleString()}</TableCell>
                  <TableCell>{tier.to_copies ? tier.to_copies.toLocaleString() : "∞"}</TableCell>
                  <TableCell className="text-right font-mono">
                    € {tier.price_per_copy.toFixed(4)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {tier.invoice_description || "-"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TabsContent>

      <TabsContent value="machines" className="mt-4">
        {contractMachines.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nessuna macchina nel contratto</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Modello</TableHead>
                <TableHead>Matricola</TableHead>
                <TableHead>Stato</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {contractMachines.filter(m => !m.end_date).map((cm) => (
                <TableRow key={cm.id}>
                  <TableCell>{cm.machine?.brand} {cm.machine?.model}</TableCell>
                  <TableCell className="font-mono">{cm.machine?.serial_number}</TableCell>
                  <TableCell>
                    <Badge variant="outline">Attiva</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TabsContent>

      <TabsContent value="options" className="mt-4">
        <CounterGroupOptionsTab group={group} onUpdate={onUpdate} />
      </TabsContent>

      <TabsContent value="validity" className="mt-4">
        <CounterGroupReadingValidityTab group={group} onUpdate={onUpdate} />
      </TabsContent>

      <TabsContent value="accounting" className="mt-4">
        <CounterGroupAccountingTab group={group} onUpdate={onUpdate} />
      </TabsContent>
    </Tabs>
  );
}
