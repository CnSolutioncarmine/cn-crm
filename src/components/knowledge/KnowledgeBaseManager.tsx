import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { 
  Search, 
  Plus, 
  BookOpen, 
  Eye, 
  ThumbsUp,
  Edit,
  Trash2,
  ExternalLink
} from "lucide-react";
import { 
  useKnowledgeBaseArticles, 
  useDeleteKBArticle,
  KnowledgeBaseArticle 
} from "@/hooks/useKnowledgeBase";
import { KnowledgeArticleFormDialog } from "./KnowledgeArticleFormDialog";
import { KnowledgeArticleViewer } from "./KnowledgeArticleViewer";
import { Skeleton } from "@/components/ui/skeleton";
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

export function KnowledgeBaseManager() {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const { data: articles, isLoading } = useKnowledgeBaseArticles({ 
    search, 
    category: selectedCategory || undefined 
  });
  const deleteArticle = useDeleteKBArticle();
  
  const [showForm, setShowForm] = useState(false);
  const [editingArticle, setEditingArticle] = useState<KnowledgeBaseArticle | null>(null);
  const [viewingArticle, setViewingArticle] = useState<KnowledgeBaseArticle | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const categories = [
    { value: 'hardware', label: 'Hardware' },
    { value: 'software', label: 'Software' },
    { value: 'rete', label: 'Rete' },
    { value: 'consumabili', label: 'Consumabili' },
    { value: 'procedure', label: 'Procedure' },
    { value: 'faq', label: 'FAQ' },
  ];

  const handleEdit = (article: KnowledgeBaseArticle) => {
    setEditingArticle(article);
    setShowForm(true);
  };

  const handleDelete = (id: string) => {
    deleteArticle.mutate(id);
    setDeleteConfirm(null);
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5" />
            Knowledge Base
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {[1, 2, 3].map(i => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5" />
            Knowledge Base
          </CardTitle>
          <Button onClick={() => { setEditingArticle(null); setShowForm(true); }}>
            <Plus className="h-4 w-4 mr-2" />
            Nuovo Articolo
          </Button>
        </CardHeader>
        <CardContent>
          {/* Search and filters */}
          <div className="flex flex-col sm:flex-row gap-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Cerca articoli..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="flex gap-2 flex-wrap">
              <Badge
                variant={selectedCategory === null ? "default" : "outline"}
                className="cursor-pointer"
                onClick={() => setSelectedCategory(null)}
              >
                Tutti
              </Badge>
              {categories.map(cat => (
                <Badge
                  key={cat.value}
                  variant={selectedCategory === cat.value ? "default" : "outline"}
                  className="cursor-pointer"
                  onClick={() => setSelectedCategory(cat.value)}
                >
                  {cat.label}
                </Badge>
              ))}
            </div>
          </div>

          {/* Articles list */}
          {articles?.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <BookOpen className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Nessun articolo trovato</p>
              <p className="text-sm">Crea il primo articolo della knowledge base</p>
            </div>
          ) : (
            <div className="space-y-3">
              {articles?.map(article => (
                <div
                  key={article.id}
                  className={`border rounded-lg p-4 hover:bg-muted/30 transition-colors ${
                    article.is_draft ? 'border-dashed opacity-70' : ''
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div 
                      className="flex-1 cursor-pointer"
                      onClick={() => setViewingArticle(article)}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium">{article.title}</span>
                        {article.is_draft && (
                          <Badge variant="secondary">Bozza</Badge>
                        )}
                        {article.is_internal && (
                          <Badge variant="outline">Interno</Badge>
                        )}
                        <Badge variant="outline">{article.category}</Badge>
                      </div>
                      
                      {article.excerpt && (
                        <p className="text-sm text-muted-foreground line-clamp-2 mb-2">
                          {article.excerpt}
                        </p>
                      )}

                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Eye className="h-3 w-3" />
                          {article.views_count} visualizzazioni
                        </span>
                        <span className="flex items-center gap-1">
                          <ThumbsUp className="h-3 w-3" />
                          {article.helpful_count} utili
                        </span>
                        {article.tags && article.tags.length > 0 && (
                          <span className="flex gap-1">
                            {article.tags.slice(0, 3).map(tag => (
                              <Badge key={tag} variant="secondary" className="text-xs py-0">
                                {tag}
                              </Badge>
                            ))}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 ml-4">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setViewingArticle(article)}
                      >
                        <ExternalLink className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleEdit(article)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeleteConfirm(article.id)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <KnowledgeArticleFormDialog
        open={showForm}
        onOpenChange={setShowForm}
        article={editingArticle}
      />

      <KnowledgeArticleViewer
        open={!!viewingArticle}
        onOpenChange={() => setViewingArticle(null)}
        article={viewingArticle}
      />

      <AlertDialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminare questo articolo?</AlertDialogTitle>
            <AlertDialogDescription>
              Questa azione non può essere annullata. L'articolo verrà eliminato permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annulla</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleteConfirm && handleDelete(deleteConfirm)}>
              Elimina
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
