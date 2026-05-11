import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

// Types
export interface DPIType {
  id: string;
  company_id: string;
  name: string;
  category: string;
  brand: string | null;
  model: string | null;
  sku: string | null;
  image_url: string | null;
  default_condition: string | null;
  requires_expiry: boolean;
  requires_serial: boolean;
  validity_months: number | null;
  description: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface DPIAssignment {
  id: string;
  company_id: string;
  employee_id: string;
  dpi_type_id: string;
  delivery_date: string;
  expiry_date: string | null;
  size: string | null;
  quantity: number;
  status: string;
  delivered_by: string | null;
  serial_number: string | null;
  asset_tag: string | null;
  condition: string | null;
  return_date: string | null;
  return_notes: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  // Joined
  dpi_types?: DPIType;
  employees?: { id: string; first_name: string; last_name: string };
}

export interface DPIRequest {
  id: string;
  company_id: string;
  employee_id: string;
  dpi_type_id: string | null;
  request_type: string;
  description: string | null;
  reason: string | null;
  urgency: string | null;
  preferred_size: string | null;
  status: string;
  handled_by: string | null;
  handled_at: string | null;
  handler_notes: string | null;
  created_at: string;
  updated_at: string;
  // Joined
  dpi_types?: DPIType | null;
  employees?: { id: string; first_name: string; last_name: string };
}

export function useDPITypes(companyId: string | undefined) {
  return useQuery({
    queryKey: ["dpi_types", companyId],
    enabled: !!companyId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dpi_types")
        .select("*")
        .eq("company_id", companyId!)
        .order("category")
        .order("name");
      if (error) throw error;
      return data as DPIType[];
    },
  });
}

export function useDPIAssignments(companyId: string | undefined) {
  return useQuery({
    queryKey: ["dpi_assignments", companyId],
    enabled: !!companyId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dpi_assignments")
        .select("*, dpi_types(*), employees(id, first_name, last_name)")
        .eq("company_id", companyId!)
        .order("delivery_date", { ascending: false });
      if (error) throw error;
      return data as DPIAssignment[];
    },
  });
}

export function useMyDPIAssignments() {
  return useQuery({
    queryKey: ["my_dpi_assignments"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];
      const { data: emp } = await supabase
        .from("employees")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!emp) return [];
      const { data, error } = await supabase
        .from("dpi_assignments")
        .select("*, dpi_types(*)")
        .eq("employee_id", emp.id)
        .order("delivery_date", { ascending: false });
      if (error) throw error;
      return data as DPIAssignment[];
    },
  });
}

export function useDPIRequests(companyId: string | undefined) {
  return useQuery({
    queryKey: ["dpi_requests", companyId],
    enabled: !!companyId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dpi_requests")
        .select("*, dpi_types(*), employees(id, first_name, last_name)")
        .eq("company_id", companyId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as DPIRequest[];
    },
  });
}

export function useMyDPIRequests() {
  return useQuery({
    queryKey: ["my_dpi_requests"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];
      const { data: emp } = await supabase
        .from("employees")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!emp) return [];
      const { data, error } = await supabase
        .from("dpi_requests")
        .select("*, dpi_types(*)")
        .eq("employee_id", emp.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as DPIRequest[];
    },
  });
}

// Mutations
export function useCreateDPIType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (values: Partial<DPIType>) => {
      const { data, error } = await supabase.from("dpi_types").insert(values as any).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dpi_types"] });
      toast({ title: "Tipologia DPI creata" });
    },
    onError: (e: any) => toast({ title: "Errore", description: e.message, variant: "destructive" }),
  });
}

export function useUpdateDPIType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...values }: Partial<DPIType> & { id: string }) => {
      const { error } = await supabase.from("dpi_types").update(values as any).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dpi_types"] });
      toast({ title: "Tipologia aggiornata" });
    },
    onError: (e: any) => toast({ title: "Errore", description: e.message, variant: "destructive" }),
  });
}

export function useDeleteDPIType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("dpi_types").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dpi_types"] });
      toast({ title: "Tipologia eliminata" });
    },
    onError: (e: any) => toast({ title: "Errore", description: e.message, variant: "destructive" }),
  });
}

export function useCreateDPIAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (values: Partial<DPIAssignment>) => {
      const { data, error } = await supabase.from("dpi_assignments").insert(values as any).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dpi_assignments"] });
      toast({ title: "DPI assegnato" });
    },
    onError: (e: any) => toast({ title: "Errore", description: e.message, variant: "destructive" }),
  });
}

export function useUpdateDPIAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...values }: Partial<DPIAssignment> & { id: string }) => {
      const { error } = await supabase.from("dpi_assignments").update(values as any).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dpi_assignments"] });
      toast({ title: "Assegnazione aggiornata" });
    },
    onError: (e: any) => toast({ title: "Errore", description: e.message, variant: "destructive" }),
  });
}

export function useCreateDPIRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (values: Partial<DPIRequest>) => {
      const { data, error } = await supabase.from("dpi_requests").insert(values as any).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dpi_requests", "my_dpi_requests"] });
      toast({ title: "Richiesta DPI inviata" });
    },
    onError: (e: any) => toast({ title: "Errore", description: e.message, variant: "destructive" }),
  });
}

export function useHandleDPIRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status, handler_notes }: { id: string; status: string; handler_notes?: string }) => {
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase.from("dpi_requests").update({
        status,
        handler_notes,
        handled_by: user?.id,
        handled_at: new Date().toISOString(),
      } as any).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dpi_requests", "my_dpi_requests"] });
      toast({ title: "Richiesta gestita" });
    },
    onError: (e: any) => toast({ title: "Errore", description: e.message, variant: "destructive" }),
  });
}

// Helpers
export const DPI_CATEGORIES: Record<string, string> = {
  testa: "Testa",
  mani: "Mani",
  piedi: "Piedi",
  corpo: "Corpo",
  occhi: "Occhi",
  udito: "Udito",
  vie_respiratorie: "Vie Respiratorie",
  abbigliamento: "Abbigliamento Lavoro",
  informatica: "Informatica",
  telefonia: "Telefonia",
  veicoli: "Veicoli",
  attrezzatura: "Attrezzatura",
  altro: "Altro",
};

export function getDPIStatusInfo(assignment: DPIAssignment) {
  if (assignment.status === "sostituito") return { label: "Sostituito", color: "bg-muted text-muted-foreground" };
  if (assignment.status === "restituito") return { label: "Restituito", color: "bg-muted text-muted-foreground" };
  if (!assignment.expiry_date) return { label: "Valido", color: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400" };
  const now = new Date();
  const expiry = new Date(assignment.expiry_date);
  const daysLeft = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (daysLeft < 0) return { label: "Scaduto", color: "bg-destructive/10 text-destructive" };
  if (daysLeft <= 30) return { label: `Scade tra ${daysLeft}g`, color: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400" };
  return { label: "Valido", color: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400" };
}
