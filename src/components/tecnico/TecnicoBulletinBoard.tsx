import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  ArrowLeft, Megaphone, Pin, CheckCheck, Search, Paperclip, Download, ShieldCheck,
} from "lucide-react";
import {
  useAnnouncements, useAnnouncementReads, useMarkAnnouncementRead, useAcknowledgeAnnouncement,
} from "@/hooks/useAnnouncements";
import type { Announcement } from "@/hooks/useAnnouncements";
import { formatDistanceToNow } from "date-fns";
import { it } from "date-fns/locale";

interface Props {
  onBack?: () => void;
}

const priorityConfig: Record<string, { label: string; className: string }> = {
  info: { label: "Info", className: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300" },
  warning: { label: "Attenzione", className: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300" },
  urgent: { label: "Urgente", className: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300" },
};

const FILTER_OPTIONS = [
  { value: "all", label: "Tutti" },
  { value: "info", label: "Info" },
  { value: "warning", label: "Attenzione" },
  { value: "urgent", label: "Urgente" },
];

export function TecnicoBulletinBoard({ onBack }: Props) {
  const { data: announcements = [], isLoading } = useAnnouncements();
  const { data: reads = [] } = useAnnouncementReads();
  const markRead = useMarkAnnouncementRead();
  const acknowledge = useAcknowledgeAnnouncement();

  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<Announcement | null>(null);

  const readMap = new Map(reads.map((r) => [r.announcement_id, r]));

  const filtered = announcements.filter((a) => {
    if (filter !== "all" && a.priority !== filter) return false;
    if (search) {
      const q = search.toLowerCase();
      if (!a.title.toLowerCase().includes(q) && !a.content.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const handleCardClick = (a: Announcement) => {
    const readEntry = readMap.get(a.id);
    if (!readEntry) markRead.mutate(a.id);
    setSelectedAnnouncement(a);
  };

  if (isLoading) {
    return (
      <div className="p-4 space-y-3">
        {onBack && <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="h-4 w-4 mr-1" />Indietro</Button>}
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      {onBack && <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="h-4 w-4 mr-1" />Indietro</Button>}

      <div className="flex items-center gap-2">
        <Megaphone className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-semibold">Comunicazioni Aziendali</h2>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Cerca comunicazioni..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Priority filter chips */}
      <div className="flex gap-2 flex-wrap">
        {FILTER_OPTIONS.map((opt) => (
          <Button
            key={opt.value}
            variant={filter === opt.value ? "default" : "outline"}
            size="sm"
            className="h-7 text-xs"
            onClick={() => setFilter(opt.value)}
          >
            {opt.label}
          </Button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="text-center text-muted-foreground py-12 text-sm">Nessuna comunicazione</p>
      ) : (
        <div className="space-y-3">
          {filtered.map((a) => {
            const readEntry = readMap.get(a.id);
            const isRead = !!readEntry;
            const isAcknowledged = readEntry?.acknowledged ?? false;
            const cfg = priorityConfig[a.priority] || priorityConfig.info;

            return (
              <Card
                key={a.id}
                className={`transition-colors cursor-pointer ${!isRead ? "border-primary/40 bg-primary/5" : ""} ${a.priority === "urgent" ? "border-destructive/50" : ""}`}
                onClick={() => handleCardClick(a)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      {a.is_pinned && <Pin className="h-3.5 w-3.5 text-primary flex-shrink-0" />}
                      <h3 className="text-sm font-semibold truncate">{a.title}</h3>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      {a.attachment_url && <Paperclip className="h-3.5 w-3.5 text-muted-foreground" />}
                      <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${cfg.className}`}>{cfg.label}</Badge>
                      {a.requires_ack && isAcknowledged && <ShieldCheck className="h-3.5 w-3.5 text-green-500" />}
                      {!a.requires_ack && isRead && <CheckCheck className="h-3.5 w-3.5 text-green-500" />}
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground whitespace-pre-line line-clamp-2">{a.content}</p>
                  <div className="flex items-center gap-3 mt-2">
                    <p className="text-[10px] text-muted-foreground">
                      {formatDistanceToNow(new Date(a.created_at), { addSuffix: true, locale: it })}
                    </p>
                    {a.published_by_name && (
                      <p className="text-[10px] text-muted-foreground">di {a.published_by_name}</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Detail Dialog */}
      <Dialog open={!!selectedAnnouncement} onOpenChange={(open) => { if (!open) setSelectedAnnouncement(null); }}>
        <DialogContent className="sm:max-w-lg max-h-[80vh] overflow-y-auto">
          {selectedAnnouncement && (() => {
            const a = selectedAnnouncement;
            const readEntry = readMap.get(a.id);
            const isAcknowledged = readEntry?.acknowledged ?? false;
            const cfg = priorityConfig[a.priority] || priorityConfig.info;

            return (
              <>
                <DialogHeader>
                  <div className="flex items-center gap-2">
                    {a.is_pinned && <Pin className="h-4 w-4 text-primary" />}
                    <DialogTitle>{a.title}</DialogTitle>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <Badge variant="outline" className={`text-xs ${cfg.className}`}>{cfg.label}</Badge>
                    {a.category && <Badge variant="secondary" className="text-xs">{a.category}</Badge>}
                  </div>
                </DialogHeader>

                <div className="space-y-4">
                  <p className="text-sm whitespace-pre-line">{a.content}</p>

                  {a.attachment_url && (
                    <a
                      href={a.attachment_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 p-3 rounded-md border bg-muted/50 hover:bg-muted transition-colors"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Download className="h-4 w-4 text-primary" />
                      <span className="text-sm font-medium">{a.attachment_name || "Allegato"}</span>
                    </a>
                  )}

                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span>{formatDistanceToNow(new Date(a.created_at), { addSuffix: true, locale: it })}</span>
                    {a.published_by_name && <span>Pubblicato da {a.published_by_name}</span>}
                  </div>

                  {a.requires_ack && !isAcknowledged && (
                    <Button
                      className="w-full"
                      onClick={() => acknowledge.mutate(a.id)}
                      disabled={acknowledge.isPending}
                    >
                      <ShieldCheck className="h-4 w-4 mr-2" />
                      {acknowledge.isPending ? "Conferma in corso..." : "Confermo di aver letto"}
                    </Button>
                  )}

                  {a.requires_ack && isAcknowledged && (
                    <div className="flex items-center gap-2 text-green-600 text-sm font-medium justify-center">
                      <ShieldCheck className="h-4 w-4" />
                      Lettura confermata
                    </div>
                  )}
                </div>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
