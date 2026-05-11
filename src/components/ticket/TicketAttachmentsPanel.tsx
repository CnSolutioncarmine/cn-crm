import { useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Paperclip, Upload, Trash2, Download, Loader2, FileText, Image as ImageIcon, Eye, FileType2 } from "lucide-react";
import { format } from "date-fns";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface TicketAttachmentsPanelProps {
  ticketId: string;
}

const BUCKET = "ticket-attachments";

export function TicketAttachmentsPanel({ ticketId }: TicketAttachmentsPanelProps) {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<{ url: string; name: string; type?: string | null } | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const { data: attachments = [], isLoading } = useQuery({
    queryKey: ["ticket-attachments", ticketId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ticket_attachments")
        .select("*")
        .eq("ticket_id", ticketId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!ticketId,
  });

  const deleteMut = useMutation({
    mutationFn: async (att: any) => {
      // best-effort storage cleanup if URL belongs to bucket
      const marker = `/${BUCKET}/`;
      const idx = att.file_url?.indexOf(marker);
      if (idx > -1) {
        const path = att.file_url.substring(idx + marker.length).split("?")[0];
        await supabase.storage.from(BUCKET).remove([decodeURIComponent(path)]);
      }
      const { error } = await supabase.from("ticket_attachments").delete().eq("id", att.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Allegato eliminato");
      qc.invalidateQueries({ queryKey: ["ticket-attachments", ticketId] });
    },
    onError: (e: any) => toast.error(e?.message || "Errore eliminazione"),
  });

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        if (file.size > 20 * 1024 * 1024) {
          toast.error(`${file.name}: max 20MB`);
          continue;
        }
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const path = `${ticketId}/${Date.now()}_${safeName}`;
        const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, file, {
          contentType: file.type || "application/octet-stream",
          upsert: false,
        });
        if (upErr) {
          toast.error(`${file.name}: ${upErr.message}`);
          continue;
        }
        const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(path);
        const { error: insErr } = await supabase.from("ticket_attachments").insert({
          ticket_id: ticketId,
          file_name: file.name,
          file_url: pub.publicUrl,
          file_type: file.type || null,
          file_size: file.size,
          uploaded_by_customer: false,
          attachment_category: "general",
        });
        if (insErr) toast.error(`${file.name}: ${insErr.message}`);
      }
      qc.invalidateQueries({ queryKey: ["ticket-attachments", ticketId] });
      toast.success("Allegati caricati");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const isImage = (t?: string | null) => !!t && t.startsWith("image/");
  const isPdf = (t?: string | null, name?: string) => (!!t && t.includes("pdf")) || /\.pdf$/i.test(name || "");
  const fmtSize = (b?: number | null) => {
    if (!b) return "";
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(0)} KB`;
    return `${(b / 1024 / 1024).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-semibold flex items-center gap-2">
          <Paperclip className="h-4 w-4" />
          Allegati
          <span className="text-xs text-muted-foreground font-normal">({attachments.length})</span>
        </h4>
        <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()} disabled={uploading} className="gap-1.5">
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
          Carica file
        </Button>
        <input
          ref={fileRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>

      {isLoading && <div className="text-xs text-muted-foreground text-center py-4">Caricamento...</div>}

      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={cn(
          "rounded-lg border border-dashed p-3 text-xs text-center transition-colors",
          dragOver ? "border-primary bg-primary/5 text-primary" : "border-muted-foreground/30 text-muted-foreground",
          attachments.length > 0 && "py-2"
        )}
      >
        {dragOver ? "Rilascia qui per caricare" : "Trascina file qui oppure clicca \"Carica file\" (max 20MB ognuno)"}
      </div>

      <div className="space-y-2">
        {attachments.map((a: any) => (
          <div key={a.id} className="flex items-center gap-3 border rounded-lg p-2.5 text-sm">
            <button
              type="button"
              onClick={() => {
                if (isImage(a.file_type)) {
                  setPreview({ url: a.file_url, name: a.file_name, type: a.file_type });
                } else {
                  window.open(a.file_url, "_blank", "noopener");
                }
              }}
              className="h-10 w-10 rounded bg-muted flex items-center justify-center shrink-0 overflow-hidden hover:opacity-80 transition"
              title={isImage(a.file_type) ? "Anteprima" : "Apri in nuova scheda"}
            >
              {isImage(a.file_type) ? (
                <img src={a.file_url} alt={a.file_name} className="h-full w-full object-cover" loading="lazy" />
              ) : isPdf(a.file_type, a.file_name) ? (
                <FileType2 className="h-5 w-5 text-red-600" />
              ) : (
                <FileText className="h-5 w-5 text-muted-foreground" />
              )}
            </button>
            <div className="flex-1 min-w-0">
              <button
                type="button"
                onClick={() => {
                  if (isImage(a.file_type)) setPreview({ url: a.file_url, name: a.file_name, type: a.file_type });
                  else window.open(a.file_url, "_blank", "noopener");
                }}
                className="font-medium truncate text-left hover:underline w-full"
              >
                {a.file_name}
              </button>
              <div className="text-xs text-muted-foreground">
                {a.file_size ? `${fmtSize(a.file_size)} · ` : ""}
                {format(new Date(a.created_at), "dd/MM/yyyy HH:mm")}
                {a.uploaded_by_customer && " · Cliente"}
              </div>
            </div>
            {(isImage(a.file_type) || isPdf(a.file_type, a.file_name)) && (
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8"
                onClick={() => {
                  if (isImage(a.file_type)) setPreview({ url: a.file_url, name: a.file_name, type: a.file_type });
                  else window.open(a.file_url, "_blank", "noopener");
                }}
                title="Anteprima"
              >
                <Eye className="h-4 w-4" />
              </Button>
            )}
            <Button asChild size="icon" variant="ghost" className="h-8 w-8">
              <a href={a.file_url} target="_blank" rel="noreferrer" download={a.file_name} title="Scarica">
                <Download className="h-4 w-4" />
              </a>
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-destructive"
              onClick={() => {
                if (confirm(`Eliminare "${a.file_name}"?`)) deleteMut.mutate(a);
              }}
              disabled={deleteMut.isPending}
              title="Elimina"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </div>

      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-w-5xl p-0 overflow-hidden bg-black/95 border-0">
          {preview && (
            <div className="flex flex-col">
              <div className="flex items-center justify-between gap-2 px-4 py-2 bg-background text-foreground border-b">
                <div className="text-sm font-medium truncate">{preview.name}</div>
                <div className="flex items-center gap-1">
                  <Button asChild size="sm" variant="outline" className="gap-1.5">
                    <a href={preview.url} target="_blank" rel="noreferrer" download={preview.name}>
                      <Download className="h-3.5 w-3.5" /> Scarica
                    </a>
                  </Button>
                </div>
              </div>
              <div className="flex items-center justify-center max-h-[80vh] overflow-auto bg-black">
                <img src={preview.url} alt={preview.name} className="max-h-[80vh] w-auto object-contain" />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}