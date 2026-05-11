import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { MessageCircle, Send, User, Building2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  useDottorePraticheMessages,
  useSendDottorePraticheMessage,
} from "@/hooks/dottore/useDottorePratiche";

/**
 * Thread bidirezionale Vendor <-> Backoffice per una pratica Dottore.
 * - `role` indica il ruolo con cui l'utente corrente posta (vendor | backoffice).
 * - Mostra storico cronologico immutabile con autore, ruolo e timestamp.
 */
export function PraticaMessagesThread({
  praticaId,
  role,
  legacyVendorNote,
  legacyBackofficeNote,
}: {
  praticaId: string;
  role: "vendor" | "backoffice";
  legacyVendorNote?: string | null;
  legacyBackofficeNote?: string | null;
}) {
  const { data: messages = [], isLoading } = useDottorePraticheMessages(praticaId);
  const send = useSendDottorePraticheMessage();
  const [draft, setDraft] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  // Auto-scroll a fondo quando arrivano nuovi messaggi
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length]);

  const handleSend = async () => {
    const body = draft.trim();
    if (!body) return;
    try {
      await send.mutateAsync({ praticaId, body, role });
      setDraft("");
    } catch (e: any) {
      toast.error(e?.message ?? "Errore invio messaggio");
    }
  };

  const fmt = (iso: string) =>
    new Date(iso).toLocaleString("it-IT", {
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });

  const hasLegacy =
    (legacyVendorNote && legacyVendorNote.trim()) ||
    (legacyBackofficeNote && legacyBackofficeNote.trim());

  return (
    <div className="border rounded-md p-3 bg-white">
      <div className="flex items-center justify-between mb-2">
        <h3 className="font-semibold flex items-center gap-1.5 text-sm">
          <MessageCircle className="w-4 h-4 text-primary" />
          Conversazione pratica
          <span className="text-xs font-normal text-muted-foreground">
            ({messages.length})
          </span>
        </h3>
        <Badge variant="outline" className="text-[10px]">
          Posti come {role === "vendor" ? "Vendor" : "Backoffice"}
        </Badge>
      </div>

      {/* Storico messaggi */}
      <div
        ref={listRef}
        className="max-h-72 overflow-y-auto space-y-2 mb-3 pr-1"
      >
        {hasLegacy && messages.length === 0 && (
          <div className="rounded-md bg-slate-50 border border-dashed border-slate-300 p-2 text-xs text-slate-600 space-y-1">
            <div className="font-semibold uppercase text-[10px] text-slate-500">
              Note storiche (precedenti al thread)
            </div>
            {legacyVendorNote?.trim() && (
              <div>
                <span className="font-medium text-amber-700">Vendor:</span>{" "}
                <span className="whitespace-pre-wrap">{legacyVendorNote}</span>
              </div>
            )}
            {legacyBackofficeNote?.trim() && (
              <div>
                <span className="font-medium text-blue-700">Backoffice:</span>{" "}
                <span className="whitespace-pre-wrap">{legacyBackofficeNote}</span>
              </div>
            )}
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center gap-2 text-xs text-muted-foreground py-4 justify-center">
            <Loader2 className="w-3.5 h-3.5 animate-spin" /> Caricamento…
          </div>
        ) : messages.length === 0 && !hasLegacy ? (
          <div className="text-xs italic text-muted-foreground py-4 text-center">
            Nessun messaggio. Inizia tu la conversazione.
          </div>
        ) : (
          messages.map((m) => {
            const isMine = m.author_role === role;
            const isVendor = m.author_role === "vendor";
            return (
              <div
                key={m.id}
                className={`flex ${isMine ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                    isVendor
                      ? "bg-amber-50 border border-amber-200 text-slate-800"
                      : "bg-blue-50 border border-blue-200 text-slate-800"
                  }`}
                >
                  <div className="flex items-center gap-1.5 mb-1 text-[11px] font-semibold">
                    {isVendor ? (
                      <User className="w-3 h-3 text-amber-700" />
                    ) : (
                      <Building2 className="w-3 h-3 text-blue-700" />
                    )}
                    <span
                      className={isVendor ? "text-amber-800" : "text-blue-800"}
                    >
                      {m.author_name ?? (isVendor ? "Vendor" : "Backoffice")}
                    </span>
                    <span className="text-muted-foreground font-normal">
                      · {fmt(m.created_at)}
                    </span>
                  </div>
                  <div className="whitespace-pre-wrap leading-snug">
                    {m.body}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Composer */}
      <div className="space-y-2">
        <Textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={2}
          placeholder={
            role === "vendor"
              ? "Scrivi al backoffice…"
              : "Rispondi al vendor…"
          }
          className="resize-none text-sm w-full"
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              handleSend();
            }
          }}
        />
        <Button
          size="sm"
          onClick={handleSend}
          disabled={send.isPending || !draft.trim()}
          className="w-full sm:w-auto sm:ml-auto sm:flex"
        >
          {send.isPending ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <>
              <Send className="w-3.5 h-3.5 mr-1" /> Invia
            </>
          )}
        </Button>
      </div>
      <div className="text-[10px] text-muted-foreground mt-1">
        Ctrl/Cmd + Invio per inviare. I messaggi sono permanenti e visibili a entrambe le parti.
      </div>
    </div>
  );
}
