---
name: Missed Intervention Start Recovery
description: Geofence-based recovery when technician arrives at client but forgets to start intervention. Push reminders, manager alerts, retroactive start, GPS stabilization to avoid banner oscillation.
type: feature
---

Quando il tecnico entra nel geofence cliente (raggio 100m, configurabile) ma non avvia l'intervento entro 2 min, viene mostrato `MissedStartBanner` (sticky top, arancio → rosso oltre 10 min). Banner con CTA: avvia con orario arrivo (retroattivo), avvia ora, dismiss.

**Manager escalation**: a 10 min `onManagerAlertThreshold` invia email via edge function `send-missed-start-alert` ai `responsabile_tecnico` della company (sender `noreply@notify.cnsolution.it`).

**Persistenza arrivi**: `localStorage` chiave `tecnico_geofence_arrivals_v1`, TTL 12h. `getGeofenceArrival(ticketId)` / `clearGeofenceArrival(ticketId)` esposte dal hook.

**Stabilizzazione GPS** (in `useProximityDetection`):
- Accuracy filter: scarto fix con accuracy > 100m, segno `gpsQuality='unstable'`.
- 60m < accuracy ≤ 100m → `gpsQuality='acquiring'`. ≤ 60m → `'stable'`.
- Moving average centroide su buffer rolling di 5 sample (min 3 per agire).
- Dwell time: una transizione inside↔outside richiede 60s di permanenza confermata prima di flippare lo stato (`candidateStateRef` + `confirmedInsideRef`).
- Hysteresis: uscita confermata solo oltre `radiusMeters + 50m`.
- Quando `gpsQuality !== 'stable'` il banner mostra variante neutra grigia "Verifica posizione…", sopprime push notification e manager alert per evitare falsi positivi.

File chiave: `src/hooks/useProximityDetection.ts`, `src/components/tecnico/MissedStartBanner.tsx`, `src/components/tecnico/RetroactiveStartDialog.tsx`, `src/pages/TecnicoMobile.tsx`, `supabase/functions/send-missed-start-alert/index.ts`.