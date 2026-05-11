import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Plus, Pencil, Trash2, Pin, Megaphone, Paperclip, Eye, ShieldCheck, Users } from "lucide-react";
import { useAnnouncements, useAnnouncementStats } from "@/hooks/useAnnouncements";
import { useDeleteAnnouncement } from "@/hooks/useAnnouncementsCrud";
import { AnnouncementDialog } from "./AnnouncementDialog";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";
import type { Announcement } from "@/hooks/useAnnouncements";

const priorityConfig: Record<string, { label: string; className: string }> = {
  info: { label: "Info", className: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300" },
  warning: { label: "Attenzione", className: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300" },
  urgent: { label: "Urgente", className: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300" },
};

function AnnouncementStatsTooltip({ announcementId, requiresAck }: { announcementId: string; requiresAck: boolean }) {
  const { data: stats } = useAnnouncementStats(announcementId);
  if (!stats) return null;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="flex items-center gap-1 text-xs text-muted-foreground cursor-help">
            <Eye className="h-3 w-3" />
            <span>{stats.totalReads}</span>
            {requiresAck && (
              <>
                <ShieldCheck className="h-3 w-3 ml-1" />
                <span>{stats.totalAcknowledged}</span>
              </>
            )}
          </div>
        </TooltipTrigger>
        <TooltipContent>
          <p>{stats.totalReads} letture</p>
          {requiresAck && <p>{stats.totalAcknowledged} conferme</p>}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function AnnouncementsManagement() {
  const { data: announcements = [], isLoading } = useAnnouncements();
  const deleteAnnouncement = useDeleteAnnouncement();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | null>(null);

  const handleEdit = (a: Announcement) => {
    setEditingAnnouncement(a);
    setDialogOpen(true);
  };

  const handleNew = () => {
    setEditingAnnouncement(null);
    setDialogOpen(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Megaphone className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold">Bacheca Comunicazioni</h2>
          <Badge variant="secondary">{announcements.length}</Badge>
        </div>
        <Button onClick={handleNew} size="sm">
          <Plus className="h-4 w-4 mr-2" />
          Nuovo Annuncio
        </Button>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground text-sm">Caricamento...</p>
      ) : announcements.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            Nessun annuncio pubblicato. Crea il primo!
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {announcements.map((a) => {
            const cfg = priorityConfig[a.priority] || priorityConfig.info;
            return (
              <Card key={a.id} className={a.priority === "urgent" ? "border-destructive/50" : ""}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        {a.is_pinned && <Pin className="h-3.5 w-3.5 text-primary flex-shrink-0" />}
                        <h3 className="font-semibold truncate">{a.title}</h3>
                        <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${cfg.className}`}>
                          {cfg.label}
                        </Badge>
                        {a.category && (
                          <Badge variant="secondary" className="text-[10px]">{a.category}</Badge>
                        )}
                        {a.requires_ack && (
                          <Badge variant="outline" className="text-[10px] border-orange-300 text-orange-600">
                            <ShieldCheck className="h-2.5 w-2.5 mr-0.5" />ACK
                          </Badge>
                        )}
                        {a.attachment_url && <Paperclip className="h-3 w-3 text-muted-foreground" />}
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-2">{a.content}</p>
                      <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground flex-wrap">
                        <span>{formatDistanceToNow(new Date(a.created_at), { addSuffix: true, locale: it })}</span>
                        {a.published_by_name && <span>di {a.published_by_name}</span>}
                        {a.expires_at && (
                          <span>Scade: {new Date(a.expires_at).toLocaleDateString("it-IT")}</span>
                        )}
                        {a.target_departments && a.target_departments.length > 0 && (
                          <span className="flex items-center gap-0.5">
                            <Users className="h-3 w-3" />
                            {a.target_departments.join(", ")}
                          </span>
                        )}
                        <AnnouncementStatsTooltip announcementId={a.id} requiresAck={a.requires_ack} />
                      </div>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEdit(a)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => deleteAnnouncement.mutate(a.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <AnnouncementDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        announcement={editingAnnouncement}
      />
    </div>
  );
}
