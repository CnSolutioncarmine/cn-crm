import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useOpportunityDetails, useDeleteOpportunity } from "@/hooks/useOpportunities";
import { OpportunityDialog } from "./OpportunityDialog";
import { ActivityTimeline } from "./ActivityTimeline";
import { ActivityForm } from "./ActivityForm";
import { OpportunityDocumentsTab } from "./OpportunityDocumentsTab";
import { Building2, Calendar, DollarSign, Edit, Trash2, Target, FileText } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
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

interface OpportunityDetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  opportunityId: string | null;
}

export function OpportunityDetailSheet({
  open,
  onOpenChange,
  opportunityId,
}: OpportunityDetailSheetProps) {
  const { data: opportunity, isLoading } = useOpportunityDetails(opportunityId);
  const deleteOpportunity = useDeleteOpportunity();
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const handleDelete = async () => {
    if (opportunityId) {
      await deleteOpportunity.mutateAsync(opportunityId);
      setDeleteDialogOpen(false);
      onOpenChange(false);
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('it-IT', {
      style: 'currency',
      currency: 'EUR',
    }).format(value);
  };

  if (isLoading || !opportunity) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="w-full sm:max-w-lg">
          <div className="flex items-center justify-center h-full">
            <div className="animate-pulse">Caricamento...</div>
          </div>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader className="space-y-4">
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <SheetTitle className="text-xl">{opportunity.title}</SheetTitle>
                {opportunity.clients && (
                  <div className="flex items-center gap-1 text-sm text-muted-foreground">
                    <Building2 className="w-4 h-4" />
                    <span>{opportunity.clients.company_name}</span>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="icon" onClick={() => setEditDialogOpen(true)}>
                  <Edit className="w-4 h-4" />
                </Button>
                <Button variant="ghost" size="icon" onClick={() => setDeleteDialogOpen(true)}>
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
              </div>
            </div>

            {/* Stage Badge */}
            {opportunity.pipeline_stages && (
              <Badge 
                variant="outline" 
                className="w-fit"
                style={{ 
                  backgroundColor: `${opportunity.pipeline_stages.color}20`,
                  borderColor: opportunity.pipeline_stages.color || undefined,
                }}
              >
                {opportunity.pipeline_stages.name}
              </Badge>
            )}

            {/* Key Metrics */}
            <div className="grid grid-cols-3 gap-4 pt-2">
              <div className="space-y-1">
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <DollarSign className="w-3 h-3" />
                  Valore
                </div>
                <p className="font-semibold">
                  {formatCurrency(Number(opportunity.estimated_value) || 0)}
                </p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Target className="w-3 h-3" />
                  Probabilità
                </div>
                <p className="font-semibold">{opportunity.probability || 50}%</p>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Calendar className="w-3 h-3" />
                  Chiusura
                </div>
                <p className="font-semibold text-sm">
                  {opportunity.expected_close_date
                    ? format(new Date(opportunity.expected_close_date), "d MMM yy", { locale: it })
                    : "-"}
                </p>
              </div>
            </div>
          </SheetHeader>

          <Tabs defaultValue="details" className="mt-6">
            <TabsList className="w-full">
              <TabsTrigger value="details" className="flex-1">Dettagli</TabsTrigger>
              <TabsTrigger value="documents" className="flex-1">
                <FileText className="w-4 h-4 mr-1" />
                Documenti
              </TabsTrigger>
              <TabsTrigger value="activities" className="flex-1">Attività</TabsTrigger>
            </TabsList>

            <TabsContent value="details" className="space-y-4 mt-4">
              {opportunity.description && (
                <div className="space-y-1">
                  <p className="text-sm font-medium">Descrizione</p>
                  <p className="text-sm text-muted-foreground">{opportunity.description}</p>
                </div>
              )}

              {opportunity.source && (
                <div className="space-y-1">
                  <p className="text-sm font-medium">Fonte</p>
                  <Badge variant="secondary">{opportunity.source}</Badge>
                </div>
              )}

              {opportunity.notes && (
                <div className="space-y-1">
                  <p className="text-sm font-medium">Note</p>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                    {opportunity.notes}
                  </p>
                </div>
              )}

              <div className="space-y-1 pt-4 border-t">
                <p className="text-xs text-muted-foreground">
                  Creata il {format(new Date(opportunity.created_at), "d MMMM yyyy", { locale: it })}
                </p>
                {opportunity.stage_changed_at && (
                  <p className="text-xs text-muted-foreground">
                    Stato cambiato il {format(new Date(opportunity.stage_changed_at), "d MMMM yyyy 'alle' HH:mm", { locale: it })}
                  </p>
                )}
              </div>
            </TabsContent>

            <TabsContent value="documents" className="mt-4">
              <OpportunityDocumentsTab 
                opportunityId={opportunity.id} 
                clientId={opportunity.client_id}
              />
            </TabsContent>

            <TabsContent value="activities" className="space-y-4 mt-4">
              <ActivityForm opportunityId={opportunity.id} />
              <ActivityTimeline opportunityId={opportunity.id} />
            </TabsContent>
          </Tabs>
        </SheetContent>
      </Sheet>

      {/* Edit Dialog */}
      {opportunity && (
        <OpportunityDialog
          open={editDialogOpen}
          onOpenChange={setEditDialogOpen}
          pipelineId={opportunity.pipeline_id}
          opportunity={opportunity}
        />
      )}

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare opportunità?</AlertDialogTitle>
            <AlertDialogDescription>
              Questa azione non può essere annullata. L'opportunità e tutte le sue attività verranno eliminate permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
