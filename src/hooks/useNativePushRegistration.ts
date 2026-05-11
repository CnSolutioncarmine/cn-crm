/**
 * useNativePushRegistration — registra il device token (FCM/APNs) su Supabase
 * quando l'app gira su iOS/Android nativo (Capacitor). In web non fa nulla.
 */
import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { useAuthContext } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

export function useNativePushRegistration() {
  const { user } = useAuthContext();

  useEffect(() => {
    if (!user || !Capacitor.isNativePlatform()) return;
    let cleanups: Array<() => void> = [];

    (async () => {
      try {
        const { PushNotifications } = await import("@capacitor/push-notifications");
        const perm = await PushNotifications.requestPermissions();
        if (perm.receive !== "granted") return;

        await PushNotifications.register();

        const reg = await PushNotifications.addListener("registration", async (t) => {
          await (supabase as any).from("device_push_tokens").upsert(
            {
              user_id: user.id,
              token: t.value,
              platform: Capacitor.getPlatform() as "ios" | "android",
              is_active: true,
              last_seen_at: new Date().toISOString(),
            },
            { onConflict: "user_id,token" },
          );
        });
        cleanups.push(() => reg.remove());

        const errSub = await PushNotifications.addListener("registrationError", (e) => {
          console.error("[push] registration error", e);
        });
        cleanups.push(() => errSub.remove());
      } catch (e) {
        console.error("[push] init failed", e);
      }
    })();

    return () => {
      cleanups.forEach((c) => c());
    };
  }, [user]);
}