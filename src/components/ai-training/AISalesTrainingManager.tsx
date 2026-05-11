import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  ShoppingCart, 
  Plus, 
  Search, 
  TrendingUp, 
  Target,
  Package,
  Loader2,
  Sparkles,
} from "lucide-react";
import {
  useAISalesTrainings,
  useAISalesTrainingStats,
  useCreateSalesTraining,
  useUpdateSalesTraining,
  useDeleteSalesTraining,
  useToggleSalesTraining,
  AISalesTraining,
  TRAINING_TYPES,
  SalesTrainingType,
  CreateSalesTrainingInput,
} from "@/hooks/useAISalesTraining";
import { SalesTrainingCard } from "./SalesTrainingCard";
import { SalesTrainingFormDialog } from "./SalesTrainingFormDialog";
import { SalesSuggestions } from "./SalesSuggestions";

export function AISalesTrainingManager() {
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<SalesTrainingType | "all">("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTraining, setEditingTraining] = useState<AISalesTraining | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data: trainings, isLoading } = useAISalesTrainings();
  const { data: stats } = useAISalesTrainingStats();
  const createMutation = useCreateSalesTraining();
  const updateMutation = useUpdateSalesTraining();
  const deleteMutation = useDeleteSalesTraining();
  const toggleMutation = useToggleSalesTraining();

  const filteredTrainings = trainings?.filter((t) => {
    const matchesSearch = 
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.trigger_keywords?.some(kw => kw.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesType = typeFilter === "all" || t.training_type === typeFilter;
    return matchesSearch && matchesType;
  });

  const handleCreate = () => {
    setEditingTraining(null);
    setDialogOpen(true);
  };

  const handleEdit = (training: AISalesTraining) => {
    setEditingTraining(training);
    setDialogOpen(true);
  };

  const handleDuplicate = (training: AISalesTraining) => {
    const duplicated: AISalesTraining = {
      ...training,
      id: '',
      name: `${training.name} (Copia)`,
      times_used: 0,
      conversion_count: 0,
    };
    setEditingTraining(duplicated);
    setDialogOpen(true);
  };

  const handleSubmit = (data: CreateSalesTrainingInput) => {
    if (editingTraining?.id) {
      updateMutation.mutate({ id: editingTraining.id, ...data }, {
        onSuccess: () => setDialogOpen(false),
      });
    } else {
      createMutation.mutate(data, {
        onSuccess: () => setDialogOpen(false),
      });
    }
  };

  const handleDelete = () => {
    if (deleteId) {
      deleteMutation.mutate(deleteId, {
        onSuccess: () => setDeleteId(null),
      });
    }
  };

  const handleToggle = (id: string, isActive: boolean) => {
    toggleMutation.mutate({ id, is_active: isActive });
  };

  const conversionRate = stats && stats.totalUses > 0
    ? ((stats.totalConversions / stats.totalUses) * 100).toFixed(1)
    : 0;

  const handleRefreshList = () => {
    // Force refetch after suggestion applied
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5" />
            Training Vendita AI
          </CardTitle>
          <CardDescription>
            Configura strategie di vendita che l'AI utilizzerà per proporre prodotti,
            gestire upselling/cross-selling e comunicare offerte ai clienti.
          </CardDescription>
        </CardHeader>
      </Card>

      {/* AI Suggestions Panel */}
      <SalesSuggestions onApplied={handleRefreshList} />

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Strategie</span>
            </div>
            <p className="text-2xl font-bold mt-1">{stats?.total || 0}</p>
            <p className="text-xs text-muted-foreground">{stats?.active || 0} attive</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Utilizzi</span>
            </div>
            <p className="text-2xl font-bold mt-1">{stats?.totalUses || 0}</p>
            <p className="text-xs text-muted-foreground">totali</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Conversioni</span>
            </div>
            <p className="text-2xl font-bold mt-1">{stats?.totalConversions || 0}</p>
            <p className="text-xs text-muted-foreground">{conversionRate}% rate</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex flex-wrap gap-1">
              {TRAINING_TYPES.slice(0, 3).map((type) => (
                <Badge key={type.value} variant="secondary" className="text-xs">
                  {type.icon} {stats?.byType?.[type.value] || 0}
                </Badge>
              ))}
            </div>
            <p className="text-xs text-muted-foreground mt-2">Per tipo</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters & Actions */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Cerca strategie..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v as SalesTrainingType | "all")}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder="Tutti i tipi" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tutti i tipi</SelectItem>
            {TRAINING_TYPES.map((type) => (
              <SelectItem key={type.value} value={type.value}>
                {type.icon} {type.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button onClick={handleCreate}>
          <Plus className="h-4 w-4 mr-2" />
          Nuova Strategia
        </Button>
      </div>

      {/* List */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : filteredTrainings && filteredTrainings.length > 0 ? (
        <ScrollArea className="h-[500px]">
          <div className="space-y-3 pr-4">
            {filteredTrainings.map((training) => (
              <SalesTrainingCard
                key={training.id}
                training={training}
                onEdit={handleEdit}
                onDelete={(id) => setDeleteId(id)}
                onToggle={handleToggle}
                onDuplicate={handleDuplicate}
              />
            ))}
          </div>
        </ScrollArea>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <ShoppingCart className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
            <h3 className="font-medium mb-2">Nessuna strategia configurata</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Crea la tua prima strategia di vendita per insegnare all'AI come proporre prodotti.
            </p>
            <Button onClick={handleCreate}>
              <Plus className="h-4 w-4 mr-2" />
              Crea Prima Strategia
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Form Dialog */}
      <SalesTrainingFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        training={editingTraining}
        onSubmit={handleSubmit}
        isLoading={createMutation.isPending || updateMutation.isPending}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare questa strategia?</AlertDialogTitle>
            <AlertDialogDescription>
              Questa azione non può essere annullata. La strategia sarà rimossa
              e l'AI non la utilizzerà più nelle conversazioni.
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
    </div>
  );
}
