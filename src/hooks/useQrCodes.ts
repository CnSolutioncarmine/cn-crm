import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { toast } from "sonner";

export type QrType = "link" | "text" | "file" | "vcard" | "wifi" | "email" | "phone" | "sms" | "geo";

export interface QrStyle {
  fg?: string;
  bg?: string;
  ec_level?: "L" | "M" | "Q" | "H";
  logo_url?: string;
  margin?: number;
  size?: number;
}

export interface QrCode {
  id: string;
  company_id: string;
  created_by: string | null;
  name: string;
  description: string | null;
  type: QrType;
  is_dynamic: boolean;
  slug: string | null;
  payload: Record<string, any>;
  style: QrStyle;
  is_active: boolean;
  expires_at: string | null;
  scan_count: number;
  created_at: string;
  updated_at: string;
}

export interface QrCodeInput {
  name: string;
  description?: string | null;
  type: QrType;
  is_dynamic: boolean;
  payload: Record<string, any>;
  style?: QrStyle;
  is_active?: boolean;
  expires_at?: string | null;
}

export function useQrCodes() {
  const { currentCompany } = useCompanyContext();
  const companyId = currentCompany?.id;

  return useQuery({
    queryKey: ["qr_codes", companyId],
    enabled: !!companyId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("qr_codes" as any)
        .select("*")
        .eq("company_id", companyId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data || []) as unknown as QrCode[];
    },
  });
}

export function useQrCodeScans(qrCodeId: string | null) {
  return useQuery({
    queryKey: ["qr_code_scans", qrCodeId],
    enabled: !!qrCodeId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("qr_code_scans" as any)
        .select("*")
        .eq("qr_code_id", qrCodeId!)
        .order("scanned_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return (data || []) as any[];
    },
  });
}

export function useCreateQrCode() {
  const qc = useQueryClient();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (input: QrCodeInput) => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user || !currentCompany) throw new Error("Not authenticated");

      const { data, error } = await supabase
        .from("qr_codes" as any)
        .insert({
          company_id: currentCompany.id,
          created_by: userData.user.id,
          name: input.name,
          description: input.description ?? null,
          type: input.type,
          is_dynamic: input.is_dynamic,
          payload: input.payload,
          style: input.style ?? {},
          is_active: input.is_active ?? true,
          expires_at: input.expires_at ?? null,
        } as any)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["qr_codes"] });
      toast.success("QR Code creato");
    },
    onError: (e: any) => toast.error(e.message || "Errore creazione QR"),
  });
}

export function useUpdateQrCode() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...patch }: Partial<QrCode> & { id: string }) => {
      const { data, error } = await supabase
        .from("qr_codes" as any)
        .update(patch as any)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["qr_codes"] });
      toast.success("QR Code aggiornato");
    },
    onError: (e: any) => toast.error(e.message || "Errore aggiornamento"),
  });
}

export function useDeleteQrCode() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("qr_codes" as any).delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["qr_codes"] });
      toast.success("QR Code eliminato");
    },
    onError: (e: any) => toast.error(e.message || "Errore eliminazione"),
  });
}

export async function uploadQrCodeFile(
  file: File,
  companyId: string,
  folder: "files" | "logos" = "files"
): Promise<string> {
  const ext = file.name.split(".").pop() || "bin";
  const path = `${companyId}/${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("qr-code-files").upload(path, file, {
    cacheControl: "3600",
    upsert: false,
  });
  if (error) throw error;
  const { data } = supabase.storage.from("qr-code-files").getPublicUrl(path);
  return data.publicUrl;
}

/** Ensures a URL string has an http(s):// scheme. */
export function normalizeUrl(value: string | undefined | null): string {
  if (!value) return "";
  const v = String(value).trim();
  if (!v) return "";
  if (/^https?:\/\//i.test(v)) return v;
  if (/^[a-z][a-z0-9+\-.]*:/i.test(v)) return v; // mailto:, tel:, ftp:, etc.
  return `https://${v}`;
}

/** Builds the encoded string that the QR will contain (for static; for dynamic returns the redirect URL). */
export function buildQrPayloadString(qr: Pick<QrCode, "type" | "payload" | "is_dynamic" | "slug">): string {
  if (qr.is_dynamic && qr.slug) {
    return `https://crm.cnsolution.it/q/${qr.slug}`;
  }
  const p = qr.payload || {};
  switch (qr.type) {
    case "link":
      return normalizeUrl(p.url);
    case "text":
      return p.text || "";
    case "file":
      return normalizeUrl(p.url);
    case "email":
      return `mailto:${p.email || ""}${p.subject ? `?subject=${encodeURIComponent(p.subject)}` : ""}${p.body ? `${p.subject ? "&" : "?"}body=${encodeURIComponent(p.body)}` : ""}`;
    case "phone":
      return `tel:${p.phone || ""}`;
    case "sms":
      return `SMSTO:${p.phone || ""}:${p.message || ""}`;
    case "geo":
      return `geo:${p.lat || 0},${p.lng || 0}`;
    case "wifi": {
      const enc = p.encryption || "WPA";
      return `WIFI:T:${enc};S:${p.ssid || ""};P:${p.password || ""};${p.hidden ? "H:true;" : ""};`;
    }
    case "vcard": {
      const lines = [
        "BEGIN:VCARD",
        "VERSION:3.0",
        `FN:${[p.firstName, p.lastName].filter(Boolean).join(" ")}`,
        p.organization ? `ORG:${p.organization}` : "",
        p.title ? `TITLE:${p.title}` : "",
        p.phone ? `TEL;TYPE=CELL:${p.phone}` : "",
        p.email ? `EMAIL:${p.email}` : "",
        p.url ? `URL:${p.url}` : "",
        p.address ? `ADR:;;${p.address};;;;` : "",
        "END:VCARD",
      ].filter(Boolean);
      return lines.join("\n");
    }
    default:
      return "";
  }
}