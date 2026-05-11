import { useEffect, useCallback, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getAllItems, updateItem, deleteItem } from "@/utils/indexedDB";
import type { OfflineSignature } from "@/utils/indexedDB";
import { toast } from "sonner";
import { hasExtras } from "@/hooks/useReportSignature";

/**
 * Hook that automatically syncs offline graphic signatures
 * when the device comes back online. Includes retry logic,
 * periodic checks, and pending count tracking.
 */
export function useOfflineGraphicSignatureSync(companyId?: string) {
  const isSyncing = useRef(false);
  const retryTimeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const [pendingCount, setPendingCount] = useState(0);

  const updatePendingCount = useCallback(async () => {
    try {
      const allSignatures = await getAllItems<OfflineSignature>("signatures");
      const pending = allSignatures.filter(
        (s) => s.synced === 0 && (s as any).metadata?.signatureMethod === "graphic"
      );
      setPendingCount(pending.length);
    } catch {
      // Ignore errors
    }
  }, []);

  const syncPendingSignatures = useCallback(async () => {
    if (isSyncing.current || !companyId) return;
    if (!navigator.onLine) return;

    isSyncing.current = true;
    let syncedCount = 0;
    let failedCount = 0;

    try {
      const allSignatures = await getAllItems<OfflineSignature>("signatures");
      const pending = allSignatures.filter(
        (s) => s.synced === 0 && (s as any).metadata?.signatureMethod === "graphic"
      );

      if (pending.length === 0) {
        isSyncing.current = false;
        await updatePendingCount();
        return;
      }

      for (const sig of pending) {
        try {
          const meta = (sig as any).metadata || {};

          // Convert base64 to Blob for upload
          const response = await fetch(sig.signatureData);
          const blob = await response.blob();

          // Upload to storage
          const filePath = `${companyId}/${sig.ticketId}/${sig.id}.png`;
          const { error: uploadError } = await supabase.storage
            .from("graphic-signatures")
            .upload(filePath, blob, { contentType: "image/png" });

          if (uploadError) {
            console.error("Upload error for offline sig:", sig.id, uploadError);
            failedCount++;
            continue;
          }

          const { data: urlData } = supabase.storage
            .from("graphic-signatures")
            .getPublicUrl(filePath);
          const signatureImageUrl = urlData?.publicUrl || "";

          // Create DB record
          const { data: sigRecord, error: dbError } = await supabase
            .from("ticket_report_signatures" as any)
            .insert({
              ticket_id: sig.ticketId,
              company_id: companyId,
              signature_type: "presa_visione",
              signer_name: sig.signerName,
              signer_role: sig.signerRole || "",
              signer_contact: meta.signerEmail || "",
              signature_method: "graphic",
              signature_image_url: signatureImageUrl,
              device_info: meta.deviceInfo || {},
              ip_address: meta.ipAddress || "",
              user_agent: meta.deviceInfo?.userAgent || navigator.userAgent,
              attestation_text:
                "Il sottoscritto, in qualità di personale presente presso la sede del Cliente, dichiara di aver preso visione del presente rapportino e attesta l'avvenuta esecuzione dell'intervento alle condizioni tecniche indicate.",
              attestation_accepted: meta.attestationAccepted ?? true,
              status: "verified",
              otp_verified_at: sig.createdAt,
              collected_offline: true,
              offline_timestamp: sig.createdAt,
              synced_at: new Date().toISOString(),
            } as any)
            .select("id")
            .single();

          if (dbError) {
            console.error("DB error for offline sig:", sig.id, dbError);
            failedCount++;
            continue;
          }

          // Log audit
          await supabase.from("signature_activity_log" as any).insert({
            signature_id: (sigRecord as any)?.id,
            action: "signature_offline_synced",
            method: "graphic",
            performed_by: (await supabase.auth.getUser()).data.user?.id,
            metadata: {
              signerName: sig.signerName,
              signerRole: sig.signerRole,
              ticketNumber: meta.ticketNumber,
              offlineTimestamp: sig.createdAt,
              syncedAt: new Date().toISOString(),
              deviceInfo: meta.deviceInfo,
            },
          } as any);

          // Check if ticket has extras and update status
          try {
            const { data: ticket } = await supabase.from("tickets").select("billable, contract_id, call_fee, travel_cost, total_cost").eq("id", sig.ticketId).single();
            const { data: materials } = await supabase.from("ticket_materials").select("is_extra").eq("ticket_id", sig.ticketId);
            if (ticket && hasExtras(ticket, (materials || []) as any)) {
              await supabase.from("tickets").update({ status: "in_attesa_approvazione_extra" } as any).eq("id", sig.ticketId);
            }
          } catch (e) {
            console.warn("Could not check extras for synced sig:", sig.id, e);
          }

          // Mark as synced then delete from IndexedDB
          await updateItem("signatures", { ...sig, synced: 1 });
          await deleteItem("signatures", sig.id);

          syncedCount++;
        } catch (err) {
          console.error("Failed to sync signature:", sig.id, err);
          failedCount++;
        }
      }

      if (syncedCount > 0) {
        toast.success(
          `${syncedCount} firma${syncedCount > 1 ? " firme" : ""} offline sincronizzat${syncedCount > 1 ? "e" : "a"} con successo`
        );
      }

      // Schedule retry for failed items
      if (failedCount > 0) {
        console.log(`${failedCount} signatures failed to sync, retrying in 30s`);
        retryTimeoutRef.current = setTimeout(() => syncPendingSignatures(), 30000);
      }
    } catch (err) {
      console.error("Offline signature sync error:", err);
      // Retry after error
      retryTimeoutRef.current = setTimeout(() => syncPendingSignatures(), 30000);
    } finally {
      isSyncing.current = false;
      await updatePendingCount();
    }
  }, [companyId, updatePendingCount]);

  // Update pending count on mount
  useEffect(() => {
    updatePendingCount();
  }, [updatePendingCount]);

  // Sync on mount if online
  useEffect(() => {
    if (navigator.onLine) {
      syncPendingSignatures();
    }
  }, [syncPendingSignatures]);

  // Sync when coming back online
  useEffect(() => {
    const handleOnline = () => {
      // Small delay to ensure connection is stable
      setTimeout(() => syncPendingSignatures(), 2000);
    };

    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [syncPendingSignatures]);

  // Periodic check every 60s when online (in case sync was missed)
  useEffect(() => {
    const interval = setInterval(() => {
      if (navigator.onLine && !isSyncing.current) {
        updatePendingCount();
        syncPendingSignatures();
      }
    }, 60000);
    return () => {
      clearInterval(interval);
      if (retryTimeoutRef.current) clearTimeout(retryTimeoutRef.current);
    };
  }, [syncPendingSignatures, updatePendingCount]);

  return { syncPendingSignatures, pendingCount };
}
