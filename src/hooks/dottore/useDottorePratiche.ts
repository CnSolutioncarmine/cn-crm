import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type PraticaStatus =
  | "in_attesa_documenti"
  | "documenti_ricevuti"
  | "invio_finanziaria"
  | "in_valutazione_finanziaria"
  | "approvata_finanziaria"
  | "rifiutata_finanziaria"
  | "ordine_macchina"
  | "macchina_in_arrivo"
  | "macchina_disponibile"
  | "installazione_pianificata"
  | "installata"
  | "collaudo"
  | "attiva"
  | "sospesa"
  | "chiusa";

export const PRATICA_STATUS_LABELS: Record<PraticaStatus, string> = {
  in_attesa_documenti: "In attesa documenti",
  documenti_ricevuti: "Documenti ricevuti",
  invio_finanziaria: "Invio finanziaria",
  in_valutazione_finanziaria: "In valutazione finanziaria",
  approvata_finanziaria: "Approvata finanziaria",
  rifiutata_finanziaria: "Rifiutata finanziaria",
  ordine_macchina: "Ordine macchina",
  macchina_in_arrivo: "Macchina in arrivo",
  macchina_disponibile: "Macchina disponibile",
  installazione_pianificata: "Installazione pianificata",
  installata: "Installata",
  collaudo: "Collaudo",
  attiva: "Attiva",
  sospesa: "Sospesa",
  chiusa: "Chiusa",
};

export interface DottorePratica {
  id: string;
  numero: string;
  preventivo_id: string;
  vendor_id: string;
  prospect_id: string | null;
  status: PraticaStatus;
  status_history: Array<{ status: PraticaStatus; at: string; by?: string; note?: string }>;
  expected_delivery_date: string | null;
  expected_install_date: string | null;
  actual_install_date: string | null;
  backoffice_notes: string | null;
  internal_notes: string | null;
  vendor_notes: string | null;
  customer_signed_at: string | null;
  customer_signature_name: string | null;
  customer_signature_url: string | null;
  assigned_backoffice_id: string | null;
  created_at: string;
  updated_at: string;
}

export function useDottorePratiche(filterStatus?: PraticaStatus | "all") {
  return useQuery({
    queryKey: ["dottore", "pratiche", filterStatus ?? "all"],
    queryFn: async (): Promise<DottorePratica[]> => {
      let q = supabase
        .from("dottore_pratiche" as any)
        .select("*")
        .order("created_at", { ascending: false });
      if (filterStatus && filterStatus !== "all") q = q.eq("status", filterStatus);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as DottorePratica[];
    },
  });
}

export function useCreatePraticaFromPreventivo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (preventivoId: string) => {
      // Recupera preventivo
      const { data: prev, error: prevErr } = await supabase
        .from("dottore_preventivi" as any)
        .select("id, vendor_id, prospect_id, status")
        .eq("id", preventivoId)
        .single();
      if (prevErr) throw prevErr;
      const p = prev as any;
      if (!["accettato", "in_pratica"].includes(p.status)) {
        throw new Error("Il preventivo deve essere in stato 'accettato' per aprire la pratica");
      }

      const { data, error } = await supabase
        .from("dottore_pratiche" as any)
        .insert({
          preventivo_id: p.id,
          vendor_id: p.vendor_id,
          prospect_id: p.prospect_id,
        } as any)
        .select()
        .single();
      if (error) throw error;

      // Aggiorna preventivo a in_pratica
      await supabase
        .from("dottore_preventivi" as any)
        .update({ status: "in_pratica" } as any)
        .eq("id", p.id);

      return data as unknown as DottorePratica;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dottore", "pratiche"] });
      qc.invalidateQueries({ queryKey: ["dottore", "preventivi"] });
    },
  });
}

export function useUpdatePratica() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: Partial<
        Pick<
          DottorePratica,
          | "status"
          | "expected_delivery_date"
          | "expected_install_date"
          | "actual_install_date"
          | "backoffice_notes"
          | "internal_notes"
          | "vendor_notes"
          | "customer_signed_at"
          | "customer_signature_name"
        >
      >;
    }) => {
      const { data, error } = await supabase
        .from("dottore_pratiche" as any)
        .update(patch as any)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data as unknown as DottorePratica;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["dottore", "pratiche"] }),
  });
}

export interface PraticaAttachment {
  id: string;
  preventivo_id: string | null;
  pratica_id: string | null;
  vendor_id: string;
  doc_type: string;
  file_name: string;
  file_path: string;
  mime_type: string | null;
  size_bytes: number | null;
  uploaded_at: string;
  notes: string | null;
}

export function useDottoreAttachments(praticaId: string | undefined) {
  return useQuery({
    queryKey: ["dottore", "attachments", praticaId],
    enabled: !!praticaId,
    queryFn: async (): Promise<PraticaAttachment[]> => {
      const { data, error } = await supabase
        .from("dottore_preventivo_attachments" as any)
        .select("*")
        .eq("pratica_id", praticaId!)
        .order("uploaded_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as PraticaAttachment[];
    },
  });
}

export function useUploadPraticaAttachment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      praticaId,
      file,
      docType,
      notes,
    }: {
      praticaId: string;
      file: File;
      docType: string;
      notes?: string;
    }) => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Utente non autenticato");

      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const filePath = `${userData.user.id}/${praticaId}/${Date.now()}_${safeName}`;

      const { error: upErr } = await supabase.storage
        .from("dottore-attachments")
        .upload(filePath, file, { contentType: file.type, upsert: false });
      if (upErr) throw upErr;

      const { data, error } = await supabase
        .from("dottore_preventivo_attachments" as any)
        .insert({
          pratica_id: praticaId,
          vendor_id: userData.user.id,
          doc_type: docType,
          file_name: file.name,
          file_path: filePath,
          mime_type: file.type,
          size_bytes: file.size,
          notes: notes ?? null,
        } as any)
        .select()
        .single();
      if (error) throw error;
      return data as unknown as PraticaAttachment;
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["dottore", "attachments", vars.praticaId] });
    },
  });
}

export async function getAttachmentSignedUrl(filePath: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from("dottore-attachments")
    .createSignedUrl(filePath, 3600);
  if (error) throw error;
  return data.signedUrl;
}
// ─────────────────────────────────────────────────────────────
// Thread messaggi pratica (Vendor <-> Backoffice)
// ─────────────────────────────────────────────────────────────

export interface DottorePraticaMessage {
  id: string;
  pratica_id: string;
  author_id: string;
  author_role: "vendor" | "backoffice";
  author_name: string | null;
  body: string;
  created_at: string;
}

export function useDottorePraticheMessages(praticaId: string | undefined) {
  return useQuery({
    queryKey: ["dottore", "pratiche", "messages", praticaId],
    enabled: !!praticaId,
    queryFn: async (): Promise<DottorePraticaMessage[]> => {
      const { data, error } = await supabase
        .from("dottore_pratiche_messages" as any)
        .select("*")
        .eq("pratica_id", praticaId!)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as DottorePraticaMessage[];
    },
  });
}

export function useSendDottorePraticheMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      praticaId,
      body,
      role,
    }: {
      praticaId: string;
      body: string;
      role: "vendor" | "backoffice";
    }) => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Utente non autenticato");

      // Best-effort: nome leggibile dal profilo
      let authorName: string | null =
        (userData.user.user_metadata?.full_name as string) ??
        (userData.user.email as string) ??
        null;
      try {
        const { data: prof } = await supabase
          .from("profiles" as any)
          .select("first_name, last_name, full_name")
          .eq("id", userData.user.id)
          .maybeSingle();
        if (prof) {
          const p = prof as any;
          const composed =
            p.full_name ??
            [p.first_name, p.last_name].filter(Boolean).join(" ").trim();
          if (composed) authorName = composed;
        }
      } catch {
        /* ignore */
      }

      const { data, error } = await supabase
        .from("dottore_pratiche_messages" as any)
        .insert({
          pratica_id: praticaId,
          author_id: userData.user.id,
          author_role: role,
          author_name: authorName,
          body: body.trim(),
        } as any)
        .select()
        .single();
      if (error) throw error;
      return data as unknown as DottorePraticaMessage;
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({
        queryKey: ["dottore", "pratiche", "messages", vars.praticaId],
      });
    },
  });
}
