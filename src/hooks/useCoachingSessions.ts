import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useCompanyContext } from "@/contexts/CompanyContext";
import { useToast } from "@/hooks/use-toast";

export interface CoachingSession {
  id: string;
  company_id: string | null;
  session_number: number;
  week_start: string;
  week_end: string;
  successes: string | null;
  next_appointment: string | null;
  evaluation_approaching: "molto" | "abbastanza" | "lentamente" | "no" | null;
  evaluation_rating: "straordinario" | "ottimo" | "sufficiente" | "insufficiente" | null;
  notes: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface CoachingAction {
  id: string;
  session_id: string;
  area: "organizzazione" | "gestione_controllo" | "vendite_scalare";
  description: string;
  completed: boolean | null;
  completed_at: string | null;
  created_at: string | null;
}

export type CoachingSessionInput = Omit<CoachingSession, "id" | "created_at" | "updated_at">;
export type CoachingActionInput = Omit<CoachingAction, "id" | "created_at">;

export const COACHING_AREAS = [
  { value: "organizzazione", label: "Organizzazione", color: "bg-blue-500" },
  { value: "gestione_controllo", label: "Gestione e Controllo", color: "bg-emerald-500" },
  { value: "vendite_scalare", label: "Vendite e Scalare", color: "bg-purple-500" },
] as const;

export const EVALUATION_APPROACHING = [
  { value: "molto", label: "Molto", color: "text-emerald-600" },
  { value: "abbastanza", label: "Abbastanza", color: "text-blue-600" },
  { value: "lentamente", label: "Lentamente", color: "text-amber-600" },
  { value: "no", label: "No", color: "text-red-600" },
] as const;

export const EVALUATION_RATING = [
  { value: "straordinario", label: "Straordinario", color: "text-emerald-600" },
  { value: "ottimo", label: "Ottimo", color: "text-blue-600" },
  { value: "sufficiente", label: "Sufficiente", color: "text-amber-600" },
  { value: "insufficiente", label: "Insufficiente", color: "text-red-600" },
] as const;

export function useCoachingSessions() {
  const { currentCompany } = useCompanyContext();

  return useQuery({
    queryKey: ["coaching-sessions", currentCompany?.id],
    queryFn: async () => {
      if (!currentCompany?.id) return [];

      const { data, error } = await supabase
        .from("coaching_sessions")
        .select("*")
        .eq("company_id", currentCompany.id)
        .order("session_number", { ascending: false });

      if (error) throw error;
      return data as CoachingSession[];
    },
    enabled: !!currentCompany?.id,
  });
}

export function useCoachingSession(sessionId: string | undefined) {
  return useQuery({
    queryKey: ["coaching-session", sessionId],
    queryFn: async () => {
      if (!sessionId) return null;

      const { data, error } = await supabase
        .from("coaching_sessions")
        .select("*")
        .eq("id", sessionId)
        .single();

      if (error) throw error;
      return data as CoachingSession;
    },
    enabled: !!sessionId,
  });
}

export function useCreateCoachingSession() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { currentCompany } = useCompanyContext();

  return useMutation({
    mutationFn: async (session: Omit<CoachingSessionInput, "company_id">) => {
      if (!currentCompany?.id) throw new Error("Nessuna azienda selezionata");

      const { data, error } = await supabase
        .from("coaching_sessions")
        .insert({ ...session, company_id: currentCompany.id })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["coaching-sessions"] });
      toast({ title: "Sessione creata" });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

export function useUpdateCoachingSession() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<CoachingSession> & { id: string }) => {
      const { error } = await supabase
        .from("coaching_sessions")
        .update(data)
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["coaching-sessions"] });
      toast({ title: "Sessione aggiornata" });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

export function useDeleteCoachingSession() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("coaching_sessions")
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["coaching-sessions"] });
      toast({ title: "Sessione eliminata" });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

// Coaching Actions
export function useCoachingActions(sessionId: string | undefined) {
  return useQuery({
    queryKey: ["coaching-actions", sessionId],
    queryFn: async () => {
      if (!sessionId) return [];

      const { data, error } = await supabase
        .from("coaching_actions")
        .select("*")
        .eq("session_id", sessionId)
        .order("area")
        .order("created_at");

      if (error) throw error;
      return data as CoachingAction[];
    },
    enabled: !!sessionId,
  });
}

export function useCreateCoachingAction() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (action: CoachingActionInput) => {
      const { data, error } = await supabase
        .from("coaching_actions")
        .insert(action)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["coaching-actions", variables.session_id] });
      toast({ title: "Azione aggiunta" });
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

export function useToggleCoachingAction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, completed, session_id }: { id: string; completed: boolean; session_id: string }) => {
      const { error } = await supabase
        .from("coaching_actions")
        .update({
          completed,
          completed_at: completed ? new Date().toISOString() : null,
        })
        .eq("id", id);

      if (error) throw error;
      return session_id;
    },
    onSuccess: (sessionId) => {
      queryClient.invalidateQueries({ queryKey: ["coaching-actions", sessionId] });
    },
  });
}

export function useDeleteCoachingAction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, session_id }: { id: string; session_id: string }) => {
      const { error } = await supabase
        .from("coaching_actions")
        .delete()
        .eq("id", id);

      if (error) throw error;
      return session_id;
    },
    onSuccess: (sessionId) => {
      queryClient.invalidateQueries({ queryKey: ["coaching-actions", sessionId] });
    },
  });
}
