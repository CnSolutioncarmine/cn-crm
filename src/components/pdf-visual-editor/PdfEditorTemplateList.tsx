import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus, FileText, Copy, Trash2, Pencil, LayoutTemplate, Search,
  Star, StarOff, Clock, FileCheck, Heart, Filter, SortAsc,
  Tag, History, PackagePlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { usePdfVisualTemplates } from "./hooks/usePdfVisualTemplates";
import { usePdfFavorites } from "./hooks/usePdfFavorites";
import { usePdfCompilations } from "./hooks/usePdfCompilations";
import { PdfVersionHistory } from "./panels/PdfVersionHistory";
import { CRM_TEMPLATE_SEEDS } from "./data/crmTemplateSeed";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { toast } from "sonner";

const CATEGORIES = [
  { value: "all", label: "Tutte" },
  { value: "contratti", label: "Contratti" },
  { value: "preventivi", label: "Preventivi" },
  { value: "commissioni", label: "Commissioni" },
  { value: "fatture", label: "Fatture" },
  { value: "rapporti_tecnici", label: "Rapporti Tecnici" },
  { value: "moduli_firma", label: "Moduli Firma" },
  { value: "verbali", label: "Verbali" },
  { value: "liberatorie", label: "Liberatorie" },
  { value: "custom", label: "Personalizzati" },
];

const CATEGORY_COLORS: Record<string, string> = {
  contratti: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  preventivi: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  commissioni: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400",
  fatture: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  rapporti_tecnici: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
  moduli_firma: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
  verbali: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  liberatorie: "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400",
  custom: "bg-muted text-muted-foreground",
};

const SORT_OPTIONS = [
  { value: "updated_desc", label: "Ultimo aggiornamento" },
  { value: "name_asc", label: "Nome A-Z" },
  { value: "created_desc", label: "Data creazione" },
  { value: "compile_count", label: "Più utilizzati" },
];

export function PdfEditorTemplateList() {
  const navigate = useNavigate();
  const { templates, isLoading, createTemplate, deleteTemplate, duplicateTemplate, refetch } = usePdfVisualTemplates();
  const { compilations } = usePdfCompilations();
  const [userId, setUserId] = useState<string>();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [sortBy, setSortBy] = useState("updated_desc");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [versionTemplateId, setVersionTemplateId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("templates");
  const [seeding, setSeeding] = useState(false);

  const handleSeedCrmTemplates = async () => {
    setSeeding(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { data: profile } = await supabase
        .from("employees")
        .select("company_id")
        .eq("user_id", user?.id || "")
        .maybeSingle();
      
      const companyId = profile?.company_id;
      if (!companyId) { toast.error("Azienda non trovata"); return; }

      // Check which seeds already exist by name
      const existingNames = new Set(templates.map(t => t.name));
      const toInsert = CRM_TEMPLATE_SEEDS.filter(s => !existingNames.has(s.name));

      if (toInsert.length === 0) {
        toast.info("Tutti i template CRM sono già presenti");
        return;
      }

      const rows = toInsert.map(seed => ({
        company_id: companyId,
        name: seed.name,
        description: seed.description,
        category: seed.category,
        pages: seed.pages as any,
        variables_schema: seed.variables_schema as any,
        is_locked: false,
        created_by: user?.id || null,
      }));

      const { error } = await supabase.from("pdf_visual_templates").insert(rows);
      if (error) throw error;

      toast.success(`${toInsert.length} template CRM importati`);
      refetch();
    } catch (err: any) {
      toast.error("Errore nell'importazione: " + (err.message || ""));
    } finally {
      setSeeding(false);
    }
  };

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id));
  }, []);

  const { favorites, toggleFavorite, isFavorite } = usePdfFavorites(userId);

  const filtered = templates
    .filter((t) => {
      const matchSearch = !search || t.name.toLowerCase().includes(search.toLowerCase()) || 
        (t.description || "").toLowerCase().includes(search.toLowerCase());
      const matchCategory = category === "all" || t.category === category;
      return matchSearch && matchCategory;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case "name_asc": return a.name.localeCompare(b.name);
        case "created_desc": return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        case "compile_count": return (b as any).compile_count - (a as any).compile_count;
        default: return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
      }
    });

  const favoriteTemplates = filtered.filter((t) => isFavorite(t.id));

  const handleCreate = async () => {
    const result = await createTemplate.mutateAsync({ name: "Nuovo Template", category: "custom" });
    navigate(`/impostazioni/editor-pdf/${result.id}`);
  };

  const renderTemplateCard = (template: any) => {
    const pageCount = template.pages?.length || 0;
    const catColor = CATEGORY_COLORS[template.category] || CATEGORY_COLORS.custom;
    const fav = isFavorite(template.id);

    return (
      <Card
        key={template.id}
        className="group relative overflow-hidden hover:shadow-lg hover:border-primary/30 transition-all duration-200 cursor-pointer border bg-card"
        onClick={() => navigate(`/impostazioni/editor-pdf/${template.id}`)}
      >
        {/* Top accent bar */}
        <div className="h-1 w-full bg-gradient-to-r from-primary/60 to-primary/20" />

        <CardContent className="p-5 pb-3">
          {/* Header row */}
          <div className="flex items-start justify-between gap-2 mb-2">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <FileText className="h-4.5 w-4.5 text-primary" />
              </div>
              <div className="min-w-0">
                <h3 className="font-semibold text-sm leading-tight truncate">{template.name}</h3>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-[11px] text-muted-foreground">{pageCount} pag.</span>
                  <span className="text-muted-foreground/40">·</span>
                  <span className="text-[11px] text-muted-foreground">v{template.version}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <Button
                variant="ghost" size="icon" className="h-7 w-7 rounded-full"
                onClick={(e) => { e.stopPropagation(); toggleFavorite.mutate(template.id); }}
              >
                {fav
                  ? <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
                  : <StarOff className="h-3.5 w-3.5 text-muted-foreground/50 group-hover:text-muted-foreground" />}
              </Button>
              <Badge className={`${catColor} text-[10px] font-medium px-2 py-0.5`} variant="secondary">
                {template.category}
              </Badge>
            </div>
          </div>

          {/* Description */}
          {template.description && (
            <p className="text-xs text-muted-foreground line-clamp-2 mb-3 leading-relaxed pl-[46px]">
              {template.description}
            </p>
          )}

          {/* Meta row */}
          <div className="flex items-center justify-between text-[11px] text-muted-foreground/70 pl-[46px] mb-2">
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {format(new Date(template.updated_at), "dd MMM yyyy", { locale: it })}
            </span>
          </div>

          {/* Actions - always visible, compact */}
          <div className="flex items-center gap-0.5 pt-2.5 border-t border-border/50 -mx-1">
            <Button variant="ghost" size="sm" className="h-8 px-2.5 text-xs font-medium" onClick={(e) => { e.stopPropagation(); navigate(`/impostazioni/editor-pdf/${template.id}`); }}>
              <Pencil className="h-3 w-3 mr-1" />Modifica
            </Button>
            <Button variant="ghost" size="sm" className="h-8 px-2.5 text-xs font-medium" onClick={(e) => { e.stopPropagation(); navigate(`/impostazioni/editor-pdf/${template.id}/compila`); }}>
              <FileCheck className="h-3 w-3 mr-1" />Compila
            </Button>
            <Button variant="ghost" size="sm" className="h-8 px-2.5 text-xs font-medium" onClick={(e) => { e.stopPropagation(); setVersionTemplateId(template.id); }}>
              <History className="h-3 w-3 mr-1" />Versioni
            </Button>
            <div className="flex-1" />
            <Button variant="ghost" size="icon" className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => { e.stopPropagation(); duplicateTemplate.mutate(template.id); }}>
              <Copy className="h-3 w-3 text-muted-foreground" />
            </Button>
            <Button variant="ghost" size="icon" className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive"
              onClick={(e) => { e.stopPropagation(); setDeleteId(template.id); }}>
              <Trash2 className="h-3 w-3" />
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Editor PDF Visuale</h2>
          <p className="text-muted-foreground">Crea, modifica e compila template PDF con l'editor drag & drop</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleSeedCrmTemplates} disabled={seeding}>
            <PackagePlus className="h-4 w-4 mr-2" />
            {seeding ? "Importazione..." : "Importa Template CRM"}
          </Button>
          <Button onClick={handleCreate} disabled={createTemplate.isPending}>
            <Plus className="h-4 w-4 mr-2" />Nuovo Template
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="templates">
            <LayoutTemplate className="h-4 w-4 mr-1" />Template ({filtered.length})
          </TabsTrigger>
          <TabsTrigger value="favorites">
            <Heart className="h-4 w-4 mr-1" />Preferiti ({favoriteTemplates.length})
          </TabsTrigger>
          <TabsTrigger value="compilations">
            <FileCheck className="h-4 w-4 mr-1" />Compilazioni ({compilations.length})
          </TabsTrigger>
        </TabsList>

        <div className="flex items-center gap-3 mt-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Cerca template..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
            <SelectContent>{CATEGORIES.map((c) => (<SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>))}</SelectContent>
          </Select>
          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="w-48"><SortAsc className="h-3.5 w-3.5 mr-1" /><SelectValue /></SelectTrigger>
            <SelectContent>{SORT_OPTIONS.map((s) => (<SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>))}</SelectContent>
          </Select>
        </div>

        <TabsContent value="templates" className="mt-4">
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (<Card key={i} className="animate-pulse"><CardContent className="p-6 h-40" /></Card>))}
            </div>
          ) : filtered.length === 0 ? (
            <Card>
              <CardContent className="p-12 text-center">
                <LayoutTemplate className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="font-semibold text-lg mb-2">Nessun template</h3>
                <p className="text-muted-foreground mb-4">Crea il tuo primo template PDF visuale</p>
                <Button onClick={handleCreate}><Plus className="h-4 w-4 mr-2" />Crea Template</Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map(renderTemplateCard)}
            </div>
          )}
        </TabsContent>

        <TabsContent value="favorites" className="mt-4">
          {favoriteTemplates.length === 0 ? (
            <Card>
              <CardContent className="p-12 text-center">
                <Heart className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="font-semibold text-lg mb-2">Nessun preferito</h3>
                <p className="text-muted-foreground">Clicca la stella ★ su un template per aggiungerlo ai preferiti</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {favoriteTemplates.map(renderTemplateCard)}
            </div>
          )}
        </TabsContent>

        <TabsContent value="compilations" className="mt-4">
          {compilations.length === 0 ? (
            <Card>
              <CardContent className="p-12 text-center">
                <FileCheck className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="font-semibold text-lg mb-2">Nessuna compilazione</h3>
                <p className="text-muted-foreground">Compila un template per iniziare</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {compilations.map((comp: any) => (
                <Card key={comp.id} className="hover:shadow-md transition-all cursor-pointer"
                  onClick={() => navigate(`/impostazioni/editor-pdf/${comp.template_id}/compila/${comp.id}`)}>
                  <CardContent className="p-5">
                    <div className="flex items-center gap-2 mb-2">
                      <FileCheck className="h-5 w-5 text-primary" />
                      <h3 className="font-semibold truncate">{comp.template?.name || "Template"}</h3>
                    </div>
                    <div className="flex items-center gap-2 mb-3">
                      <Badge variant={comp.status === "completed" ? "default" : "secondary"}>
                        {comp.status === "draft" ? "Bozza" : comp.status === "completed" ? "Completato" : comp.status === "pending_signatures" ? "In firma" : comp.status}
                      </Badge>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {format(new Date(comp.created_at), "dd MMM yyyy HH:mm", { locale: it })}
                    </span>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Delete dialog */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare questo template?</AlertDialogTitle>
            <AlertDialogDescription>Questa azione è irreversibile.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => { if (deleteId) deleteTemplate.mutate(deleteId); setDeleteId(null); }}>
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Version history */}
      {versionTemplateId && (
        <PdfVersionHistory
          templateId={versionTemplateId}
          open={!!versionTemplateId}
          onClose={() => setVersionTemplateId(null)}
          onRestore={() => {}}
        />
      )}
    </div>
  );
}
