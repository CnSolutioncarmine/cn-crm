import { sanitizeHtml } from '@/lib/sanitize';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { 
  Eye, 
  ThumbsUp, 
  ThumbsDown,
  Calendar,
  User
} from "lucide-react";
import { KnowledgeBaseArticle, useMarkArticleHelpful } from "@/hooks/useKnowledgeBase";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useEffect } from "react";

interface KnowledgeArticleViewerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  article: KnowledgeBaseArticle | null;
}

export function KnowledgeArticleViewer({ open, onOpenChange, article }: KnowledgeArticleViewerProps) {
  const markHelpful = useMarkArticleHelpful();

  if (!article) return null;

  const handleHelpful = (helpful: boolean) => {
    markHelpful.mutate({ articleId: article.id, helpful });
  };

  // Simple markdown rendering (basic)
  const renderContent = (content: string) => {
    return content
      .split('\n')
      .map((line, i) => {
        if (line.startsWith('# ')) {
          return <h1 key={i} className="text-2xl font-bold mb-4">{line.slice(2)}</h1>;
        }
        if (line.startsWith('## ')) {
          return <h2 key={i} className="text-xl font-semibold mb-3 mt-6">{line.slice(3)}</h2>;
        }
        if (line.startsWith('### ')) {
          return <h3 key={i} className="text-lg font-medium mb-2 mt-4">{line.slice(4)}</h3>;
        }
        if (line.startsWith('- ')) {
          return <li key={i} className="ml-4">{line.slice(2)}</li>;
        }
        if (line.startsWith('```')) {
          return null; // Skip code block markers
        }
        if (line.trim() === '') {
          return <br key={i} />;
        }
        // Bold and italic
        const formatted = line
          .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
          .replace(/\*(.+?)\*/g, '<em>$1</em>')
          .replace(/`(.+?)`/g, '<code class="bg-muted px-1 rounded">$1</code>');
        
        return <p key={i} className="mb-2" dangerouslySetInnerHTML={{ __html: sanitizeHtml(formatted) }} />;
      });
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-2xl overflow-y-auto">
        <SheetHeader>
          <div className="flex items-center gap-2 mb-2">
            <Badge variant="outline">{article.category}</Badge>
            {article.is_draft && <Badge variant="secondary">Bozza</Badge>}
            {article.is_internal && <Badge variant="outline">Interno</Badge>}
          </div>
          <SheetTitle className="text-xl">{article.title}</SheetTitle>
        </SheetHeader>

        <div className="mt-4">
          {/* Meta info */}
          <div className="flex items-center gap-4 text-sm text-muted-foreground mb-4">
            <span className="flex items-center gap-1">
              <Calendar className="h-4 w-4" />
              {format(new Date(article.created_at), "d MMMM yyyy", { locale: it })}
            </span>
            <span className="flex items-center gap-1">
              <Eye className="h-4 w-4" />
              {article.views_count + 1} visualizzazioni
            </span>
            <span className="flex items-center gap-1">
              <ThumbsUp className="h-4 w-4" />
              {article.helpful_count} utili
            </span>
          </div>

          {/* Tags */}
          {article.tags && article.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-4">
              {article.tags.map(tag => (
                <Badge key={tag} variant="secondary">{tag}</Badge>
              ))}
            </div>
          )}

          <Separator className="my-4" />

          {/* Content */}
          <div className="prose prose-sm max-w-none">
            {renderContent(article.content)}
          </div>

          <Separator className="my-6" />

          {/* Feedback */}
          <div className="text-center">
            <p className="text-sm text-muted-foreground mb-3">
              Questo articolo ti è stato utile?
            </p>
            <div className="flex justify-center gap-3">
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => handleHelpful(true)}
              >
                <ThumbsUp className="h-4 w-4 mr-2" />
                Sì, utile
              </Button>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => handleHelpful(false)}
              >
                <ThumbsDown className="h-4 w-4 mr-2" />
                No
              </Button>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
