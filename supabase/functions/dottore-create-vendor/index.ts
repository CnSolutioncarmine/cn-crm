// Crea un nuovo vendor del Dottore: opzionalmente crea l'utente in auth,
// gli assegna il ruolo vendor_esterno, poi inserisce il record dottore_vendors.
// Riservato a admin / responsabile_commerciale / backoffice_dottore.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function genPassword(len = 14) {
  const chars =
    "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%";
  let out = "";
  const buf = new Uint8Array(len);
  crypto.getRandomValues(buf);
  for (let i = 0; i < len; i++) out += chars[buf[i] % chars.length];
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) {
      return json({ error: "Missing auth" }, 401);
    }

    // Client con il JWT del chiamante per verificare ruolo
    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) {
      return json({ error: "Unauthorized" }, 401);
    }
    const callerId = userData.user.id;

    // Service-role per controlli ruolo + admin API
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

    const { data: roles } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", callerId);
    const allowed = (roles ?? []).some((r: any) =>
      ["admin", "responsabile_commerciale", "backoffice_dottore"].includes(r.role)
    );
    if (!allowed) {
      return json({ error: "Forbidden" }, 403);
    }

    const body = await req.json().catch(() => null);
    if (!body) return json({ error: "Invalid JSON" }, 400);

    const {
      mode, // "existing" | "new"
      user_id, // richiesto se mode=existing
      email,
      display_name,
      phone,
      zone,
      partner_di,
      default_listino,
      extra_commission_pct,
      notes,
      manager_user_id, // opzionale: assegnazione esplicita al backoffice (admin/resp)
    } = body as Record<string, any>;

    if (!display_name || typeof display_name !== "string") {
      return json({ error: "display_name obbligatorio" }, 400);
    }
    if (!email || typeof email !== "string") {
      return json({ error: "email obbligatoria" }, 400);
    }

    let targetUserId: string | null = null;
    let tempPassword: string | null = null;

    if (mode === "existing") {
      if (!user_id || typeof user_id !== "string") {
        return json({ error: "user_id richiesto in modalità existing" }, 400);
      }
      targetUserId = user_id;
    } else if (mode === "new") {
      tempPassword = genPassword(14);
      const { data: created, error: createErr } =
        await admin.auth.admin.createUser({
          email,
          password: tempPassword,
          email_confirm: true,
          user_metadata: { display_name },
        });
      if (createErr || !created?.user) {
        const msg = createErr?.message ?? "Errore creazione utente";
        // Email duplicata → cerca l'utente esistente e procedi come "existing"
        if (/already.*registered|already.*exists|duplicate/i.test(msg)) {
          // Cerca l'utente per email tramite RPC dedicata
          const { data: found, error: findErr } = await admin.rpc(
            "dottore_search_users",
            { search_query: email }
          );
          const match = (found ?? []).find(
            (u: any) => (u.email ?? "").toLowerCase() === email.toLowerCase()
          );
          if (findErr || !match?.user_id) {
            return json(
              {
                error:
                  "Esiste già un utente con questa email ma non è stato possibile recuperarlo. Usa la ricerca 'Utente esistente'.",
              },
              409
            );
          }
          targetUserId = match.user_id;
          tempPassword = null; // nessuna password generata: utente già esistente
        } else {
          return json({ error: msg }, 500);
        }
      } else {
        targetUserId = created.user.id;
      }
    } else {
      return json({ error: "mode non valido (new|existing)" }, 400);
    }

    // Assegna ruolo vendor_esterno (idempotente)
    const { error: roleErr } = await admin
      .from("user_roles")
      .upsert(
        { user_id: targetUserId, role: "vendor_esterno" },
        { onConflict: "user_id,role" }
      );
    if (roleErr) {
      return json({ error: `Ruolo: ${roleErr.message}` }, 500);
    }

    // Verifica che non esista già un vendor record
    const { data: existingVendor } = await admin
      .from("dottore_vendors")
      .select("id")
      .eq("user_id", targetUserId)
      .maybeSingle();
    if (existingVendor) {
      return json(
        { error: "Questo utente ha già un profilo vendor del Dottore." },
        409
      );
    }

    const { data: vendor, error: vErr } = await admin
      .from("dottore_vendors")
      .insert({
        user_id: targetUserId,
        display_name,
        email,
        phone: phone || null,
        zone: zone || null,
        partner_di: partner_di || null,
        default_listino: default_listino ?? "DLL",
        extra_commission_pct: Number(extra_commission_pct) || 0,
        notes: notes || null,
        created_by: callerId,
        manager_user_id: (() => {
          // Backoffice: forza ownership su se stesso
          const isBackoffice = (roles ?? []).some(
            (r: any) => r.role === "backoffice_dottore"
          );
          const isManager = (roles ?? []).some((r: any) =>
            ["admin", "responsabile_commerciale"].includes(r.role)
          );
          if (isManager) {
            return manager_user_id || null;
          }
          if (isBackoffice) {
            return callerId;
          }
          return null;
        })(),
      })
      .select()
      .single();
    if (vErr) {
      return json({ error: vErr.message }, 500);
    }

    return json({
      vendor,
      created_user: mode === "new",
      temp_password: tempPassword, // mostrato solo una volta in UI
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Errore interno";
    return json({ error: msg }, 500);
  }
});