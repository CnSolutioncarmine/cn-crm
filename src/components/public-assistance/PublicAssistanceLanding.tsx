import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Wrench, LogIn, Phone, Printer, MapPin, QrCode, Clock, AlertTriangle, FileEdit, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import logoWhite from "@/assets/cn-solution-logo-white.png";
import MachineLiveStatus, { type LiveData } from "./MachineLiveStatus";

interface MachineInfo {
  brand?: string;
  model?: string;
  serial?: string;
  id?: string;
}
interface ClientInfo { name?: string }
interface LocationInfo { name?: string; city?: string; address?: string | null }

interface Props {
  shortCode: string;
  status: "libero" | "assegnato" | "disattivo";
  machine?: MachineInfo | null;
  client?: ClientInfo | null;
  location?: LocationInfo | null;
  supportPhone?: string | null;
  live?: LiveData | null;
  hasServerDraft?: boolean;
  sessionToken?: string;
}

const PORTAL_URL = "https://portale.cnsolution.it";
const SUPPORT_PHONE_DEFAULT = "081 1859 0551";
const SUPPORT_EMAIL_DEFAULT = "assistenza@cnsolution.it";

/** Italian business hours: Mon–Fri 09:00–13:00 and 15:00–18:00 (Europe/Rome). */
function isWithinBusinessHours(now: Date = new Date()): boolean {
  // Convert to Europe/Rome wall-clock to be robust regardless of visitor TZ.
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Rome",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const wd = parts.find((p) => p.type === "weekday")?.value ?? "";
  const hh = parseInt(parts.find((p) => p.type === "hour")?.value ?? "0", 10);
  const mm = parseInt(parts.find((p) => p.type === "minute")?.value ?? "0", 10);
  const minutes = hh * 60 + mm;
  const isWeekday = ["Mon", "Tue", "Wed", "Thu", "Fri"].includes(wd);
  if (!isWeekday) return false;
  const morning = minutes >= 9 * 60 && minutes < 13 * 60;
  const afternoon = minutes >= 15 * 60 && minutes < 18 * 60;
  return morning || afternoon;
}

export default function PublicAssistanceLanding({
  shortCode, status, machine, client, location, supportPhone, live, hasServerDraft,
}: Props) {
  const navigate = useNavigate();
  const phone = supportPhone || SUPPORT_PHONE_DEFAULT;
  const phoneHref = "tel:" + phone.replace(/\s/g, "");
  const withinHours = isWithinBusinessHours();

  // Local draft check (this device)
  const [hasLocalDraft, setHasLocalDraft] = useState(false);
  const [draftDismissed, setDraftDismissed] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(`cn_qr_draft_${shortCode}`);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed?.expires_at && new Date(parsed.expires_at).getTime() > Date.now()) {
        setHasLocalDraft(true);
      } else {
        localStorage.removeItem(`cn_qr_draft_${shortCode}`);
      }
    } catch {
      // ignore
    }
  }, [shortCode]);

  const showDraftBanner = (hasLocalDraft || hasServerDraft) && !draftDismissed && status === "assegnato";

  const dismissDraft = () => {
    try { localStorage.removeItem(`cn_qr_draft_${shortCode}`); } catch {}
    setDraftDismissed(true);
    setHasLocalDraft(false);
  };

  const handlePhoneClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (withinHours) return;
    const ok = window.confirm(
      "Siamo attualmente fuori orario di assistenza.\n\nOrari: Lun–Ven 9:00–13:00 e 15:00–18:00.\n\nVuoi chiamare comunque?"
    );
    if (!ok) e.preventDefault();
  };

  const isAssigned = status === "assegnato";
  const isInactive = status === "disattivo";

  const portalHref = machine?.id
    ? `${PORTAL_URL}/auth?next=${encodeURIComponent("/dispositivi/" + machine.id)}`
    : `${PORTAL_URL}/auth`;

  if (isInactive) {
    return (
      <div
        className="min-h-dvh flex flex-col items-center justify-center p-6 bg-destructive/5 text-center"
        style={{
          paddingTop: "max(1.5rem, env(safe-area-inset-top))",
          paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))",
        }}
      >
        <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mb-4">
          <QrCode className="w-8 h-8 text-destructive" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-destructive mb-2">QR non più valido</h1>
        <p className="text-muted-foreground mb-6 max-w-md">
          Questo codice è stato disattivato. Contatta l'assistenza.
        </p>
        <a
          href={phoneHref}
          onClick={handlePhoneClick}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-primary-foreground text-lg font-semibold"
        >
          <Phone className="w-5 h-5" /> {phone}
        </a>
        <BusinessHoursBox withinHours={withinHours} className="mt-6 max-w-xs mx-auto" />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-background flex flex-col">
      {/* Header */}
      <header
        className="bg-primary text-primary-foreground px-4 sm:px-6 pb-6 shadow-md"
        style={{ paddingTop: "max(2rem, calc(env(safe-area-inset-top) + 1.5rem))" }}
      >
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          <img
            src={logoWhite}
            alt="CN Solution"
            className="h-14 sm:h-16 w-auto object-contain shrink-0"
          />
          <div className="text-xs sm:text-sm opacity-80">Assistenza tecnica stampanti</div>
        </div>
      </header>

      {/* Machine info card */}
      <section className="px-4 -mt-4 max-w-2xl mx-auto w-full">
        <div className="bg-card border rounded-2xl p-4 shadow-md space-y-2">
          {machine ? (
            <>
              <div className="flex items-center gap-2">
                <Printer className="w-5 h-5 text-primary shrink-0" />
                <div>
                  <div className="font-bold text-base leading-tight">
                    {machine.brand} {machine.model}
                  </div>
                  {machine.serial && (
                    <div className="text-xs text-muted-foreground">S/N: {machine.serial}</div>
                  )}
                </div>
              </div>
              {(client?.name || location?.name || location?.city) && (
                <div className="flex items-start gap-2 pt-1 border-t">
                  <MapPin className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                  <div className="text-sm leading-snug min-w-0">
                    {client?.name && <div className="font-medium truncate">{client.name}</div>}
                    {(location?.name || location?.city) && (
                      <div className="text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">Sede: </span>
                        {location?.name}
                        {location?.name && location?.city ? " – " : ""}
                        {location?.city}
                      </div>
                    )}
                    {location?.address && (
                      <div className="text-[11px] text-muted-foreground truncate">
                        {location.address}
                      </div>
                    )}
                  </div>
                </div>
              )}
              <div className="text-[11px] text-muted-foreground font-mono pt-1">
                Codice QR: <span className="font-bold">{shortCode}</span>
              </div>
            </>
          ) : (
            <div className="text-center py-2">
              <div className="text-base font-semibold">Etichetta non ancora assegnata</div>
              <div className="text-xs text-muted-foreground mt-1">
                Codice: <span className="font-mono font-bold text-foreground">{shortCode}</span>
              </div>
              <div className="text-xs text-muted-foreground mt-3 leading-relaxed">
                Questa etichetta QR è registrata ma non è ancora abbinata a nessuna macchina.
                Per attivarla, accedi al CRM e vai in <span className="font-medium text-foreground">Parco Macchine → Etichette QR Stampanti</span>,
                poi seleziona il <span className="font-medium text-foreground">cliente</span> e il <span className="font-medium text-foreground">MIF</span> a cui assegnarla.
              </div>
            </div>
          )}
        </div>
      </section>

      {/* CTA buttons */}
      <main className="flex-1 px-4 pt-6 pb-4 max-w-2xl mx-auto w-full flex flex-col gap-4">
        {/* Resume draft banner */}
        {showDraftBanner && (
          <div className="rounded-2xl border-2 border-amber-500/50 bg-amber-50 dark:bg-amber-950/40 p-4 shadow-md">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                <FileEdit className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-bold text-sm text-amber-900 dark:text-amber-100">
                  Hai una richiesta in sospeso
                </div>
                <div className="text-xs text-amber-800 dark:text-amber-200/90 mt-0.5 leading-snug">
                  Riprendi la compilazione del ticket dove l'hai lasciata.
                </div>
                <div className="flex gap-2 mt-3">
                  <button
                    onClick={() => navigate(`/p/${shortCode}/ticket?resume=1`)}
                    className="flex-1 px-3 py-2 rounded-lg bg-amber-600 text-white text-sm font-semibold active:scale-[0.98] transition-transform"
                  >
                    Riprendi bozza
                  </button>
                  <button
                    onClick={dismissDraft}
                    className="px-3 py-2 rounded-lg border border-amber-600/40 text-amber-900 dark:text-amber-100 text-sm font-medium"
                    aria-label="Scarta bozza"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* CTA grid: stack on phone, 2 cols on sm+ */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          {/* Open ticket */}
          <button
            disabled={!isAssigned}
            onClick={() => navigate(`/p/${shortCode}/ticket`)}
            className="group relative w-full min-h-[96px] sm:min-h-[120px] rounded-2xl px-4 sm:px-5 py-4 flex items-center gap-3 sm:gap-4 text-left shadow-lg active:scale-[0.98] transition-transform disabled:opacity-50 disabled:cursor-not-allowed text-white"
            style={{ backgroundColor: "#E85D3A" }}
          >
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <Wrench className="w-7 h-7 sm:w-8 sm:h-8" strokeWidth={2.2} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-base sm:text-lg font-bold leading-tight">APRI TICKET ASSISTENZA</div>
              <div className="text-xs opacity-90 mt-0.5 leading-snug">
                Segnala un problema in 30 secondi, nessun login
              </div>
            </div>
          </button>

          {/* Portal access */}
          <a
            href={portalHref}
            className="group w-full min-h-[96px] sm:min-h-[120px] rounded-2xl px-4 sm:px-5 py-4 flex items-center gap-3 sm:gap-4 text-left shadow-lg active:scale-[0.98] transition-transform bg-primary text-primary-foreground"
          >
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <LogIn className="w-7 h-7 sm:w-8 sm:h-8" strokeWidth={2.2} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-base sm:text-lg font-bold leading-tight">ACCEDI AL PORTALE</div>
              <div className="text-xs opacity-90 mt-0.5 leading-snug">
                Contratto, driver, storico ticket, info stampante
              </div>
            </div>
          </a>
        </div>

        {!isAssigned && (
          <p className="text-xs text-center text-muted-foreground mt-2">
            Il bottone ticket sarà attivo dopo l'associazione del QR a una stampante.
          </p>
        )}
      </main>

      {/* Footer */}
      <footer
        className="px-4 pt-4 text-center max-w-2xl mx-auto w-full"
        style={{ paddingBottom: "max(2rem, calc(env(safe-area-inset-bottom) + 1rem))" }}
      >
        <a
          href={phoneHref}
          onClick={handlePhoneClick}
          className="inline-flex items-center gap-2 text-base sm:text-lg font-semibold text-foreground hover:text-primary"
        >
          <Phone className="w-5 h-5" /> Oppure chiamaci: {phone}
        </a>
        <div className="mt-2">
          <a
            href={`mailto:${SUPPORT_EMAIL_DEFAULT}`}
            className="inline-flex items-center gap-2 text-sm sm:text-base font-medium text-muted-foreground hover:text-primary break-all"
          >
            ✉️ {SUPPORT_EMAIL_DEFAULT}
          </a>
        </div>
        <BusinessHoursBox withinHours={withinHours} className="mt-3" />
        {live && (
          <div className="mt-4 text-left">
            <MachineLiveStatus live={live} />
          </div>
        )}
        <div className="text-[10px] text-muted-foreground mt-4">
          Powered by CN Solution
        </div>
      </footer>
    </div>
  );
}

function BusinessHoursBox({
  withinHours,
  className = "",
}: {
  withinHours: boolean;
  className?: string;
}) {
  if (withinHours) {
    return (
      <div
        className={`rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200 p-3 text-left ${className}`}
      >
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Clock className="w-4 h-4" />
          Assistenza attiva ora
        </div>
        <div className="text-xs opacity-90 mt-1 leading-snug">
          Orari: <strong>Lun–Ven</strong> 9:00–13:00 · 15:00–18:00
        </div>
      </div>
    );
  }
  return (
    <div
      className={`rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200 p-3 text-left ${className}`}
    >
      <div className="flex items-center gap-2 text-sm font-semibold">
        <AlertTriangle className="w-4 h-4" />
        Fuori orario di assistenza
      </div>
      <div className="text-xs opacity-90 mt-1 leading-snug">
        Siamo disponibili <strong>Lun–Ven</strong> 9:00–13:00 · 15:00–18:00.
        Puoi comunque aprire un ticket: verrà preso in carico al rientro.
      </div>
    </div>
  );
}
