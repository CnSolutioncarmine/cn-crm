import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Upload, X, Paperclip } from "lucide-react";
import { useCreateAnnouncement, useUpdateAnnouncement } from "@/hooks/useAnnouncementsCrud";
import { supabase } from "@/integrations/supabase/client";
import type { Announcement } from "@/hooks/useAnnouncements";

const DEPARTMENTS = [
  "tecnico", "commerciale", "amministrazione", "logistica", "hr", "marketing",
];

const schema = z.object({
  title: z.string().min(1, "Titolo obbligatorio"),
  content: z.string().min(1, "Contenuto obbligatorio"),
  priority: z.enum(["info", "warning", "urgent"]),
  category: z.string().optional(),
  is_pinned: z.boolean().default(false),
  expires_at: z.string().optional(),
  requires_ack: z.boolean().default(false),
});

type FormData = z.infer<typeof schema>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  announcement?: Announcement | null;
}

export function AnnouncementDialog({ open, onOpenChange, announcement }: Props) {
  const createMutation = useCreateAnnouncement();
  const updateMutation = useUpdateAnnouncement();

  const [selectedDepartments, setSelectedDepartments] = useState<string[]>([]);
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
  const [existingAttachment, setExistingAttachment] = useState<{ url: string; name: string } | null>(null);
  const [uploading, setUploading] = useState(false);

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: "",
      content: "",
      priority: "info",
      category: "",
      is_pinned: false,
      expires_at: "",
      requires_ack: false,
    },
  });

  useEffect(() => {
    if (open) {
      form.reset({
        title: announcement?.title || "",
        content: announcement?.content || "",
        priority: announcement?.priority || "info",
        category: announcement?.category || "",
        is_pinned: announcement?.is_pinned || false,
        expires_at: announcement?.expires_at ? announcement.expires_at.split("T")[0] : "",
        requires_ack: announcement?.requires_ack || false,
      });
      setSelectedDepartments(announcement?.target_departments || []);
      setAttachmentFile(null);
      if (announcement?.attachment_url) {
        setExistingAttachment({ url: announcement.attachment_url, name: announcement.attachment_name || "Allegato" });
      } else {
        setExistingAttachment(null);
      }
    }
  }, [open, announcement]);

  const isLoading = createMutation.isPending || updateMutation.isPending || uploading;

  const toggleDepartment = (dept: string) => {
    setSelectedDepartments((prev) =>
      prev.includes(dept) ? prev.filter((d) => d !== dept) : [...prev, dept]
    );
  };

  const uploadAttachment = async (file: File): Promise<{ url: string; name: string }> => {
    const ext = file.name.split(".").pop();
    const path = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

    const { error } = await supabase.storage
      .from("announcement-attachments")
      .upload(path, file);
    if (error) throw error;

    const { data: urlData } = supabase.storage
      .from("announcement-attachments")
      .getPublicUrl(path);

    return { url: urlData.publicUrl, name: file.name };
  };

  const onSubmit = async (data: FormData) => {
    try {
      setUploading(true);
      let attachmentUrl = existingAttachment?.url || null;
      let attachmentName = existingAttachment?.name || null;

      if (attachmentFile) {
        const uploaded = await uploadAttachment(attachmentFile);
        attachmentUrl = uploaded.url;
        attachmentName = uploaded.name;
      }

      const payload: any = {
        title: data.title,
        content: data.content,
        priority: data.priority,
        is_pinned: data.is_pinned,
        category: data.category || null,
        expires_at: data.expires_at || null,
        requires_ack: data.requires_ack,
        target_departments: selectedDepartments,
        attachment_url: attachmentUrl,
        attachment_name: attachmentName,
      };

      if (announcement) {
        updateMutation.mutate({ id: announcement.id, ...payload }, {
          onSuccess: () => onOpenChange(false),
        });
      } else {
        createMutation.mutate(payload, {
          onSuccess: () => onOpenChange(false),
        });
      }
    } catch {
      // error handled by mutation
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{announcement ? "Modifica Annuncio" : "Nuovo Annuncio"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label>Titolo *</Label>
            <Input placeholder="es. Nuova procedura sicurezza" {...form.register("title")} />
            {form.formState.errors.title && (
              <p className="text-sm text-destructive">{form.formState.errors.title.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Contenuto *</Label>
            <Textarea rows={4} placeholder="Scrivi il messaggio..." {...form.register("content")} />
            {form.formState.errors.content && (
              <p className="text-sm text-destructive">{form.formState.errors.content.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Priorità</Label>
              <Select
                value={form.watch("priority")}
                onValueChange={(v) => form.setValue("priority", v as any)}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="info">Info</SelectItem>
                  <SelectItem value="warning">Attenzione</SelectItem>
                  <SelectItem value="urgent">Urgente</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Categoria</Label>
              <Input placeholder="es. Sicurezza" {...form.register("category")} />
            </div>
          </div>

          {/* Target departments */}
          <div className="space-y-2">
            <Label>Destinatari (reparti)</Label>
            <p className="text-xs text-muted-foreground">Lascia vuoto per inviare a tutti</p>
            <div className="flex flex-wrap gap-1.5">
              {DEPARTMENTS.map((dept) => (
                <Badge
                  key={dept}
                  variant={selectedDepartments.includes(dept) ? "default" : "outline"}
                  className="cursor-pointer capitalize"
                  onClick={() => toggleDepartment(dept)}
                >
                  {dept}
                </Badge>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Scadenza (opzionale)</Label>
            <Input type="date" {...form.register("expires_at")} />
          </div>

          {/* Attachment */}
          <div className="space-y-2">
            <Label>Allegato</Label>
            {(existingAttachment && !attachmentFile) ? (
              <div className="flex items-center gap-2 p-2 border rounded-md">
                <Paperclip className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm flex-1 truncate">{existingAttachment.name}</span>
                <Button type="button" variant="ghost" size="icon" className="h-6 w-6" onClick={() => setExistingAttachment(null)}>
                  <X className="h-3 w-3" />
                </Button>
              </div>
            ) : attachmentFile ? (
              <div className="flex items-center gap-2 p-2 border rounded-md">
                <Paperclip className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm flex-1 truncate">{attachmentFile.name}</span>
                <Button type="button" variant="ghost" size="icon" className="h-6 w-6" onClick={() => setAttachmentFile(null)}>
                  <X className="h-3 w-3" />
                </Button>
              </div>
            ) : (
              <label className="flex items-center gap-2 p-3 border border-dashed rounded-md cursor-pointer hover:bg-muted/50 transition-colors">
                <Upload className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">Carica file</span>
                <input
                  type="file"
                  className="hidden"
                  onChange={(e) => { if (e.target.files?.[0]) setAttachmentFile(e.target.files[0]); }}
                />
              </label>
            )}
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label>Fissa in cima</Label>
              <p className="text-xs text-muted-foreground">L'annuncio sarà sempre visibile in alto</p>
            </div>
            <Switch
              checked={form.watch("is_pinned")}
              onCheckedChange={(v) => form.setValue("is_pinned", v)}
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label>Conferma lettura obbligatoria</Label>
              <p className="text-xs text-muted-foreground">I destinatari dovranno confermare di aver letto</p>
            </div>
            <Switch
              checked={form.watch("requires_ack")}
              onCheckedChange={(v) => form.setValue("requires_ack", v)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Annulla</Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? "Salvataggio..." : announcement ? "Aggiorna" : "Pubblica"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
