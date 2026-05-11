import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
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
import { Plus, Pencil, Trash2, GripVertical, FileCheck, Scale } from "lucide-react";
import {
  useContractDefaultClauses,
  useCreateDefaultClause,
  useUpdateDefaultClause,
  useDeleteDefaultClause,
  ContractDefaultClause,
  CONTRACT_TYPES_OPTIONS,
} from "@/hooks/useContractDefaultClauses";
import { ClauseFormDialog } from "./ClauseFormDialog";

export function ClauseManager() {
  const { data: clauses = [], isLoading } = useContractDefaultClauses();
  const createClause = useCreateDefaultClause();
  const updateClause = useUpdateDefaultClause();
  const deleteClause = useDeleteDefaultClause();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingClause, setEditingClause] = useState<ContractDefaultClause | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [clauseToDelete, setClauseToDelete] = useState<ContractDefaultClause | null>(null);
  const [defaultCategory, setDefaultCategory] = useState<"included" | "paid" | "article">("included");

  const includedClauses = clauses.filter((c) => c.category === "included");
  const paidClauses = clauses.filter((c) => c.category === "paid");
  const articleClauses = clauses.filter((c) => c.category === "article");

  const handleEdit = (clause: ContractDefaultClause) => {
    setEditingClause(clause);
    setDialogOpen(true);
  };

  const handleCreate = (category: "included" | "paid" | "article" = "included") => {
    setEditingClause(null);
    setDefaultCategory(category);
    setDialogOpen(true);
  };

  const handleSave = async (data: any) => {
    if (editingClause) {
      await updateClause.mutateAsync({ id: editingClause.id, ...data });
    } else {
      await createClause.mutateAsync(data);
    }
    setDialogOpen(false);
    setEditingClause(null);
  };

  const handleToggleDefault = async (clause: ContractDefaultClause) => {
    await updateClause.mutateAsync({
      id: clause.id,
      default_enabled: !clause.default_enabled,
    });
  };

  const handleDeleteConfirm = async () => {
    if (clauseToDelete) {
      await deleteClause.mutateAsync(clauseToDelete.id);
      setDeleteDialogOpen(false);
      setClauseToDelete(null);
    }
  };

  const getTypeLabels = (types: string[]) => {
    if (!types || types.length === 0) return "Tutti i tipi";
    return types
      .map((t) => CONTRACT_TYPES_OPTIONS.find((o) => o.value === t)?.label || t)
      .join(", ");
  };

  const renderClauseCard = (clause: ContractDefaultClause) => (
    <div
      key={clause.id}
      className="flex items-start gap-3 p-4 border rounded-lg bg-card hover:bg-accent/50 transition-colors"
    >
      <div className="text-muted-foreground cursor-grab">
        <GripVertical className="h-5 w-5" />
      </div>
      
      <div className="flex-1 min-w-0">
        <p className="text-sm leading-relaxed">{clause.text}</p>
        <div className="flex flex-wrap gap-1 mt-2">
          <Badge variant="outline" className="text-xs">
            {getTypeLabels(clause.contract_types)}
          </Badge>
          {clause.default_enabled ? (
            <Badge variant="secondary" className="text-xs bg-emerald-500/10 text-emerald-600">
              Default attivo
            </Badge>
          ) : (
            <Badge variant="secondary" className="text-xs">
              Default disattivo
            </Badge>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Switch
          checked={clause.default_enabled}
          onCheckedChange={() => handleToggleDefault(clause)}
          className="data-[state=checked]:bg-emerald-500"
        />
        <Button
          variant="ghost"
          size="icon"
          onClick={() => handleEdit(clause)}
        >
          <Pencil className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => {
            setClauseToDelete(clause);
            setDeleteDialogOpen(true);
          }}
        >
          <Trash2 className="h-4 w-4 text-destructive" />
        </Button>
      </div>
    </div>
  );

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Gestione Clausole e Articoli</h2>
          <p className="text-muted-foreground">
            Gestisci le clausole e gli articoli predefiniti per i contratti
          </p>
        </div>
      </div>

      <Tabs defaultValue="clauses" className="w-full">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="clauses" className="flex items-center gap-2">
            <FileCheck className="h-4 w-4" />
            Clausole ({includedClauses.length + paidClauses.length})
          </TabsTrigger>
          <TabsTrigger value="articles" className="flex items-center gap-2">
            <Scale className="h-4 w-4" />
            Articoli ({articleClauses.length})
          </TabsTrigger>
        </TabsList>

        {/* Tab Clausole */}
        <TabsContent value="clauses" className="mt-6 space-y-6">
          <div className="flex justify-end">
            <Button onClick={() => handleCreate("included")}>
              <Plus className="h-4 w-4 mr-2" />
              Nuova Clausola
            </Button>
          </div>

          {/* Servizi Inclusi */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-emerald-500" />
                Servizi Inclusi per il Noleggio
              </CardTitle>
            </CardHeader>
            <CardContent>
              {includedClauses.length === 0 ? (
                <p className="text-muted-foreground text-sm text-center py-8">
                  Nessuna clausola di servizi inclusi. Clicca "Nuova Clausola" per aggiungerne una.
                </p>
              ) : (
                <div className="space-y-3">
                  {includedClauses.map(renderClauseCard)}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Servizi a Pagamento */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-amber-500" />
                Servizi a Pagamento a Richiesta
              </CardTitle>
            </CardHeader>
            <CardContent>
              {paidClauses.length === 0 ? (
                <p className="text-muted-foreground text-sm text-center py-8">
                  Nessuna clausola di servizi a pagamento. Clicca "Nuova Clausola" per aggiungerne una.
                </p>
              ) : (
                <div className="space-y-3">
                  {paidClauses.map(renderClauseCard)}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab Articoli */}
        <TabsContent value="articles" className="mt-6 space-y-6">
          <div className="flex justify-end">
            <Button onClick={() => handleCreate("article")}>
              <Plus className="h-4 w-4 mr-2" />
              Nuovo Articolo
            </Button>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Scale className="h-5 w-5 text-blue-600" />
                Articoli Contrattuali (Art. 1 - Art. 30)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {articleClauses.length === 0 ? (
                <p className="text-muted-foreground text-sm text-center py-8">
                  Nessun articolo contrattuale. Clicca "Nuovo Articolo" per aggiungerne uno.
                </p>
              ) : (
                <ScrollArea className="h-[600px] pr-4">
                  <div className="space-y-3">
                    {articleClauses.map(renderClauseCard)}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Form Dialog */}
      <ClauseFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        clause={editingClause}
        onSave={handleSave}
        isLoading={createClause.isPending || updateClause.isPending}
        defaultCategory={defaultCategory}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare questo elemento?</AlertDialogTitle>
            <AlertDialogDescription>
              Verrà rimosso dalle opzioni predefinite. I contratti esistenti non saranno modificati.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
