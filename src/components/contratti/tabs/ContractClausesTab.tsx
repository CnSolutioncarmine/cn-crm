import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Contract } from "@/hooks/useContracts";
import { useContractClauses, CombinedClause, ContractClausesData } from "@/hooks/useContractClauses";
import { ClauseEditDialog } from "./ClauseEditDialog";
import { AddCustomClauseDialog } from "./AddCustomClauseDialog";
import { toast } from "sonner";
import { Save, FileCheck, Euro, Info, Pencil, Plus, Trash2, RotateCcw, Scale, FileText } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";

interface ContractClausesTabProps {
  contract: Contract;
}

export function ContractClausesTab({ contract }: ContractClausesTabProps) {
  const {
    defaultClauses,
    isLoading,
    parseSavedClauses,
    getCombinedClauses,
    saveClauses,
    isSaving,
  } = useContractClauses(
    contract.id,
    contract.company_id,
    contract.contract_type || "noleggio"
  );

  const savedClauses = (contract as any).contract_clauses as ContractClausesData | null;
  
  const [clauses, setClauses] = useState<CombinedClause[]>([]);
  const [hasChanges, setHasChanges] = useState(false);
  const [editingClause, setEditingClause] = useState<CombinedClause | null>(null);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [addDialogCategory, setAddDialogCategory] = useState<"included" | "paid" | "article">("included");

  // Initialize clauses when data loads
  useEffect(() => {
    if (defaultClauses.length > 0) {
      const parsed = parseSavedClauses(savedClauses);
      const combined = getCombinedClauses(defaultClauses, parsed);
      setClauses(combined);
      setHasChanges(false);
    }
  }, [defaultClauses, contract.id]);

  const includedClauses = useMemo(
    () => clauses.filter((c) => c.category === "included"),
    [clauses]
  );
  
  const paidClauses = useMemo(
    () => clauses.filter((c) => c.category === "paid"),
    [clauses]
  );

  const articleClauses = useMemo(
    () => clauses.filter((c) => c.category === "article"),
    [clauses]
  );

  const enabledIncludedCount = includedClauses.filter((c) => c.enabled).length;
  const enabledPaidCount = paidClauses.filter((c) => c.enabled).length;
  const enabledArticleCount = articleClauses.filter((c) => c.enabled).length;

  const handleToggle = (clauseId: string, checked: boolean) => {
    setClauses((prev) =>
      prev.map((c) => (c.id === clauseId ? { ...c, enabled: checked } : c))
    );
    setHasChanges(true);
  };

  const handleEditText = (clauseId: string, newText: string) => {
    setClauses((prev) =>
      prev.map((c) =>
        c.id === clauseId
          ? { ...c, text: newText, isModified: !c.isCustom && newText !== c.originalText }
          : c
      )
    );
    setHasChanges(true);
  };

  const handleResetText = (clauseId: string) => {
    setClauses((prev) =>
      prev.map((c) =>
        c.id === clauseId ? { ...c, text: c.originalText, isModified: false } : c
      )
    );
    setHasChanges(true);
  };

  const handleAddCustomClause = (text: string, category: "included" | "paid" | "article") => {
    const newClause: CombinedClause = {
      id: `custom_${Date.now()}`,
      text,
      originalText: text,
      category,
      enabled: true,
      isCustom: true,
      isModified: false,
      sortOrder: 1000 + clauses.length,
    };
    setClauses((prev) => [...prev, newClause]);
    setHasChanges(true);
    toast.success(category === "article" ? "Articolo personalizzato aggiunto" : "Clausola personalizzata aggiunta");
  };

  const handleDeleteCustomClause = (clauseId: string) => {
    setClauses((prev) => prev.filter((c) => c.id !== clauseId));
    setHasChanges(true);
    toast.success("Rimosso con successo");
  };

  const handleSave = () => {
    saveClauses(clauses);
    setHasChanges(false);
  };

  const openAddDialog = (category: "included" | "paid" | "article") => {
    setAddDialogCategory(category);
    setShowAddDialog(true);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-96" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }

  const renderClauseItem = (clause: CombinedClause) => (
    <div
      key={clause.id}
      className="flex items-start space-x-3 p-3 rounded-lg hover:bg-muted/50 transition-colors group"
    >
      <Checkbox
        id={clause.id}
        checked={clause.enabled}
        onCheckedChange={(checked) => handleToggle(clause.id, !!checked)}
        className="mt-0.5"
      />
      <div className="flex-1 min-w-0">
        <div className="flex items-start gap-2">
          <Label
            htmlFor={clause.id}
            className="text-sm font-normal leading-relaxed cursor-pointer flex-1"
          >
            {clause.text}
          </Label>
          <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
            {clause.isModified && (
              <Badge variant="secondary" className="text-xs">
                Modificato
              </Badge>
            )}
            {clause.isCustom && (
              <Badge variant="outline" className="text-xs">
                Personalizzato
              </Badge>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setEditingClause(clause)}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            {clause.isModified && !clause.isCustom && (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => handleResetText(clause.id)}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </Button>
            )}
            {clause.isCustom && (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-destructive hover:text-destructive"
                onClick={() => handleDeleteCustomClause(clause.id)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-semibold">Clausole e Articoli Contratto</h3>
          <p className="text-sm text-muted-foreground">
            Gestisci clausole e articoli per questo contratto
          </p>
        </div>
        <Button
          onClick={handleSave}
          disabled={isSaving || !hasChanges}
          variant={hasChanges ? "default" : "outline"}
        >
          <Save className="h-4 w-4 mr-2" />
          {hasChanges ? "Salva Modifiche" : "Salvato"}
        </Button>
      </div>

      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription>
          Le clausole e gli articoli selezionati verranno stampati nel PDF del contratto e saranno 
          consultabili dall'assistente AI per rispondere alle domande dei clienti.
        </AlertDescription>
      </Alert>

      <Tabs defaultValue="clauses" className="w-full">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="clauses" className="flex items-center gap-2">
            <FileCheck className="h-4 w-4" />
            Clausole
          </TabsTrigger>
          <TabsTrigger value="articles" className="flex items-center gap-2">
            <Scale className="h-4 w-4" />
            Articoli ({enabledArticleCount}/{articleClauses.length})
          </TabsTrigger>
        </TabsList>

        {/* Tab Clausole */}
        <TabsContent value="clauses" className="mt-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Servizi Inclusi */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <FileCheck className="h-5 w-5 text-green-600" />
                  Servizi Inclusi per il Noleggio
                </CardTitle>
                <CardDescription>
                  {enabledIncludedCount} di {includedClauses.length} servizi attivi
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-1">
                {includedClauses.map(renderClauseItem)}
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full mt-3 text-muted-foreground"
                  onClick={() => openAddDialog("included")}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Aggiungi Clausola Personalizzata
                </Button>
              </CardContent>
            </Card>

            {/* Servizi a Pagamento */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Euro className="h-5 w-5 text-amber-600" />
                  Servizi a Pagamento a Richiesta
                </CardTitle>
                <CardDescription>
                  {enabledPaidCount} di {paidClauses.length} servizi attivi
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-1">
                {paidClauses.map(renderClauseItem)}
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full mt-3 text-muted-foreground"
                  onClick={() => openAddDialog("paid")}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Aggiungi Clausola Personalizzata
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Tab Articoli */}
        <TabsContent value="articles" className="mt-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Scale className="h-5 w-5 text-blue-600" />
                Articoli Contrattuali
              </CardTitle>
              <CardDescription>
                {enabledArticleCount} di {articleClauses.length} articoli attivi nel contratto
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[500px] pr-4">
                <div className="space-y-1">
                  {articleClauses.map(renderClauseItem)}
                </div>
              </ScrollArea>
              <Button
                variant="ghost"
                size="sm"
                className="w-full mt-3 text-muted-foreground"
                onClick={() => openAddDialog("article")}
              >
                <Plus className="h-4 w-4 mr-2" />
                Aggiungi Articolo Personalizzato
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Edit Dialog */}
      <ClauseEditDialog
        open={!!editingClause}
        onOpenChange={(open) => !open && setEditingClause(null)}
        clause={editingClause}
        onSave={handleEditText}
        onReset={handleResetText}
      />

      {/* Add Custom Clause Dialog */}
      <AddCustomClauseDialog
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        onAdd={handleAddCustomClause}
        defaultCategory={addDialogCategory}
      />
    </div>
  );
}
