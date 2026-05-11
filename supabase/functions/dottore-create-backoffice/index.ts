// Crea (o promuove) un utente Back Office Vendor del Dottore.
// Riservato a admin / responsabile_commerciale.
// Body: { mode: "new"|"existing", email, display_name, user_id?, phone?, notes? }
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

    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) {
      return json({ error: "Unauthorized" }, 401);
    }
    const callerId = userData.user.id;

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

    const { data: roles } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", callerId);
    const allowed = (roles ?? []).some((r: any) =>
      ["admin", "responsabile_commerciale"].includes(r.role)
    );
    if (!allowed) {
      return json(
        { error: "Solo admin o responsabile commerciale possono creare back office" },
        403
      );
    }

    const body = await req.json().catch(() => null);
    if (!body) return json({ error: "Invalid JSON" }, 400);

    const {
      mode,
      user_id,
      email,
      display_name,
      phone,
      notes,
    } = body as Record<string, any>;

    if (!email || typeof email !== "string") {
      return json({ error: "email obbligatoria" }, 400);
    }
    if (!display_name || typeof display_name !== "string") {
      return json({ error: "display_name obbligatorio" }, 400);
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
          user_metadata: { display_name, full_name: display_name, phone: phone || null },
        });
      if (createErr || !created?.user) {
        const msg = createErr?.message ?? "Errore creazione utente";
        if (/already.*registered|already.*exists|duplicate/i.test(msg)) {
          // Fallback: query diretta a auth.users via REST admin API (filtro email)
          const target = email.toLowerCase();
          let foundId: string | null = null;

          // 1) Tentativo via GoTrue admin filter (?email=...)
          try {
            const resp = await fetch(
              `${SUPABASE_URL}/auth/v1/admin/users?email=${encodeURIComponent(target)}`,
              {
                headers: {
                  apikey: SERVICE_ROLE,
                  Authorization: `Bearer ${SERVICE_ROLE}`,
                },
              },
            );
            if (resp.ok) {
              const j = await resp.json();
              const arr = Array.isArray(j?.users) ? j.users : [];
              const u = arr.find(
                (x: any) => (x.email ?? "").toLowerCase() === target,
              );
              if (u?.id) foundId = u.id;
            }
          } catch (_) { /* ignore, prova fallback */ }

          // 2) Fallback: paginazione completa
          if (!foundId) {
            for (let page = 1; page <= 50 && !foundId; page++) {
              const { data: list, error: listErr } =
                await admin.auth.admin.listUsers({ page, perPage: 1000 });
              if (listErr) break;
              const users = list?.users ?? [];
              const u = users.find(
                (x: any) => (x.email ?? "").toLowerCase() === target,
              );
              if (u) { foundId = u.id; break; }
              if (users.length < 1000) break;
            }
          }

          // 3) Ultimo tentativo: invito (genera/recupera utente)
          if (!foundId) {
            const { data: invited } = await admin.auth.admin
              .inviteUserByEmail(target)
              .catch(() => ({ data: null } as any));
            if (invited?.user?.id) foundId = invited.user.id;
          }

          if (!foundId) {
            return json(
              {
                error:
                  "Esiste già un utente con questa email ma non è stato possibile recuperarlo.",
              },
              409
            );
          }
          targetUserId = foundId;
          tempPassword = null;
        } else {
          return json({ error: msg }, 500);
        }
      } else {
        targetUserId = created.user.id;
      }
    } else {
      return json({ error: "mode non valido (new|existing)" }, 400);
    }

    // Assegna ruolo backoffice_dottore (idempotente)
    const { error: roleErr } = await admin
      .from("user_roles")
      .upsert(
        { user_id: targetUserId, role: "backoffice_dottore" },
        { onConflict: "user_id,role" }
      );
    if (roleErr) {
      return json({ error: `Ruolo: ${roleErr.message}` }, 500);
    }

    // Nota: non aggiorniamo `profiles` perché lo schema non ha
    // un display_name unificato e usa user_id come chiave esterna.

    return json({
      user_id: targetUserId,
      email,
      display_name,
      created_user: mode === "new",
      temp_password: tempPassword,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Errore interno";
    return json({ error: msg }, 500);
  }
});