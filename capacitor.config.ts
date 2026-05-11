import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Capacitor config — CN Tecnico (app nativa interna iOS + Android).
 *
 * Distribuzione interna:
 *  - Android: APK firmato, installazione via link aziendale
 *  - iOS: TestFlight (richiede Apple Developer Program)
 *
 * Hot-reload in sviluppo: il blocco `server.url` punta al preview Lovable
 * così l'app installata sul telefono mostra in tempo reale le modifiche.
 * IMPORTANTE: rimuovere/commentare `server` prima di buildare per produzione,
 * altrimenti l'app punterebbe al preview invece che ai propri asset locali.
 */
const config: CapacitorConfig = {
  appId: 'Cn.agent',
  appName: 'CN Tecnico',
  webDir: 'dist',
  server: {
    // Hot-reload verso il preview Lovable (rimuovere per build produzione)
    url: 'https://77e68a34-921d-466e-8b67-b61c131a184f.lovableproject.com?forceHideBadge=true',
    cleartext: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      launchAutoHide: true,
      backgroundColor: '#0f172a',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: true,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0f172a',
      overlaysWebView: false,
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_icon_config_sample',
      iconColor: '#0f172a',
      sound: 'beep.wav',
    },
    BackgroundGeolocation: {
      // Notifica persistente Android richiesta per il foreground service
      backgroundTitle: 'CN Tecnico — monitoraggio interventi attivo',
      backgroundMessage:
        'Il GPS è attivo per aprire automaticamente l\'intervento all\'arrivo dal cliente.',
      requestPermissions: true,
      stale: false,
      distanceFilter: 50,
    },
  },
  ios: {
    contentInset: 'always',
    backgroundColor: '#0f172a',
    // Permessi geofence in background sono richiesti runtime; le stringhe
    // di motivazione vanno aggiunte in ios/App/App/Info.plist:
    //   NSLocationAlwaysAndWhenInUseUsageDescription
    //   NSLocationWhenInUseUsageDescription
    //   NSLocationAlwaysUsageDescription
    //   UIBackgroundModes -> location, fetch, remote-notification
  },
  android: {
    backgroundColor: '#0f172a',
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: true,
    // Permessi richiesti in android/app/src/main/AndroidManifest.xml:
    //   ACCESS_FINE_LOCATION, ACCESS_COARSE_LOCATION,
    //   ACCESS_BACKGROUND_LOCATION, FOREGROUND_SERVICE,
    //   FOREGROUND_SERVICE_LOCATION, POST_NOTIFICATIONS, INTERNET
  },
};

export default config;