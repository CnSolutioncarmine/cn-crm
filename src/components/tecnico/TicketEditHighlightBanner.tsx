import { useEffect, useMemo, useState } from "react";
import { Zap, ChevronDown, ChevronUp, Check, ArrowRight, Sparkles, User, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useTicketEditHistory } from "@/hooks/useTicketEditHistory";
import { useAuthContext } from "@/contexts/AuthContext";
import { summarizeChanges, type SummarizedChange, type EditEntry } from "@/lib/ticketFieldLabels";
import { format } from "date-fns";
import { it } from "date-fns/locale";

interface TicketEditHighlightBannerProps {
  ticketId: string;
}

function lastViewedKey(userId: string, ticketId: string) {
  return `ticket-last-viewed:${userId}:${ticketId}`;
}

/**
 * Banner mostrato in cima alla pagina dettaglio ticket per il tecnico
 * quando il responsabile (o chiunque non sia il tecnico stesso) ha
 * effettuato modifiche dopo l'ultima visita del tecnico.
 */
export function TicketEditHighlightBanner({ ticketId }: TicketEditHighlightBannerProps) {
  const { user } = useAuthContext();
  const { data: history } = useTicketEditHistory(ticketId);
  const [expanded, setExpanded] = useState(true);
  const [dismissed, setDismissed] = useState(false);
  const [resolved, setResolved] = useState<SummarizedChange[] | null>(null);

  const lastViewedISO = useMemo(() => {
    if (!user?.id) return null;
    try {
      return localStorage.getItem(lastViewedKey(user.id, ticketId));
    } catch {
      return null;
    }
  }, [user?.id, ticketId]);

  const newEntries: EditEntry[] = useMemo(() => {
    if (!history || !user?.id) return [];
    const cutoff = lastViewedISO ? new Date(lastViewedISO).getTime() : 0;
    return history.filter(
      (e) =>
        e.edited_by !== user.id &&
        new Date(e.created_at).getTime() > cutoff,
    );
  }, [history, user?.id, lastViewedISO]);

  // Resolve human-readable values asynchronously (lookups for UUIDs)
  useEffect(() => {
    let cancelled = false;
    if (newEntries.length === 0) {
      setResolved(null);
      return;
    }
    summarizeChanges(newEntries).then((r) => {
      if (!cancelled) setResolved(r);
    });
    return () => {
      cancelled = true;
    };
  }, [newEntries]);

  // On unmount, mark this ticket as viewed (current timestamp)
  useEffect(() => {
    return () => {
      if (!user?.id) return;
      try {
        localStorage.setItem(lastViewedKey(user.id, ticketId), new Date().toISOString());
      } catch {
        /* noop */
      }
    };
  }, [user?.id, ticketId]);

  if (dismissed || newEntries.length === 0 || !user?.id) return null;

  const editorEmail = newEntries[0].edited_by_email ?? "responsabile";
  const editorName = editorEmail.split("@")[0] || "responsabile";
  const lastEdit = newEntries[0].created_at;

  // Conta i campi unici modificati (non le singole entry)
  const uniqueFields = new Set(newEntries.map((e) => e.field_name));
  const fieldCount = uniqueFields.size;

  const markAsViewed = () => {
    try {
      localStorage.setItem(lastViewedKey(user.id, ticketId), new Date().toISOString());
    } catch {
      /* noop */
    }
    setDismissed(true);
  };

  return (
    <div className="relative rounded-xl border-2 border-primary/50 bg-gradient-to-br from-primary/10 via-primary/5 to-background p-3 space-y-2.5 shadow-md ring-1 ring-primary/20 animate-in fade-in slide-in-from-top-2 duration-300">
      {/* Accent bar laterale */}
      <div className="absolute left-0 top-3 bottom-3 w-1 rounded-r bg-primary" aria-hidden />

      <div className="flex items-start gap-2.5 pl-2">
        <div className="rounded-lg bg-primary p-2 text-primary-foreground shrink-0 shadow-sm">
          <Sparkles className="h-4 w-4" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <p className="text-sm font-bold text-foreground">
              Ticket aggiornato
            </p>
            <Badge variant="default" className="h-5 px-1.5 text-[10px] font-bold">
              {fieldCount} {fieldCount === 1 ? "campo" : "campi"}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Modificato da{" "}
            <span className="font-semibold text-foreground">{editorName}</span> ·{" "}
            {format(new Date(lastEdit), "d MMM 'alle' HH:mm", { locale: it })}
          </p>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setExpanded((v) => !v)}
          className="h-7 px-2 shrink-0"
          aria-label={expanded ? "Nascondi dettagli" : "Mostra dettagli"}
        >
          {expanded ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </Button>
      </div>

      {expanded && (
        <div className="space-y-1.5 pt-2 border-t border-primary/20 animate-in fade-in slide-in-from-top-1 duration-200">
          <p className="text-[10px] uppercase tracking-wide font-semibold text-muted-foreground px-1">
            Riepilogo modifiche
          </p>
          {(resolved ?? []).map((c, i) => (
            <div
              key={`${c.field}-${i}`}
              className="rounded-lg bg-background/80 border border-border/50 px-2.5 py-2 space-y-1 shadow-sm"
            >
              <div className="flex items-center gap-1.5">
                <Zap className="h-3 w-3 text-primary shrink-0" />
                <span className="text-xs font-bold text-foreground">{c.label}</span>
              </div>
              <div className="flex items-center gap-1.5 text-xs pl-4">
                <span className="line-through text-muted-foreground truncate flex-1 min-w-0">
                  {c.oldDisplay}
                </span>
                <ArrowRight className="h-3 w-3 text-primary shrink-0" />
                <span className="font-semibold text-primary truncate flex-1 min-w-0">
                  {c.newDisplay}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[10px] text-muted-foreground pl-4 pt-0.5">
                <span className="inline-flex items-center gap-0.5">
                  <User className="h-2.5 w-2.5" />
                  <span className="font-medium text-foreground/80">{c.editedByName}</span>
                </span>
                <span className="opacity-50">·</span>
                <span className="inline-flex items-center gap-0.5">
                  <Clock className="h-2.5 w-2.5" />
                  {format(new Date(c.editedAt), "d MMM HH:mm", { locale: it })}
                </span>
              </div>
            </div>
          ))}
          {resolved === null && (
            <p className="text-xs text-muted-foreground italic px-2 py-1">
              Caricamento dettagli…
            </p>
          )}
          <div className="flex justify-end pt-1">
            <Button
              size="sm"
              variant="default"
              onClick={markAsViewed}
              className="h-8 text-xs"
            >
              <Check className="h-3.5 w-3.5 mr-1" /> Ho visto le modifiche
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}