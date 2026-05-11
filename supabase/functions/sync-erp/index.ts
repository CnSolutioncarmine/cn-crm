import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Mappatura tipork+causale -> document_type CRM
function resolveDocumentType(tipork: string, causale: number): string {
  switch (tipork) {
    case 'A': // Fatture attive
      if (causale === 23) return 'nota_credito_cliente';
      if (causale === 25) return 'proforma';
      return 'fattura_attiva';
    case 'B': // DDT uscita
      if (causale === 180) return 'ddt_noleggio';
      if (causale === 181) return 'ddt_visione';
      if (causale === 101) return 'ddt_conto_visione_carico';
      if (causale === 103) return 'ddt_conto_visione_reso';
      return 'ddt_vendita';
    case 'D': // DDT carico (entrata)
      return 'ddt_carico';
    case 'L': // Fatture passive
      return 'fattura_passiva';
    case 'M': // Movimenti interni
      return 'movimento_interno';
    case 'N': // Note credito / resi
      return 'nota_credito';
    case 'Z': // Inventario / rettifiche
      return 'rettifica_inventario';
    default:
      return 'altro';
  }
}

// Mappatura causale -> descrizione
const CAUSALE_MAP: Record<number, string> = {
  1: 'Acquisto', 2: 'Reso fornitore', 3: 'NC forn. rett. costo',
  4: 'Ordine fornitore', 21: 'Vendita', 22: 'Reso cliente (val)',
  23: 'Nota credito cliente', 24: 'Reso da cliente', 25: 'Vendita proforma',
  26: 'Nota debito cliente', 27: 'Nota debito fornitore',
  51: 'Rettifica (+) magazzino', 52: 'Rettifica (-) magazzino',
  84: 'Sostituzione',
  101: 'C/Vis carico (DDT EM)', 102: 'C/Vis carico', 103: 'C/Vis reso (DDT RIC)',
  104: 'C/Vis reso', 105: 'C/Vis vendita', 106: 'CRIP carico',
  110: 'Reso a forn. riparaz.', 111: 'Reso da forn. riparaz.',
  112: 'Reso da cliente riparaz.', 113: 'Reso a cliente riparaz.',
  151: 'Carico da produzione', 152: 'Scarico a produzione', 153: 'Scarico interno ricambio',
  180: 'C/Noleggio', 181: 'C/Visione',
  901: 'Inventario fisico', 902: 'Rettifica inventario (+)', 903: 'Rettifica inventario (-)',
  950: 'Giacenza iniziale',
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const body = await req.json();
    const { action, agent_key, ...params } = body;

    // Auth via agent_key
    if (!agent_key) {
      return new Response(JSON.stringify({ error: "agent_key required" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: agent, error: agentErr } = await supabase
      .from("remote_agents")
      .select("id, company_id, status")
      .eq("agent_key", agent_key)
      .single();

    if (agentErr || !agent) {
      return new Response(JSON.stringify({ error: "Invalid agent_key" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const companyId = agent.company_id;

    // Get field mapping for this company
    async function getFieldMapping() {
      const { data } = await supabase
        .from("erp_field_mapping")
        .select("erp_field, crm_field, transform_rule, sync_direction")
        .eq("company_id", companyId)
        .eq("is_active", true);
      return data || [];
    }

    // Map ERP record to CRM fields using field mapping
    function mapErpToCrm(erpRecord: Record<string, any>, mappings: any[]) {
      const crmData: Record<string, any> = {};
      for (const m of mappings) {
        if (m.sync_direction === "crm_to_erp") continue;
        const val = erpRecord[m.erp_field];
        if (val !== undefined && val !== null && val !== "") {
          if (m.transform_rule === "trim") {
            crmData[m.crm_field] = String(val).trim();
          } else if (m.transform_rule === "uppercase") {
            crmData[m.crm_field] = String(val).trim().toUpperCase();
          } else if (m.transform_rule === "integer") {
            crmData[m.crm_field] = parseInt(val) || null;
          } else if (m.transform_rule === "decimal") {
            const parsed = parseFloat(val);
            crmData[m.crm_field] = isNaN(parsed) ? null : parsed;
          } else if (m.transform_rule === "date") {
            crmData[m.crm_field] = val ? String(val).substring(0, 10) : null;
          } else if (m.transform_rule === "compose_address") {
            const cap = erpRecord["an_cap"] || "";
            const city = erpRecord["an_citta"] || "";
            const prov = erpRecord["an_prov"] || "";
            crmData[m.crm_field] = [cap, city, prov].filter(Boolean).join(" ").trim() || null;
          } else if (m.transform_rule === "compose_name") {
            const cognome = erpRecord["an_cognomerapp"] || "";
            const nome = erpRecord["an_nomerapp"] || "";
            crmData[m.crm_field] = [cognome, nome].filter(Boolean).join(" ").trim() || null;
          } else if (m.transform_rule === "map_block") {
            if (val === "S" || val === "1") crmData[m.crm_field] = "administrative";
            else if (val === "P") crmData[m.crm_field] = "payment_due";
            else crmData[m.crm_field] = "none";
          } else if (m.transform_rule === "map_status") {
            if (val === "A" || val === "1") crmData[m.crm_field] = "attivo";
            else if (val === "S") crmData[m.crm_field] = "sospeso";
            else if (val === "C" || val === "0") crmData[m.crm_field] = "cessato";
            else crmData[m.crm_field] = "attivo";
          } else {
            crmData[m.crm_field] = String(val).trim();
          }
        }
      }
      return crmData;
    }

    // Map CRM record to ERP fields (reverse transforms)
    function mapCrmToErp(crmRecord: Record<string, any>, mappings: any[]) {
      const erpData: Record<string, any> = {};
      for (const m of mappings) {
        if (m.sync_direction === "erp_to_crm") continue;
        const val = crmRecord[m.crm_field];
        if (val !== undefined && val !== null) {
          if (m.transform_rule === "map_block") {
            // Reverse: CRM "administrative" → BC "S", "payment_due" → "P", else ""
            if (val === "administrative") erpData[m.erp_field] = "S";
            else if (val === "payment_due") erpData[m.erp_field] = "P";
            else erpData[m.erp_field] = "N";
          } else if (m.transform_rule === "map_status") {
            // Reverse: CRM "attivo" → BC "A", "sospeso" → "S", "cessato" → "C"
            if (val === "attivo" || val === "active") erpData[m.erp_field] = "A";
            else if (val === "sospeso") erpData[m.erp_field] = "S";
            else if (val === "cessato") erpData[m.erp_field] = "C";
            else erpData[m.erp_field] = "A";
          } else if (m.transform_rule === "compose_address") {
            // For CRM→ERP: try to extract CAP from installation_address (format: "CAP CITY PROV")
            if (m.erp_field === "an_cap" && val) {
              const capMatch = String(val).match(/^\d{5}/);
              if (capMatch) erpData["an_cap"] = capMatch[0];
            }
          } else if (m.transform_rule === "compose_name") {
            // Skip composed names in CRM→ERP (individual fields handle this)
          } else {
            erpData[m.erp_field] = val;
          }
        }
      }
      return erpData;
    }

    // Helper: resolve client_id from erp_conto (handles duplicates with limit(1))
    async function resolveClientId(erpConto: number | string): Promise<string | null> {
      if (!erpConto) return null;
      const { data } = await supabase
        .from("clients")
        .select("id")
        .eq("company_id", companyId)
        .eq("erp_external_id", String(erpConto).trim())
        .limit(1);
      return data && data.length > 0 ? data[0].id : null;
    }

    // ========== GET MAPPING ==========
    if (action === "get_mapping") {
      const mappings = await getFieldMapping();
      return new Response(
        JSON.stringify({ success: true, mappings }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ========== PUSH: BC → CRM (anagrafiche) ==========
    if (action === "push") {
      const { records, erp_timestamp } = params;
      if (!Array.isArray(records)) {
        return new Response(JSON.stringify({ error: "records array required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const mappings = await getFieldMapping();
      let synced = 0, failed = 0, skipped = 0;
      const errors: any[] = [];

      const { data: logEntry } = await supabase
        .from("erp_sync_log")
        .insert({
          company_id: companyId,
          agent_id: agent.id,
          direction: "push_to_crm",
          started_at: new Date().toISOString(),
        })
        .select("id")
        .single();

      // Helper: find the best existing client match, preferring records with relations
      async function findBestClientMatch(companyId: string, erpExternalId: string, crmData: any): Promise<{ id: string; hasOwnErpId: boolean } | null> {
        // 1. Exact match by erp_external_id
        const { data: byErpId } = await supabase
          .from("clients").select("id, erp_external_id, updated_at")
          .eq("company_id", companyId).eq("erp_external_id", erpExternalId).maybeSingle();
        if (byErpId) return { id: byErpId.id, hasOwnErpId: true };

        // 2. Match by vat_number
        if (crmData.vat_number) {
          const { data: byVat } = await supabase
            .from("clients").select("id, erp_external_id")
            .eq("company_id", companyId).eq("vat_number", crmData.vat_number).limit(1);
          if (byVat && byVat.length > 0) return { id: byVat[0].id, hasOwnErpId: !!byVat[0].erp_external_id };
        }

        // 3. Match by fiscal_code
        if (crmData.fiscal_code) {
          const { data: byFc } = await supabase
            .from("clients").select("id, erp_external_id")
            .eq("company_id", companyId).eq("fiscal_code", crmData.fiscal_code).limit(1);
          if (byFc && byFc.length > 0) return { id: byFc[0].id, hasOwnErpId: !!byFc[0].erp_external_id };
        }

        // 4. Match by company_name (case-insensitive) - use limit(1) to avoid maybeSingle error on duplicates
        if (crmData.company_name) {
          const normalizedName = crmData.company_name.trim().replace(/\.\s*$/, '').trim();
          // Try exact match first
          const { data: byName } = await supabase
            .from("clients").select("id, erp_external_id")
            .eq("company_id", companyId).ilike("company_name", crmData.company_name.trim()).limit(1);
          if (byName && byName.length > 0) return { id: byName[0].id, hasOwnErpId: !!byName[0].erp_external_id };
          
          // Try without trailing dot (e.g., "R.C.R." vs "R.C.R")
          if (normalizedName !== crmData.company_name.trim()) {
            const { data: byName2 } = await supabase
              .from("clients").select("id, erp_external_id")
              .eq("company_id", companyId).ilike("company_name", normalizedName).limit(1);
            if (byName2 && byName2.length > 0) return { id: byName2[0].id, hasOwnErpId: !!byName2[0].erp_external_id };
          }
        }

        return null;
      }

      for (const rec of records) {
        try {
          const erpExternalId = rec.an_conto?.toString().trim();
          if (!erpExternalId) { skipped++; continue; }

          const crmData = mapErpToCrm(rec, mappings);
          crmData.company_id = companyId;
          crmData.erp_last_sync_at = new Date().toISOString();

          const match = await findBestClientMatch(companyId, erpExternalId, crmData);

          if (match) {
            // If the matched record already has a DIFFERENT erp_external_id, 
            // don't overwrite it - just update the data fields without changing the ERP link
            if (match.hasOwnErpId) {
              // Check if this specific erp_external_id is the one on the matched record
              const { data: checkErp } = await supabase
                .from("clients").select("erp_external_id").eq("id", match.id).single();
              if (checkErp && checkErp.erp_external_id === erpExternalId) {
                // Same ERP ID - full update
                crmData.erp_external_id = erpExternalId;
              } else {
                // Different ERP ID on existing record - update data but DON'T overwrite erp_external_id
                // This is a secondary BC record for the same company
                delete crmData.erp_external_id;
                // Skip setting erp_external_id to avoid overwriting the primary one
                console.log(`Skipping erp_external_id overwrite for ${crmData.company_name}: existing=${checkErp?.erp_external_id}, new=${erpExternalId}`);
              }
            } else {
              // No ERP ID yet - set it
              crmData.erp_external_id = erpExternalId;
            }
            
            const { error: upErr } = await supabase.from("clients").update(crmData).eq("id", match.id);
            if (upErr) throw upErr;
          } else {
            // No match found - create new record
            crmData.erp_external_id = erpExternalId;
            if (!crmData.company_name) crmData.company_name = erpExternalId;
            const { error: insErr } = await supabase.from("clients").insert(crmData);
            if (insErr) throw insErr;
          }
          synced++;
        } catch (e: any) {
          failed++;
          errors.push({ erp_id: rec.an_conto, error: e.message || String(e) });
        }
      }

      if (logEntry?.id) {
        await supabase.from("erp_sync_log").update({
          records_synced: synced, records_failed: failed, records_skipped: skipped,
          errors: errors.length > 0 ? errors : null,
          completed_at: new Date().toISOString(),
        }).eq("id", logEntry.id);
      }

      // Auto-deduplicate CRM after push to prevent duplicates accumulating
      let merged = 0;
      try {
        for (let d = 0; d < 100; d++) {
          const { data: dups } = await supabase.rpc("find_duplicate_clients", { p_company_id: companyId });
          if (!dups || dups.length === 0) break;
          await supabase.rpc("merge_duplicate_client", { p_master_id: dups[0].master_id, p_duplicate_id: dups[0].duplicate_id });
          merged++;
        }
      } catch (dedupErr) {
        console.log("Auto-dedup after push:", dedupErr);
      }

      return new Response(
        JSON.stringify({ success: true, synced, failed, skipped, errors, auto_merged: merged }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ========== PULL: CRM → BC (anagrafiche) ==========
    if (action === "pull") {
      const { since } = params;
      const mappings = await getFieldMapping();

      // Auto-deduplicate CRM before pulling to BC
      try {
        await supabase.rpc("find_duplicate_clients", { p_company_id: companyId });
        // Merge up to 50 duplicates before pull
        for (let d = 0; d < 50; d++) {
          const { data: dups } = await supabase.rpc("find_duplicate_clients", { p_company_id: companyId });
          if (!dups || dups.length === 0) break;
          const dup = dups[0];
          await supabase.rpc("merge_duplicate_client", { p_master_id: dup.master_id, p_duplicate_id: dup.duplicate_id });
        }
      } catch (dedupErr) {
        console.log("Auto-dedup before pull skipped:", dedupErr);
      }

      let query = supabase.from("clients").select("*")
        .eq("company_id", companyId).not("erp_external_id", "is", null);
      if (since) query = query.gt("updated_at", since);
      const { data: clients, error: pullErr } = await query.limit(500);
      if (pullErr) throw pullErr;

      // Deduplicate by erp_external_id: keep only the first (most complete) record per ERP code
      const seenErpIds = new Map<string, any>();
      for (const c of (clients || [])) {
        const erpId = String(c.erp_external_id).trim();
        if (!seenErpIds.has(erpId)) {
          seenErpIds.set(erpId, c);
        }
      }
      const uniqueClients = Array.from(seenErpIds.values());

      const erpRecords = uniqueClients.map((c: any) => ({
        erp_external_id: c.erp_external_id, crm_id: c.id,
        updated_at: c.updated_at, fields: mapCrmToErp(c, mappings),
      }));

      const { data: newClients, error: newErr } = await supabase
        .from("clients").select("*").eq("company_id", companyId)
        .is("erp_external_id", null).not("company_name", "eq", "")
        .order("created_at", { ascending: true }).limit(500);
      if (newErr) throw newErr;

      // Deduplicate new records by normalized company_name to avoid pushing duplicate new clients to BC
      const seenNames = new Map<string, any>();
      for (const c of (newClients || [])) {
        const normName = (c.company_name || '').trim().toUpperCase().replace(/\.\s*$/, '').trim();
        if (normName && !seenNames.has(normName)) {
          seenNames.set(normName, c);
        }
      }
      const uniqueNewClients = Array.from(seenNames.values());

      const newRecords = uniqueNewClients.map((c: any) => ({
        crm_id: c.id, company_name: c.company_name,
        created_at: c.created_at, fields: mapCrmToErp(c, mappings),
      }));

      await supabase.from("erp_sync_log").insert({
        company_id: companyId, agent_id: agent.id, direction: "pull_from_crm",
        records_synced: erpRecords.length, completed_at: new Date().toISOString(),
      });

      return new Response(
        JSON.stringify({ success: true, records: erpRecords, count: erpRecords.length, new_records: newRecords, new_count: newRecords.length }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ========== CONFIRM INSERT ==========
    if (action === "confirm_insert") {
      const { inserts } = params;
      if (!Array.isArray(inserts)) {
        return new Response(JSON.stringify({ error: "inserts array required" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      let confirmed = 0;
      const errors: any[] = [];
      for (const ins of inserts) {
        try {
          const { crm_id, erp_external_id } = ins;
          if (!crm_id || !erp_external_id) continue;
          const { error: upErr } = await supabase.from("clients").update({
            erp_external_id, erp_last_sync_at: new Date().toISOString(),
          }).eq("id", crm_id).eq("company_id", companyId);
          if (upErr) throw upErr;
          confirmed++;
        } catch (e: any) {
          errors.push({ crm_id: ins.crm_id, error: e.message });
        }
      }

      await supabase.from("erp_sync_log").insert({
        company_id: companyId, agent_id: agent.id, direction: "push_to_erp",
        records_synced: confirmed, records_failed: errors.length,
        errors: errors.length > 0 ? errors : null, completed_at: new Date().toISOString(),
      });

      return new Response(
        JSON.stringify({ success: true, confirmed, errors }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ========== RELINK ERP ID (for BC dedup) ==========
    if (action === "relink_erp_id") {
      const { old_erp_id, new_erp_id } = params;
      if (!old_erp_id || !new_erp_id) {
        return new Response(JSON.stringify({ error: "old_erp_id and new_erp_id required" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Update all clients that point to the old ERP ID to use the new one
      const { data: affected, error: relinkErr } = await supabase
        .from("clients")
        .update({ erp_external_id: String(new_erp_id).trim(), erp_last_sync_at: new Date().toISOString() })
        .eq("company_id", companyId)
        .eq("erp_external_id", String(old_erp_id).trim())
        .select("id");

      if (relinkErr) {
        return new Response(JSON.stringify({ error: relinkErr.message }), {
          status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      console.log(`Relinked ${affected?.length || 0} clients from ERP ${old_erp_id} to ${new_erp_id}`);

      return new Response(
        JSON.stringify({ success: true, relinked: affected?.length || 0 }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ========== PUSH DOCUMENTS: BC → CRM ==========
    if (action === "push_documents") {
      const { documents } = params;
      if (!Array.isArray(documents)) {
        return new Response(JSON.stringify({ error: "documents array required" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      let synced = 0, failed = 0, skipped = 0;
      const errors: any[] = [];

      const { data: logEntry } = await supabase.from("erp_sync_log").insert({
        company_id: companyId, agent_id: agent.id,
        direction: "push_documents_to_crm", started_at: new Date().toISOString(),
      }).select("id").single();

      for (const doc of documents) {
        try {
          const tipork = String(doc.tm_tipork || '').trim();
          const anno = parseInt(doc.tm_anno) || 0;
          const serie = String(doc.tm_serie || '').trim();
          const numdoc = parseInt(doc.tm_numdoc) || 0;
          const causale = parseInt(doc.tm_causale) || 0;
          const erpConto = parseInt(doc.tm_conto) || 0;

          if (!tipork || !numdoc) { skipped++; continue; }

          const documentType = resolveDocumentType(tipork, causale);
          const clientId = await resolveClientId(erpConto);

          // Format document number
          const docNumber = `${tipork}${anno}-${serie.trim() || '0'}/${numdoc}`;

          const docData: Record<string, any> = {
            company_id: companyId,
            erp_tipork: tipork,
            erp_anno: anno,
            erp_serie: serie || ' ',
            erp_numdoc: numdoc,
            document_type: documentType,
            document_date: doc.tm_datdoc ? String(doc.tm_datdoc).substring(0, 10) : null,
            document_number: docNumber,
            erp_conto: erpConto || null,
            client_id: clientId,
            erp_causale: causale || null,
            causale_description: CAUSALE_MAP[causale] || null,
            erp_flfatt: doc.tm_flfatt || 'N',
            status: 'sincronizzato',
            total_amount: parseFloat(doc.tm_totdoc) || 0,
            taxable_amount: parseFloat(doc.tm_totmerce) || 0,
            total_goods: parseFloat(doc.tm_totlordo) || 0,
            discount1_percent: parseFloat(doc.tm_scont1) || 0,
            discount2_percent: parseFloat(doc.tm_scont2) || 0,
            discount_payment: parseFloat(doc.tm_scopag) || 0,
            payment_code: parseInt(doc.tm_codpaga) || null,
            payment_date: doc.tm_datapag ? String(doc.tm_datapag).substring(0, 10) : null,
            paid_amount: parseFloat(doc.tm_pagato) || 0,
            port: doc.tm_porto || null,
            carrier_code: parseInt(doc.tm_vettor) || null,
            packages: parseInt(doc.tm_totcoll) || null,
            weight: parseFloat(doc.tm_peso) || null,
            appearance: doc.tm_aspetto || null,
            transport_start_date: doc.tm_dtiniz || null,
            destination_code: parseInt(doc.tm_coddest) || null,
            agent_code: parseInt(doc.tm_codagen) || null,
            erp_riferimento: doc.tm_riferim || null,
            erp_numfat: parseInt(doc.tm_numfat) || null,
            erp_alffat: doc.tm_alffat || null,
            notes: doc.tm_note || null,
            erp_ultagg: doc.tm_ultagg || null,
            erp_last_sync_at: new Date().toISOString(),
          };

          // Somma IVA dalle 8 aliquote
          let vatTotal = 0;
          for (let i = 1; i <= 8; i++) {
            vatTotal += parseFloat(doc[`tm_imposta_${i}`]) || 0;
          }
          docData.vat_amount = vatTotal;

          // Upsert documento
          const { data: upserted, error: upsertErr } = await supabase
            .from("erp_documents")
            .upsert(docData, {
              onConflict: "company_id,erp_tipork,erp_anno,erp_serie,erp_numdoc",
            })
            .select("id")
            .single();

          if (upsertErr) throw upsertErr;

          // Upsert righe se presenti
          const lines = doc._lines || [];
          if (Array.isArray(lines) && lines.length > 0 && upserted?.id) {
            for (const line of lines) {
              const lineData: Record<string, any> = {
                document_id: upserted.id,
                erp_riga: parseInt(line.mm_riga) || 0,
                product_code: line.mm_codart ? String(line.mm_codart).trim() : null,
                description: line.mm_descr ? String(line.mm_descr).trim() : null,
                unit_of_measure: line.mm_unmis ? String(line.mm_unmis).trim() : null,
                quantity: parseFloat(line.mm_quant) || 0,
                packages: parseFloat(line.mm_colli) || 0,
                unit_price: parseFloat(line.mm_prezzo) || 0,
                unit_price_vat_included: parseFloat(line.mm_preziva) || 0,
                discount1: parseFloat(line.mm_scont1) || 0,
                discount2: parseFloat(line.mm_scont2) || 0,
                discount3: parseFloat(line.mm_scont3) || 0,
                discount4: parseFloat(line.mm_scont4) || 0,
                discount5: parseFloat(line.mm_scont5) || 0,
                discount6: parseFloat(line.mm_scont6) || 0,
                vat_code: parseInt(line.mm_codiva) || null,
                line_total: parseFloat(line.mm_valore) || 0,
                warehouse_code: parseInt(line.mm_magaz) || null,
                lot_number: parseInt(line.mm_lotto) || null,
                serial_number: line.mm_matric ? String(line.mm_matric).trim() : null,
                location: line.mm_ubicaz ? String(line.mm_ubicaz).trim() : null,
                commission1: parseFloat(line.mm_provv) || 0,
                commission2: parseFloat(line.mm_provv2) || 0,
                origin_type: line.mm_ortipo || null,
                origin_year: parseInt(line.mm_oranno) || null,
                origin_serie: line.mm_orserie || null,
                origin_num: parseInt(line.mm_ornum) || null,
                origin_line: parseInt(line.mm_orriga) || null,
                notes: line.mm_note || null,
                erp_ultagg: line.mm_ultagg || null,
              };

              await supabase.from("erp_document_lines").upsert(lineData, {
                onConflict: "document_id,erp_riga",
              });
            }
          }

          synced++;
        } catch (e: any) {
          failed++;
          errors.push({
            doc: `${doc.tm_tipork}${doc.tm_anno}-${doc.tm_numdoc}`,
            error: e.message || String(e),
          });
        }
      }

      if (logEntry?.id) {
        await supabase.from("erp_sync_log").update({
          records_synced: synced, records_failed: failed, records_skipped: skipped,
          errors: errors.length > 0 ? errors : null,
          completed_at: new Date().toISOString(),
        }).eq("id", logEntry.id);
      }

      // Auto-match ERP documents to CRM invoices
      try {
        await supabase.rpc("match_erp_to_invoices", { p_company_id: companyId });
      } catch (_) { /* non-critical */ }

      return new Response(
        JSON.stringify({ success: true, synced, failed, skipped, errors }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ========== PULL DOCUMENTS: CRM → BC ==========
    if (action === "pull_documents") {
      const { since, document_types } = params;

      let query = supabase.from("erp_documents").select("*")
        .eq("company_id", companyId);

      if (since) query = query.gt("updated_at", since);
      if (Array.isArray(document_types) && document_types.length > 0) {
        query = query.in("document_type", document_types);
      }

      const { data: docs, error: pullErr } = await query
        .order("document_date", { ascending: false })
        .limit(500);
      if (pullErr) throw pullErr;

      // For each doc, get lines
      const result = [];
      for (const doc of (docs || [])) {
        const { data: lines } = await supabase
          .from("erp_document_lines")
          .select("*")
          .eq("document_id", doc.id)
          .order("erp_riga");

        result.push({ ...doc, lines: lines || [] });
      }

      await supabase.from("erp_sync_log").insert({
        company_id: companyId, agent_id: agent.id,
        direction: "pull_documents_from_crm",
        records_synced: result.length, completed_at: new Date().toISOString(),
      });

      return new Response(
        JSON.stringify({ success: true, documents: result, count: result.length }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ========== GET PENDING DOCUMENTS: CRM documents to push to BC ==========
    if (action === "get_pending_documents") {
      // Get invoices pending sync
      const { data: pendingInvoices } = await supabase
        .from("invoices")
        .select("*, invoice_lines(*), clients!invoices_client_id_fkey(erp_external_id, company_name)")
        .eq("company_id", companyId)
        .eq("erp_sync_status", "in_coda")
        .order("created_at", { ascending: true })
        .limit(100);

      // Get sales documents pending sync
      const { data: pendingSalesDocs } = await supabase
        .from("sales_documents")
        .select("*, sales_document_lines(*), clients!sales_documents_client_id_fkey(erp_external_id, company_name)")
        .eq("company_id", companyId)
        .eq("erp_sync_status", "in_coda")
        .order("created_at", { ascending: true })
        .limit(100);

      // Map invoices to BC-compatible format
      const invoiceDocs = (pendingInvoices || []).map((inv: any) => {
        const erpConto = inv.clients?.erp_external_id ? parseInt(inv.clients.erp_external_id) : null;
        // Determine tipork + causale based on invoice type
        let tipork = 'A', causale = 21; // Default: fattura attiva
        if (inv.invoice_type === 'nota_credito') { tipork = 'N'; causale = 24; }

        return {
          source: 'invoice',
          crm_id: inv.id,
          tipork,
          causale,
          erp_conto: erpConto,
          client_name: inv.clients?.company_name || '',
          document_date: inv.issue_date,
          due_date: inv.due_date,
          total_amount: inv.total_amount || 0,
          subtotal: inv.subtotal || 0,
          vat_amount: inv.vat_amount || 0,
          vat_rate: inv.vat_rate || 22,
          payment_method: inv.payment_method,
          notes: inv.notes,
          invoice_number: inv.invoice_number,
          lines: (inv.invoice_lines || []).map((l: any, idx: number) => ({
            riga: (idx + 1) * 10,
            codart: l.product_code || '',
            descr: l.description || '',
            unmis: l.unit || 'PZ',
            quant: l.quantity || 0,
            prezzo: l.unit_price || 0,
            scont1: l.discount_percent || 0,
            codiva: Math.round(inv.vat_rate || 22),
            valore: l.line_total || 0,
          })),
        };
      });

      // Map sales documents to BC-compatible format
      const salesDocs = (pendingSalesDocs || []).map((doc: any) => {
        const erpConto = doc.clients?.erp_external_id ? parseInt(doc.clients.erp_external_id) : null;
        let tipork = 'B', causale = 21; // Default: DDT vendita
        if (doc.document_type === 'preventivo') { tipork = 'A'; causale = 25; }
        else if (doc.document_type === 'ordine') { tipork = 'A'; causale = 25; } // Proforma/ordine
        else if (doc.document_type === 'fattura') { tipork = 'A'; causale = 21; }
        else if (doc.document_type === 'nota_credito') { tipork = 'N'; causale = 24; }

        return {
          source: 'sales_document',
          crm_id: doc.id,
          tipork,
          causale,
          erp_conto: erpConto,
          client_name: doc.clients?.company_name || '',
          document_date: doc.document_date,
          due_date: doc.due_date,
          total_amount: doc.total_amount || 0,
          subtotal: doc.subtotal || 0,
          vat_amount: doc.vat_amount || 0,
          discount1: doc.discount1_percent || 0,
          discount2: doc.discount2_percent || 0,
          discount3: doc.discount3_percent || 0,
          payment_method: doc.payment_method,
          payment_terms: doc.payment_terms,
          notes: doc.notes,
          document_number: doc.document_number,
          lines: (doc.sales_document_lines || []).map((l: any) => ({
            riga: l.sort_order ? l.sort_order * 10 : 10,
            codart: l.product_code || l.sku || '',
            descr: l.description || '',
            unmis: l.unit_of_measure || 'PZ',
            quant: l.quantity || 0,
            prezzo: l.unit_price || 0,
            scont1: l.discount1_percent || 0,
            scont2: l.discount2_percent || 0,
            scont3: l.discount3_percent || 0,
            scont4: l.discount4_percent || 0,
            codiva: Math.round(l.vat_rate || 22),
            valore: l.line_total || 0,
            is_gift: l.is_gift || false,
          })),
        };
      });

      const allPending = [...invoiceDocs, ...salesDocs];

      await supabase.from("erp_sync_log").insert({
        company_id: companyId, agent_id: agent.id,
        direction: "get_pending_documents",
        records_synced: allPending.length, completed_at: new Date().toISOString(),
      });

      return new Response(
        JSON.stringify({ success: true, documents: allPending, count: allPending.length }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ========== CONFIRM DOCUMENT SYNC: Mark CRM docs as synced after BC insert ==========
    if (action === "confirm_document_sync") {
      const { synced_documents } = params;
      if (!Array.isArray(synced_documents)) {
        return new Response(JSON.stringify({ error: "synced_documents array required" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      let confirmed = 0;
      const errors: any[] = [];

      for (const doc of synced_documents) {
        try {
          const { crm_id, source, erp_tipork, erp_anno, erp_serie, erp_numdoc, error: syncError } = doc;
          if (!crm_id || !source) continue;

          const table = source === 'invoice' ? 'invoices' : 'sales_documents';
          const updateData: Record<string, any> = syncError
            ? { erp_sync_status: 'errore', erp_sync_error: syncError }
            : {
                erp_sync_status: 'sincronizzato',
                erp_tipork: erp_tipork || null,
                erp_anno: erp_anno || null,
                erp_serie: erp_serie || null,
                erp_numdoc: erp_numdoc || null,
                erp_synced_at: new Date().toISOString(),
                erp_sync_error: null,
              };

          const { error: upErr } = await supabase
            .from(table)
            .update(updateData)
            .eq("id", crm_id)
            .eq("company_id", companyId);

          if (upErr) throw upErr;
          confirmed++;
        } catch (e: any) {
          errors.push({ crm_id: doc.crm_id, error: e.message });
        }
      }

      await supabase.from("erp_sync_log").insert({
        company_id: companyId, agent_id: agent.id,
        direction: "confirm_document_sync",
        records_synced: confirmed, records_failed: errors.length,
        errors: errors.length > 0 ? errors : null,
        completed_at: new Date().toISOString(),
      });

      return new Response(
        JSON.stringify({ success: true, confirmed, errors }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ========== HEARTBEAT ==========
    if (action === "heartbeat") {
      const { version, local_ip } = params;
      await supabase.from("remote_agents").update({
        last_seen_at: new Date().toISOString(), status: "online",
        ...(version ? { version } : {}), ...(local_ip ? { local_ip } : {}),
      }).eq("id", agent.id);

      return new Response(
        JSON.stringify({ success: true, server_time: new Date().toISOString() }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ========== GET MAPPING ==========
    if (action === "get_mapping") {
      const mappings = await getFieldMapping();
      return new Response(
        JSON.stringify({ success: true, mappings }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ========== DEDUPLICATE: Find and merge duplicate clients ==========
    if (action === "deduplicate") {
      // Find duplicates by company_name within this company
      const { data: allClients, error: fetchErr } = await supabase
        .from("clients")
        .select("id, company_name, erp_external_id, vat_number, fiscal_code, created_at, updated_at")
        .eq("company_id", companyId)
        .order("created_at", { ascending: true });
      
      if (fetchErr) throw fetchErr;
      
      // Group by normalized company_name
      const groups: Record<string, any[]> = {};
      for (const c of (allClients || [])) {
        const key = (c.company_name || '').trim().toUpperCase();
        if (!key) continue;
        if (!groups[key]) groups[key] = [];
        groups[key].push(c);
      }
      
      let merged = 0, deleted = 0;
      const details: any[] = [];
      
      // Tables that reference client_id
      const refTables = [
        { table: "contracts", column: "client_id" },
        { table: "machines", column: "client_id" },
        { table: "tickets", column: "client_id" },
        { table: "invoices", column: "client_id" },
        { table: "sales_documents", column: "client_id" },
        { table: "client_sites", column: "client_id" },
        { table: "erp_documents", column: "client_id" },
        { table: "sales_opportunities", column: "client_id" },
        { table: "customer_ai_conversations", column: "client_id" },
        { table: "ai_quotes", column: "client_id" },
        { table: "ai_gift_usage_log", column: "client_id" },
        { table: "ecommerce_orders", column: "client_id" },
        { table: "client_price_lists", column: "client_id" },
      ];
      
      for (const [name, dupes] of Object.entries(groups)) {
        if (dupes.length <= 1) continue;
        
        // Score each: prefer the one with erp_external_id, or the one with more relations
        let bestIdx = 0;
        let bestScore = -1;
        
        for (let i = 0; i < dupes.length; i++) {
          let score = 0;
          if (dupes[i].erp_external_id) score += 1000; // strongly prefer ERP-linked
          if (dupes[i].vat_number) score += 100;
          if (dupes[i].fiscal_code) score += 50;
          
          // Count references
          for (const ref of refTables) {
            try {
              const { count } = await supabase
                .from(ref.table)
                .select("id", { count: "exact", head: true })
                .eq(ref.column, dupes[i].id);
              score += (count || 0) * 10;
            } catch (_) { /* table might not exist */ }
          }
          
          if (score > bestScore) { bestScore = score; bestIdx = i; }
        }
        
        const keeper = dupes[bestIdx];
        const toRemove = dupes.filter((_, i) => i !== bestIdx);
        
        for (const dup of toRemove) {
          // Move all references from dup to keeper
          for (const ref of refTables) {
            try {
              await supabase
                .from(ref.table)
                .update({ [ref.column]: keeper.id })
                .eq(ref.column, dup.id);
            } catch (_) { /* ignore */ }
          }
          
          // Merge missing data from dup into keeper
          const { data: dupFull } = await supabase
            .from("clients").select("*").eq("id", dup.id).single();
          const { data: keeperFull } = await supabase
            .from("clients").select("*").eq("id", keeper.id).single();
          
          if (dupFull && keeperFull) {
            const fillData: Record<string, any> = {};
            const importantFields = [
              'vat_number','fiscal_code','pec','sdi','legal_address','installation_address',
              'phone','email','website','decision_maker_name','decision_maker_email',
              'decision_maker_phone','tech_contact_name','tech_contact_email',
              'admin_contact_name','admin_contact_email','sector','company_size',
              'business_sign','ateco_code','rea_number','representative1_name',
            ];
            for (const f of importantFields) {
              if (!keeperFull[f] && dupFull[f]) fillData[f] = dupFull[f];
            }
            // Always ensure erp_external_id is set
            if (!keeperFull.erp_external_id && dupFull.erp_external_id) {
              fillData.erp_external_id = dupFull.erp_external_id;
            }
            if (Object.keys(fillData).length > 0) {
              await supabase.from("clients").update(fillData).eq("id", keeper.id);
            }
          }
          
          // Delete the duplicate
          await supabase.from("clients").delete().eq("id", dup.id);
          deleted++;
        }
        
        merged++;
        details.push({ name, kept: keeper.id, removed: toRemove.map(d => d.id) });
      }
      
      await supabase.from("erp_sync_log").insert({
        company_id: companyId, agent_id: agent.id,
        direction: "deduplicate",
        records_synced: merged, records_failed: 0,
        completed_at: new Date().toISOString(),
      });
      
      return new Response(
        JSON.stringify({ success: true, groups_merged: merged, clients_deleted: deleted, details }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ========== PUSH LOCATIONS: BC destdiv → CRM client_locations ==========
    if (action === "push_locations") {
      const { records: locRecords } = params;
      if (!Array.isArray(locRecords)) {
        return new Response(JSON.stringify({ error: "records array required" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      let synced = 0, failed = 0, skipped = 0;
      const errors: any[] = [];

      const { data: logEntry } = await supabase.from("erp_sync_log").insert({
        company_id: companyId, agent_id: agent.id,
        direction: "push_locations_to_crm", started_at: new Date().toISOString(),
      }).select("id").single();

      for (const rec of locRecords) {
        try {
          const erpConto = parseInt(rec.dd_conto) || 0;
          const erpDest = parseInt(rec.dd_coddest) || 0;
          if (!erpConto || !erpDest) { skipped++; continue; }

          // Find client by erp_external_id
          const clientId = await resolveClientId(erpConto);
          if (!clientId) { skipped++; continue; }

          const locData: Record<string, any> = {
            client_id: clientId,
            erp_destination_code: erpDest,
            erp_conto: erpConto,
            erp_last_sync_at: new Date().toISOString(),
            location_name: rec.dd_nomdest ? String(rec.dd_nomdest).trim() : null,
            address: rec.dd_inddest ? String(rec.dd_inddest).trim() : null,
            postal_code: rec.dd_capdest ? String(rec.dd_capdest).trim() : null,
            city: rec.dd_locdest ? String(rec.dd_locdest).trim() : null,
            province: rec.dd_prodest ? String(rec.dd_prodest).trim() : null,
            phone: rec.dd_telef ? String(rec.dd_telef).trim() : null,
            phone2: rec.dd_cell ? String(rec.dd_cell).trim() : null,
            contact_email: rec.dd_email ? String(rec.dd_email).trim() : null,
            delivery_notes: rec.dd_note ? String(rec.dd_note).trim() : null,
            latitude: rec.dd_latitud ? parseFloat(rec.dd_latitud) || null : null,
            longitude: rec.dd_longitud ? parseFloat(rec.dd_longitud) || null : null,
            location_type: 'delivery',
          };

          // Remove null values to avoid overwriting existing data
          for (const k of Object.keys(locData)) {
            if (locData[k] === null || locData[k] === undefined) delete locData[k];
          }

          // Upsert by client_id + erp_destination_code
          const { data: existing } = await supabase
            .from("client_locations")
            .select("id")
            .eq("client_id", clientId)
            .eq("erp_destination_code", erpDest)
            .maybeSingle();

          if (existing) {
            const { error: upErr } = await supabase
              .from("client_locations").update(locData).eq("id", existing.id);
            if (upErr) throw upErr;
          } else {
            const { error: insErr } = await supabase
              .from("client_locations").insert(locData);
            if (insErr) throw insErr;
          }
          synced++;
        } catch (e: any) {
          failed++;
          errors.push({ dd_conto: rec.dd_conto, dd_coddest: rec.dd_coddest, error: e.message || String(e) });
        }
      }

      if (logEntry?.id) {
        await supabase.from("erp_sync_log").update({
          records_synced: synced, records_failed: failed, records_skipped: skipped,
          errors: errors.length > 0 ? errors : null,
          completed_at: new Date().toISOString(),
        }).eq("id", logEntry.id);
      }

      return new Response(
        JSON.stringify({ success: true, synced, failed, skipped, errors }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ========== PULL LOCATIONS: CRM client_locations → BC destdiv ==========
    if (action === "pull_locations") {
      const { since } = params;

      // Get locations with their client's erp_external_id
      let query = supabase
        .from("client_locations")
        .select("*, clients!client_locations_client_id_fkey(erp_external_id)")
        .not("clients.erp_external_id", "is", null);
      
      if (since) query = query.gt("updated_at", since);
      const { data: locations, error: pullErr } = await query.limit(1000);
      if (pullErr) throw pullErr;

      // Existing locations with erp_destination_code (updates)
      const existingLocs = (locations || [])
        .filter((l: any) => l.erp_destination_code && l.clients?.erp_external_id)
        .map((l: any) => ({
          crm_id: l.id,
          erp_conto: parseInt(l.clients.erp_external_id),
          erp_destination_code: l.erp_destination_code,
          updated_at: l.updated_at,
          fields: {
            dd_nomdest: l.location_name || '',
            dd_inddest: l.address || '',
            dd_capdest: l.postal_code || '',
            dd_locdest: l.city || '',
            dd_prodest: l.province || '',
            dd_telef: l.phone || '',
            dd_cell: l.phone2 || '',
            dd_email: l.contact_email || '',
            dd_note: l.delivery_notes || '',
            dd_latitud: l.latitude ? String(l.latitude) : '',
            dd_longitud: l.longitude ? String(l.longitude) : '',
          },
        }));

      // New locations without erp_destination_code
      const newLocs = (locations || [])
        .filter((l: any) => !l.erp_destination_code && l.clients?.erp_external_id)
        .map((l: any) => ({
          crm_id: l.id,
          erp_conto: parseInt(l.clients.erp_external_id),
          location_name: l.location_name || l.city || 'Sede',
          fields: {
            dd_nomdest: l.location_name || '',
            dd_inddest: l.address || '',
            dd_capdest: l.postal_code || '',
            dd_locdest: l.city || '',
            dd_prodest: l.province || '',
            dd_telef: l.phone || '',
            dd_cell: l.phone2 || '',
            dd_email: l.contact_email || '',
            dd_note: l.delivery_notes || '',
            dd_latitud: l.latitude ? String(l.latitude) : '',
            dd_longitud: l.longitude ? String(l.longitude) : '',
          },
        }));

      await supabase.from("erp_sync_log").insert({
        company_id: companyId, agent_id: agent.id,
        direction: "pull_locations_from_crm",
        records_synced: existingLocs.length + newLocs.length,
        completed_at: new Date().toISOString(),
      });

      return new Response(
        JSON.stringify({ success: true, records: existingLocs, new_records: newLocs, count: existingLocs.length, new_count: newLocs.length }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ========== CONFIRM LOCATION INSERT ==========
    if (action === "confirm_location_insert") {
      const { inserts } = params;
      if (!Array.isArray(inserts)) {
        return new Response(JSON.stringify({ error: "inserts array required" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      let confirmed = 0;
      const errors: any[] = [];
      for (const ins of inserts) {
        try {
          const { crm_id, erp_destination_code, erp_conto } = ins;
          if (!crm_id || !erp_destination_code) continue;
          const { error: upErr } = await supabase.from("client_locations").update({
            erp_destination_code: parseInt(erp_destination_code),
            erp_conto: erp_conto ? parseInt(erp_conto) : null,
            erp_last_sync_at: new Date().toISOString(),
          }).eq("id", crm_id);
          if (upErr) throw upErr;
          confirmed++;
        } catch (e: any) {
          errors.push({ crm_id: ins.crm_id, error: e.message });
        }
      }

      return new Response(
        JSON.stringify({ success: true, confirmed, errors }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ========== DEDUPLICATE CRM CLIENTS ==========
    if (action === "deduplicate_crm") {
      // Use DB function to find duplicates efficiently
      const { data: dupes, error: dupErr } = await supabase.rpc("find_duplicate_clients", { p_company_id: companyId });
      if (dupErr) throw dupErr;

      if (!dupes || dupes.length === 0) {
        return new Response(JSON.stringify({ success: true, merged: 0, message: "Nessun duplicato trovato" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      let merged = 0;
      const mergeErrors: any[] = [];
      const mergeDetails: any[] = [];

      for (const group of dupes) {
        const clientIds: string[] = group.client_ids;
        const erpIds: string[] = group.erp_ids;
        if (clientIds.length <= 1) continue;

        // Master is the first one (sorted by: has erp_id first, then oldest)
        const masterId = clientIds[0];

        for (let i = 1; i < clientIds.length; i++) {
          try {
            const { data: result } = await supabase.rpc("merge_duplicate_client", {
              p_master_id: masterId,
              p_duplicate_id: clientIds[i],
            });
            
            if (result === true) {
              merged++;
              mergeDetails.push({
                master_id: masterId,
                deleted_id: clientIds[i],
                master_erp: erpIds[0] || null,
                deleted_erp: erpIds[i] || null,
                company_name: group.normalized_name,
              });
            } else {
              mergeErrors.push({ duplicate_id: clientIds[i], name: group.normalized_name, error: "merge returned false" });
            }
          } catch (mergeErr: any) {
            mergeErrors.push({ duplicate_id: clientIds[i], name: group.normalized_name, error: mergeErr.message });
          }
        }
      }

      await supabase.from("erp_sync_log").insert({
        company_id: companyId, agent_id: agent.id, direction: "deduplicate_crm",
        records_synced: merged, records_failed: mergeErrors.length,
        errors: mergeErrors.length > 0 ? mergeErrors : null,
        completed_at: new Date().toISOString(),
      });

      return new Response(
        JSON.stringify({ success: true, merged, errors: mergeErrors, details: mergeDetails }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ error: "Unknown action" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e: any) {
    return new Response(
      JSON.stringify({ error: e.message || "Internal error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
