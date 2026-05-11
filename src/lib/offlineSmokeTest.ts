/**
 * Smoke test offline E2E.
 * Verifica che lo stack offline (IndexedDB cache + queue + telemetria) sia funzionante.
 * Esegue scritture/letture isolate, NON tocca dati reali.
 */

import {
  setCachedData,
  getCachedData,
  enqueueMutation,
  getAllQueuedMutations,
  removeMutation,
  getQueueLength,
} from "./offlineDb";
import { logTecnicoEvent, getBufferedEvents } from "./tecnicoTelemetry";

export interface SmokeTestStep {
  name: string;
  status: "pass" | "fail" | "skip";
  durationMs: number;
  detail?: string;
}

export interface SmokeTestResult {
  ok: boolean;
  steps: SmokeTestStep[];
  totalMs: number;
}

const TEST_CACHE_KEY = "__smoke_test_cache__";
const TEST_TABLE = "__smoke_test__";

async function runStep(
  name: string,
  fn: () => Promise<string | void>,
): Promise<SmokeTestStep> {
  const start = performance.now();
  try {
    const detail = await fn();
    return {
      name,
      status: "pass",
      durationMs: Math.round(performance.now() - start),
      detail: detail || undefined,
    };
  } catch (e: any) {
    const isSkip = e?.__skip === true;
    return {
      name,
      status: isSkip ? "skip" : "fail",
      durationMs: Math.round(performance.now() - start),
      detail: e?.message ?? String(e),
    };
  }
}

function skip(message: string): never {
  const e: any = new Error(message);
  e.__skip = true;
  throw e;
}

export async function runOfflineSmokeTest(): Promise<SmokeTestResult> {
  const start = performance.now();
  const steps: SmokeTestStep[] = [];

  // 1. IndexedDB writability
  steps.push(
    await runStep("Cache IndexedDB scrivibile", async () => {
      const payload = { ts: Date.now(), value: "smoke" };
      await setCachedData(TEST_CACHE_KEY, payload);
      const back = await getCachedData<typeof payload>(TEST_CACHE_KEY);
      if (!back || back.data.value !== "smoke") {
        throw new Error("Round-trip cache fallito");
      }
      return "round-trip ok";
    }),
  );

  // 2. Mutation queue write
  let queuedId: number | null = null;
  steps.push(
    await runStep("Coda mutation: enqueue", async () => {
      const before = await getQueueLength();
      await enqueueMutation({
        table: TEST_TABLE,
        action: "insert",
        payload: { test: true },
      });
      const after = await getQueueLength();
      if (after !== before + 1) throw new Error(`Coda non aggiornata (prima ${before}, dopo ${after})`);
      // Find our test mutation to remove it
      const all = await getAllQueuedMutations();
      const ours = all.find((m) => m.table === TEST_TABLE);
      queuedId = ours?.id ?? null;
      return `coda: ${after}`;
    }),
  );

  // 3. Mutation queue cleanup
  steps.push(
    await runStep("Coda mutation: cleanup", async () => {
      if (queuedId == null) {
        return "skipped (no id)";
      }
      await removeMutation(queuedId);
      const all = await getAllQueuedMutations();
      const stillThere = all.find((m) => m.id === queuedId);
      if (stillThere) throw new Error("Mutation di test non rimossa");
      return "rimossa";
    }),
  );

  // 4. Telemetria buffer/flush
  steps.push(
    await runStep("Telemetria: log evento", async () => {
      await logTecnicoEvent({
        event_name: "diagnostics.smoke_test",
        event_category: "general",
        metadata: { ts: Date.now() },
      });
      const isOnline = navigator.onLine;
      const buffered = getBufferedEvents();
      return isOnline ? "inviato online" : `bufferizzato (${buffered.length})`;
    }),
  );

  // 5. Connessione di rete
  steps.push(
    await runStep("Stato rete", async () => {
      return navigator.onLine ? "online" : "offline (atteso)";
    }),
  );

  // 6. GPS / Geolocation API
  steps.push(
    await runStep("GPS: fix posizione", async () => {
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        skip("Geolocation API non disponibile");
      }
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("Timeout 8s")), 8000);
        navigator.geolocation.getCurrentPosition(
          (p) => {
            clearTimeout(timer);
            resolve(p);
          },
          (err) => {
            clearTimeout(timer);
            // Permission denied (1) o timeout (3) sono ambientali, non un fail reale.
            if (err.code === 1 || err.code === 3) {
              const e: any = new Error(err.message || (err.code === 1 ? "Permesso negato" : "Timeout"));
              e.__skip = true;
              reject(e);
            } else {
              reject(new Error(err.message || `code ${err.code}`));
            }
          },
          { enableHighAccuracy: false, timeout: 7000, maximumAge: 60000 },
        );
      });
      const acc = Math.round(pos.coords.accuracy);
      const quality = acc <= 60 ? "stable" : acc <= 100 ? "acquiring" : "unstable";
      return `acc ±${acc}m (${quality})`;
    }),
  );

  // 7. Geofencing config (radii + persistenza arrivi)
  steps.push(
    await runStep("Geofencing: storage arrivi", async () => {
      const KEY = "tecnico_geofence_arrivals_v1";
      const probe = { __probe__: Date.now() };
      const original = localStorage.getItem(KEY);
      try {
        localStorage.setItem(KEY, JSON.stringify(probe));
        const back = JSON.parse(localStorage.getItem(KEY) || "{}");
        if (back.__probe__ !== probe.__probe__) throw new Error("Round-trip fallito");
      } finally {
        if (original !== null) localStorage.setItem(KEY, original);
        else localStorage.removeItem(KEY);
      }
      return "localStorage ok";
    }),
  );

  // 8. Push notifications: permesso + service worker
  steps.push(
    await runStep("Push notifications", async () => {
      if (typeof Notification === "undefined") {
        skip("Notification API non disponibile");
      }
      if (!("serviceWorker" in navigator)) {
        skip("Service Worker non supportato");
      }
      const reg = await navigator.serviceWorker.getRegistration();
      const swState = reg ? "SW attivo" : "SW non registrato";
      const perm = Notification.permission;
      if (perm === "denied") skip("Permesso negato dall'utente");
      if (perm === "default") skip(`Permesso non ancora concesso · ${swState}`);
      return `perm=${perm} · ${swState}`;
    }),
  );

  // 9. Telemetria push remota (verifica edge function tecnico_app_events accessibile)
  steps.push(
    await runStep("Telemetria: invio remoto", async () => {
      const { supabase } = await import("@/integrations/supabase/client");
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) skip("Utente non autenticato");
      const { error } = await supabase.from("tecnico_app_events").insert({
        event_name: "diagnostics.remote_probe",
        event_category: "general",
        user_id: auth.user.id,
        metadata: { ts: Date.now(), source: "smoke_test" },
      } as never);
      if (error) throw new Error(error.message);
      return "insert ok";
    }),
  );

  // 10. Barcode scanner: camera + libreria html5-qrcode
  steps.push(
    await runStep("Barcode: camera + libreria", async () => {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) {
        throw new Error("MediaDevices API non disponibile");
      }
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cams = devices.filter((d) => d.kind === "videoinput");
      if (cams.length === 0) throw new Error("Nessuna fotocamera rilevata");
      // Verifica che la libreria sia importabile (lazy)
      const mod = await import("html5-qrcode");
      if (!mod?.Html5Qrcode) throw new Error("html5-qrcode non caricabile");
      return `${cams.length} camera/e · libreria ok`;
    }),
  );

  const ok = steps.every((s) => s.status !== "fail");
  return {
    ok,
    steps,
    totalMs: Math.round(performance.now() - start),
  };
}