import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  ArrowLeft, 
  Settings, 
  FileText, 
  Package, 
  Wrench, 
  AlertTriangle,
  Shield,
  Printer,
  Cpu,
  Puzzle,
  Monitor,
  ClipboardList,
  StickyNote,
  Copy,
  GitCompareArrows
} from "lucide-react";
import { useMachineModel, useModelParts, useModelManuals, useModelRules } from "@/hooks/useMachineModels";

// Tab Components
import { ModelGeneralTab } from "@/components/modelli/ModelGeneralTab";
import { ModelManualsTab } from "@/components/modelli/ModelManualsTab";
import { ModelPartsTab } from "@/components/modelli/ModelPartsTab";
import { ModelWearComponentsTab } from "@/components/modelli/ModelWearComponentsTab";
import { ModelInterventionTypesTab } from "@/components/modelli/ModelInterventionTypesTab";
import { ModelRulesTab } from "@/components/modelli/ModelRulesTab";
import { ModelLinkedMachinesTab } from "@/components/modelli/ModelLinkedMachinesTab";
import { ModelAccessoriesTab } from "@/components/modelli/ModelAccessoriesTab";
import { ModelSoftwareTab } from "@/components/modelli/ModelSoftwareTab";
import { ModelSpecsTab } from "@/components/modelli/ModelSpecsTab";
import { ModelImageUpload } from "@/components/modelli/ModelImageUpload";
import { ModelNotesTab } from "@/components/modelli/ModelNotesTab";
import { DuplicateModelDialog } from "@/components/modelli/DuplicateModelDialog";

const TABS = [
  { value: "general", label: "Dati Generali", icon: Settings },
  { value: "specs", label: "Caratteristiche", icon: ClipboardList },
  { value: "manuals", label: "Manuali", icon: FileText },
  { value: "parts", label: "Part-List", icon: Package },
  { value: "accessories", label: "Optional", icon: Puzzle },
  { value: "software", label: "Software", icon: Monitor },
  { value: "wear", label: "Componenti Usura", icon: AlertTriangle },
  { value: "interventions", label: "Tipologie Intervento", icon: Wrench },
  { value: "rules", label: "Regole Operative", icon: Shield },
  { value: "notes", label: "Note Tecniche", icon: StickyNote },
  { value: "machines", label: "Macchine Collegate", icon: Printer },
];

export default function ModelloDettaglio() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: model, isLoading } = useMachineModel(id);
  const [activeTab, setActiveTab] = useState("general");
  const [duplicateOpen, setDuplicateOpen] = useState(false);

  // Dynamic stats queries
  const { data: parts } = useModelParts(id);
  const { data: manuals } = useModelManuals(id);
  const { data: rules } = useModelRules(id);

  if (isLoading) {
    return (
      <div className="space-y-6 w-full">
        <div className="flex items-center gap-4">
          <Skeleton className="h-12 w-12 rounded-xl" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-4 w-48" />
          </div>
        </div>
        <div className="grid grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-14 w-full rounded-xl" />
        <Skeleton className="h-[500px] w-full rounded-xl" />
      </div>
    );
  }

  if (!model) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <div className="p-4 rounded-full bg-muted mb-4">
          <Cpu className="w-12 h-12 text-muted-foreground" />
        </div>
        <h2 className="text-xl font-semibold mb-2">Modello non trovato</h2>
        <p className="text-muted-foreground mb-6 text-center max-w-md">
          Il modello richiesto non esiste o non hai i permessi per visualizzarlo.
        </p>
        <Button onClick={() => navigate("/modelli")} variant="outline">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Torna ai Modelli
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 w-full">
      {/* Header with gradient background */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary/10 via-primary/5 to-transparent border p-6">
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
        <div className="relative flex flex-col sm:flex-row justify-between items-start gap-4">
          <div className="flex items-start gap-4">
            <Button 
              variant="outline" 
              size="icon" 
              onClick={() => navigate("/modelli")}
              className="rounded-xl bg-background/80 backdrop-blur-sm hover:bg-background"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="flex items-center gap-4">
              <ModelImageUpload
                modelId={model.id}
                companyId={model.company_id}
                currentImageUrl={model.image_url}
                compact
              />
              <div>
                <div className="flex items-center gap-3 flex-wrap">
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                    {model.brand} {model.model}
                  </h1>
                  <Badge 
                    variant={model.is_active ? "default" : "secondary"}
                    className="text-xs font-medium"
                  >
                    {model.is_active ? "Attivo" : "Inattivo"}
                  </Badge>
                </div>
                <p className="text-muted-foreground mt-1">
                  {model.full_name || `${model.brand} ${model.model}`}
                </p>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate("/modelli/confronta")}>
              <GitCompareArrows className="w-4 h-4 mr-1" /> Confronta
            </Button>
            <Button variant="outline" size="sm" onClick={() => setDuplicateOpen(true)}>
              <Copy className="w-4 h-4 mr-1" /> Duplica
            </Button>
          </div>
        </div>
      </div>

      {/* Quick Stats - Dynamic */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-0 shadow-sm bg-gradient-to-br from-blue-500/10 to-blue-500/5 hover:shadow-md transition-shadow">
          <CardContent className="p-5">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-xl bg-blue-500/20 flex items-center justify-center">
                <Printer className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <p className="text-3xl font-bold">{model.machines_count || 0}</p>
                <p className="text-sm text-muted-foreground">Macchine Collegate</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="border-0 shadow-sm bg-gradient-to-br from-orange-500/10 to-orange-500/5 hover:shadow-md transition-shadow">
          <CardContent className="p-5">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-xl bg-orange-500/20 flex items-center justify-center">
                <Package className="w-6 h-6 text-orange-600" />
              </div>
              <div>
                <p className="text-3xl font-bold">{parts?.length || 0}</p>
                <p className="text-sm text-muted-foreground">Ricambi Registrati</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="border-0 shadow-sm bg-gradient-to-br from-purple-500/10 to-purple-500/5 hover:shadow-md transition-shadow">
          <CardContent className="p-5">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-xl bg-purple-500/20 flex items-center justify-center">
                <FileText className="w-6 h-6 text-purple-600" />
              </div>
              <div>
                <p className="text-3xl font-bold">{manuals?.length || 0}</p>
                <p className="text-sm text-muted-foreground">Manuali Disponibili</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card className="border-0 shadow-sm bg-gradient-to-br from-emerald-500/10 to-emerald-500/5 hover:shadow-md transition-shadow">
          <CardContent className="p-5">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-xl bg-emerald-500/20 flex items-center justify-center">
                <Shield className="w-6 h-6 text-emerald-600" />
              </div>
              <div>
                <p className="text-3xl font-bold">{rules?.length || 0}</p>
                <p className="text-sm text-muted-foreground">Regole Operative</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs - Full width */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
          <TabsList className="inline-flex h-12 items-center justify-start gap-1 rounded-xl bg-muted/60 p-1.5 backdrop-blur-sm w-full sm:w-auto">
            {TABS.map(tab => (
              <TabsTrigger 
                key={tab.value} 
                value={tab.value}
                className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-medium transition-all data-[state=active]:bg-background data-[state=active]:shadow-sm data-[state=active]:text-foreground"
              >
                <tab.icon className="w-4 h-4 flex-shrink-0" />
                <span className="hidden sm:inline">{tab.label}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <div className="min-h-[500px]">
          <TabsContent value="general" className="mt-0">
            <ModelGeneralTab model={model} />
          </TabsContent>

          <TabsContent value="specs" className="mt-0">
            <ModelSpecsTab modelId={model.id} companyId={model.company_id} modelCategory={model.machine_category} modelBrand={model.brand} modelName={model.model} modelFullName={model.full_name} quoteDescription={(model as any).quote_description} quoteSpecsSummary={(model as any).quote_specs_summary} />
          </TabsContent>

          <TabsContent value="manuals" className="mt-0">
            <ModelManualsTab modelId={model.id} companyId={model.company_id} />
          </TabsContent>

          <TabsContent value="parts" className="mt-0">
            <ModelPartsTab modelId={model.id} companyId={model.company_id} />
          </TabsContent>

          <TabsContent value="accessories" className="mt-0">
            <ModelAccessoriesTab modelId={model.id} companyId={model.company_id} />
          </TabsContent>

          <TabsContent value="software" className="mt-0">
            <ModelSoftwareTab modelId={model.id} companyId={model.company_id} />
          </TabsContent>

          <TabsContent value="wear" className="mt-0">
            <ModelWearComponentsTab modelId={model.id} companyId={model.company_id} />
          </TabsContent>

          <TabsContent value="interventions" className="mt-0">
            <ModelInterventionTypesTab modelId={model.id} companyId={model.company_id} />
          </TabsContent>

          <TabsContent value="rules" className="mt-0">
            <ModelRulesTab modelId={model.id} companyId={model.company_id} />
          </TabsContent>

          <TabsContent value="notes" className="mt-0">
            <ModelNotesTab modelId={model.id} companyId={model.company_id} />
          </TabsContent>

          <TabsContent value="machines" className="mt-0">
            <ModelLinkedMachinesTab modelId={model.id} />
          </TabsContent>
        </div>
      </Tabs>

      {/* Duplicate Dialog */}
      {duplicateOpen && (
        <DuplicateModelDialog
          open={duplicateOpen}
          onOpenChange={setDuplicateOpen}
          model={model}
        />
      )}
    </div>
  );
}
