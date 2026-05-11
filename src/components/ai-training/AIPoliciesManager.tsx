import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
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
import { 
  FileText, 
  Plus, 
  Search, 
  MoreVertical, 
  Pencil, 
  Trash2, 
  GripVertical,
  Loader2,
  AlertCircle
} from "lucide-react";
import { 
  useAIPolicies, 
  useDeleteAIPolicy, 
  useToggleAIPolicy,
  useReorderPolicies,
  AIPolicy,
  POLICY_TYPE_LABELS,
  POLICY_CATEGORIES,
  AIPolicyType
} from "@/hooks/useAIPolicies";
import { AIPolicyFormDialog } from "./AIPolicyFormDialog";
import { PolicySuggestions } from "./PolicySuggestions";
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { supabase } from "@/integrations/supabase/client";

function SortablePolicyCard({ 
  policy, 
  onEdit, 
  onDelete, 
  onToggle 
}: { 
  policy: AIPolicy; 
  onEdit: () => void; 
  onDelete: () => void;
  onToggle: (checked: boolean) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: policy.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1
  };

  const typeInfo = POLICY_TYPE_LABELS[policy.policy_type];
  const categoryLabel = POLICY_CATEGORIES.find(c => c.value === policy.category)?.label || policy.category;

  const conditionCount = [
    policy.applies_to_contract_types?.length || 0,
    policy.applies_to_contract_status?.length || 0,
    policy.applies_to_brands?.length || 0,
    policy.applies_to_models?.length || 0,
    policy.applies_to_serials?.length || 0
  ].reduce((a, b) => a + b, 0);

  return (
    <div 
      ref={setNodeRef} 
      style={style}
      className={`border rounded-lg p-4 bg-card ${!policy.is_active ? 'opacity-60' : ''}`}
    >
      <div className="flex items-start gap-3">
        {/* Drag handle */}
        <div 
          {...attributes} 
          {...listeners}
          className="cursor-grab hover:bg-muted rounded p-1 mt-1"
        >
          <GripVertical className="h-4 w-4 text-muted-foreground" />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-lg">{typeInfo.icon}</span>
            <h4 className="font-medium truncate">{policy.name}</h4>
            <Badge variant={policy.is_active ? "default" : "secondary"} className="text-xs">
              {policy.is_active ? 'Attiva' : 'Disattivata'}
            </Badge>
          </div>

          {policy.description && (
            <p className="text-sm text-muted-foreground mb-2 line-clamp-1">
              {policy.description}
            </p>
          )}

          <div className="flex flex-wrap gap-1 mb-2">
            <Badge variant="outline" className="text-xs">
              {typeInfo.label}
            </Badge>
            <Badge variant="outline" className="text-xs">
              {categoryLabel}
            </Badge>
            {conditionCount > 0 ? (
              <Badge variant="secondary" className="text-xs">
                {conditionCount} condizioni
              </Badge>
            ) : (
              <Badge variant="secondary" className="text-xs">
                Applica a tutti
              </Badge>
            )}
          </div>

          <p className="text-xs text-muted-foreground line-clamp-2 italic">
            "{policy.policy_content}"
          </p>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <Switch
            checked={policy.is_active}
            onCheckedChange={onToggle}
            aria-label="Toggle policy"
          />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onEdit}>
                <Pencil className="mr-2 h-4 w-4" />
                Modifica
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onDelete} className="text-destructive">
                <Trash2 className="mr-2 h-4 w-4" />
                Elimina
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
}

export function AIPoliciesManager() {
  const { data: policies = [], isLoading, error } = useAIPolicies();
  const deletePolicy = useDeleteAIPolicy();
  const togglePolicy = useToggleAIPolicy();
  const reorderPolicies = useReorderPolicies();

  const [searchQuery, setSearchQuery] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingPolicy, setEditingPolicy] = useState<AIPolicy | null>(null);
  const [deletingPolicy, setDeletingPolicy] = useState<AIPolicy | null>(null);
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [prefillData, setPrefillData] = useState<{
    name?: string;
    description?: string;
    policy_type?: AIPolicyType;
    policy_content?: string;
    applies_to_contract_types?: string[];
  } | undefined>(undefined);

  // Fetch company ID
  useEffect(() => {
    const fetchCompanyId = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase
          .from('company_memberships')
          .select('company_id')
          .eq('user_id', user.id)
          .limit(1)
          .single();
        setCompanyId(data?.company_id || null);
      }
    };
    fetchCompanyId();
  }, []);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const filteredPolicies = policies.filter(p => 
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.policy_content.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    
    if (over && active.id !== over.id) {
      const oldIndex = policies.findIndex(p => p.id === active.id);
      const newIndex = policies.findIndex(p => p.id === over.id);
      const newOrder = arrayMove(policies, oldIndex, newIndex);
      reorderPolicies.mutate(newOrder.map(p => p.id));
    }
  };

  const handleEdit = (policy: AIPolicy) => {
    setEditingPolicy(policy);
    setPrefillData(undefined);
    setFormOpen(true);
  };

  const handleDelete = async () => {
    if (deletingPolicy) {
      await deletePolicy.mutateAsync(deletingPolicy.id);
      setDeletingPolicy(null);
    }
  };

  const handleToggle = (policy: AIPolicy, checked: boolean) => {
    togglePolicy.mutate({ id: policy.id, is_active: checked });
  };

  const handleCreateNew = () => {
    setEditingPolicy(null);
    setPrefillData(undefined);
    setFormOpen(true);
  };

  const handleUseSuggestion = (suggestion: {
    name: string;
    description: string;
    policy_type: AIPolicyType;
    suggested_content: string;
    applies_to_contract_types?: string[];
  }) => {
    setEditingPolicy(null);
    setPrefillData({
      name: suggestion.name,
      description: suggestion.description,
      policy_type: suggestion.policy_type,
      policy_content: suggestion.suggested_content,
      applies_to_contract_types: suggestion.applies_to_contract_types
    });
    setFormOpen(true);
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12 text-destructive">
          <AlertCircle className="h-5 w-5 mr-2" />
          Errore nel caricamento delle policy
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <div className="space-y-6">
        {/* Policy Suggestions */}
        <PolicySuggestions 
          companyId={companyId} 
          onUseSuggestion={handleUseSuggestion} 
        />

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Policy AI
                </CardTitle>
                <CardDescription>
                  Definisci regole di comportamento per l'assistente AI in base a contratto, marca, modello o matricola
                </CardDescription>
              </div>
              <Button onClick={handleCreateNew}>
                <Plus className="mr-2 h-4 w-4" />
                Nuova Policy
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Cerca policy..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            {/* Policy List */}
            {filteredPolicies.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                {searchQuery ? (
                <p>Nessuna policy trovata per "{searchQuery}"</p>
              ) : (
                <div>
                  <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p className="mb-2">Nessuna policy configurata</p>
                  <p className="text-sm">
                    Crea la tua prima policy per personalizzare il comportamento dell'AI
                  </p>
                </div>
              )}
            </div>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={filteredPolicies.map(p => p.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-2">
                  {filteredPolicies.map(policy => (
                    <SortablePolicyCard
                      key={policy.id}
                      policy={policy}
                      onEdit={() => handleEdit(policy)}
                      onDelete={() => setDeletingPolicy(policy)}
                      onToggle={(checked) => handleToggle(policy, checked)}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}

          {policies.length > 0 && (
            <p className="text-xs text-muted-foreground text-center">
              💡 Trascina le policy per riordinarle. Le policy in alto hanno priorità maggiore.
            </p>
          )}
        </CardContent>
      </Card>
      </div>

      {/* Form Dialog */}
      <AIPolicyFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        policy={editingPolicy}
        prefillData={prefillData}
      />

      {/* Delete Confirmation */}
      <AlertDialog open={!!deletingPolicy} onOpenChange={() => setDeletingPolicy(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Elimina Policy</AlertDialogTitle>
            <AlertDialogDescription>
              Sei sicuro di voler eliminare la policy "{deletingPolicy?.name}"?
              Questa azione non può essere annullata.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
