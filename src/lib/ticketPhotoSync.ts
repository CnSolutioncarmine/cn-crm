import { supabase } from "@/integrations/supabase/client";

/**
 * Idempotent insert into ticket_photos so that a photo uploaded against a ticket
 * automatically shows up in the related MIF (machine) gallery.
 * The DB trigger `trg_ticket_photos_autofill` populates machine_id and company_id
 * from `tickets.machine_id` / `tickets.company_id`.
 */
export async function syncTicketPhotoToMachine(opts: {
  ticketId: string;
  photoUrl: string;
  photoType?: string;
  description?: string;
}): Promise<void> {
  if (!opts.ticketId || !opts.photoUrl) return;
  try {
    const { error } = await supabase
      .from("ticket_photos")
      .insert({
        ticket_id: opts.ticketId,
        photo_url: opts.photoUrl,
        photo_type: opts.photoType || "intervention",
        description: opts.description,
        taken_at: new Date().toISOString(),
      } as any);
    // 23505 = unique violation (already synced) — safe to ignore
    if (error && (error as any).code !== "23505") {
      console.warn("[ticketPhotoSync] insert failed:", error.message);
    }
  } catch (e) {
    console.warn("[ticketPhotoSync] exception:", e);
  }
}

export async function syncManyTicketPhotos(
  ticketId: string,
  photoUrls: string[],
  photoType?: string
): Promise<void> {
  await Promise.all(
    photoUrls.map((url) => syncTicketPhotoToMachine({ ticketId, photoUrl: url, photoType }))
  );
}
