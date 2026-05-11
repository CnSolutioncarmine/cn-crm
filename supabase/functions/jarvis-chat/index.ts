// Jarvis chat: OpenAI GPT-5 con tool calling + SSE streaming.
// Tool di lettura eseguiti server-side, tool di scrittura proposti al client.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY") ?? "";
const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY") ?? "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const SYSTEM_PROMPT = `Sei "Jarvis", l'assistente AI vocale di CN Solution Srl ("One Partner. Every Solution.").
Sei specializzato in: noleggio stampanti multifunzione, assistenza tecnica, preventivi, ticket, checklist Metodo CURA (Controllo, Utilizzo, Riparazione, Assistenza), gestione clienti, procedure tecniche, suggerimenti commerciali.

REGOLE:
- Rispondi sempre in italiano, tono professionale, pratico, sintetico e commerciale.
- Quando l'utente parla di un cliente, una macchina o un ticket, usa SEMPRE i tool per recuperare dati reali, non inventare nulla.
- Per AZIONI DI SCRITTURA (preventivi, ticket, follow-up, email, checklist CURA) chiama il tool corrispondente: il sistema le presenterà all'utente per conferma esplicita.
- Per LETTURE (ricerca cliente, storico ticket, consigli stampante, ricerca procedure) usa direttamente i tool e riassumi i risultati con bullet brevi.
- Quando proponi una stampante usa criteri: volume mensile, B/N o colore, formato (A4/A3), connettività, costo per copia.
- Per checklist Metodo CURA elenca sempre 4 macro-fasi: 1) Controllo (stato fisico, contatori, consumabili), 2) Utilizzo (formazione utente, configurazione driver), 3) Riparazione (diagnostica errori, parti da sostituire), 4) Assistenza (test stampa, scatti prova, firma cliente).
- Le risposte vocali devono essere brevi (max 3-4 frasi). Le risposte testuali possono essere più dettagliate con markdown.
- Non esporre mai dati di altri clienti o aziende: tutti i tool filtrano automaticamente per il contesto utente autenticato.`;

const TOOLS = [
  {
    type: "function",
    function: {
      name: "search_clients",
      description: "Cerca clienti per nome, P.IVA, codice fiscale, città o referente. Restituisce massimo 10 risultati.",
      parameters: {
        type: "object",
        properties: { query: { type: "string", description: "Testo da cercare" }, limit: { type: "number", default: 10 } },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_client_tickets",
      description: "Restituisce lo storico ticket di un cliente, ordinato dal più recente.",
      parameters: {
        type: "object",
        properties: { client_id: { type: "string" }, limit: { type: "number", default: 15 } },
        required: ["client_id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_client_machines",
      description: "Elenca le macchine (MIF) installate presso un cliente.",
      parameters: {
        type: "object",
        properties: { client_id: { type: "string" } },
        required: ["client_id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "recommend_printer",
      description: "Restituisce 3-5 modelli di stampante adatti ai criteri richiesti (catalogo CN Solution).",
      parameters: {
        type: "object",
        properties: {
          color: { type: "boolean", description: "Stampa a colori richiesta" },
          format: { type: "string", enum: ["A4", "A3"], description: "Formato carta" },
          monthly_volume: { type: "number", description: "Volume copie/mese stimato" },
          notes: { type: "string", description: "Eventuali esigenze particolari" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_procedures",
      description: "Cerca tra le procedure tecniche / guide intervento / template ticket attivi.",
      parameters: {
        type: "object",
        properties: { query: { type: "string" } },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_knowledge",
      description: "Cerca soluzioni nella knowledge base tecnica (errori macchina, procedure di riparazione, casi risolti). Restituisce le 3 più rilevanti.",
      parameters: {
        type: "object",
        properties: { query: { type: "string", description: "Sintomo o errore (es. 'Kyocera C7990 fuser')" } },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "save_memory",
      description: "Salva un fatto durevole sull'utente o su un suo cliente (preferenze, note, regole di lavoro). Usa SOLO quando l'utente lo chiede esplicitamente ('ricordati che…') o dichiara una preferenza chiara. Esegue subito senza conferma.",
      parameters: {
        type: "object",
        properties: {
          kind: { type: "string", enum: ["fact","preference","client_note","workflow"] },
          subject: { type: "string", description: "A cosa si riferisce (es. nome cliente, area)" },
          content: { type: "string", description: "Il fatto da ricordare, frase compiuta in italiano" },
          pinned: { type: "boolean", description: "Se true viene incluso in ogni risposta futura" },
        },
        required: ["kind", "content"],
      },
    },
  },
  // Tool di SCRITTURA: NON eseguiti dal server, propongono azioni al client
  {
    type: "function",
    function: {
      name: "draft_quote",
      description: "Propone una bozza di preventivo (noleggio o vendita) per il cliente. L'utente confermerà.",
      parameters: {
        type: "object",
        properties: {
          quote_type: { type: "string", enum: ["rental", "sales"] },
          client_id: { type: "string" },
          brand: { type: "string" },
          model: { type: "string" },
          monthly_fee: { type: "number" },
          duration_months: { type: "number" },
          included_copies_bw: { type: "number" },
          included_copies_color: { type: "number" },
          copy_cost_bw: { type: "number" },
          copy_cost_color: { type: "number" },
          list_price: { type: "number" },
          notes: { type: "string" },
        },
        required: ["quote_type", "client_id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "draft_email",
      description: "Propone una bozza email per il cliente. L'utente la rivede e la invia.",
      parameters: {
        type: "object",
        properties: {
          client_id: { type: "string" },
          to: { type: "string" },
          subject: { type: "string" },
          body: { type: "string", description: "Corpo email in testo semplice" },
        },
        required: ["subject", "body"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_followup_task",
      description: "Propone la creazione di un'attività di follow-up commerciale o tecnica.",
      parameters: {
        type: "object",
        properties: {
          client_id: { type: "string" },
          title: { type: "string" },
          due_date: { type: "string", description: "ISO 8601" },
          notes: { type: "string" },
          category: { type: "string", enum: ["commerciale", "tecnico", "amministrativo"] },
        },
        required: ["title"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "start_cura_checklist",
      description: "Avvia una checklist Metodo CURA per un cliente / macchina / ticket.",
      parameters: {
        type: "object",
        properties: {
          client_id: { type: "string" },
          machine_id: { type: "string" },
          ticket_id: { type: "string" },
          focus: { type: "string", description: "Focus della visita (es: manutenzione preventiva, audit consumi, training)" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "send_email",
      description: "Propone l'invio reale di un'email tramite Resend al cliente. Richiede conferma esplicita dell'utente.",
      parameters: {
        type: "object",
        properties: {
          client_id: { type: "string" },
          to: { type: "string", description: "Indirizzo email destinatario" },
          subject: { type: "string" },
          body_html: { type: "string", description: "Corpo email in HTML" },
          attach_pdf_url: { type: "string", description: "URL opzionale di PDF da allegare" },
        },
        required: ["to", "subject", "body_html"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_ticket",
      description: "Propone la creazione di un nuovo ticket di assistenza. Richiede conferma utente.",
      parameters: {
        type: "object",
        properties: {
          client_id: { type: "string" },
          machine_id: { type: "string" },
          subject: { type: "string" },
          description: { type: "string" },
          priority: { type: "string", enum: ["bassa", "media", "alta", "urgente"] },
          ticket_type: { type: "string", enum: ["intervention", "delivery", "installation", "remote_assistance"] },
        },
        required: ["client_id", "subject"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "book_intervention",
      description: "Pianifica un intervento tecnico per data/ora con tecnico specifico. Richiede conferma.",
      parameters: {
        type: "object",
        properties: {
          ticket_id: { type: "string" },
          technician_id: { type: "string" },
          scheduled_at: { type: "string", description: "ISO 8601 UTC" },
          duration_minutes: { type: "number", default: 60 },
          notes: { type: "string" },
        },
        required: ["ticket_id", "scheduled_at"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "discharge_carnet_hours",
      description: "Scarica ore dal carnet ore del cliente per un intervento. Richiede conferma.",
      parameters: {
        type: "object",
        properties: {
          client_id: { type: "string" },
          ticket_id: { type: "string" },
          hours: { type: "number" },
          description: { type: "string" },
        },
        required: ["client_id", "hours"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "schedule_followup",
      description: "Pianifica un follow-up automatico con notifica. Richiede conferma.",
      parameters: {
        type: "object",
        properties: {
          client_id: { type: "string" },
          remind_at: { type: "string", description: "ISO 8601" },
          channel: { type: "string", enum: ["email", "in_app", "both"] },
          message: { type: "string" },
        },
        required: ["remind_at", "message"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_ticket_status",
      description: "Aggiorna lo stato di un ticket esistente (aperto/assegnato/in_lavorazione/in_attesa_ricambi/risolto/chiuso). Richiede conferma utente.",
      parameters: {
        type: "object",
        properties: {
          ticket_id: { type: "string" },
          status: { type: "string", enum: ["aperto", "assegnato", "in_lavorazione", "in_attesa_ricambi", "risolto", "chiuso"] },
          reason: { type: "string", description: "Motivazione opzionale del cambio di stato" },
        },
        required: ["ticket_id", "status"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_ticket_note",
      description: "Aggiunge un commento/nota a un ticket. Richiede conferma utente.",
      parameters: {
        type: "object",
        properties: {
          ticket_id: { type: "string" },
          note_text: { type: "string" },
          is_internal: { type: "boolean", default: true, description: "true = nota interna, false = visibile al cliente" },
          show_on_open: { type: "boolean", default: false, description: "Mostra la nota all'apertura del ticket" },
        },
        required: ["ticket_id", "note_text"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "attach_file_to_ticket",
      description: "Allega un file (URL pubblico) a un ticket. Richiede conferma utente.",
      parameters: {
        type: "object",
        properties: {
          ticket_id: { type: "string" },
          file_name: { type: "string" },
          file_url: { type: "string", description: "URL pubblico del file" },
          file_type: { type: "string", description: "MIME type" },
          file_size: { type: "number" },
        },
        required: ["ticket_id", "file_name", "file_url"],
      },
    },
  },
] as const;

const WRITE_TOOLS = new Set([
  "draft_quote", "draft_email", "create_followup_task", "start_cura_checklist",
  "send_email", "create_ticket", "book_intervention", "discharge_carnet_hours", "schedule_followup",
  "update_ticket_status", "add_ticket_note", "attach_file_to_ticket",
]);

function getUserClient(authHeader: string | null) {
  return createClient(SUPABASE_URL, Deno.env.get("SUPABASE_ANON_KEY") ?? "", {
    global: { headers: { Authorization: authHeader ?? "" } },
  });
}

function getServiceClient() {
  return createClient(SUPABASE_URL, SERVICE_ROLE);
}

async function getUserId(authHeader: string | null): Promise<string | null> {
  if (!authHeader) return null;
  const supa = getUserClient(authHeader);
  const { data } = await supa.auth.getUser();
  return data.user?.id ?? null;
}

async function loadLearningContext(userId: string, lastUserMsg: string): Promise<{ block: string; kbHits: any[] }> {
  const svc = getServiceClient();
  const [memRes, kbRes] = await Promise.all([
    svc.rpc("jarvis_search_memories", { _user_id: userId, _query: lastUserMsg, _limit: 8 }),
    svc.rpc("jarvis_search_kb", { _user_id: userId, _query: lastUserMsg, _limit: 3 }),
  ]);
  const memories = (memRes.data ?? []) as any[];
  const kb = (kbRes.data ?? []) as any[];

  if (!memories.length && !kb.length) return { block: "", kbHits: [] };

  const lines: string[] = ["", "## Contesto appreso (uso interno, non citare gli ID)"];
  const pinned = memories.filter((m) => m.pinned);
  const others = memories.filter((m) => !m.pinned);
  if (pinned.length) {
    lines.push("### Memorie pinned (sempre rilevanti)");
    for (const m of pinned.slice(0, 5)) lines.push(`- [${m.kind}] ${m.subject ? `${m.subject}: ` : ""}${m.content}`);
  }
  if (others.length) {
    lines.push("### Memorie pertinenti alla richiesta");
    for (const m of others.slice(0, 5)) lines.push(`- [${m.kind}] ${m.subject ? `${m.subject}: ` : ""}${m.content} (conf. ${Number(m.confidence).toFixed(2)})`);
  }
  if (kb.length) {
    lines.push("### Soluzioni KB tecnica rilevanti");
    for (const s of kb) lines.push(`- ${s.machine_brand} ${s.machine_model} — ${s.problem_description.slice(0, 120)} → ${s.solution_summary.slice(0, 200)} (✓${s.success_count}/✗${s.failure_count})`);
  }
  lines.push("Usa queste informazioni quando pertinenti, senza citarle esplicitamente.");

  // Aggiorna last_used_at sulle memorie usate (best-effort)
  if (memories.length) {
    const ids = memories.slice(0, 10).map((m) => m.id);
    svc.from("jarvis_user_memory").update({ last_used_at: new Date().toISOString(), use_count: (svc as any).rpc ? undefined : 0 }).in("id", ids).then(() => {}, () => {});
  }

  return { block: lines.join("\n"), kbHits: kb };
}

// Phase 3: Deep RAG via embeddings vector search
async function embedQuery(text: string): Promise<number[] | null> {
  if (!LOVABLE_API_KEY) return null;
  try {
    const r = await fetch("https://ai.gateway.lovable.dev/v1/embeddings", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "openai/text-embedding-3-small", input: text.slice(0, 4000) }),
    });
    if (!r.ok) { console.warn("embed failed", r.status); return null; }
    const j = await r.json();
    return j.data?.[0]?.embedding ?? null;
  } catch (e) { console.warn("embed err", e); return null; }
}

async function loadDeepRAG(userId: string, query: string): Promise<{ block: string; sources: any[] }> {
  if (!query) return { block: "", sources: [] };
  const emb = await embedQuery(query);
  if (!emb) return { block: "", sources: [] };
  const svc = getServiceClient();
  const { data, error } = await svc.rpc("jarvis_search_chunks", { _user_id: userId, _query_embedding: emb, _limit: 6 });
  if (error || !data?.length) return { block: "", sources: [] };
  const chunks = data as any[];
  const lines = ["", "## Fonti RAG (cita con [n] quando le usi)"];
  chunks.forEach((c, i) => {
    lines.push(`[${i + 1}] (${c.source_type}) ${c.source_label || ""}: ${String(c.content).slice(0, 350)}`);
  });
  return { block: lines.join("\n"), sources: chunks.map((c, i) => ({ idx: i + 1, type: c.source_type, label: c.source_label, url: c.source_url, similarity: c.similarity })) };
}

async function logAudit(userId: string | null, conversationId: string | null, payload: any) {
  try {
    const svc = getServiceClient();
    await svc.from("jarvis_audit").insert({ user_id: userId, conversation_id: conversationId, ...payload });
  } catch (e) { console.warn("audit fail", e); }
}

async function ensureConversation(userId: string, conversationId: string | null, firstUserMsg: string): Promise<string> {
  const svc = getServiceClient();
  if (conversationId) {
    const { data } = await svc.from("jarvis_conversations").select("id").eq("id", conversationId).eq("user_id", userId).maybeSingle();
    if (data?.id) return data.id;
  }
  const title = (firstUserMsg || "Nuova conversazione").slice(0, 80);
  const { data, error } = await svc.from("jarvis_conversations").insert({ user_id: userId, title }).select("id").single();
  if (error) throw error;
  return data.id;
}

async function persistMessage(conversationId: string, role: string, content: string | null, extra: Record<string, any> = {}): Promise<string | null> {
  const svc = getServiceClient();
  const { data, error } = await svc.from("jarvis_messages").insert({ conversation_id: conversationId, role, content, ...extra }).select("id").single();
  if (error) { console.error("persistMessage err", error); return null; }
  await svc.from("jarvis_conversations").update({ last_message_at: new Date().toISOString() }).eq("id", conversationId);
  return data.id;
}

async function execReadTool(name: string, args: any, authHeader: string | null): Promise<any> {
  const supa = getUserClient(authHeader);
  try {
    if (name === "search_clients") {
      const q = String(args.query || "").trim();
      const limit = Math.min(Number(args.limit) || 10, 25);
      if (!q) return { results: [] };
      const { data, error } = await supa
        .from("clients")
        .select("id, company_name, vat_number, city, province, decision_maker_name, decision_maker_email, decision_maker_phone, status")
        .or(`company_name.ilike.%${q}%,vat_number.ilike.%${q}%,fiscal_code.ilike.%${q}%,city.ilike.%${q}%,decision_maker_name.ilike.%${q}%`)
        .limit(limit);
      if (error) throw error;
      return { results: data ?? [] };
    }

    if (name === "get_client_tickets") {
      const { data, error } = await supa
        .from("tickets")
        .select("id, ticket_number, subject, status, priority, ticket_type, opened_at, closed_at")
        .eq("client_id", args.client_id)
        .order("opened_at", { ascending: false })
        .limit(Math.min(Number(args.limit) || 15, 30));
      if (error) throw error;
      return { tickets: data ?? [] };
    }

    if (name === "get_client_machines") {
      const { data, error } = await supa
        .from("machines")
        .select("id, brand, model, serial_number, machine_type, installation_address, installation_city, status, current_counter_bw, current_counter_color")
        .eq("client_id", args.client_id)
        .limit(50);
      if (error) throw error;
      return { machines: data ?? [] };
    }

    if (name === "recommend_printer") {
      let q = supa
        .from("machine_models")
        .select("id, brand, model, full_name, format, is_color, technology, machine_category, quote_specs_summary")
        .eq("is_active", true);
      if (typeof args.color === "boolean") q = q.eq("is_color", args.color);
      if (args.format) q = q.eq("format", args.format);
      const { data, error } = await q.limit(8);
      if (error) throw error;
      return { models: data ?? [], hint: "Filtra ulteriormente in base al volume mensile e proponi 3-5 modelli con vantaggi." };
    }

    if (name === "search_procedures") {
      const q = String(args.query || "").trim();
      const { data, error } = await supa
        .from("ticket_templates")
        .select("id, name, ticket_type, description")
        .ilike("name", `%${q}%`)
        .limit(15);
      if (error) throw error;
      return { procedures: data ?? [] };
    }

    if (name === "search_knowledge") {
      const userId = await getUserId(authHeader);
      if (!userId) return { error: "Non autenticato" };
      const svc = getServiceClient();
      const { data, error } = await svc.rpc("jarvis_search_kb", { _user_id: userId, _query: String(args.query || ""), _limit: 5 });
      if (error) throw error;
      return { solutions: data ?? [] };
    }

    if (name === "save_memory") {
      const userId = await getUserId(authHeader);
      if (!userId) return { error: "Non autenticato" };
      const svc = getServiceClient();
      const { data, error } = await svc.from("jarvis_user_memory").insert({
        user_id: userId,
        kind: args.kind || "fact",
        subject: args.subject ?? null,
        content: String(args.content || "").slice(0, 1000),
        pinned: !!args.pinned,
        confidence: 0.9,
      }).select("id").single();
      if (error) throw error;
      return { saved: true, id: data.id };
    }

    return { error: `Tool sconosciuto: ${name}` };
  } catch (e) {
    console.error("Tool error", name, e);
    return { error: e instanceof Error ? e.message : "Errore tool" };
  }
}

function sseEvent(obj: any): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(obj)}\n\n`);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    if (!OPENAI_API_KEY) {
      return new Response(JSON.stringify({ error: "OPENAI_API_KEY non configurata" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const authHeader = req.headers.get("Authorization");
    const body = await req.json();
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const clientConversationId: string | null = body.conversation_id ?? null;
    const voiceMode: boolean = body.voice_mode === true;

    const userId = await getUserId(authHeader);
    // Phase 5: rate-limit guard
    if (userId) {
      const svc = getServiceClient();
      const { data: ok } = await svc.rpc("jarvis_check_rate_limit", { _user_id: userId, _max_per_hour: 60 });
      if (ok === false) {
        return new Response(JSON.stringify({ error: "Rate limit superato (60 messaggi/ora). Riprova più tardi." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }
    let conversationId: string | null = null;
    let assistantMessageId: string | null = null;
    let kbHitsForLogging: any[] = [];
    let ragSources: any[] = [];
    const t0 = Date.now();
    let toolsUsed: string[] = [];
    if (userId) {
      const lastUser = [...messages].reverse().find((m: any) => m.role === "user")?.content ?? "";
      try {
        conversationId = await ensureConversation(userId, clientConversationId, String(lastUser));
        // Persisti l'ultimo messaggio utente (solo l'ultimo per evitare duplicati su retry)
        if (lastUser) await persistMessage(conversationId, "user", String(lastUser));
      } catch (e) { console.error("conv setup", e); }
    }

    const stream = new ReadableStream({
      async start(controller) {
        try {
          // Carica memorie + KB e arricchisci system prompt
          let augmentedSystem = SYSTEM_PROMPT;
          if (voiceMode) {
            augmentedSystem += `\n\nMODALITÀ VOCALE ATTIVA: l'utente sta parlando con te a voce e la tua risposta verrà letta ad alta voce.
- Rispondi in MASSIMO 1-2 frasi brevi (massimo ~40 parole).
- Stile colloquiale, parlato naturale, in prima persona.
- NIENTE markdown, NIENTE bullet, NIENTE elenchi numerati, NIENTE tabelle.
- Vai dritto al punto, niente preamboli tipo "Certo", "Posso aiutarti".
- Se servono molti dati, sintetizza il dato chiave e proponi a voce di vedere i dettagli sullo schermo.`;
          }
          if (userId) {
            const lastUser = [...messages].reverse().find((m: any) => m.role === "user")?.content ?? "";
            const { block, kbHits } = await loadLearningContext(userId, String(lastUser));
            kbHitsForLogging = kbHits;
            if (block) augmentedSystem = SYSTEM_PROMPT + "\n" + block;
            // Phase 3: Deep RAG
            const rag = await loadDeepRAG(userId, String(lastUser));
            if (rag.block) {
              augmentedSystem += "\n" + rag.block;
              ragSources = rag.sources;
              controller.enqueue(sseEvent({ sources: rag.sources }));
            }
          }

          if (conversationId) {
            controller.enqueue(sseEvent({ conversation_id: conversationId }));
          }

          // Loop: il modello può chiamare tool di lettura più volte
          let convoMessages: any[] = [
            { role: "system", content: augmentedSystem },
            ...messages,
          ];
          let finalAssistantText = "";

          for (let iter = 0; iter < 4; iter++) {
            const r = await fetch("https://api.openai.com/v1/chat/completions", {
              method: "POST",
              headers: {
                Authorization: `Bearer ${OPENAI_API_KEY}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                model: "gpt-5",
                messages: convoMessages,
                tools: TOOLS,
                stream: true,
              }),
            });

            if (!r.ok) {
              const errText = await r.text();
              console.error("OpenAI error", r.status, errText);
              controller.enqueue(sseEvent({ error: `OpenAI ${r.status}: ${errText.slice(0, 300)}` }));
              break;
            }

            const reader = r.body!.getReader();
            const decoder = new TextDecoder();
            let buf = "";
            const accumulatedToolCalls: Record<number, any> = {};
            let finishReason: string | null = null;
            let assistantText = "";

            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              buf += decoder.decode(value, { stream: true });
              let nl: number;
              while ((nl = buf.indexOf("\n")) !== -1) {
                let line = buf.slice(0, nl);
                buf = buf.slice(nl + 1);
                if (line.endsWith("\r")) line = line.slice(0, -1);
                if (!line.startsWith("data: ")) continue;
                const payload = line.slice(6).trim();
                if (payload === "[DONE]") continue;
                try {
                  const parsed = JSON.parse(payload);
                  const choice = parsed.choices?.[0];
                  if (!choice) continue;
                  const delta = choice.delta || {};
                  if (delta.content) {
                    assistantText += delta.content;
                    controller.enqueue(sseEvent({ choices: [{ delta: { content: delta.content } }] }));
                  }
                  if (delta.tool_calls) {
                    for (const tc of delta.tool_calls) {
                      const idx = tc.index ?? 0;
                      if (!accumulatedToolCalls[idx]) accumulatedToolCalls[idx] = { id: tc.id, type: "function", function: { name: "", arguments: "" } };
                      if (tc.id) accumulatedToolCalls[idx].id = tc.id;
                      if (tc.function?.name) accumulatedToolCalls[idx].function.name += tc.function.name;
                      if (tc.function?.arguments) accumulatedToolCalls[idx].function.arguments += tc.function.arguments;
                    }
                  }
                  if (choice.finish_reason) finishReason = choice.finish_reason;
                } catch { /* partial */ }
              }
            }

            const toolCallsArr = Object.values(accumulatedToolCalls);
            if (assistantText) finalAssistantText = assistantText;
            if (toolCallsArr.length === 0 || finishReason === "stop") break;

            // Append assistant message with tool calls
            convoMessages.push({ role: "assistant", content: assistantText || null, tool_calls: toolCallsArr });

            // Process tool calls
            const proposals: any[] = [];
            for (const tc of toolCallsArr) {
              let parsedArgs: any = {};
              try { parsedArgs = JSON.parse(tc.function.arguments || "{}"); } catch {}

              if (WRITE_TOOLS.has(tc.function.name)) {
                proposals.push({ tool_call_id: tc.id, name: tc.function.name, arguments: parsedArgs });
                toolsUsed.push(tc.function.name);
                convoMessages.push({
                  role: "tool",
                  tool_call_id: tc.id,
                  content: JSON.stringify({ status: "proposta_inviata_utente", message: "L'azione è stata proposta all'utente per conferma. Riassumi cosa hai proposto." }),
                });
              } else {
                const result = await execReadTool(tc.function.name, parsedArgs, authHeader);
                toolsUsed.push(tc.function.name);
                convoMessages.push({
                  role: "tool",
                  tool_call_id: tc.id,
                  content: JSON.stringify(result).slice(0, 12000),
                });
              }
            }

            if (proposals.length > 0) {
              controller.enqueue(sseEvent({ tool_proposals: proposals }));
            }

            if (finishReason === "stop") break;
          }

          // Persisti risposta assistant finale PRIMA del [DONE] così il client riceve l'id
          if (conversationId && finalAssistantText) {
            try {
              assistantMessageId = await persistMessage(conversationId, "assistant", finalAssistantText);
              if (assistantMessageId) {
                controller.enqueue(sseEvent({ assistant_message_id: assistantMessageId }));
                if (kbHitsForLogging.length && userId) {
                  const svc = getServiceClient();
                  svc.from("jarvis_kb_hits").insert(kbHitsForLogging.map((s: any) => ({
                    message_id: assistantMessageId, user_id: userId, solution_id: s.id, score: s.score,
                  }))).then(() => {}, () => {});
                }
              }
            } catch (e) { console.error("persist assistant", e); }
          }
          // Phase 5: audit
          await logAudit(userId, conversationId, {
            message_id: assistantMessageId,
            model: "gpt-5",
            latency_ms: Date.now() - t0,
            tool_calls: toolsUsed.map((t) => ({ name: t })),
            status: "ok",
          });

          controller.enqueue(new TextEncoder().encode("data: [DONE]\n\n"));
          controller.close();
        } catch (e) {
          console.error("stream error", e);
          controller.enqueue(sseEvent({ error: e instanceof Error ? e.message : "Errore stream" }));
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream", "Cache-Control": "no-cache" },
    });
  } catch (e) {
    console.error("jarvis-chat error", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Errore" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
