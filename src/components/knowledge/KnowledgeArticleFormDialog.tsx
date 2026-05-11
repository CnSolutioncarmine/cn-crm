import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { X } from "lucide-react";
import { 
  useCreateKBArticle, 
  useUpdateKBArticle,
  KnowledgeBaseArticle 
} from "@/hooks/useKnowledgeBase";

interface KnowledgeArticleFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  article: KnowledgeBaseArticle | null;
}

const categories = [
  { value: 'hardware', label: 'Hardware' },
  { value: 'software', label: 'Software' },
  { value: 'rete', label: 'Rete' },
  { value: 'consumabili', label: 'Consumabili' },
  { value: 'procedure', label: 'Procedure' },
  { value: 'faq', label: 'FAQ' },
];

export function KnowledgeArticleFormDialog({ open, onOpenChange, article }: KnowledgeArticleFormDialogProps) {
  const [isDirty, setIsDirty] = useState(false);
  const createArticle = useCreateKBArticle();
  const updateArticle = useUpdateKBArticle();

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [category, setCategory] = useState("faq");
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [isDraft, setIsDraft] = useState(false);
  const [isInternal, setIsInternal] = useState(false);
  const [isPublic, setIsPublic] = useState(false);

  useEffect(() => {
    if (article) {
      setTitle(article.title);
      setContent(article.content);
      setExcerpt(article.excerpt || "");
      setCategory(article.category || "faq");
      setTags(article.tags || []);
      setIsDraft(article.is_draft);
      setIsInternal(article.is_internal);
      setIsPublic(article.is_public);
    } else {
      setTitle("");
      setContent("");
      setExcerpt("");
      setCategory("faq");
      setTags([]);
      setIsDraft(false);
      setIsInternal(false);
      setIsPublic(false);
    }
    setIsDirty(false);
  }, [article, open]);

  const handleSubmit = () => {
    const data = {
      title,
      content,
      excerpt,
      category,
      tags,
      is_draft: isDraft,
      is_internal: isInternal,
      is_public: isPublic,
    };

    if (article) {
      updateArticle.mutate({ id: article.id, ...data }, {
        onSuccess: () => onOpenChange(false)
      });
    } else {
      createArticle.mutate(data, {
        onSuccess: () => onOpenChange(false)
      });
    }
  };

  const addTag = () => {
    if (tagInput.trim() && !tags.includes(tagInput.trim())) {
      setTags([...tags, tagInput.trim()]);
      setTagInput("");
    }
  };

  const removeTag = (tag: string) => {
    setTags(tags.filter(t => t !== tag));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" isDirty={isDirty}>
        <DialogHeader>
          <DialogTitle>
            {article ? "Modifica Articolo" : "Nuovo Articolo"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4" onChange={() => setIsDirty(true)}>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2 col-span-2 sm:col-span-1">
              <Label>Titolo *</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Titolo dell'articolo"
              />
            </div>
            <div className="space-y-2">
              <Label>Categoria</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categories.map(cat => (
                    <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Estratto / Sommario</Label>
            <Textarea
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              placeholder="Breve descrizione dell'articolo"
              rows={2}
            />
          </div>

          <div className="space-y-2">
            <Label>Contenuto *</Label>
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Scrivi il contenuto dell'articolo (supporta Markdown)"
              rows={12}
              className="font-mono text-sm"
            />
          </div>

          <div className="space-y-2">
            <Label>Tags</Label>
            <div className="flex gap-2">
              <Input
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())}
                placeholder="Aggiungi tag"
              />
              <Button type="button" variant="outline" onClick={addTag}>
                Aggiungi
              </Button>
            </div>
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {tags.map(tag => (
                  <Badge key={tag} variant="secondary" className="gap-1">
                    {tag}
                    <X 
                      className="h-3 w-3 cursor-pointer" 
                      onClick={() => removeTag(tag)}
                    />
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-4 p-4 border rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <Label>Bozza</Label>
                <p className="text-xs text-muted-foreground">Non visibile</p>
              </div>
              <Switch checked={isDraft} onCheckedChange={setIsDraft} />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <Label>Interno</Label>
                <p className="text-xs text-muted-foreground">Solo operatori</p>
              </div>
              <Switch checked={isInternal} onCheckedChange={setIsInternal} />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <Label>Pubblico</Label>
                <p className="text-xs text-muted-foreground">Clienti</p>
              </div>
              <Switch checked={isPublic} onCheckedChange={setIsPublic} />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annulla
          </Button>
          <Button onClick={handleSubmit} disabled={!title || !content}>
            {article ? "Salva Modifiche" : "Crea Articolo"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
