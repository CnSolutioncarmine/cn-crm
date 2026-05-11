import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const OPENAPI_BASE = "https://company.openapi.com";

function extractAddress(addr: any) {
  if (!addr) return null;
  return {
    via: addr.streetName || addr.street || "",
    numero: addr.streetNumber || "",
    cap: addr.zipCode || addr.postalCode || "",
    citta: addr.town || addr.city || "",
    provincia: addr.province?.code || addr.province || "",
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const token = Deno.env.get("OPENAPI_TOKEN");
  if (!token) {
    return new Response(JSON.stringify({ error: "OPENAPI_TOKEN non configurato" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const { action, query, vatCode } = await req.json();

    if (action === "search" && query) {
      const url = `${OPENAPI_BASE}/IT-search?companyName=${encodeURIComponent(query)}&limit=10`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(`OpenAPI search failed [${res.status}]: ${JSON.stringify(data)}`);
      }

      const results = (data.data || []).map((item: any) => ({
        companyName: item.companyName || item.name || "",
        vatCode: item.vatCode || "",
        taxCode: item.taxCode || "",
        province: item.province?.code || "",
        town: item.town || "",
      }));

      return new Response(JSON.stringify({ results }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "lookup" && vatCode) {
      const cleanVat = vatCode.replace(/\s/g, "");

      // Fetch IT-advanced, IT-sdicode, and IT-marketing in parallel
      const authHeaders = { Authorization: `Bearer ${token}`, Accept: "application/json" };
      const advancedUrl = `${OPENAPI_BASE}/IT-advanced/${encodeURIComponent(cleanVat)}`;
      const sdiUrl = `${OPENAPI_BASE}/IT-sdicode/${encodeURIComponent(cleanVat)}`;
      const marketingUrl = `${OPENAPI_BASE}/IT-marketing/${encodeURIComponent(cleanVat)}`;
      console.log("Fetching IT-advanced, IT-sdicode, IT-marketing for:", cleanVat);

      const [res, sdiRes, mktRes] = await Promise.all([
        fetch(advancedUrl, { headers: authHeaders }),
        fetch(sdiUrl, { headers: authHeaders }),
        fetch(marketingUrl, { headers: authHeaders }).catch(() => null),
      ]);
      const rawData = await res.json();
      const sdiData = await sdiRes.json();
      const mktData = mktRes && mktRes.ok ? await mktRes.json() : null;
      console.log("IT-advanced status:", res.status);
      console.log("IT-sdicode status:", sdiRes.status);
      console.log("IT-marketing status:", mktRes?.status, "branches:", JSON.stringify(mktData?.data?.[0]?.branches)?.substring(0, 500));
      console.log("IT-marketing localUnits:", JSON.stringify(mktData?.data?.filter?.((i: any) => i.officeType?.code === "UL"))?.substring(0, 2000));
      const sdiFromEndpoint = sdiRes.ok && sdiData?.data?.[0]?.sdiCode ? sdiData.data[0].sdiCode : "";

      // If IT-advanced fails, fallback to IT-start
      if (!res.ok) {
        console.warn(`IT-advanced failed [${res.status}], trying IT-start fallback...`);
        const fallbackUrl = `${OPENAPI_BASE}/IT-start/${encodeURIComponent(cleanVat)}`;
        const fallbackRes = await fetch(fallbackUrl, {
          headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        });
        const fallbackData = await fallbackRes.json();
        if (!fallbackRes.ok) {
          throw new Error(`OpenAPI lookup failed [${fallbackRes.status}]: ${JSON.stringify(fallbackData)}`);
        }
        const items = fallbackData.data || [];
        const d = Array.isArray(items) ? items[0] : items;
        if (!d) {
          return new Response(JSON.stringify({ company: null }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        const address = d.address?.registeredOffice || d.address || {};
        const mapped = {
          ragione_sociale: d.companyName || d.name || "",
          partita_iva: d.vatCode || cleanVat,
          codice_fiscale: d.taxCode || "",
          sede_legale_via: address.streetName || address.street || "",
          sede_legale_nr: address.streetNumber || "",
          sede_legale_cap: address.zipCode || address.postalCode || "",
          sede_legale_citta: address.town || address.city || "",
          sede_legale_prov: address.province || "",
          pec: d.pec || d.digitalAddress || "",
          codice_univoco: sdiFromEndpoint || d.sdiCode || "",
          telefono: "",
          email: "",
          website: "",
          fax: "",
          codice_ateco: "",
          descrizione_ateco: "",
          numero_dipendenti: null,
          fatturato: null,
          data_costituzione: "",
          sedi_operative: [],
        };
        return new Response(JSON.stringify({ company: mapped }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Parse IT-advanced response - data can be an array of offices (sede legale + unità locali)
      const items = rawData.data || [];
      const allItems = Array.isArray(items) ? items : [items];
      
      // First item is usually the registered office (sede legale)
      const d = allItems[0];
      if (!d) {
        return new Response(JSON.stringify({ company: null }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Debug: log keys and branches-related fields
      console.log("allItems count:", allItems.length);
      console.log("d keys:", Object.keys(d));
      console.log("d.branches:", JSON.stringify(d.branches)?.substring(0, 2000));
      console.log("d.localUnits:", JSON.stringify(d.localUnits)?.substring(0, 2000));
      console.log("d.offices:", JSON.stringify(d.offices)?.substring(0, 2000));
      console.log("d.address keys:", d.address ? Object.keys(d.address) : "no address");
      console.log("d.address full:", JSON.stringify(d.address)?.substring(0, 2000));

      // Address - registered office
      const address = d.address?.registeredOffice || d.address || {};
      const province = address.province?.code || address.province || "";

      // Contacts - try multiple paths (IT-advanced + IT-marketing fallback)
      const contacts = d.contacts || {};
      const mktMain = mktData?.data?.[0] || {};
      const mktContacts = mktMain.contacts || {};

      // PEC and SDI - try all possible field names
      const pec = d.pec || d.digitalAddress || d.certifiedEmail || contacts.certifiedEmail || contacts.pec || mktMain.pec || "";
      const sdiCode = sdiFromEndpoint || d.sdiCode || d.recipientCode || d.electronicInvoiceCode || d.codeDestinatario || mktMain.sdiCode || "";

      // Phone/email - try contacts object and direct fields, fallback to marketing
      const phone = contacts.phone || d.phone || contacts.telephone || d.telephone || mktContacts.phone || mktContacts.telephone || "";
      const email = contacts.email || d.email || contacts.mail || mktContacts.email || mktContacts.mail || "";
      const website = contacts.website || d.website || contacts.web || mktContacts.website || mktContacts.web || "";

      // ATECO classification
      const ateco = d.atecoClassification?.ateco || d.ateco || {};

      // Balance sheet data
      const lastBalance = d.balanceSheets?.last || {};

      // Incorporation date
      const incorporationDate = d.incorporationDate || d.registrationDate || "";

      // Collect ALL sedi operative (branch offices / local units)
      const sediOperative: any[] = [];

      // 1. From branchOffice in address
      const branchOffice = d.address?.branchOffice;
      if (branchOffice) {
        const branchAddr = extractAddress(branchOffice);
        if (branchAddr && (branchAddr.via || branchAddr.citta)) {
          sediOperative.push({
            nome: "Sede Operativa",
            ...branchAddr,
            telefono: branchOffice.phone || "",
          });
        }
      }

      // 2. From additional items in the data array (local units / UL)
      for (let i = 1; i < allItems.length; i++) {
        const unit = allItems[i];
        if (!unit) continue;
        const unitAddr = unit.address?.registeredOffice || unit.address || {};
        const addr = extractAddress(unitAddr);
        if (addr && (addr.via || addr.citta)) {
          const officeType = unit.officeType?.description || "";
          const unitName = officeType.includes("Local") ? `Unità Locale ${i}` : 
                           officeType.includes("Administrative") ? "Sede Amministrativa" :
                           `Sede ${i + 1}`;
          sediOperative.push({
            nome: unit.companyName || unitName,
            ...addr,
            telefono: unit.contacts?.phone || unit.phone || "",
          });
        }
      }

      // 3. From branches array if present (IT-advanced)
      if (d.branches?.details && Array.isArray(d.branches.details)) {
        for (const branch of d.branches.details) {
          const brAddr = extractAddress(branch.address?.registeredOffice || branch.address || branch);
          if (brAddr && (brAddr.via || brAddr.citta)) {
            sediOperative.push({
              nome: branch.name || branch.companyName || "Filiale",
              ...brAddr,
              telefono: branch.contacts?.phone || branch.phone || "",
            });
          }
        }
      }

      // 4. From IT-marketing response (local units / UL)
      if (mktData?.data && Array.isArray(mktData.data)) {
        for (const unit of mktData.data) {
          // Skip the main office (SSL = sede legale)
          if (unit.officeType?.code === "SSL") continue;
          const unitAddr = unit.address?.registeredOffice || unit.address || {};
          const addr = extractAddress(unitAddr);
          if (addr && (addr.via || addr.citta)) {
            // Avoid duplicates
            const isDuplicate = sediOperative.some(
              (s: any) => s.via === addr.via && s.citta === addr.citta && s.cap === addr.cap
            );
            if (!isDuplicate) {
              const typeDesc = unit.officeType?.description || "";
              const unitName = typeDesc.includes("Local") ? "Unità Locale" :
                               typeDesc.includes("Amministrativ") ? "Sede Amministrativa" :
                               typeDesc || "Sede Operativa";
              sediOperative.push({
                nome: unit.companyName || unitName,
                ...addr,
                telefono: unit.contacts?.phone || unit.phone || "",
              });
            }
          }
        }
      }

      const mapped = {
        ragione_sociale: d.companyName || d.name || "",
        partita_iva: d.vatCode || cleanVat,
        codice_fiscale: d.taxCode || "",
        sede_legale_via: address.streetName || address.street || "",
        sede_legale_nr: address.streetNumber || "",
        sede_legale_cap: address.zipCode || address.postalCode || "",
        sede_legale_citta: address.town || address.city || "",
        sede_legale_prov: province,
        pec: pec,
        codice_univoco: sdiCode,
        telefono: phone,
        email: email,
        website: website,
        fax: contacts.fax || d.fax || "",
        codice_ateco: ateco.code || "",
        descrizione_ateco: ateco.description || "",
        numero_dipendenti: lastBalance.employees || null,
        fatturato: lastBalance.operatingRevenue || lastBalance.turnover || null,
        data_costituzione: incorporationDate,
        sedi_operative: sediOperative,
      };

      return new Response(JSON.stringify({ company: mapped }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Azione non valida. Usa 'search' o 'lookup'." }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    console.error("openapi-company error:", error);
    const msg = error instanceof Error ? error.message : "Errore sconosciuto";
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
