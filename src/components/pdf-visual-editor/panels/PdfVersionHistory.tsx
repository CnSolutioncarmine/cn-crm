import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Clock, RotateCcw, Eye } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { toast } from "sonner";

interface PdfVersionHistoryProps {
  templateId: string;
  open: boolean;
  onClose: () => void;
  onRestore: (pages: any[]) => void;
}

export function PdfVersionHistory({ templateId, open, onClose, onRestore }: PdfVersionHistoryProps) {
  const queryClient = useQueryClient();

  const { data: versions, isLoading } = useQuery({
    queryKey: ["pdf-visual-template-versions", templateId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pdf_visual_template_versions")
        .select("*")
        .eq("template_id", templateId)
        .order("version", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!templateId && open,
  });

  const handleRestore = (version: any) => {
    const pages = version.pages as any[];
    onRestore(pages);
    toast.success(`Versione ${version.version} ripristinata`);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-primary" />
            Cronologia Versioni
          </DialogTitle>
        </DialogHeader>

        <ScrollArea className="max-h-[400px]">
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground text-sm">Caricamento...</div>
          ) : !versions?.length ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              Nessuna versione salvata
            </div>
          ) : (
            <div className="space-y-2">
              {versions.map((v) => (
                <div key={v.id} className="flex items-center gap-3 p-3 border rounded hover:bg-accent/50 transition-colors">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[10px]">v{v.version}</Badge>
                      <span className="text-xs text-muted-foreground">
                        {format(new Date(v.created_at), "dd MMM yyyy HH:mm", { locale: it })}
                      </span>
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-1">
                      {(v.pages as any[])?.length || 0} pagine
                    </p>
                  </div>
                  <Button variant="outline" size="sm" className="h-7 text-xs"
                    onClick={() => handleRestore(v)}>
                    <RotateCcw className="h-3 w-3 mr-1" />Ripristina
                  </Button>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
