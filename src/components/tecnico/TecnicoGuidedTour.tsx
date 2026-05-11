import { useEffect, useLayoutEffect, useState, useCallback, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ArrowLeft, ArrowRight, X, ClipboardList, MessageSquare, LayoutDashboard, BookOpen, Play, AlertTriangle, MoreHorizontal, Sparkles } from "lucide-react";
import { logTecnicoEvent } from "@/lib/tecnicoTelemetry";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";

const STORAGE_KEY = "tecnico_onboarding_completed_v1";
const TOUR_VERSION = "guided_v2";

interface TourStep {
  id: string;
  title: string;
  body: string;
  icon: React.ComponentType<{ className?: string }>;
  // CSS selector dell'elemento da evidenziare; se null, mostra come modale centrato
  selector?: string | null;
  // Tab da attivare prima di mostrare lo step (cambia query param ?tab=)
  navigateToTab?: string;
  // Posizione preferita del tooltip rispetto al target
  placement?: "top" | "bottom" | "auto";
}

const STEPS: TourStep[] = [
  {
    id: "welcome",
    title: "Benvenuto nell'App Tecnico",
    body: "Ti accompagniamo in un tour guidato delle funzioni principali. Meno di un minuto. Puoi uscire in qualsiasi momento.",
    icon: Sparkles,
    selector: null,
    navigateToTab: "tickets",
  },
  {
    id: "tickets-tab",
    title: "1. I tuoi ticket",
    body: "Qui trovi tutti i ticket assegnati. Tap su uno per aprirlo. Trascina giù per aggiornare.",
    icon: ClipboardList,
    selector: '[data-tour="nav-tickets"]',
    navigateToTab: "tickets",
    placement: "top",
  },
  {
    id: "ticket-filters",
    title: "Filtri rapidi",
    body: "Filtra per Oggi, Urgenti, Tutti o Chiusi. Tocca la lente per cercare per cliente, ticket o macchina.",
    icon: ClipboardList,
    selector: '[data-tour="ticket-filters"]',
    navigateToTab: "tickets",
    placement: "bottom",
  },
  {
    id: "intervention-badge",
    title: "Tipo di intervento",
    body: "Su ogni ticket vedi un badge che indica se è 🟢 On-site (al cliente), 🔵 Hotline (assistenza remota) o 🟡 Laboratorio (macchina in officina). Sai subito dove andare.",
    icon: ClipboardList,
    selector: '[data-tour="ticket-card"]',
    navigateToTab: "tickets",
    placement: "bottom",
  },
  {
    id: "planning",
    title: "2. Dashboard & Planning",
    body: "La tua agenda con meteo, mappa interventi, KPI e prossimi appuntamenti.",
    icon: LayoutDashboard,
    selector: '[data-tour="nav-planning"]',
    navigateToTab: "planning",
    placement: "top",
  },
  {
    id: "chat",
    title: "3. Chat tecnici",
    body: "Chiedi supporto al team o al responsabile. Le notifiche sono visibili sul badge della tab.",
    icon: MessageSquare,
    selector: '[data-tour="nav-chat"]',
    navigateToTab: "chat",
    placement: "top",
  },
  {
    id: "kb",
    title: "4. Knowledge Base",
    body: "Guide, schemi tecnici, soluzioni AI a problemi ricorrenti. Funziona anche offline.",
    icon: BookOpen,
    selector: '[data-tour="nav-kb"]',
    navigateToTab: "kb",
    placement: "top",
  },
  {
    id: "active",
    title: "5. Intervento in corso",
    body: "Quando avvii un intervento appare qui: foto prima/dopo, note vocali, scanner ricambi, firma cliente, chiusura guidata.",
    icon: Play,
    selector: '[data-tour="nav-active"]',
    navigateToTab: "tickets",
    placement: "top",
  },
  {
    id: "more",
    title: "6. Altro: HR, automezzi, scorte",
    body: "In 'Altro' trovi timbrature, ferie, buste paga, automezzo, scorte furgone, listini e impostazioni.",
    icon: MoreHorizontal,
    selector: '[data-tour="nav-more"]',
    navigateToTab: "tickets",
    placement: "top",
  },
  {
    id: "sos",
    title: "Pulsante SOS",
    body: "In alto a destra. Solo per emergenze: il dispatcher viene avvisato immediatamente.",
    icon: AlertTriangle,
    selector: '[data-tour="sos-button"]',
    navigateToTab: "tickets",
    placement: "auto",
  },
  {
    id: "done",
    title: "Sei pronto!",
    body: "Buon lavoro. Puoi rilanciare il tour da Profilo → Tutorial in qualsiasi momento.",
    icon: Sparkles,
    selector: null,
  },
];

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function getRect(selector: string | null | undefined): Rect | null {
  if (!selector) return null;
  const el = document.querySelector(selector) as HTMLElement | null;
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return { top: r.top, left: r.left, width: r.width, height: r.height };
}

export function TecnicoGuidedTour() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const retryTimer = useRef<number | null>(null);

  // Auto-launch on first visit
  useEffect(() => {
    let cancelled = false;
    let timer: number | null = null;

    const check = async () => {
      // 1) Check local cache first (fast path, works offline)
      try {
        const done = localStorage.getItem(STORAGE_KEY);
        if (done) return;
      } catch {}

      // 2) Check server-side flag (survives localStorage wipes / PWA / iOS ITP)
      try {
        const { data: auth } = await supabase.auth.getUser();
        const uid = auth?.user?.id;
        if (uid) {
          const { data: pref } = await supabase
            .from("tecnico_user_preferences")
            .select("tour_completed_at, tour_skipped")
            .eq("user_id", uid)
            .maybeSingle();

          if (pref?.tour_completed_at || pref?.tour_skipped) {
            // Re-hydrate localStorage so next launch is instant offline
            try {
              localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify({ at: Date.now(), skipped: !!pref.tour_skipped, fromServer: true }),
              );
            } catch {}
            return;
          }
        }
      } catch {
        // Network/DB unreachable: fall back to showing the tour only if no local flag
      }

      if (cancelled) return;
      timer = window.setTimeout(() => setOpen(true), 700);
    };

    void check();
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  // Re-launch trigger from external (e.g., profile button) via custom event
  useEffect(() => {
    const handler = () => {
      setStep(0);
      setOpen(true);
    };
    window.addEventListener("tecnico:start-tour", handler);
    return () => window.removeEventListener("tecnico:start-tour", handler);
  }, []);

  const current = STEPS[step];

  // Navigate to required tab when step changes
  useEffect(() => {
    if (!open || !current?.navigateToTab) return;
    const currentTab = searchParams.get("tab") || "tickets";
    if (currentTab !== current.navigateToTab && location.pathname === "/tecnico") {
      navigate(`/tecnico?tab=${current.navigateToTab}`, { replace: true });
    } else if (location.pathname !== "/tecnico") {
      navigate(`/tecnico?tab=${current.navigateToTab}`);
    }
  }, [open, step]); // eslint-disable-line react-hooks/exhaustive-deps

  // Compute target rect; retry if element not yet mounted (after tab switch)
  const recompute = useCallback(() => {
    if (!current) return;
    const r = getRect(current.selector);
    setRect(r);
    if (!r && current.selector) {
      // retry up to ~1.5s
      if (retryTimer.current) window.clearTimeout(retryTimer.current);
      retryTimer.current = window.setTimeout(recompute, 150);
    }
  }, [current]);

  useLayoutEffect(() => {
    if (!open) return;
    recompute();
    return () => {
      if (retryTimer.current) window.clearTimeout(retryTimer.current);
    };
  }, [open, step, recompute]);

  useEffect(() => {
    if (!open) return;
    const onResize = () => recompute();
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, true);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize, true);
    };
  }, [open, recompute]);

  const finish = useCallback(
    (skipped: boolean) => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ at: Date.now(), skipped }));
      } catch {}
      // Persist server-side so it survives across devices / cache wipes
      void (async () => {
        try {
          const { data: auth } = await supabase.auth.getUser();
          const uid = auth?.user?.id;
          if (!uid) return;
          await supabase.from("tecnico_user_preferences").upsert(
            {
              user_id: uid,
              tour_completed_at: new Date().toISOString(),
              tour_skipped: skipped,
              tour_version: TOUR_VERSION,
            },
            { onConflict: "user_id" },
          );
        } catch {}
      })();
      void logTecnicoEvent({
        event_name: skipped ? "onboarding.skipped" : "onboarding.completed",
        event_category: "navigation",
        metadata: { last_step: step, version: TOUR_VERSION },
      });
      setOpen(false);
      setStep(0);
    },
    [step]
  );

  const next = useCallback(() => {
    if (step < STEPS.length - 1) {
      setStep((s) => s + 1);
      void logTecnicoEvent({
        event_name: "onboarding.step",
        event_category: "navigation",
        metadata: { step: step + 1, version: "guided_v2" },
      });
    } else {
      finish(false);
    }
  }, [step, finish]);

  const prev = useCallback(() => setStep((s) => Math.max(0, s - 1)), []);

  // Tooltip positioning
  const tooltip = useMemo(() => {
    const PAD = 12;
    const TOOLTIP_W = 320;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    if (!rect) {
      // centered modal
      return {
        style: {
          left: Math.max(PAD, (vw - TOOLTIP_W) / 2),
          top: Math.max(PAD, vh / 2 - 180),
          width: Math.min(TOOLTIP_W, vw - PAD * 2),
        } as React.CSSProperties,
        arrow: null as null | "up" | "down",
      };
    }

    const placement = current.placement ?? "auto";
    const wantTop = placement === "top" || (placement === "auto" && rect.top > vh / 2);
    const left = Math.max(PAD, Math.min(rect.left + rect.width / 2 - TOOLTIP_W / 2, vw - TOOLTIP_W - PAD));

    if (wantTop) {
      const top = Math.max(PAD, rect.top - 16 - 240); // 240 ≈ tooltip height
      return {
        style: { left, top, width: TOOLTIP_W } as React.CSSProperties,
        arrow: "down" as const,
      };
    }
    const top = Math.min(vh - 240 - PAD, rect.top + rect.height + 16);
    return {
      style: { left, top, width: TOOLTIP_W } as React.CSSProperties,
      arrow: "up" as const,
    };
  }, [rect, current]);

  if (!open) return null;

  const Icon = current.icon;
  const progress = ((step + 1) / STEPS.length) * 100;

  return createPortal(
    <div className="fixed inset-0 z-[200]">
      {/* Spotlight overlay using SVG mask for cutout */}
      <svg className="absolute inset-0 w-full h-full pointer-events-auto" aria-hidden>
        <defs>
          <mask id="tour-mask">
            <rect width="100%" height="100%" fill="white" />
            {rect && (
              <rect
                x={rect.left - 6}
                y={rect.top - 6}
                width={rect.width + 12}
                height={rect.height + 12}
                rx={12}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          width="100%"
          height="100%"
          fill="rgba(0,0,0,0.65)"
          mask="url(#tour-mask)"
          onClick={() => finish(true)}
        />
        {rect && (
          <rect
            x={rect.left - 6}
            y={rect.top - 6}
            width={rect.width + 12}
            height={rect.height + 12}
            rx={12}
            fill="none"
            stroke="hsl(var(--primary))"
            strokeWidth={2}
            className="animate-pulse pointer-events-none"
          />
        )}
      </svg>

      {/* Tooltip card */}
      <div
        className={cn(
          "absolute bg-background border border-border rounded-xl shadow-2xl p-4 animate-fade-in pointer-events-auto"
        )}
        style={tooltip.style}
      >
        {tooltip.arrow === "up" && (
          <span className="absolute -top-2 left-1/2 -translate-x-1/2 w-4 h-4 bg-background border-t border-l border-border rotate-45" />
        )}
        {tooltip.arrow === "down" && (
          <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-4 h-4 bg-background border-b border-r border-border rotate-45" />
        )}

        <button
          onClick={() => finish(true)}
          className="absolute top-2 right-2 rounded-full p-1 hover:bg-muted text-muted-foreground"
          aria-label="Chiudi tour"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2 mb-2">
          <div className="rounded-full bg-primary/10 p-2 text-primary">
            <Icon className="h-5 w-5" />
          </div>
          <h3 className="font-bold text-base text-foreground pr-6">{current.title}</h3>
        </div>

        <p className="text-sm text-muted-foreground leading-relaxed mb-4">{current.body}</p>

        <Progress value={progress} className="h-1 mb-2" />
        <p className="text-[11px] text-muted-foreground text-center mb-3">
          Passo {step + 1} di {STEPS.length}
        </p>

        <div className="flex gap-2">
          {step > 0 && (
            <Button variant="outline" size="sm" onClick={prev} className="flex-1">
              <ArrowLeft className="h-3.5 w-3.5 mr-1" />
              Indietro
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => finish(true)} className="text-muted-foreground">
            Salta
          </Button>
          <Button size="sm" onClick={next} className="flex-1">
            {step === STEPS.length - 1 ? "Fine" : "Avanti"}
            {step < STEPS.length - 1 && <ArrowRight className="h-3.5 w-3.5 ml-1" />}
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
}