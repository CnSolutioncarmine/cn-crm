import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FileText, Sparkles, Eye, EyeOff, Check, Loader2, RefreshCw, BookOpen } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import ReactMarkdown from "react-markdown";
import { KBArticleRating } from "./KBArticleRating";
import { useCompanyContext } from "@/contexts/CompanyContext";

interface ModelStats {
  machine_model: string;
  machine_brand: string;
  solution_count: number;
  has_article: boolean;
  article_id?: string;
  is_draft?: boolean;
}

interface ArticlePreview {
  id: string;
  title: string;
  content: string;
  is_draft: boolean;
  solutions_used?: number;
}

export function ArticleGenerator() {
  const [models, setModels] = useState<ModelStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState<string | null>(null);
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number } | null>(null);
  const [preview, setPreview] = useState<ArticlePreview | null>(null);
  const [editContent, setEditContent] = useState("");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  useEffect(() => {
    fetchModels();
  }, []);

  async function fetchModels() {
    setLoading(true);
    try {
      // Get solution counts grouped by model
      const { data: solutions } = await supabase
        .from("ai_learned_solutions")
        .select("machine_model, machine_brand")
        .eq("is_verified", true);

      if (!solutions) return;

      // Group by model
      const modelMap = new Map<string, { brand: string; count: number }>();
      solutions.forEach(s => {
        const existing = modelMap.get(s.machine_model);
        if (existing) {
          existing.count++;
        } else {
          modelMap.set(s.machine_model, { brand: s.machine_brand, count: 1 });
        }
      });

      // Get existing articles
      const { data: articles } = await supabase
        .from("knowledge_base_articles")
        .select("id, related_machine_models, is_draft")
        .eq("category", "troubleshooting");

      const articleMap = new Map<string, { id: string; is_draft: boolean }>();
      articles?.forEach(a => {
        const models = a.related_machine_models as string[] | null;
        models?.forEach(m => articleMap.set(m, { id: a.id, is_draft: a.is_draft ?? true }));
      });

      // Build final list, sorted by count desc, min 3 solutions
      const result: ModelStats[] = [];
      modelMap.forEach((val, model) => {
        if (val.count >= 3) {
          const art = articleMap.get(model);
          result.push({
            machine_model: model,
            machine_brand: val.brand,
            solution_count: val.count,
            has_article: !!art,
            article_id: art?.id,
            is_draft: art?.is_draft,
          });
        }
      });
      result.sort((a, b) => b.solution_count - a.solution_count);
      setModels(result);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function generateArticle(model: ModelStats) {
    setGenerating(model.machine_model);
    try {
      const { data, error } = await supabase.functions.invoke("generate-kb-articles", {
        body: { machine_model: model.machine_model, machine_brand: model.machine_brand, company_id: currentCompany?.id },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast({ title: "Articolo generato!", description: `${data.title} — ${data.solutions_used} soluzioni utilizzate` });
      await fetchModels();

      // Auto-open preview
      if (data.article_id) {
        await loadPreview(data.article_id);
      }
    } catch (e: any) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    } finally {
      setGenerating(null);
    }
  }

  async function generateAll() {
    const pending = models.filter(m => !m.has_article);
    if (pending.length === 0) {
      toast({ title: "Nessun articolo da generare", description: "Tutti i modelli hanno già un articolo" });
      return;
    }
    setBatchProgress({ current: 0, total: pending.length });
    for (let i = 0; i < pending.length; i++) {
      setBatchProgress({ current: i + 1, total: pending.length });
      try {
        await supabase.functions.invoke("generate-kb-articles", {
          body: { machine_model: pending[i].machine_model, machine_brand: pending[i].machine_brand, company_id: currentCompany?.id },
        });
      } catch (e) {
        console.error(`Error generating for ${pending[i].machine_model}:`, e);
      }
    }
    setBatchProgress(null);
    toast({ title: "Generazione completata!", description: `${pending.length} articoli generati` });
    await fetchModels();
  }

  async function publishAll() {
    const drafts = models.filter(m => m.has_article && m.is_draft && m.article_id);
    if (drafts.length === 0) return;
    setBatchProgress({ current: 0, total: drafts.length });
    for (let i = 0; i < drafts.length; i++) {
      setBatchProgress({ current: i + 1, total: drafts.length });
      await supabase
        .from("knowledge_base_articles")
        .update({ is_draft: false, published_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq("id", drafts[i].article_id!);
    }
    setBatchProgress(null);
    toast({ title: "Pubblicazione completata!", description: `${drafts.length} articoli pubblicati` });
    await fetchModels();
  }

  async function loadPreview(articleId: string) {
    const { data } = await supabase
      .from("knowledge_base_articles")
      .select("id, title, content, is_draft")
      .eq("id", articleId)
      .single();
    if (data) {
      setPreview(data);
      setEditContent(data.content);
      setEditing(false);
    }
  }

  async function publishArticle() {
    if (!preview) return;
    setSaving(true);
    try {
      const content = editing ? editContent : preview.content;
      const { error } = await supabase
        .from("knowledge_base_articles")
        .update({ is_draft: false, content, published_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq("id", preview.id);
      if (error) throw error;
      toast({ title: "Articolo pubblicato!" });
      setPreview({ ...preview, is_draft: false, content });
      setEditing(false);
      await fetchModels();
    } catch (e: any) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  async function saveEdit() {
    if (!preview) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from("knowledge_base_articles")
        .update({ content: editContent, updated_at: new Date().toISOString() })
        .eq("id", preview.id);
      if (error) throw error;
      toast({ title: "Modifiche salvate" });
      setPreview({ ...preview, content: editContent });
      setEditing(false);
    } catch (e: any) {
      toast({ title: "Errore", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  }

  if (preview) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5" />
                {preview.title}
              </CardTitle>
              <CardDescription className="flex items-center gap-2 mt-1">
                {preview.is_draft ? (
                  <Badge variant="secondary">Bozza</Badge>
                ) : (
                  <Badge className="bg-success text-success-foreground">Pubblicato</Badge>
                )}
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setPreview(null)}>
                ← Lista
              </Button>
              <Button variant="outline" size="sm" onClick={() => { setEditing(!editing); setEditContent(preview.content); }}>
                {editing ? <EyeOff className="h-4 w-4 mr-1" /> : <Eye className="h-4 w-4 mr-1" />}
                {editing ? "Preview" : "Modifica"}
              </Button>
              {editing && (
                <Button size="sm" onClick={saveEdit} disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
                  Salva
                </Button>
              )}
              {preview.is_draft && (
                <Button size="sm" variant="accent" onClick={publishArticle} disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
                  <Check className="h-4 w-4 mr-1" />
                  Pubblica
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {editing ? (
            <Textarea
              value={editContent}
              onChange={e => setEditContent(e.target.value)}
              className="min-h-[500px] font-mono text-sm"
            />
          ) : (
            <div className="prose prose-sm dark:prose-invert max-w-none">
              <ReactMarkdown>{preview.content}</ReactMarkdown>
            </div>
          )}
          {!editing && <KBArticleRating articleId={preview.id} />}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText className="h-5 w-5" />
          Generatore Articoli KB
        </CardTitle>
        <CardDescription>
          Genera automaticamente articoli per la Knowledge Base partendo dalle soluzioni verificate dei tecnici.
          Solo i modelli con almeno 3 soluzioni sono disponibili.
        </CardDescription>
        <div className="flex gap-2 pt-2">
          <Button onClick={generateAll} disabled={!!generating || !!batchProgress}>
            <Sparkles className="h-4 w-4 mr-1" />
            Genera Tutti Mancanti
          </Button>
          <Button variant="outline" onClick={publishAll} disabled={!!generating || !!batchProgress || models.every(m => !m.is_draft)}>
            <Check className="h-4 w-4 mr-1" />
            Pubblica Tutti
          </Button>
          <Button variant="outline" onClick={fetchModels} disabled={loading}>
            <RefreshCw className="h-4 w-4 mr-1" />
            Aggiorna
          </Button>
        </div>
        {batchProgress && (
          <div className="space-y-1 pt-2">
            <p className="text-sm text-muted-foreground">
              Generazione in corso: {batchProgress.current}/{batchProgress.total}
            </p>
            <Progress value={(batchProgress.current / batchProgress.total) * 100} />
          </div>
        )}
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Modello</TableHead>
                <TableHead>Brand</TableHead>
                <TableHead className="text-center">Soluzioni</TableHead>
                <TableHead className="text-center">Stato</TableHead>
                <TableHead className="text-right">Azioni</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {models.map(m => (
                <TableRow key={m.machine_model}>
                  <TableCell className="font-medium">{m.machine_model}</TableCell>
                  <TableCell>{m.machine_brand}</TableCell>
                  <TableCell className="text-center">
                    <Badge variant="secondary">{m.solution_count}</Badge>
                  </TableCell>
                  <TableCell className="text-center">
                    {m.has_article ? (
                      m.is_draft ? (
                        <Badge variant="outline">Bozza</Badge>
                      ) : (
                        <Badge className="bg-success text-success-foreground">Pubblicato</Badge>
                      )
                    ) : (
                      <Badge variant="destructive">Mancante</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      {m.has_article && m.article_id && (
                        <Button size="sm" variant="outline" onClick={() => loadPreview(m.article_id!)}>
                          <Eye className="h-4 w-4 mr-1" />
                          Vedi
                        </Button>
                      )}
                      <Button
                        size="sm"
                        onClick={() => generateArticle(m)}
                        disabled={generating === m.machine_model || !!batchProgress}
                      >
                        {generating === m.machine_model ? (
                          <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                        ) : (
                          <Sparkles className="h-4 w-4 mr-1" />
                        )}
                        {m.has_article ? "Rigenera" : "Genera"}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {models.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                    Nessun modello con almeno 3 soluzioni verificate trovato.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
