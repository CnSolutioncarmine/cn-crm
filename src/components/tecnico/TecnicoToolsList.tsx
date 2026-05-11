import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Download, FileDown, Wrench } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useKBTools, useIncrementToolDownload } from "@/hooks/useKBTools";

interface TecnicoToolsListProps {
  onBack: () => void;
}

export function TecnicoToolsList({ onBack }: TecnicoToolsListProps) {
  const { data: tools, isLoading } = useKBTools();
  const incrementDownload = useIncrementToolDownload();

  const formatSize = (bytes: number | null) => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
  };

  const handleDownload = (tool: { id: string; file_url: string; file_name: string }) => {
    incrementDownload.mutate(tool.id);
    window.open(tool.file_url, '_blank');
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <div className="p-4 border-b border-border bg-card">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={onBack}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <Wrench className="h-5 w-5 text-primary" />
          <h1 className="font-semibold">Tool</h1>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4">
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => <Skeleton key={i} className="h-20 w-full" />)}
            </div>
          ) : !tools?.length ? (
            <div className="text-center py-12 text-muted-foreground">
              <Wrench className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>Nessun tool disponibile</p>
            </div>
          ) : (
            <div className="space-y-3">
              {tools.map(tool => (
                <Card
                  key={tool.id}
                  className="cursor-pointer hover:bg-accent/50 transition-colors"
                  onClick={() => handleDownload(tool)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <FileDown className="h-5 w-5 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          <h4 className="font-medium text-sm">{tool.name}</h4>
                          {tool.category && (
                            <Badge variant="outline" className="text-xs">{tool.category}</Badge>
                          )}
                        </div>
                        {tool.description && (
                          <p className="text-xs text-muted-foreground line-clamp-1">{tool.description}</p>
                        )}
                        <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                          <span className="uppercase">{tool.file_type}</span>
                          <span>{formatSize(tool.file_size)}</span>
                          <span className="flex items-center gap-1">
                            <Download className="h-3 w-3" /> {tool.download_count}
                          </span>
                        </div>
                      </div>
                      <Download className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
