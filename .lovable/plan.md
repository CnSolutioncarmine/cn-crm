
# App Tecnico nativa Capacitor — Geofence 50m + distribuzione interna

App nativa iOS + Android costruita con Capacitor (riutilizza il codice React esistente al 100%) con **geofence in background a 50m**, **push notifications native**, distribuita **internamente** senza pubblicazione pubblica sugli store.

## Cosa configuro in Lovable

### 1. Setup Capacitor
- Dipendenze: `@capacitor/core`, `@capacitor/cli`, `@capacitor/ios`, `@capacitor/android`
- Plugin: `@capacitor/geolocation`, `@capacitor/local-notifications`, `@capacitor/push-notifications`, `@capacitor/camera`, `@capacitor/preferences`, `@capacitor/network`, `@capacitor/status-bar`, `@capacitor/splash-screen`, `@capacitor/app`, `@capacitor/browser`
- Plugin geofence: `@capacitor-community/background-geolocation` (gestisce iOS Region Monitoring + Android Geofencing API con wake-up dell'app a schermo bloccato)
- File `capacitor.config.ts` con `appId` Lovable, `appName` "CN Tecnico", hot-reload verso l'anteprima Lovable in dev

### 2. Geofencing 50m intelligente
Quando un ticket viene **assegnato e schedulato** al tecnico:
1. Edge function `geocode-ticket-address` converte l'indirizzo cliente in lat/lng via Mapbox e salva su `tickets`
2. App nativa registra una geofence di 50m sul ticket via `useGeofenceManager`
3. Il sistema operativo monitora la posizione **anche con app chiusa/schermo spento**
4. **Entry**: notifica locale "Sei arrivato dal cliente X" → tap apre il ticket → cronometro intervento parte automaticamente (con conferma 1-tap per evitare falsi positivi tipo "passaggio in macchina")
5. **Exit** (raggio leggermente più ampio per evitare flapping): suggerisce chiusura intervento se non già fatto
6. Solo le geofence dei ticket dei prossimi 7 giorni vengono registrate (limite iOS = 20 fence/app)

### 3. Push notifications native
- Firebase Cloud Messaging (Android) + APNs (iOS)
- Edge function `send-native-push` invocata dai trigger esistenti (assegnazione ticket, SLA, chat, riprogrammazione)
- Tap notifica → deep-link diretto al ticket

### 4. Database
- Migrazione: `device_push_tokens`, `ticket_geofences`, `geofence_events`, colonne `latitude`/`longitude` su `client_locations` e `tickets`
- RLS: ogni tecnico vede solo i propri token/geofence/eventi
- Trigger: su `UPDATE tickets.assigned_technician_id` → invio push automatico al nuovo tecnico

### 5. UX nativa
- Pagina `/tecnico/installa` aggiornata: link diretto APK Android + istruzioni TestFlight iOS
- Onboarding permessi: spiegazione del perché serve "Posizione: sempre" (obbligatorio per geofence in background)
- Safe-area iOS, link esterni con `Browser.open`, fotocamera che usa il plugin nativo

## Distribuzione interna (senza store pubblico)

### Android — gratis, totalmente privato
- Build APK firmato con keystore aziendale
- Carico l'APK su Lovable Cloud Storage
- Tecnici lo scaricano via link dal CRM e lo installano (devono attivare "Origini sconosciute" la prima volta)
- Aggiornamenti: nuovo APK → notifica in-app → download → installazione
- **Nessun account Google Developer necessario**

### iOS — richiede Apple Developer ($99/anno)
Apple non permette sideload aziendale gratuito. Le opzioni reali:
1. **TestFlight interno** (consigliato): $99/anno per Apple Developer Account, fino a 100 dispositivi interni invitabili via email. Niente review pubblica, distribuzione solo ai tuoi tecnici.
2. **Apple Business Manager + Custom Apps**: per aziende più grandi, distribuzione privata via MDM.

Procediamo con TestFlight: è la strada standard per uso aziendale interno.

## Cosa devi fare TU

```text
1. Lovable: clicca "Export to GitHub" e fai git clone
2. npm install
3. npx cap add android         (Android Studio installato)
   npx cap add ios             (Mac con Xcode installato — solo per iOS)
4. npm run build && npx cap sync
5. Android: build APK firmato → lo carichi via dashboard CN
   iOS: archive in Xcode → upload TestFlight → inviti i tecnici
```

Aggiornamenti: ogni volta che modifico in Lovable, fai `git pull && npm run build && npx cap sync`, poi nuova build APK / nuova release TestFlight.

## Costi

- Android: **0 €**
- iOS: **99 USD/anno** (Apple Developer Program, indispensabile)
- Mapbox geocoding: già attivo nel progetto, costo trascurabile
- FCM (push Android): **gratis**
- APNs (push iOS): **incluso in Apple Developer**

## Limiti onesti

- Latenza geofence: 30 secondi - 2 minuti (l'OS ottimizza per la batteria)
- Precisione 50m: ±20m in città, peggiore con palazzi alti — raggio configurabile per cliente
- Modalità risparmio energetico estremo: può ritardare le notifiche di alcuni minuti
- iOS limita a 20 geofence simultanee (per questo registriamo solo i prossimi 7 giorni)

## Secret necessari (te li chiederò al momento giusto)

- `MAPBOX_ACCESS_TOKEN` (probabilmente già presente)
- `FCM_SERVER_KEY` (dopo che crei il progetto Firebase per Android)
- `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_PRIVATE_KEY` (dopo che attivi Apple Developer)

Per partire bastano i primi due: posso impostare tutto il geofencing + push Android subito, e le push iOS le aggiungiamo quando hai l'account Apple Developer attivo.

Confermi e procedo?
