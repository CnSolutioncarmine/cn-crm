import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useCurrentEmployee } from "./useCurrentEmployee";
import { generateAndSaveInterventionReport } from "./useInterventionReport";
import { calculateActualDistance, calculateEstimatedDistance } from "./useActualDistance";

// Offline cache keys
const CACHED_ACTIVE_SESSION_KEY = 'tecnico_cached_active_session';
const CACHED_SESSIONS_KEY = 'tecnico_cached_sessions';

// Cache helpers for offline support
const getCachedActiveSession = (): InterventionSession | null => {
  try {
    const stored = localStorage.getItem(CACHED_ACTIVE_SESSION_KEY);
    if (stored) {
      const { data, timestamp } = JSON.parse(stored);
      // Cache valid for 24 hours
      if (Date.now() - timestamp < 24 * 60 * 60 * 1000) {
        return data;
      }
    }
  } catch (e) {
    console.error('Error parsing cached active session:', e);
  }
  return null;
};

const cacheActiveSession = (session: InterventionSession | null) => {
  try {
    if (session) {
      localStorage.setItem(CACHED_ACTIVE_SESSION_KEY, JSON.stringify({
        data: session,
        timestamp: Date.now(),
      }));
    } else {
      localStorage.removeItem(CACHED_ACTIVE_SESSION_KEY);
    }
  } catch (e) {
    console.error('Error caching active session:', e);
  }
};

const getCachedSessions = (): InterventionSession[] | null => {
  try {
    const stored = localStorage.getItem(CACHED_SESSIONS_KEY);
    if (stored) {
      const { data, timestamp } = JSON.parse(stored);
      if (Date.now() - timestamp < 24 * 60 * 60 * 1000) {
        return data;
      }
    }
  } catch (e) {
    console.error('Error parsing cached sessions:', e);
  }
  return null;
};

const cacheSessions = (sessions: InterventionSession[]) => {
  try {
    localStorage.setItem(CACHED_SESSIONS_KEY, JSON.stringify({
      data: sessions,
      timestamp: Date.now(),
    }));
  } catch (e) {
    console.error('Error caching sessions:', e);
  }
};

export interface InterventionSession {
  id: string;
  ticket_id: string;
  employee_id: string;
  company_id: string | null;
  started_at: string;
  start_latitude: number | null;
  start_longitude: number | null;
  start_address: string | null;
  ended_at: string | null;
  end_latitude: number | null;
  end_longitude: number | null;
  end_address: string | null;
  customer_signature: string | null;
  customer_signer_name: string | null;
  notes: string | null;
  photos: string[];
  materials_used: any[];
  status: 'in_progress' | 'completed' | 'cancelled';
  created_at: string;
  updated_at: string;
  // Distance tracking fields
  actual_distance_km: number | null;
  estimated_distance_km: number | null;
  distance_variance_km: number | null;
  travel_duration_minutes: number | null;
  ticket?: {
    id: string;
    subject: string;
    client?: {
      company_name: string;
    };
  };
}

export interface StartInterventionData {
  ticket_id: string;
  latitude?: number;
  longitude?: number;
  address?: string;
  /**
   * Optional override for the started_at timestamp (ISO string).
   * Used when the technician forgot to start the intervention on arrival
   * and we want to back-date the start to the geofence arrival time.
   */
  started_at_override?: string;
  /**
   * Optional timestamp (ISO string) of first entry into the client geofence (100m).
   * Stored on the session for analytics ("forgotten minutes").
   */
  geofence_arrival_at?: string;
}

export interface EndInterventionData {
  session_id: string;
  latitude?: number;
  longitude?: number;
  address?: string;
  notes?: string;
  customer_signature?: string;
  customer_signer_name?: string;
  // Payment info
  isBillable?: boolean;
  isForfait?: boolean;
  forfaitAmount?: number;
  paymentMethod?: string;
  contractId?: string | null;
  vehicleId?: string;
}

export interface RegisterPaperInterventionData {
  ticket_id: string;
  started_at: string;        // ISO
  ended_at: string;          // ISO
  distance_km: number;
  intervention_type: 'on_site' | 'laboratory' | 'remote';
  notes: string;
  signer_name: string;
  paper_photos: string[];    // storage URLs of signed paper report
  is_billable: boolean;
  is_forfait?: boolean;
  forfait_amount?: number | null;
  payment_method?: string | null;
  contract_id?: string | null;
  vehicle_id?: string | null;
}

export function useInterventionSessions(employeeId?: string) {
  return useQuery({
    queryKey: ["intervention_sessions", employeeId],
    queryFn: async () => {
      let query = supabase
        .from("intervention_sessions")
        .select(`
          *,
          ticket:tickets(id, subject, client:clients(company_name))
        `)
        .order("started_at", { ascending: false });

      if (employeeId) {
        query = query.eq("employee_id", employeeId);
      }

      const { data, error } = await query;
      
      if (error) {
        if (!navigator.onLine) {
          const cached = getCachedSessions();
          if (cached) return cached;
        }
        throw error;
      }
      
      const sessions = data as unknown as InterventionSession[];
      cacheSessions(sessions);
      return sessions;
    },
    enabled: !!employeeId,
    placeholderData: () => {
      if (!navigator.onLine) {
        return getCachedSessions() || undefined;
      }
      return undefined;
    },
  });
}

export function useActiveSession(employeeId?: string) {
  return useQuery({
    queryKey: ["intervention_sessions", "active", employeeId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("intervention_sessions")
        .select(`
          *,
          ticket:tickets(id, subject, client:clients(company_name))
        `)
        .eq("employee_id", employeeId!)
        .eq("status", "in_progress")
        .order("started_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) {
        if (!navigator.onLine) {
          const cached = getCachedActiveSession();
          if (cached) return cached;
        }
        throw error;
      }
      
      const session = data as unknown as InterventionSession | null;
      cacheActiveSession(session);
      return session;
    },
    enabled: !!employeeId,
    placeholderData: () => {
      if (!navigator.onLine) {
        return getCachedActiveSession() || undefined;
      }
      return undefined;
    },
  });
}

export function useInterventionSession(sessionId?: string) {
  return useQuery({
    queryKey: ["intervention_sessions", sessionId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("intervention_sessions")
        .select(`
          *,
          ticket:tickets(id, subject, description, priority, ticket_type, client:clients(company_name, installation_address))
        `)
        .eq("id", sessionId!)
        .single();

      if (error) throw error;
      return data as unknown as InterventionSession;
    },
    enabled: !!sessionId,
  });
}

// Pending actions key for offline
const PENDING_ACTIONS_KEY = 'tecnico_pending_actions';

// Helper to add pending action for offline
const addOfflinePendingAction = (action: { type: string; data: Record<string, unknown> }) => {
  try {
    const stored = localStorage.getItem(PENDING_ACTIONS_KEY);
    const actions = stored ? JSON.parse(stored) : [];
    actions.push({
      ...action,
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      retryCount: 0,
    });
    localStorage.setItem(PENDING_ACTIONS_KEY, JSON.stringify(actions));
  } catch (e) {
    console.error('Error adding pending action:', e);
  }
};

export function useStartIntervention() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: employee } = useCurrentEmployee();

  return useMutation({
    mutationFn: async (data: StartInterventionData) => {
      if (!employee) throw new Error("Dipendente non trovato");

      // If offline, store as pending action and create local session
      if (!navigator.onLine) {
        const localSession: InterventionSession = {
          id: `local_${crypto.randomUUID()}`,
          ticket_id: data.ticket_id,
          employee_id: employee.id,
          company_id: employee.company_id,
          started_at: data.started_at_override || new Date().toISOString(),
          start_latitude: data.latitude || null,
          start_longitude: data.longitude || null,
          start_address: data.address || null,
          ended_at: null,
          end_latitude: null,
          end_longitude: null,
          end_address: null,
          customer_signature: null,
          customer_signer_name: null,
          notes: null,
          photos: [],
          materials_used: [],
          status: 'in_progress',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          actual_distance_km: null,
          estimated_distance_km: null,
          distance_variance_km: null,
          travel_duration_minutes: null,
        };

        // Cache this as active session
        cacheActiveSession(localSession);

        // Add to pending actions
        addOfflinePendingAction({
          type: 'start_intervention',
          data: {
            ticket_id: data.ticket_id,
            employee_id: employee.id,
            company_id: employee.company_id,
            started_at: localSession.started_at,
            start_latitude: data.latitude,
            start_longitude: data.longitude,
            start_address: data.address,
            geofence_arrival_at: data.geofence_arrival_at || null,
          },
        });

        return localSession;
      }

      // Online: proceed with normal flow
      let estimatedDistanceKm: number | null = null;
      let travelDurationMinutes: number | null = null;
      
      if (data.latitude && data.longitude && employee.company_id) {
        try {
          const estimatedRoute = await calculateEstimatedDistance(
            employee.company_id,
            data.latitude,
            data.longitude
          );
          if (estimatedRoute) {
            estimatedDistanceKm = Math.round(estimatedRoute.distanceKm * 100) / 100;
            travelDurationMinutes = Math.round(estimatedRoute.durationMinutes);
          }
        } catch (error) {
          console.error("Error calculating estimated distance:", error);
        }
      }

      const { data: result, error } = await supabase
        .from("intervention_sessions")
        .insert([{
          ticket_id: data.ticket_id,
          employee_id: employee.id,
          company_id: employee.company_id,
          start_latitude: data.latitude,
          start_longitude: data.longitude,
          start_address: data.address,
          status: 'in_progress',
          estimated_distance_km: estimatedDistanceKm,
          travel_duration_minutes: travelDurationMinutes,
          ...(data.started_at_override ? { started_at: data.started_at_override } : {}),
          ...(data.geofence_arrival_at ? { geofence_arrival_at: data.geofence_arrival_at } : {}),
        }])
        .select()
        .single();

      if (error) throw error;

      // Update ticket status to in_lavorazione
      await supabase
        .from("tickets")
        .update({ status: 'in_lavorazione' })
        .eq("id", data.ticket_id);

      // Cache the new active session
      cacheActiveSession(result as unknown as InterventionSession);

      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["intervention_sessions"] });
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      
      if (!navigator.onLine) {
        toast({
          title: "Intervento iniziato (offline)",
          description: "Sarà sincronizzato quando torni online",
        });
      } else {
        toast({
          title: "Intervento iniziato",
          description: "La sessione di intervento è stata avviata",
        });
      }
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile avviare l'intervento: " + error.message,
        variant: "destructive",
      });
    },
  });
}

export function useEndIntervention() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: EndInterventionData) => {
      // If offline, store as pending action
      if (!navigator.onLine) {
        // Add to pending actions
        addOfflinePendingAction({
          type: 'end_intervention',
          data: {
            id: data.session_id,
            ended_at: new Date().toISOString(),
            end_latitude: data.latitude,
            end_longitude: data.longitude,
            end_address: data.address,
            notes: data.notes,
            customer_signature: data.customer_signature,
            customer_signer_name: data.customer_signer_name,
            isBillable: data.isBillable,
            isForfait: data.isForfait,
            forfaitAmount: data.forfaitAmount,
            paymentMethod: data.paymentMethod,
          },
        });

        // Clear cached active session
        cacheActiveSession(null);

        return { success: true, offline: true };
      }

      // Online: proceed with normal flow
      const { data: session, error: sessionError } = await supabase
        .from("intervention_sessions")
        .select("ticket_id, start_latitude, start_longitude, estimated_distance_km")
        .eq("id", data.session_id)
        .single();

      if (sessionError) throw sessionError;

      // Calculate actual distance between start and end GPS positions
      let actualDistanceKm: number | null = null;
      let distanceVarianceKm: number | null = null;
      
      if (
        session?.start_latitude && 
        session?.start_longitude && 
        data.latitude && 
        data.longitude
      ) {
        try {
          const actualRoute = await calculateActualDistance(
            session.start_latitude,
            session.start_longitude,
            data.latitude,
            data.longitude
          );
          actualDistanceKm = Math.round(actualRoute.distanceKm * 100) / 100;
          
          // Calculate variance if we have estimated distance
          if (session.estimated_distance_km) {
            distanceVarianceKm = Math.round((actualDistanceKm - session.estimated_distance_km) * 100) / 100;
          }
        } catch (error) {
          console.error("Error calculating actual distance:", error);
        }
      }

      // Update the intervention session
      const { data: result, error } = await supabase
        .from("intervention_sessions")
        .update({
          ended_at: new Date().toISOString(),
          end_latitude: data.latitude,
          end_longitude: data.longitude,
          end_address: data.address,
          notes: data.notes,
          customer_signature: data.customer_signature,
          customer_signer_name: data.customer_signer_name,
          status: 'completed',
          actual_distance_km: actualDistanceKm,
          distance_variance_km: distanceVarianceKm,
        })
        .eq("id", data.session_id)
        .select()
        .single();

      if (error) throw error;

      // Track LOG closure outcome across the whole mutation so callers
      // (TecnicoCloseWizard / TecnicoCloseSuccessDialog) can surface
      // problems even when the session itself was saved correctly.
      let closureLogStatus: "ok" | "queued" | "error" | "skipped" = "skipped";
      let closureLogError: string | null = null;

      // Update ticket payment/billing fields (NOT status — RPC will handle closure)
      if (session?.ticket_id) {
        const ticketUpdate: Record<string, unknown> = { 
            billable: data.isBillable || false,
            is_forfait: data.isForfait || false,
            forfait_amount: data.forfaitAmount,
            payment_method: data.paymentMethod,
          };
        // Update contract_id if explicitly provided (including null to remove)
        if (data.contractId !== undefined) {
          ticketUpdate.contract_id = data.contractId;
        }
        // Update vehicle_id if provided
        if (data.vehicleId) {
          ticketUpdate.vehicle_id = data.vehicleId;
        }
        await supabase
          .from("tickets")
          .update(ticketUpdate as never)
          .eq("id", session.ticket_id);

        // Use close_log_with_otp RPC for atomic LOG closure.
        closureLogStatus = "ok";
        try {
          const closureSessionId = crypto.randomUUID();
          const { data: ticketData } = await supabase
            .from("tickets")
            .select("intervention_type, labor_hours, ticket_type, priority")
            .eq("id", session.ticket_id)
            .single();

          const intLabel = ticketData?.intervention_type === 'on_site' ? 'On-site' : ticketData?.intervention_type === 'remote' ? 'Da remoto' : ticketData?.intervention_type === 'laboratory' ? 'Laboratorio' : (ticketData?.intervention_type || '');
          const closedDate = new Date().toLocaleDateString('it-IT');
          const closureNotes = [
            data.notes || 'Intervento completato dal tecnico',
            intLabel ? `Tipo: ${intLabel}` : '',
            ticketData?.labor_hours ? `Durata intervento: ${ticketData.labor_hours}h` : '',
            `Data: ${closedDate}`,
          ].filter(Boolean).join('\n');

          const { error: rpcErr } = await supabase.rpc("close_log_with_otp", {
            p_log_id: session.ticket_id,
            p_closure_method: "otp",
            p_closure_reason_code: null,
            p_closure_notes: closureNotes,
            p_closure_session_id: closureSessionId,
          } as any);
          if (rpcErr) throw rpcErr;

          // Post-RPC verification: re-read status. If the ticket is still
          // open the RPC silently no-op'd (RLS, race, idempotency
          // mismatch) → enqueue for replay.
          const { data: verify } = await supabase
            .from("tickets")
            .select("status")
            .eq("id", session.ticket_id)
            .single();
          if (verify && !["chiuso", "risolto"].includes(verify.status as string)) {
            throw new Error(`Stato ticket dopo chiusura inatteso: ${verify.status}`);
          }
        } catch (actErr) {
          closureLogStatus = "error";
          closureLogError = actErr instanceof Error ? actErr.message : String(actErr);
          console.error("Error closing LOG via RPC:", actErr);
          // Always enqueue, even if device is online: the replay loop will
          // retry until the ticket is actually closed on the server.
          try {
            const { enqueueClosureIntent } = await import("@/lib/offlineDb");
            await enqueueClosureIntent({
              ticketId: session.ticket_id,
              sessionId: data.session_id,
              closureNotes: [
                data.notes || 'Intervento completato dal tecnico',
                `Data: ${new Date().toLocaleDateString('it-IT')}`,
              ].join('\n'),
              closureMethod: "otp",
              closureSessionId: crypto.randomUUID(),
            });
            closureLogStatus = "queued";
          } catch (queueErr) {
            console.warn("Failed to enqueue closure intent", queueErr);
          }
          import("@/lib/tecnicoErrorLogger").then(({ logTecnicoError }) =>
            logTecnicoError({
              phase: "close_intervention",
              error: actErr,
              ticketId: session.ticket_id,
              context: { rpc: "close_log_with_otp", session_id: data.session_id },
            }),
          );
        }

        // Generate intervention report PDF (with one automatic retry to
        // reduce silent failures when network is flaky on closure)
        let reportError: unknown = null;
        for (let attempt = 1; attempt <= 2; attempt++) {
          try {
            await generateAndSaveInterventionReport(data.session_id, session.ticket_id);
            reportError = null;
            break;
          } catch (err) {
            reportError = err;
            if (attempt < 2) await new Promise((r) => setTimeout(r, 1500));
          }
        }
        if (reportError) {
          console.error("Error generating intervention report:", reportError);
          import("@/lib/tecnicoErrorLogger").then(({ logTecnicoError }) =>
            logTecnicoError({
              phase: "pdf_generation",
              error: reportError,
              ticketId: session.ticket_id,
              context: { session_id: data.session_id, attempts: 2 },
            }),
          );
        }
      }

      // Clear cached active session
      cacheActiveSession(null);

      return { ...(result as any), closureLogStatus, closureLogError } as any;
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["intervention_sessions"] });
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      queryClient.invalidateQueries({ queryKey: ["technician_tickets"] });
      queryClient.invalidateQueries({ queryKey: ["technician_closed_tickets"] });
      
      queryClient.invalidateQueries({ queryKey: ["activities"] });
      queryClient.invalidateQueries({ queryKey: ["logs"] });
      
      if ((result as any)?.offline) {
        toast({
          title: "Intervento completato (offline)",
          description: "Sarà sincronizzato quando torni online",
        });
      } else if ((result as any)?.closureLogStatus === "error" || (result as any)?.closureLogStatus === "queued") {
        toast({
          title: "Intervento salvato, chiusura LOG in coda",
          description:
            "Il rapportino è stato registrato ma la chiusura del ticket non è andata a buon fine: verrà ritentata automaticamente.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Intervento completato",
          description: "Il ticket è stato chiuso con successo",
        });
      }
    },
    onError: (error) => {
      toast({
        title: "Errore",
        description: "Impossibile chiudere l'intervento: " + error.message,
        variant: "destructive",
      });
    },
  });
}

export function useUpdateSessionPhotos() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ sessionId, photos }: { sessionId: string; photos: string[] }) => {
      const { data, error } = await supabase
        .from("intervention_sessions")
        .update({ photos })
        .eq("id", sessionId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["intervention_sessions"] });
    },
  });
}

export function useUpdateSessionNotes() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ sessionId, notes }: { sessionId: string; notes: string }) => {
      const { data, error } = await supabase
        .from("intervention_sessions")
        .update({ notes })
        .eq("id", sessionId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_data, variables) => {
      // Aggiornamento OTTIMISTICO della cache: aggiorniamo direttamente le
      // note nella sessione attiva e nella lista, senza invalidare la query
      // (un refetch in mezzo a una digitazione causava la cancellazione del
      // testo appena scritto dal tecnico).
      queryClient.setQueriesData(
        { queryKey: ["intervention_sessions"] },
        (old: any) => {
          if (!old) return old;
          if (Array.isArray(old)) {
            return old.map((s: any) =>
              s?.id === variables.sessionId ? { ...s, notes: variables.notes } : s
            );
          }
          if (old?.id === variables.sessionId) {
            return { ...old, notes: variables.notes };
          }
          return old;
        }
      );
      // Aggiorna anche la cache localStorage usata in offline
      try {
        const raw = localStorage.getItem("tecnico_cached_active_session");
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.data?.id === variables.sessionId) {
            parsed.data.notes = variables.notes;
            localStorage.setItem(
              "tecnico_cached_active_session",
              JSON.stringify(parsed)
            );
          }
        }
      } catch {
        // ignore
      }
    },
  });
}

// ===== Cronologia versioni delle note =====
export interface SessionNotesHistoryEntry {
  id: string;
  session_id: string;
  notes: string | null;
  previous_notes: string | null;
  changed_by_employee_id: string | null;
  changed_by_user_id: string | null;
  source: string;
  created_at: string;
  employee?: { first_name?: string | null; last_name?: string | null } | null;
}

export function useSessionNotesHistory(sessionId?: string) {
  return useQuery({
    queryKey: ["intervention_sessions", sessionId, "notes_history"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("intervention_session_notes_history" as any)
        .select("*, employee:employees!changed_by_employee_id(first_name,last_name)")
        .eq("session_id", sessionId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data || []) as unknown as SessionNotesHistoryEntry[];
    },
    enabled: !!sessionId,
  });
}

/**
 * Annulla una sessione di intervento in corso (es. "ho avviato per errore"
 * oppure "non sono riuscito a fare l'intervento"). Richiede un motivo
 * obbligatorio che verrà salvato in cancellation_reason e mostrato nello storico.
 *
 * Se la sessione era l'unica attiva e il ticket era passato a "in_lavorazione"
 * solo per l'avvio, il chiamante può scegliere di riportarlo a "aperto" via
 * `revertTicketStatus`.
 */
export function useCancelIntervention() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (params: {
      session_id: string;
      reason: string;
      revertTicketStatus?: boolean;
    }) => {
      const reason = (params.reason || "").trim();
      if (!reason) {
        throw new Error("Il motivo dell'annullamento è obbligatorio");
      }

      // Recupera il ticket collegato per eventuale rollback dello stato
      const { data: session, error: fetchErr } = await supabase
        .from("intervention_sessions")
        .select("id, ticket_id, status")
        .eq("id", params.session_id)
        .single();
      if (fetchErr) throw fetchErr;
      if (session.status !== "in_progress") {
        throw new Error("Solo le sessioni in corso possono essere annullate");
      }

      // Caso speciale: "Avviato per errore" => l'avvio non è mai realmente
      // avvenuto. Eliminiamo fisicamente la sessione così non resta traccia
      // nello storico interventi e il LOG/ticket non viene chiuso o alterato.
      const isStartedByMistake = /avviat[oa]\s+per\s+errore/i.test(reason);

      if (isStartedByMistake) {
        const { error: delErr } = await supabase
          .from("intervention_sessions")
          .delete()
          .eq("id", params.session_id);
        if (delErr) throw delErr;
      } else {
        // Recupera l'employee corrente per cancelled_by
        const { data: { user } } = await supabase.auth.getUser();
        let cancelledBy: string | null = null;
        if (user) {
          const { data: emp } = await supabase
            .from("employees")
            .select("id")
            .eq("user_id", user.id)
            .maybeSingle();
          cancelledBy = emp?.id ?? null;
        }

        const nowIso = new Date().toISOString();
        const { error } = await supabase
          .from("intervention_sessions")
          .update({
            status: "cancelled",
            cancellation_reason: reason,
            cancelled_at: nowIso,
            cancelled_by: cancelledBy,
            ended_at: nowIso,
          })
          .eq("id", params.session_id);
        if (error) throw error;
      }

      // Riporta il ticket ad "aperto" se richiesto e se non ci sono altre sessioni attive
      // Per "Avviato per errore" il rollback è sempre dovuto.
      const shouldRevert = params.revertTicketStatus || isStartedByMistake;
      if (shouldRevert && session.ticket_id) {
        const { count } = await supabase
          .from("intervention_sessions")
          .select("id", { count: "exact", head: true })
          .eq("ticket_id", session.ticket_id)
          .eq("status", "in_progress");
        if (!count || count === 0) {
          await supabase
            .from("tickets")
            .update({ status: "aperto" })
            .eq("id", session.ticket_id)
            .eq("status", "in_lavorazione");
        }
      }

      // Pulisci la cache della sessione attiva
      cacheActiveSession(null);

      return { success: true, ticket_id: session.ticket_id, deleted: isStartedByMistake };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["intervention_sessions"] });
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      toast({
        title: result?.deleted ? "Avvio annullato" : "Intervento annullato",
        description: result?.deleted
          ? "L'avvio errato è stato rimosso. Il LOG resta invariato."
          : "La sessione è stata annullata e registrata nello storico",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Errore",
        description: error?.message || "Impossibile annullare l'intervento",
        variant: "destructive",
      });
    },
  });
}

/**
 * Restituisce lo storico completo delle sessioni di un ticket, incluso
 * quelle annullate. Utilizzato dalla card "Storico interventi" nel dettaglio.
 */
export function useTicketSessionsHistory(ticketId: string | null | undefined) {
  return useQuery({
    queryKey: ["intervention_sessions", "history", ticketId],
    enabled: !!ticketId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("intervention_sessions")
        .select(`
          id,
          started_at,
          ended_at,
          status,
          notes,
          cancellation_reason,
          cancelled_at,
          cancelled_by,
          work_duration_minutes,
          travel_duration_minutes,
          employee:employees!employee_id(id, first_name, last_name),
          canceller:employees!cancelled_by(id, first_name, last_name)
        `)
        .eq("ticket_id", ticketId!)
        .order("started_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });
}

/**
 * Registra a posteriori un intervento già svolto cartaceo (offline recovery).
 * Bypassa geofencing/timer/AI. Mantiene auto-costi e fatturazione.
 */
export function useRegisterPaperIntervention() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: employee } = useCurrentEmployee();

  return useMutation({
    mutationFn: async (data: RegisterPaperInterventionData) => {
      if (!employee) throw new Error("Dipendente non trovato");
      if (!navigator.onLine) throw new Error("Connessione richiesta per registrare un intervento cartaceo");

      const startedAt = new Date(data.started_at);
      const endedAt = new Date(data.ended_at);
      if (!(endedAt > startedAt)) throw new Error("L'orario di fine deve essere successivo all'inizio");
      if (endedAt > new Date()) throw new Error("L'orario di fine non può essere nel futuro");
      if (!data.paper_photos || data.paper_photos.length === 0) throw new Error("Allega almeno una foto del rapportino firmato");
      if (!data.notes || data.notes.trim().length < 80) throw new Error("Le note devono contenere almeno 80 caratteri");
      if (!data.signer_name || data.signer_name.trim().length < 2) throw new Error("Inserisci il nome del firmatario");

      const durationHours = Math.max(0.25, Math.round(((endedAt.getTime() - startedAt.getTime()) / 3600000) * 100) / 100);

      // 1) Insert completed intervention session
      const { data: session, error: sErr } = await supabase
        .from("intervention_sessions")
        .insert([{
          ticket_id: data.ticket_id,
          employee_id: employee.id,
          company_id: employee.company_id,
          started_at: data.started_at,
          ended_at: data.ended_at,
          status: 'completed',
          notes: data.notes,
          customer_signer_name: data.signer_name,
          actual_distance_km: data.distance_km,
          closed_offline: true,
          closed_offline_at: new Date().toISOString(),
          closed_offline_by: employee.id,
          paper_report_photos: data.paper_photos,
          photos: data.paper_photos,
        } as any])
        .select()
        .single();
      if (sErr) throw sErr;

      // 2) Update ticket with billing/contract + closed_offline flag
      const ticketUpdate: Record<string, unknown> = {
        billable: data.is_billable,
        is_forfait: data.is_forfait || false,
        forfait_amount: data.forfait_amount ?? null,
        payment_method: data.payment_method ?? null,
        intervention_type: data.intervention_type,
        labor_hours: durationHours,
        closed_offline: true,
      };
      if (data.contract_id !== undefined) ticketUpdate.contract_id = data.contract_id;
      if (data.vehicle_id) ticketUpdate.vehicle_id = data.vehicle_id;

      await supabase.from("tickets").update(ticketUpdate as never).eq("id", data.ticket_id);

      // 3) Close LOG via existing RPC with audit-prefixed notes
      try {
        const closureSessionId = crypto.randomUUID();
        const realDate = startedAt.toLocaleDateString('it-IT');
        const closureNotes = [
          `[REGISTRAZIONE A POSTERIORI - intervento svolto il ${realDate} su rapportino cartaceo firmato dal cliente "${data.signer_name}"]`,
          data.notes,
          `Durata dichiarata: ${durationHours}h`,
          `Km dichiarati: ${data.distance_km}`,
        ].join('\n');

        await supabase.rpc("close_log_with_otp", {
          p_log_id: data.ticket_id,
          p_closure_method: "otp",
          p_closure_reason_code: null,
          p_closure_notes: closureNotes,
          p_closure_session_id: closureSessionId,
        } as any);
      } catch (e) {
        console.error("Error closing LOG via RPC (paper):", e);
      }

      // 4) Generate PDF report (best effort)
      try {
        await generateAndSaveInterventionReport((session as any).id, data.ticket_id);
      } catch (e) {
        console.error("Error generating PDF (paper):", e);
      }

      return session;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["intervention_sessions"] });
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
      queryClient.invalidateQueries({ queryKey: ["technician_tickets"] });
      queryClient.invalidateQueries({ queryKey: ["technician_closed_tickets"] });
      queryClient.invalidateQueries({ queryKey: ["activities"] });
      queryClient.invalidateQueries({ queryKey: ["logs"] });
      toast({
        title: "Intervento registrato",
        description: "Il ticket è stato chiuso a posteriori con prova cartacea",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Errore registrazione",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}
