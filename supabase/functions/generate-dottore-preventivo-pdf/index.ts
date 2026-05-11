import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/**
 * Restituisce il payload `PreventivoData` (formato condiviso con il
 * generatore client `src/lib/preventivoPdfGenerator.ts`) per un preventivo
 * del Dottore delle Stampanti.
 *
 * Il PDF viene effettivamente renderizzato lato client (jsPDF) per
 * usare lo stesso layout Navy del CRM "Preventivo Noleggio".
 *
 * Body: { preventivo_id: string }
 * Returns: { data: PreventivoData, numero: string }
 */
serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { preventivo_id } = await req.json();
    if (!preventivo_id) throw new Error("preventivo_id mancante");

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    // 1) Preventivo
    const { data: prev, error: pErr } = await supabase
      .from("dottore_preventivi")
      .select("*")
      .eq("id", preventivo_id)
      .maybeSingle();
    if (pErr) throw pErr;
    if (!prev) throw new Error("Preventivo non trovato");

    // 2) Prospect
    const { data: prospect } = prev.prospect_id
      ? await supabase
        .from("dottore_prospects")
        .select("*")
        .eq("id", prev.prospect_id)
        .maybeSingle()
      : { data: null };

    // 3) Modello Dottore + collegamento CRM (immagine, descrizione marketing, specs)
    const { data: dottoreModel } = await supabase
      .from("dottore_printer_models")
      .select("*")
      .eq("code", prev.recommended_model_code)
      .maybeSingle();

    type CrmModel = {
      brand?: string | null;
      model?: string | null;
      full_name?: string | null;
      image_url?: string | null;
      quote_specs_summary?: string | null;
      quote_description?: string | null;
      technical_notes?: string | null;
    };
    let crmModel: CrmModel | null = null;

    // 3a) Match esplicito via FK
    if (dottoreModel?.crm_model_id) {
      const { data: cm } = await supabase
        .from("machine_models")
        .select(
          "brand, model, full_name, image_url, quote_specs_summary, quote_description, technical_notes",
        )
        .eq("id", dottoreModel.crm_model_id)
        .maybeSingle();
      crmModel = (cm as CrmModel) ?? null;
    }

    // 3b) Fallback: match fuzzy per codice/display name su machine_models.
    //     Es. code Dottore "C8101" → CRM "EPSON EM-C8101".
    if (!crmModel) {
      const code = (prev.recommended_model_code || "").trim();
      const candidates: string[] = [];
      if (code) candidates.push(code);
      if (dottoreModel?.display_name) {
        // Estraggo l'ultimo "token" del display name (es. "Bizhub C8101" -> "C8101")
        const tokens = String(dottoreModel.display_name)
          .split(/\s+/)
          .filter(Boolean);
        const last = tokens[tokens.length - 1];
        if (last && !candidates.includes(last)) candidates.push(last);
      }

      // Score function: privilegiamo i match che terminano col code (suffix exact)
      const scoreMatch = (m: any, needle: string): number => {
        const n = needle.toUpperCase();
        const model = String(m?.model || "").toUpperCase();
        const full = String(m?.full_name || "").toUpperCase();
        // Exact match: ottimo
        if (model === n || full === n) return 100;
        // Suffix con separatore: "EM-C8101" finisce con "-C8101", "EPSON EM-C8101" finisce con " EM-C8101"
    //  Vogliamo che "C800" matchi "EM-C800" ma NON "EM-C8100".
        const re = new RegExp(`(?:^|[\\s\\-/_])${n}$`);
        if (re.test(model) || re.test(full)) return 80;
        // Token match: il code è una parola intera nel model/full_name
        const wordRe = new RegExp(`(?:^|[\\s\\-/_])${n}(?:[\\s\\-/_]|$)`);
        if (wordRe.test(model) || wordRe.test(full)) return 60;
        // Solo substring (debole)
        return 10;
      };

      for (const needle of candidates) {
        const pattern = `%${needle}%`;
        const { data: matches } = await supabase
          .from("machine_models")
          .select(
            "id, brand, model, full_name, image_url, quote_specs_summary, quote_description, technical_notes",
          )
          .or(`model.ilike.${pattern},full_name.ilike.${pattern}`)
          .limit(20);
        if (!matches || matches.length === 0) continue;

        // Calcola score per ciascun candidato
        const scored = matches.map((m: any) => ({
          m,
          score: scoreMatch(m, needle),
        }));
        scored.sort((a, b) => b.score - a.score);

        const best = scored[0];
        const second = scored[1];

        // Accetta solo se il migliore è chiaramente migliore del secondo
        // (gap di almeno 20 punti) OPPURE è un match esatto/suffisso forte (>=80)
        const isUnambiguous =
          best.score >= 80 ||
          !second ||
          best.score - second.score >= 20;

        if (best.score >= 60 && isUnambiguous) {
          crmModel = best.m as CrmModel;
          // Best-effort: salvo la FK per la prossima volta (non blocco se fallisce)
          if (dottoreModel?.id && (best.m as any).id) {
            await supabase
              .from("dottore_printer_models")
              .update({ crm_model_id: (best.m as any).id })
              .eq("id", dottoreModel.id);
          }
          break;
        }
      }
    }

    // 4) Vendor (commerciale di riferimento) — Nome, Cognome, Email, Cellulare
    const { data: vendor } = await supabase
      .from("dottore_vendors")
      .select("display_name, first_name, last_name, email, phone")
      .eq("user_id", prev.vendor_id)
      .maybeSingle();

    // 5) Logo CN Solution (companies)
    const { data: company } = await supabase
      .from("companies")
      .select("logo_url")
      .eq("name", "CN SOLUTION S.R.L.")
      .maybeSingle();

    // ─── Mapping ──────────────────────────────────────────────
    const monthlyFee = Number(prev.monthly_fee) || 0;
    const duration = Number(prev.duration_months) || 60;

    // Frequenza fatturazione scelta dal vendor (mensile/trimestrale/...).
    // Codici riconosciuti dal PDF generator: M / T / S / A.
    const PERIODICITY_TO_CODE: Record<string, "M" | "T" | "S" | "A"> = {
      mensile: "M",
      trimestrale: "T",
      semestrale: "S",
      annuale: "A",
    };
    const PERIODICITY_TO_MONTHS: Record<string, number> = {
      mensile: 1,
      trimestrale: 3,
      semestrale: 6,
      annuale: 12,
    };
    const periodicityKey = String(prev.billing_periodicity ?? "trimestrale").toLowerCase();
    const frequenza = PERIODICITY_TO_CODE[periodicityKey] ?? "T";
    const months = PERIODICITY_TO_MONTHS[periodicityKey] ?? 3;
    // N° rate = durata totale (36 o 60 mesi) / mesi per rata
    const nrRate = Math.max(1, Math.round(duration / months));
    const importoRataPeriodo = monthlyFee * months;

    // Copie incluse per periodo (sempre copie/mese × mesi periodo)
    const monoMonthly = Number(prev.copy_package_mono ?? 0);
    const colorMonthly = Number(prev.copy_package_color ?? 0);
    const includedMonoPeriod = monoMonthly * months;
    const includedColorPeriod = colorMonthly * months;

    // Costi copia eccedenti (fallback ai default storici)
    const excessMono = prev.excess_cost_mono != null
      ? Number(prev.excess_cost_mono)
      : 0.009;
    const excessColor = prev.excess_cost_color != null
      ? Number(prev.excess_cost_color)
      : 0.09;

    // Configurazione (allestimento) — etichetta completa per il PDF
    const CONFIG_LABEL: Record<string, string> = {
      standard: "BASE (solo corpo MIF)",
      medium: "MEDIUM con 2° cassetto",
      full: "FULL con 2° cassetto e mobiletto",
    };
    const configurationLabel = CONFIG_LABEL[String(prev.configuration ?? "").toLowerCase()] ||
      String(prev.configuration ?? "");

    // Titolo riga: preferisco il nome CRM completo (es. "EPSON EM-C8101")
    // se è stato trovato un match, altrimenti uso il display name del Dottore.
    const modelTitle = (
      crmModel?.full_name ||
      crmModel?.model ||
      dottoreModel?.display_name ||
      prev.recommended_model_code ||
      ""
    ).toString().toUpperCase();
    // Descrizione marketing breve (riga sotto il titolo nel hero)
    const modelDescription = crmModel?.quote_description ||
      dottoreModel?.description || "";

    // Servizi inclusi standard noleggio Dottore
    const services = [
      {
        name: "Formazione Aziendale sull'utilizzo dell'apparecchiatura",
        icon_type: "training",
        included: true,
      },
      {
        name:
          "Assistenza tecnica On-site e Hotline sulla Stampante Multifunzione HARDWARE GRATUITA per l'intero noleggio entro le 24h lavorative.",
        icon_type: "support",
        included: true,
      },
      {
        name:
          "Trasporto, materiali di consumo, ricambi e schede elettroniche incluse (eccetto carta)",
        icon_type: "delivery",
        included: true,
      },
      {
        name:
          "Installazione di MPS Monitor, sistema di monitoraggio del toner e letture copie in automatico",
        icon_type: "monitoring",
        included: true,
      },
      {
        name: "Consegna e installazione su tutti i pc della tua azienda",
        icon_type: "delivery",
        included: true,
      },
    ];

    const line = {
      // Mostra il modello + l'allestimento completo (es. "EPSON EM-C8101 — FULL con 2° cassetto e mobiletto")
      description: configurationLabel
        ? `${modelTitle} — ${configurationLabel}`
        : modelTitle,
      // Il listino dà canoni MENSILI: in PDF si mostra il canone mensile come unitario,
      // poi le righe vengono raggruppate in rate trimestrali (3× canone mensile)
      importo_rata: monthlyFee,
      quantita: 1,
      totale: monthlyFee,
      list_price: monthlyFee,
      nr_rate: nrRate,
      frequenza_fatturazione: frequenza,
      importo_rata_periodo: importoRataPeriodo,
      tipo: "noleggio",
      copie_bw_incluse: monoMonthly, // copie/mese (la sezione COPIE calcola la soglia trimestrale)
      copie_colore_incluse: colorMonthly,
      eccedenza_bw: excessMono,
      eccedenza_colore: excessColor,
      soglia_bw: includedMonoPeriod,
      soglia_colore: includedColorPeriod,
      conguaglio_copie_bw: periodicityKey,
      conguaglio_copie_colore: periodicityKey,
      model_id: dottoreModel?.crm_model_id ?? null,
      image_url: crmModel?.image_url ?? dottoreModel?.image_url ?? null,
      model_description: modelDescription,
      quote_specs_summary: crmModel?.quote_specs_summary ?? null,
      configuration_label: configurationLabel,
      services,
    };

    // Indirizzo prospect compatto
    const sedeLegale = [
      prospect?.address,
      [prospect?.zip_code, prospect?.city, prospect?.province]
        .filter(Boolean)
        .join(" "),
    ]
      .filter((s) => s && s.toString().trim().length > 0)
      .join(" — ");

    const payload = {
      mode: "noleggio" as const,
      ragione_sociale: prospect?.business_name || "Cliente",
      partita_iva: prospect?.vat_number ?? undefined,
      codice_fiscale: prospect?.fiscal_code ?? undefined,
      sede_legale: sedeLegale || undefined,
      telefono: prospect?.contact_phone ?? undefined,
      email: prospect?.contact_email ?? undefined,
      pec: prospect?.pec ?? undefined,
      codice_univoco: prospect?.sdi_code ?? undefined,
      referente: prospect?.contact_name ?? undefined,
      iban: prospect?.iban ?? undefined,
      lines: [line],
      canone_cumulativo: true,
      contatore_unico: true,
      duration_months: duration,
      sla: "48h",
      assistance_included: true,
      toner_included: true,
      installation_included: true,
      old_machine_pickup: true,
      valid_days: 5,
      documenti_necessari:
        "- Documento d'identità & Codice fiscale dell'amministratore\n- IBAN Aziendale\n- Dati anagrafici azienda",
      notes: prev.notes ?? undefined,
      agent_name:
        [vendor?.first_name, vendor?.last_name].filter(Boolean).join(" ").trim() ||
        vendor?.display_name ||
        undefined,
      agent_email: vendor?.email ?? undefined,
      agent_phone: vendor?.phone ?? undefined,
      quote_number: prev.numero,
      status: prev.status,
      created_at: prev.created_at,
      services,
      company_logo_url: company?.logo_url ?? null,
    };

    return new Response(
      JSON.stringify({ data: payload, numero: prev.numero }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      },
    );
  } catch (err) {
    console.error("[generate-dottore-preventivo-pdf] error:", err);
    return new Response(
      JSON.stringify({ error: (err as Error).message ?? String(err) }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      },
    );
  }
});