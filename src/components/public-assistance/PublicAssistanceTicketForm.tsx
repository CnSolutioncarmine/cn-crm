import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, Loader2, CheckCircle2, Paperclip, X, Phone,
  Clock, Wrench, ShoppingBag, ExternalLink, AlertOctagon, ShieldCheck,
  Save, Copy, Link2, Sparkles, Lightbulb, AlertTriangle, ThumbsUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import logoWhite from "@/assets/cn-solution-logo-white.png";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";

const FN_BASE = `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.functions.supabase.co`;
const STORAGE_KEY = "cn_qr_requester";
const DRAFT_KEY = (sc: string) => `cn_qr_draft_${sc}`;
const DRAFT_TTL_MS = 24 * 60 * 60 * 1000;
const QR_SESSION_KEY = "cn_qr_session_id";

// Stable per-browser-session id to correlate funnel events from the same visitor.
function getQrSessionId(): string {
  try {
    let sid = sessionStorage.getItem(QR_SESSION_KEY);
    if (!sid) {
      const arr = new Uint8Array(12);
      crypto.getRandomValues(arr);
      sid = Array.from(arr).map((b) => b.toString(16).padStart(2, "0")).join("");
      sessionStorage.setItem(QR_SESSION_KEY, sid);
    }
    return sid;
  } catch {
    return "anon";
  }
}

// Fire-and-forget analytics event for the public QR assistance funnel.
// Errors are silently swallowed to never block the user's flow.
function trackQrEvent(
  shortCode: string,
  eventType: string,
  extra: Record<string, any> = {}
) {
  try {
    const sessionId = getQrSessionId();
    const clientTs = new Date().toISOString();
    const referrer = typeof document !== "undefined" ? document.referrer || null : null;
    const path = typeof window !== "undefined" ? window.location.pathname : null;
    const lang = typeof navigator !== "undefined" ? navigator.language : null;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

    // Try to enrich with the authenticated user id if present (CRM staff scanning).
    supabase.auth.getUser().then(({ data }) => {
      const userId = data?.user?.id ?? null;
      const enrichedMetadata = {
        ...(extra.metadata ?? {}),
        session_id: sessionId,
        client_ts: clientTs,
        referrer,
        path,
        language: lang,
        timezone: tz,
        source: extra.metadata?.source ?? "qr_public_form",
      };
      supabase
        .from("qr_assistance_events")
        .insert({
          short_code: shortCode,
          event_type: eventType,
          ticket_number: extra.ticket_number ?? null,
          ticket_id: extra.ticket_id ?? null,
          problem_type: extra.problem_type ?? null,
          priority: extra.priority ?? null,
          user_id: userId,
          session_id: sessionId,
          metadata: enrichedMetadata,
          user_agent:
            typeof navigator !== "undefined" ? navigator.userAgent : null,
        })
        .then(() => {});
    });
  } catch {
    /* noop */
  }
}

function generateDraftToken(): string {
  const arr = new Uint8Array(16);
  crypto.getRandomValues(arr);
  return Array.from(arr).map(b => b.toString(16).padStart(2, "0")).join("");
}

interface Props {
  shortCode: string;
  sessionToken: string;
  machine?: {
    id?: string;
    brand?: string;
    model?: string;
    serial?: string;
    counter_bw?: number | null;
    counter_color?: number | null;
    has_color_counter?: boolean | null;
  } | null;
  client?: { id?: string; name?: string } | null;
  location?: { id?: string; name?: string; city?: string; address?: string | null } | null;
  supportPhone?: string | null;
}

const PROBLEM_TYPES = [
  { value: "Inceppamento carta", emoji: "📄" },
  { value: "Qualità di stampa", emoji: "🎨" },
  { value: "Errore display / codice", emoji: "⚠️" },
  { value: "Non stampa", emoji: "🚫" },
  { value: "Toner / cartuccia", emoji: "🖨️" },
  { value: "Problemi di rete", emoji: "📡" },
  { value: "Altro", emoji: "❓" },
];

const SLA_BY_PRIORITY: Record<string, { response: string; resolution: string }> = {
  normale:        { response: "entro 4 ore lavorative", resolution: "entro 2 giorni lavorativi" },
  fermo_macchina: { response: "entro 1 ora lavorativa", resolution: "entro 8 ore lavorative" },
};

type Step = "problem" | "stopped" | "description" | "ai_tips" | "contact" | "review";
const STEPS: Step[] = ["problem", "stopped", "description", "ai_tips", "contact", "review"];

export default function PublicAssistanceTicketForm({
  shortCode, sessionToken, machine, client, location, supportPhone,
}: Props) {
  const navigate = useNavigate();
  const SUPPORT_PHONE_DEFAULT = "081 1859 0551";
  const SUPPORT_EMAIL_DEFAULT = "assistenza@cnsolution.it";
  const effectiveSupportPhone = supportPhone || SUPPORT_PHONE_DEFAULT;
  const [searchParams] = useSearchParams();
  const wantsResume = searchParams.get("resume") === "1";
  const [step, setStep] = useState<Step>("problem");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState<{ ticket_number: string; resolved_by_ai?: boolean } | null>(null);

  const [problemType, setProblemType] = useState("");
  const [machineStopped, setMachineStopped] = useState<boolean | null>(null);
  const [description, setDescription] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);

  // AI suggestions state
  type AIStep = { instruction: string; image_prompt?: string; image_url?: string };
  type AISuggestion = { title: string; detail: string; steps?: AIStep[] };
  type AIResult = {
    summary: string;
    suggestions: AISuggestion[];
    severity: "low" | "medium" | "high";
    should_call_support: boolean;
  };
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<AIResult | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiAttachmentUrls, setAiAttachmentUrls] = useState<{ url: string; name: string }[]>([]);

  // Autosave draft
  const [draftToken, setDraftToken] = useState<string>("");
  const [draftStatus, setDraftStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [draftHydrated, setDraftHydrated] = useState(false);

  const priority = machineStopped ? "fermo_macchina" : "normale";

  // Autofill referente da localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved.name) setName(saved.name);
        if (saved.phone) setPhone(saved.phone);
        if (saved.email) setEmail(saved.email);
      }
    } catch {}
  }, []);

  // Hydrate draft from localStorage (and optionally fetch from server)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let localDraft: any = null;
      let token = "";
      try {
        const raw = localStorage.getItem(DRAFT_KEY(shortCode));
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.expires_at && new Date(parsed.expires_at).getTime() > Date.now()) {
            localDraft = parsed;
            token = parsed.draft_token || "";
          } else {
            localStorage.removeItem(DRAFT_KEY(shortCode));
          }
        }
      } catch {}

      // Try server fetch (works even if user changed device)
      try {
        const res = await fetch(`${FN_BASE}/printer-qr-draft-load`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            short_code: shortCode,
            session_token: sessionToken,
            draft_token: token || undefined,
          }),
        });
        const j = await res.json();
        if (!cancelled && res.ok && j.found && j.draft) {
          // Server draft wins if more recent than local
          const serverTs = new Date(j.draft.updated_at).getTime();
          const localTs = localDraft?.updated_at ? new Date(localDraft.updated_at).getTime() : 0;
          if (serverTs >= localTs) {
            localDraft = { ...j.draft.payload, draft_token: j.draft.draft_token, expires_at: j.draft.expires_at };
            token = j.draft.draft_token;
          }
        }
      } catch {
        // network error: keep localDraft if any
      }

      if (cancelled) return;

      if (localDraft && wantsResume) {
        const p = localDraft.payload || localDraft;
        if (p.problemType) setProblemType(p.problemType);
        if (typeof p.machineStopped === "boolean") setMachineStopped(p.machineStopped);
        if (p.description) setDescription(p.description);
        if (p.name) setName(p.name);
        if (p.phone) setPhone(p.phone);
        if (p.email) setEmail(p.email);
        if (typeof p.privacyAccepted === "boolean") setPrivacyAccepted(p.privacyAccepted);
        if (p.step && STEPS.includes(p.step)) setStep(p.step);
        toast.success("Bozza ripristinata");
      }

      setDraftToken(token || generateDraftToken());
      setDraftHydrated(true);
    })();
    return () => { cancelled = true; };
  }, [shortCode, sessionToken, wantsResume]);

  // Save draft (local + server). Best-effort.
  const saveDraft = async (nextStep?: Step) => {
    if (!draftToken) return;
    // Skip empty drafts
    const hasContent =
      problemType || description.trim() || name.trim() || phone.trim() || machineStopped !== null;
    if (!hasContent) return;

    const payload = {
      problemType,
      machineStopped,
      description,
      name,
      phone,
      email,
      privacyAccepted,
      step: nextStep || step,
    };
    const expiresAt = new Date(Date.now() + DRAFT_TTL_MS).toISOString();

    // Local immediately
    try {
      localStorage.setItem(DRAFT_KEY(shortCode), JSON.stringify({
        draft_token: draftToken,
        payload,
        updated_at: new Date().toISOString(),
        expires_at: expiresAt,
      }));
    } catch {}

    setDraftStatus("saving");
    try {
      const res = await fetch(`${FN_BASE}/printer-qr-draft-save`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          short_code: shortCode,
          session_token: sessionToken,
          draft_token: draftToken,
          payload,
          current_step: nextStep || step,
        }),
      });
      if (res.ok) {
        setDraftStatus("saved");
        setTimeout(() => setDraftStatus((s) => (s === "saved" ? "idle" : s)), 2000);
      } else {
        setDraftStatus("error");
      }
    } catch {
      setDraftStatus("error");
    }
  };

  // Debounced autosave on field changes
  useEffect(() => {
    if (!draftHydrated || done) return;
    const t = setTimeout(() => { saveDraft(); }, 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [problemType, machineStopped, description, name, phone, email, privacyAccepted, draftHydrated, done]);

  // Auto-trigger AI analysis when the user lands on the ai_tips step (only once per data set)
  useEffect(() => {
    if (step !== "ai_tips") return;
    if (aiResult || aiLoading) return;
    runAiAnalysis();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // Clear draft (local + server best-effort)
  const clearDraft = async () => {
    try { localStorage.removeItem(DRAFT_KEY(shortCode)); } catch {}
    // Server cleanup happens via create-ticket endpoint with draft_token
  };

  const onFiles = (list: FileList | null) => {
    if (!list) return;
    const arr = Array.from(list).slice(0, 5);
    setFiles((prev) => [...prev, ...arr].slice(0, 5));
  };

  const uploadFiles = async () => {
    if (files.length === 0) return [];
    setUploading(true);
    const out: { url: string; name: string }[] = [];
    try {
      for (const f of files) {
        const res = await fetch(`${FN_BASE}/printer-qr-upload-url`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            short_code: shortCode, session_token: sessionToken,
            file_name: f.name, content_type: f.type,
          }),
        });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error || "Errore upload");
        const up = await fetch(j.signedUrl || j.signed_url || j.url, {
          method: "PUT", headers: { "Content-Type": f.type }, body: f,
        });
        if (!up.ok) throw new Error("Upload fallito");
        out.push({ url: j.public_url, name: f.name });
      }
    } finally {
      setUploading(false);
    }
    return out;
  };

  const submit = async () => {
    if (!privacyAccepted) {
      toast.error("Devi accettare l'informativa privacy per inviare la richiesta");
      setStep("contact");
      return;
    }
    setSubmitting(true);
    try {
      // Reuse already-uploaded URLs from AI step if available, else upload now
      const attachments =
        aiAttachmentUrls.length > 0 && aiAttachmentUrls.length === files.length
          ? aiAttachmentUrls
          : await uploadFiles();
      const res = await fetch(`${FN_BASE}/printer-qr-create-ticket`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          short_code: shortCode,
          session_token: sessionToken,
          draft_token: draftToken || undefined,
          payload: {
            problem_type: problemType,
            priority,
            description,
            requester_name: name,
            requester_phone: phone,
            requester_email: email.trim() || undefined,
            attachments,
          },
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Errore creazione ticket");
      // Salva referente per prossime aperture
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ name, phone, email }));
      } catch {}
      // Cleanup draft after success
      await clearDraft();
      setDone({ ticket_number: j.ticket_number });

      // Analytics: ticket completato dal flusso standard
      trackQrEvent(shortCode, "ticket_submitted", {
        ticket_id: j.ticket_id,
        ticket_number: j.ticket_number,
        problem_type: problemType,
        priority,
        metadata: { resolved_by_ai: false, attachments_count: attachments.length },
      });

      // Notifica post-invio: toast persistente con LOG e link diretto al tracking
      const trackingUrl = `${window.location.origin}/p/${shortCode}?ticket=${encodeURIComponent(j.ticket_number)}`;
      toast.success(`Ticket ${j.ticket_number} creato`, {
        description: "Tocca per vedere lo stato della richiesta",
        duration: 12000,
        action: {
          label: "Apri stato",
          onClick: () => window.open(trackingUrl, "_blank", "noopener,noreferrer"),
        },
      });

      // Fire-and-forget: invia email di conferma (cliente + referente sede)
      try {
        fetch(`${FN_BASE}/send-printer-qr-confirmation`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ticket_id: j.ticket_id,
            short_code: shortCode,
            requester_email: email.trim() || undefined,
            tracking_url: trackingUrl,
          }),
        }).catch(() => {});
      } catch {}
    } catch (e: any) {
      toast.error(e.message || "Errore invio");
    } finally {
      setSubmitting(false);
    }
  };

  // Customer self-resolved using AI suggestions: create the ticket, mark it as
  // closed/resolved by AI, but still track it in the system for analytics.
  const submitResolvedByAi = async () => {
    if (!aiResult) return;
    setSubmitting(true);
    try {
      // Reuse already uploaded attachments (from the AI step) if any
      const attachments =
        aiAttachmentUrls.length > 0 && aiAttachmentUrls.length === files.length
          ? aiAttachmentUrls
          : await uploadFiles();
      const res = await fetch(`${FN_BASE}/printer-qr-create-ticket`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          short_code: shortCode,
          session_token: sessionToken,
          draft_token: draftToken || undefined,
          resolve_by_ai: true,
          ai_summary: aiResult.summary,
          payload: {
            problem_type: problemType,
            priority,
            description:
              description +
              "\n\n[Auto-risolto dal cliente con assistente AI prima della finalizzazione]",
            requester_name: name || "Cliente (auto-risolto AI)",
            requester_phone: phone || "",
            requester_email: email.trim() || undefined,
            attachments,
          },
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Errore registrazione");
      try {
        if (name || phone || email) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({ name, phone, email }));
        }
      } catch {}
      await clearDraft();
      setDone({ ticket_number: j.ticket_number, resolved_by_ai: true });
      // Analytics: ticket auto-risolto dal cliente con AI
      trackQrEvent(shortCode, "ticket_resolved_by_ai", {
        ticket_id: j.ticket_id,
        ticket_number: j.ticket_number,
        problem_type: problemType,
        priority,
        metadata: { resolved_by_ai: true },
      });
      toast.success(`Ticket ${j.ticket_number} chiuso come risolto`, {
        description: "Grazie per la conferma! Il ticket è stato tracciato e chiuso.",
        duration: 8000,
      });
    } catch (e: any) {
      toast.error(e.message || "Errore registrazione");
    } finally {
      setSubmitting(false);
    }
  };

  // ============ AI ANALYSIS ============
  const runAiAnalysis = async () => {
    setAiLoading(true);
    setAiError(null);
    setAiResult(null);
    try {
      // Upload images first if any (only once - cache result for final submit)
      let imageUrls: string[] = [];
      if (files.length > 0) {
        // Reuse if already uploaded
        if (aiAttachmentUrls.length === files.length) {
          imageUrls = aiAttachmentUrls.map((a) => a.url);
        } else {
          const uploaded = await uploadFiles();
          setAiAttachmentUrls(uploaded);
          imageUrls = uploaded.map((a) => a.url);
        }
      }

      const res = await fetch(`${FN_BASE}/printer-qr-ai-suggest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          short_code: shortCode,
          session_token: sessionToken,
          problem_type: problemType,
          machine_stopped: machineStopped ?? undefined,
          description,
          image_urls: imageUrls,
          machine: machine
            ? { brand: machine.brand, model: machine.model, serial: machine.serial }
            : undefined,
        }),
      });
      const j = await res.json();
      if (!res.ok) {
        if (res.status === 429) throw new Error("Troppe richieste, riprova tra qualche secondo");
        if (res.status === 402) throw new Error("Servizio temporaneamente non disponibile");
        throw new Error(j.message || j.error || "Errore analisi");
      }
      setAiResult(j);
    } catch (e: any) {
      setAiError(e.message || "Errore analisi AI");
    } finally {
      setAiLoading(false);
    }
  };

  const stepIndex = STEPS.indexOf(step);
  const goBack = () => {
    if (stepIndex > 0) setStep(STEPS[stepIndex - 1]);
    else navigate(`/p/${shortCode}`);
  };
  const goNext = (next: Step) => {
    setStep(next);
    // Save on each step change
    saveDraft(next);
  };

  // ============ THANK YOU ============
  if (done) {
    const sla = SLA_BY_PRIORITY[priority];
    return (
      <div className="min-h-dvh bg-background flex flex-col">
        <header
          className="bg-primary text-primary-foreground px-4 sm:px-6 py-3 shadow"
          style={{ paddingTop: "max(0.75rem, calc(env(safe-area-inset-top) + 0.5rem))" }}
        >
          <div className="max-w-2xl mx-auto flex items-center gap-3 w-full">
            <img src={logoWhite} alt="CN Solution" className="h-10 sm:h-11 w-auto object-contain shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="font-bold leading-tight text-sm sm:text-base">Richiesta ricevuta</div>
              <div className="text-xs opacity-80">QR {shortCode}</div>
            </div>
          </div>
        </header>

        <main
          className="flex-1 px-4 sm:px-6 py-6 max-w-2xl mx-auto w-full"
          style={{ paddingBottom: "max(1.5rem, calc(env(safe-area-inset-bottom) + 1rem))" }}
        >
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-green-100 flex items-center justify-center mb-3">
              {done.resolved_by_ai ? (
                <Sparkles className="w-12 h-12 sm:w-14 sm:h-14 text-green-600" />
              ) : (
                <CheckCircle2 className="w-12 h-12 sm:w-14 sm:h-14 text-green-600" />
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold mb-1">
              {done.resolved_by_ai ? "Ottimo, problema risolto!" : "Grazie!"}
            </h1>
            <p className="text-muted-foreground text-sm sm:text-base">
              {done.resolved_by_ai
                ? "Abbiamo registrato e chiuso il ticket come risolto con l'AI. Se il problema dovesse ripresentarsi, scansiona di nuovo il QR."
                : "La tua richiesta è stata registrata e presa in carico."}
            </p>
            <div className="text-xs uppercase tracking-wider text-muted-foreground mt-4">
              {done.resolved_by_ai ? "Ticket chiuso (risolto da AI)" : "Numero LOG assegnato"}
            </div>
            <div className="text-3xl sm:text-4xl font-mono font-bold text-primary mt-1 break-all">
              {done.ticket_number}
            </div>
            <div className="text-[11px] text-muted-foreground mt-1">
              Conservalo per ogni comunicazione con l'assistenza
            </div>
          </div>

          {/* SLA + Riepilogo: 2 colonne su sm+ */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div className="rounded-xl border bg-card p-4">
            <div className="text-xs uppercase tracking-wide text-muted-foreground font-semibold mb-3">
              Tempi di intervento previsti
            </div>
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <div className="text-xs text-muted-foreground">Prima risposta</div>
                  <div className="font-semibold text-sm">{sla.response}</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <Wrench className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <div className="text-xs text-muted-foreground">Risoluzione obiettivo</div>
                  <div className="font-semibold text-sm">{sla.resolution}</div>
                </div>
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground mt-3 leading-relaxed">
              Tempi indicativi basati sulla priorità segnalata. Eventuali SLA contrattuali
              specifici prevalgono e verranno applicati automaticamente.
            </p>
          </div>

          <div className="rounded-xl border bg-card p-4">
            <div className="text-xs uppercase tracking-wide text-muted-foreground font-semibold mb-3">
              Riepilogo richiesta
            </div>
            <dl className="text-sm space-y-2">
              <div className="flex justify-between gap-3 pb-2 mb-1 border-b">
                <dt className="text-muted-foreground">N° LOG</dt>
                <dd className="font-mono font-bold text-primary">{done.ticket_number}</dd>
              </div>
              {machine && (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Macchina</dt>
                  <dd className="font-medium text-right truncate">{machine.brand} {machine.model}</dd>
                </div>
              )}
              {machine?.serial && (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">S/N</dt>
                  <dd className="font-mono text-right truncate">{machine.serial}</dd>
                </div>
              )}
              {location?.name && (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Sede</dt>
                  <dd className="text-right truncate">{location.name}</dd>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Problema</dt>
                <dd className="font-medium text-right truncate">{problemType}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Priorità</dt>
                <dd className="font-medium text-right">
                  {priority === "fermo_macchina" ? "Fermo macchina" : "Normale"}
                </dd>
              </div>
              {name && (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Referente</dt>
                  <dd className="text-right truncate">{name}</dd>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Telefono</dt>
                <dd className="text-right">{phone}</dd>
              </div>
            </dl>
          </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-6">
            <a
              href={`https://portale.cnsolution.it/auth?redirect=${encodeURIComponent(`/tickets?numero=${done.ticket_number}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="sm:col-span-2 flex items-center justify-center gap-2 w-full px-6 py-3 rounded-xl bg-primary text-primary-foreground font-semibold shadow-sm active:scale-[0.99] transition-transform"
            >
              <Link2 className="w-4 h-4" /> Vedi stato del ticket
            </a>
            <button
              type="button"
              onClick={async () => {
                const url = `https://portale.cnsolution.it/auth?redirect=${encodeURIComponent(`/tickets?numero=${done.ticket_number}`)}`;
                try {
                  await navigator.clipboard.writeText(url);
                  toast.success("Link copiato negli appunti");
                } catch {
                  toast.error("Impossibile copiare il link");
                }
              }}
              className="flex items-center justify-center gap-2 w-full px-6 py-3 rounded-xl border font-medium"
            >
              <Copy className="w-4 h-4" /> Copia link tracking
            </button>
            <a
              href="https://portale.cnsolution.it/auth"
              className="flex items-center justify-center gap-2 w-full px-6 py-3 rounded-xl border font-medium text-muted-foreground"
            >
              Accedi al portale clienti
            </a>
            <a
              href={`tel:${effectiveSupportPhone.replace(/\s/g, "")}`}
              className="flex items-center justify-center gap-2 w-full px-6 py-3 rounded-xl border font-medium"
            >
              <Phone className="w-4 h-4" /> {effectiveSupportPhone}
            </a>
            <a
              href={`mailto:${SUPPORT_EMAIL_DEFAULT}`}
              className="sm:col-span-2 flex items-center justify-center gap-2 w-full px-6 py-3 rounded-xl border font-medium break-all"
            >
              ✉️ {SUPPORT_EMAIL_DEFAULT}
            </a>
          </div>

          <div className="rounded-lg border bg-muted/30 p-3 mb-4 text-[11px] text-muted-foreground leading-relaxed flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            <div>
              I dati forniti sono trattati da CN Solution S.r.l. ai sensi del Reg. UE 2016/679 (GDPR)
              esclusivamente per la gestione di questa richiesta di assistenza. Per esercitare i
              tuoi diritti scrivi a{" "}
              <a href="mailto:privacy@cnsolution.it" className="text-primary underline">
                privacy@cnsolution.it
              </a>
              .
            </div>
          </div>

          <a
            href="https://www.zinconeoffice.it"
            target="_blank"
            rel="noopener noreferrer"
            className="block rounded-2xl overflow-hidden border bg-gradient-to-br from-primary to-primary/80 text-primary-foreground p-5 shadow-lg active:scale-[0.99] transition-transform"
          >
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-xl bg-white/15 backdrop-blur flex items-center justify-center shrink-0">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[11px] uppercase tracking-wider opacity-80 font-semibold">
                  Mentre aspetti il tecnico
                </div>
                <div className="font-bold text-lg leading-tight mt-0.5">
                  Scopri Zincone Office
                </div>
                <p className="text-sm opacity-90 leading-snug mt-1">
                  Cancelleria, carta per fotocopie, post-it e materiali per
                  l'ufficio. Consegna veloce in tutta Italia.
                </p>
                <div className="inline-flex items-center gap-1 mt-3 text-sm font-semibold bg-white/15 px-3 py-1.5 rounded-lg">
                  Visita il negozio <ExternalLink className="w-3.5 h-3.5" />
                </div>
              </div>
            </div>
          </a>
        </main>
      </div>
    );
  }

  // ============ WIZARD ============
  const canNext = (() => {
    switch (step) {
      case "problem":     return !!problemType;
      case "stopped":     return machineStopped !== null;
      case "description": return description.trim().length >= 3;
      case "ai_tips":     return true; // user can always proceed past suggestions
      case "contact":     return phone.trim().length >= 6 && privacyAccepted;
      default:            return true;
    }
  })();

  const nextStep: Record<Step, Step | null> = {
    problem: "stopped",
    stopped: "description",
    description: "ai_tips",
    ai_tips: "contact",
    contact: "review",
    review: null,
  };

  return (
    <div className="min-h-dvh bg-background flex flex-col">
      <header
        className="bg-primary text-primary-foreground px-4 sm:px-6 py-3 flex items-center gap-3 sticky top-0 z-10 shadow"
        style={{ paddingTop: "max(0.75rem, calc(env(safe-area-inset-top) + 0.5rem))" }}
      >
        <div className="max-w-2xl mx-auto flex items-center gap-3 w-full">
        <button onClick={goBack} className="p-1 -ml-1" aria-label="Indietro">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <img src={logoWhite} alt="CN Solution" className="h-10 sm:h-11 w-auto object-contain shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="font-bold leading-tight truncate text-sm sm:text-base">Apri ticket assistenza</div>
          <div className="text-xs opacity-80">
            Passo {stepIndex + 1} di {STEPS.length}
          </div>
        </div>
        <div className="text-[10px] sm:text-xs opacity-90 hidden xs:flex items-center gap-1 shrink-0" aria-live="polite">
          {draftStatus === "saving" && (
            <><Loader2 className="w-3 h-3 animate-spin" /> Salvo…</>
          )}
          {draftStatus === "saved" && (
            <><Save className="w-3 h-3" /> Bozza salvata</>
          )}
          {draftStatus === "error" && (
            <span className="text-amber-200">Bozza solo locale</span>
          )}
        </div>
        </div>
      </header>

      {/* Progress bar */}
      <div className="h-1 bg-muted">
        <div
          className="h-full bg-primary transition-all duration-300"
          style={{ width: `${((stepIndex + 1) / STEPS.length) * 100}%` }}
        />
      </div>

      <main className="flex-1 px-4 sm:px-6 py-5 max-w-2xl mx-auto w-full pb-32 sm:pb-36">
        {/* Info macchina sempre visibile in alto */}
        <div className="bg-muted/50 border rounded-xl p-3 mb-5 text-sm space-y-0.5">
          {machine && (
            <div><span className="text-muted-foreground">Stampante:</span> <strong>{machine.brand} {machine.model}</strong></div>
          )}
          {client?.name && (
            <div className="text-xs"><span className="text-muted-foreground">Cliente:</span> {client.name}</div>
          )}
          {location?.name && (
            <div className="text-xs"><span className="text-muted-foreground">Sede:</span> {location.name}</div>
          )}
        </div>

        {/* STEP 1: tipo problema */}
        {step === "problem" && (
          <div>
            <h2 className="text-xl sm:text-2xl font-bold mb-1">Cosa sta succedendo?</h2>
            <p className="text-sm sm:text-base text-muted-foreground mb-4">Scegli il tipo di problema</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
              {PROBLEM_TYPES.map((p) => {
                const active = problemType === p.value;
                return (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => {
                      setProblemType(p.value);
                      setTimeout(() => goNext("stopped"), 150);
                    }}
                    className={cn(
                      "flex items-center gap-3 text-left rounded-xl border px-4 py-3.5 transition-all active:scale-[0.98]",
                      active
                        ? "bg-primary text-primary-foreground border-primary shadow-md"
                        : "bg-card text-foreground border-border hover:bg-muted"
                    )}
                  >
                    <span className="text-2xl shrink-0">{p.emoji}</span>
                    <span className="font-medium text-base">{p.value}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 2: macchina ferma? */}
        {step === "stopped" && (
          <div>
            <h2 className="text-xl sm:text-2xl font-bold mb-1">La macchina è ferma?</h2>
            <p className="text-sm sm:text-base text-muted-foreground mb-4">
              Se non riesci più a stampare scegli "Sì, è ferma" per intervento prioritario
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => { setMachineStopped(true); setTimeout(() => goNext("description"), 150); }}
                className={cn(
                  "flex items-center gap-3 text-left rounded-xl border-2 px-4 py-5 transition-all active:scale-[0.98]",
                  machineStopped === true
                    ? "border-destructive bg-destructive/10"
                    : "border-border bg-card hover:bg-muted"
                )}
              >
                <div className="w-12 h-12 rounded-xl bg-destructive/15 text-destructive flex items-center justify-center shrink-0">
                  <AlertOctagon className="w-7 h-7" />
                </div>
                <div className="flex-1">
                  <div className="font-bold text-base">Sì, è ferma</div>
                  <div className="text-xs text-muted-foreground">Intervento prioritario</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => { setMachineStopped(false); setTimeout(() => goNext("description"), 150); }}
                className={cn(
                  "flex items-center gap-3 text-left rounded-xl border-2 px-4 py-5 transition-all active:scale-[0.98]",
                  machineStopped === false
                    ? "border-primary bg-primary/10"
                    : "border-border bg-card hover:bg-muted"
                )}
              >
                <div className="w-12 h-12 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <div className="flex-1">
                  <div className="font-bold text-base">No, funziona</div>
                  <div className="text-xs text-muted-foreground">Intervento programmato</div>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: descrizione + allegati opzionali */}
        {step === "description" && (
          <div>
            <h2 className="text-xl sm:text-2xl font-bold mb-1">Raccontaci di più</h2>
            <p className="text-sm sm:text-base text-muted-foreground mb-4">
              Aggiungi dettagli per aiutare il tecnico (es. codice errore o cosa succede)
            </p>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Es: appare codice errore E-12 sul display dopo l'accensione..."
              rows={4}
              className="text-base"
              autoFocus
            />

            <div className="mt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed rounded-xl cursor-pointer hover:bg-muted/50 active:scale-[0.99] transition-transform">
                  <Paperclip className="w-5 h-5 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground font-medium">Scatta una foto</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => onFiles(e.target.files)}
                  />
                </label>
                <label className="flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed rounded-xl cursor-pointer hover:bg-muted/50 active:scale-[0.99] transition-transform">
                  <Paperclip className="w-5 h-5 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground font-medium">Scegli da galleria</span>
                  <input
                    type="file"
                    multiple
                    accept="image/*,application/pdf,video/mp4"
                    className="hidden"
                    onChange={(e) => onFiles(e.target.files)}
                  />
                </label>
              </div>
              <p className="text-[11px] text-muted-foreground mt-1.5 text-center">
                Opzionale, max 5 file
              </p>
              {files.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {files.map((f, i) => (
                    <li key={i} className="flex items-center justify-between gap-2 text-xs sm:text-sm bg-muted rounded-lg px-3 py-2">
                      <span className="truncate flex-1 min-w-0">{f.name}</span>
                      <button
                        onClick={() => setFiles(files.filter((_, j) => j !== i))}
                        aria-label="Rimuovi"
                        className="p-1 -m-1 text-muted-foreground hover:text-destructive shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* STEP 4: AI suggestions */}
        {step === "ai_tips" && (
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-9 h-9 rounded-xl bg-primary/15 text-primary flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold">Suggerimenti per te</h2>
            </div>
            <p className="text-sm sm:text-base text-muted-foreground mb-4">
              Mentre prepariamo la richiesta, l'assistente AI analizza il problema e ti propone alcuni controlli rapidi.
            </p>

            {aiLoading && (
              <div className="rounded-xl border bg-card p-6 flex flex-col items-center text-center gap-3">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
                <div className="text-sm font-medium">Analisi in corso…</div>
                <div className="text-xs text-muted-foreground">
                  {files.length > 0
                    ? "Sto leggendo la descrizione e le foto allegate"
                    : "Sto leggendo la descrizione del problema"}
                </div>
              </div>
            )}

            {aiError && !aiLoading && (
              <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <div className="font-semibold text-sm text-destructive">
                      Analisi non disponibile
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">{aiError}</div>
                    <button
                      onClick={runAiAnalysis}
                      className="mt-3 text-sm font-medium text-primary underline"
                    >
                      Riprova
                    </button>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-3">
                  Puoi comunque procedere: la tua richiesta verrà inoltrata al tecnico.
                </p>
              </div>
            )}

            {aiResult && !aiLoading && (
              <div className="space-y-3">
                {/* Summary */}
                <div className="rounded-xl border bg-card p-4">
                  <div className="text-xs uppercase tracking-wide text-muted-foreground font-semibold mb-1">
                    Cosa ho capito
                  </div>
                  <p className="text-sm leading-relaxed">{aiResult.summary}</p>
                </div>

                {/* Severity / call support banner */}
                {aiResult.should_call_support || aiResult.severity === "high" ? (
                  <div className="rounded-xl border-2 border-destructive/40 bg-destructive/5 p-4">
                    <div className="flex items-start gap-2">
                      <AlertOctagon className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <div className="font-bold text-sm text-destructive">
                          Serve un tecnico
                        </div>
                        <p className="text-xs text-foreground mt-1 leading-relaxed">
                          Per la sicurezza della stampante e tua, consigliamo di non
                          intervenire e di completare l'invio della richiesta.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            trackQrEvent(shortCode, "open_ticket_cta_click", {
                              problem_type: problemType,
                              priority,
                              metadata: {
                                source: "ai_tips_serve_tecnico_banner",
                                severity: aiResult?.severity ?? null,
                              },
                            });
                            goNext("contact");
                          }}
                          className="inline-flex items-center gap-1.5 mt-2 px-3 py-2 rounded-lg bg-destructive text-destructive-foreground text-sm font-semibold active:scale-[0.98] transition-transform"
                        >
                          Apri il ticket adesso <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 text-xs text-foreground flex items-start gap-2">
                    <Lightbulb className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <div>
                      Prova questi controlli rapidi prima dell'arrivo del tecnico. Sono
                      operazioni sicure e non invalidano la garanzia.
                    </div>
                  </div>
                )}

                {/* Suggestions list */}
                {aiResult.suggestions.length > 0 && (
                  <ol className="space-y-3">
                    {aiResult.suggestions.map((s, i) => (
                      <li
                        key={i}
                        className="rounded-xl border bg-card p-4"
                      >
                        <div className="flex gap-3">
                          <div className="w-7 h-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0 text-sm font-bold">
                            {i + 1}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-semibold text-sm leading-snug">
                              {s.title}
                            </div>
                            <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
                              {s.detail}
                            </p>
                          </div>
                        </div>

                        {s.steps && s.steps.length > 0 && (
                          <ol className="mt-3 space-y-3 border-t pt-3">
                            {s.steps.map((st, k) => (
                              <li key={k} className="flex gap-3">
                                <div className="w-6 h-6 rounded-full bg-muted text-foreground/80 flex items-center justify-center shrink-0 text-xs font-semibold mt-0.5">
                                  {k + 1}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm leading-relaxed">
                                    {st.instruction}
                                  </p>
                                  {st.image_url && (
                                    <div className="mt-2 rounded-lg overflow-hidden border bg-muted/30">
                                      <img
                                        src={st.image_url}
                                        alt={`Illustrazione passo ${k + 1}: ${st.instruction}`}
                                        loading="lazy"
                                        className="w-full h-auto max-h-64 object-contain bg-white"
                                      />
                                    </div>
                                  )}
                                </div>
                              </li>
                            ))}
                          </ol>
                        )}
                      </li>
                    ))}
                  </ol>
                )}

                {/* Disclaimer */}
                <div className="rounded-lg bg-muted/40 p-3 text-[11px] text-muted-foreground leading-relaxed">
                  ⚠️ Questi suggerimenti sono generati da un'AI e hanno solo scopo
                  informativo. La tua richiesta è già pronta per essere inviata al
                  tecnico al passo successivo.
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 5: contatti */}
        {step === "contact" && (
          <div>
            <h2 className="text-xl sm:text-2xl font-bold mb-1">Come ti ricontattiamo?</h2>
            <p className="text-sm sm:text-base text-muted-foreground mb-4">
              Il telefono è obbligatorio. Il nome è opzionale.
            </p>
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-base">Telefono *</Label>
                  <Input
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="333 1234567"
                    className="text-base h-12"
                    autoFocus={!phone}
                  />
                </div>
                <div>
                  <Label className="text-base">Nome (opzionale)</Label>
                  <Input
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Mario Rossi"
                    className="text-base h-12"
                  />
                </div>
              </div>
              <div>
                <Label className="text-base">Email (opzionale)</Label>
                <Input
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nome@azienda.it"
                  className="text-base h-12"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Se la indichi, ti inviamo subito una mail di conferma con il numero del ticket.
                </p>
              </div>
              {(name || phone) && (
                <p className="text-xs text-muted-foreground bg-muted/40 rounded-lg p-2.5">
                  💡 I dati vengono salvati su questo dispositivo per le prossime aperture rapide.
                </p>
              )}

              {/* GDPR / Privacy block */}
              <div className="rounded-xl border bg-card p-3.5 mt-2">
                <div className="flex items-start gap-2 mb-2">
                  <ShieldCheck className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                  <div className="text-xs text-muted-foreground leading-relaxed">
                    <strong className="text-foreground">Informativa Privacy (GDPR – Reg. UE 2016/679)</strong><br />
                    I dati personali (nome, telefono, descrizione, eventuali foto) vengono trattati
                    da <strong>CN Solution S.r.l.</strong> in qualità di Titolare del trattamento per
                    la sola finalità di gestire la richiesta di assistenza tecnica. La base giuridica è
                    l'esecuzione del contratto / misure precontrattuali (art. 6.1.b GDPR). I dati sono
                    conservati per il tempo necessario alla gestione del ticket e per i successivi obblighi
                    di legge. Non vengono ceduti a terzi se non a fornitori tecnici incaricati. Puoi
                    esercitare i diritti agli artt. 15-22 GDPR scrivendo a{" "}
                    <a href="mailto:privacy@cnsolution.it" className="text-primary underline">
                      privacy@cnsolution.it
                    </a>.{" "}
                    <a
                      href="https://www.cnsolution.it/privacy"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary underline"
                    >
                      Leggi l'informativa completa
                    </a>
                  </div>
                </div>
                <label className="flex items-start gap-2.5 cursor-pointer mt-3 p-2.5 rounded-lg bg-muted/40 hover:bg-muted/60 transition-colors">
                  <Checkbox
                    checked={privacyAccepted}
                    onCheckedChange={(c) => setPrivacyAccepted(c === true)}
                    className="mt-0.5"
                  />
                  <span className="text-sm leading-snug">
                    Ho letto l'informativa e <strong>acconsento al trattamento</strong> dei miei
                    dati personali per la gestione della richiesta di assistenza. *
                  </span>
                </label>
              </div>
            </div>
          </div>
        )}

        {/* STEP 5: review */}
        {step === "review" && (
          <div>
            <h2 className="text-xl sm:text-2xl font-bold mb-1">Tutto ok?</h2>
            <p className="text-sm sm:text-base text-muted-foreground mb-4">
              Controlla e invia la richiesta
            </p>
            <div className="rounded-xl border bg-card p-4 space-y-2.5 text-sm">
              <Row label="Problema" value={problemType} />
              <Row
                label="Priorità"
                value={priority === "fermo_macchina" ? "🔴 Fermo macchina" : "🟢 Normale"}
              />
              <Row label="Descrizione" value={description} multiline />
              {name && <Row label="Referente" value={name} />}
              <Row label="Telefono" value={phone} />
              {files.length > 0 && (
                <Row label="Allegati" value={`${files.length} file`} />
              )}
              <Row
                label="Privacy"
                value={privacyAccepted ? "✅ Consenso GDPR accettato" : "❌ Non accettato"}
              />
            </div>
            {!privacyAccepted && (
              <div className="mt-3 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0" />
                <div>
                  Devi accettare l'informativa privacy per inviare la richiesta.{" "}
                  <button
                    onClick={() => setStep("contact")}
                    className="underline font-semibold"
                  >
                    Torna al consenso
                  </button>
                </div>
              </div>
            )}
            <button
              onClick={() => setStep("problem")}
              className="text-xs text-primary mt-3 underline"
            >
              Modifica risposte
            </button>
          </div>
        )}
      </main>

      {/* Sticky bottom bar */}
      <div
        className="fixed bottom-0 left-0 right-0 bg-background/95 backdrop-blur border-t shadow-2xl"
        style={{
          paddingTop: "1rem",
          paddingLeft: "max(1rem, env(safe-area-inset-left))",
          paddingRight: "max(1rem, env(safe-area-inset-right))",
          paddingBottom: "max(1rem, calc(env(safe-area-inset-bottom) + 0.5rem))",
        }}
      >
        <div className="max-w-2xl mx-auto">
          {step === "review" ? (
            <Button
              onClick={submit}
              disabled={submitting || uploading || !privacyAccepted}
              className="w-full h-14 text-base font-bold"
              style={{ backgroundColor: "#E85D3A", color: "white" }}
            >
              {(submitting || uploading) && <Loader2 className="w-5 h-5 mr-2 animate-spin" />}
              {uploading ? "Caricamento allegati…" : submitting ? "Invio in corso…" : "INVIA RICHIESTA"}
            </Button>
          ) : step === "ai_tips" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Button
                onClick={submitResolvedByAi}
                disabled={submitting || uploading || aiLoading || !aiResult}
                variant="outline"
                className="w-full h-14 text-base font-bold border-2 border-green-600 text-green-700 hover:bg-green-50 hover:text-green-800 order-2 sm:order-1"
              >
                {(submitting || uploading) ? (
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                ) : (
                  <ThumbsUp className="w-5 h-5 mr-2" />
                )}
                Ho risolto con AI
              </Button>
              <Button
                onClick={() => nextStep[step] && goNext(nextStep[step]!)}
                disabled={!canNext || submitting}
                className="w-full h-14 text-base font-bold order-1 sm:order-2"
              >
                Avanti <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </div>
          ) : (
            <Button
              onClick={() => nextStep[step] && goNext(nextStep[step]!)}
              disabled={!canNext}
              className="w-full h-14 text-base font-bold"
            >
              Avanti <ArrowRight className="w-5 h-5 ml-2" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, multiline }: { label: string; value: string; multiline?: boolean }) {
  return (
    <div className={multiline ? "" : "flex justify-between gap-3"}>
      <div className="text-muted-foreground text-xs uppercase tracking-wide">{label}</div>
      <div className={cn("font-medium", multiline ? "mt-1" : "text-right")}>{value}</div>
    </div>
  );
}
