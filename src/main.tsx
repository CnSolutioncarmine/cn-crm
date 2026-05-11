// Polyfill for simple-peer (requires global variable from Node.js)
// Must be set before any imports that use simple-peer
(window as any).global = window;

// PWA-enabled CRM application
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

// Disinstalla qualsiasi service worker rimasto da versioni precedenti
// dell'app (vecchio Workbox PWA) per evitare shell stale che causavano
// 404 persistenti sui telefoni. Idempotente: se non c'è nulla da pulire
// l'operazione è no-op.
if ("serviceWorker" in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((regs) => {
      regs.forEach((reg) => {
        // Manteniamo il kill-switch /sw.js: si auto-disinstalla da solo
        // dopo aver pulito le cache. Disinstalliamo invece tutto il resto.
        const url = (reg.active && reg.active.scriptURL) || "";
        if (!/\/sw\.js$/.test(url)) {
          reg.unregister().catch(() => {});
        }
      });
    })
    .catch(() => {});

  if ("caches" in window) {
    caches
      .keys()
      .then((keys) =>
        keys
          .filter(
            (k) =>
              k.includes("workbox") ||
              k.includes("api-cache") ||
              k.includes("images-cache") ||
              k.includes("google-fonts"),
          )
          .forEach((k) => caches.delete(k)),
      )
      .catch(() => {});
  }
}

createRoot(document.getElementById("root")!).render(<App />);
