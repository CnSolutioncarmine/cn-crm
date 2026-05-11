import { Component, ErrorInfo, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle, RefreshCw, Home, LogOut, Trash2 } from "lucide-react";
import { logTecnicoEvent } from "@/lib/tecnicoTelemetry";
import { forceLocalSignOut } from "@/lib/authSession";

interface Props {
  children: ReactNode;
  /**
   * Optional label rendered in the fallback to make it obvious where the
   * crash happened (e.g. "App tecnico", "Dettaglio ticket").
   */
  scope?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
  autoRecovering: boolean;
}

/**
 * Error boundary dedicato all'app tecnico.
 * Cattura crash di rendering, logga in tecnico_app_events e offre opzioni
 * di recupero: ricarica, pulizia cache locale, logout. Pensato per non
 * lasciare mai l'utente davanti a uno schermo bianco.
 */
export class TecnicoErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null, autoRecovering: false };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, autoRecovering: false };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[TecnicoErrorBoundary]", error, info);

    // Detect "stale deploy" errors: the user's PWA still references a JS
    // chunk that no longer exists on the server after a new release.
    // Typical messages:
    //  - "Importing a module script failed."
    //  - "Failed to fetch dynamically imported module"
    //  - "Loading chunk X failed"
    const msg = (error?.message || "").toLowerCase();
    const isStaleChunk =
      msg.includes("importing a module script failed") ||
      msg.includes("failed to fetch dynamically imported module") ||
      msg.includes("loading chunk") ||
      msg.includes("dynamically imported module");

    if (isStaleChunk) {
      // Avoid endless reload loops: only auto-recover once per session.
      const FLAG = "tecnico_stale_chunk_recovery";
      let alreadyTried = false;
      try {
        alreadyTried = sessionStorage.getItem(FLAG) === "1";
      } catch {
        // ignore
      }
      if (!alreadyTried) {
        try {
          sessionStorage.setItem(FLAG, "1");
        } catch {
          // ignore
        }
        this.setState({ autoRecovering: true });
        void this.autoRecoverFromStaleDeploy();
      }
    }

    void logTecnicoEvent({
      event_name: "app.crash",
      event_category: "error",
      metadata: {
        scope: this.props.scope ?? "tecnico",
        message: error.message,
        stack: error.stack?.slice(0, 2000),
        componentStack: info.componentStack?.slice(0, 2000),
        url: typeof window !== "undefined" ? window.location.href : "",
        stale_chunk: isStaleChunk,
      },
    });
  }

  /**
   * Pulisce cache HTTP/SW e ricarica una volta sola: dopo un nuovo deploy
   * il vecchio index.html cachato dal Service Worker punta a chunk JS che
   * non esistono più → "Importing a module script failed".
   */
  autoRecoverFromStaleDeploy = async () => {
    try {
      if ("caches" in window) {
        const names = await caches.keys();
        await Promise.all(names.map((n) => caches.delete(n)));
      }
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } catch {
      // best-effort
    } finally {
      // Cache-buster per forzare il browser a rifetchare l'index.html nuovo
      const url = new URL(window.location.href);
      url.searchParams.set("_r", Date.now().toString());
      window.location.replace(url.toString());
    }
  };

  handleReload = () => {
    window.location.reload();
  };

  handleHome = () => {
    window.location.href = "/tecnico";
  };

  handleClearLocalCache = async () => {
    try {
      // Drop technician local caches that may carry stale data from a
      // previous user / a corrupted state.
      const keysToDrop: string[] = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i);
        if (
          k &&
          (k.startsWith("tecnico_") ||
            k.startsWith("sb-") ||
            k === "current_employee_id")
        ) {
          keysToDrop.push(k);
        }
      }
      keysToDrop.forEach((k) => localStorage.removeItem(k));

      if ("caches" in window) {
        const names = await caches.keys();
        await Promise.all(names.map((n) => caches.delete(n)));
      }
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } catch {
      // Best-effort
    } finally {
      window.location.reload();
    }
  };

  handleSignOut = async () => {
    try {
      await forceLocalSignOut();
    } catch {
      // ignore
    }
    window.location.href = "/auth";
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    const scopeLabel = this.props.scope ?? "App tecnico";

    // While we're auto-recovering from a stale deploy, show a minimal
    // "updating" state instead of the full error UI to avoid scaring users.
    if (this.state.autoRecovering) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-background">
          <div className="max-w-sm w-full text-center space-y-3">
            <div className="mx-auto w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
              <RefreshCw className="h-6 w-6 text-primary animate-spin" />
            </div>
            <h2 className="text-base font-semibold">Aggiornamento app in corso…</h2>
            <p className="text-sm text-muted-foreground">
              Stiamo applicando l'ultimo aggiornamento. Un attimo solo.
            </p>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-background">
        <div className="max-w-md w-full text-center space-y-4">
          <div className="mx-auto w-14 h-14 rounded-full bg-destructive/10 flex items-center justify-center">
            <AlertTriangle className="h-7 w-7 text-destructive" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-semibold">
              Errore caricamento {scopeLabel}
            </h2>
            <p className="text-sm text-muted-foreground">
              L'app ha incontrato un errore imprevisto. I dati locali sono salvi.
            </p>
            {this.state.error?.message && (
              <details className="text-left">
                <summary className="text-[11px] text-muted-foreground/80 cursor-pointer mt-2">
                  Dettagli tecnici
                </summary>
                <pre className="text-[11px] text-muted-foreground/80 font-mono mt-2 px-2 py-1.5 bg-muted/40 rounded text-left break-all whitespace-pre-wrap">
                  {this.state.error.message}
                </pre>
              </details>
            )}
          </div>
          <div className="flex flex-col gap-2">
            <Button onClick={this.handleReload} className="w-full">
              <RefreshCw className="h-4 w-4 mr-2" />
              Ricarica app
            </Button>
            <Button
              onClick={this.handleClearLocalCache}
              variant="outline"
              className="w-full"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Pulisci cache locale e ricarica
            </Button>
            <Button onClick={this.handleHome} variant="outline" className="w-full">
              <Home className="h-4 w-4 mr-2" />
              Torna alla home
            </Button>
            <Button
              onClick={this.handleSignOut}
              variant="ghost"
              className="w-full text-destructive hover:text-destructive"
            >
              <LogOut className="h-4 w-4 mr-2" />
              Esci e torna al login
            </Button>
          </div>
        </div>
      </div>
    );
  }
}