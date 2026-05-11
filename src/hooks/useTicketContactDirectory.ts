import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type PhoneEntry = {
  number: string;
  label: string;
  group: "sede" | "anagrafica";
};

interface Args {
  clientId?: string | null;
  locationId?: string | null;
  enabled?: boolean;
  /** Phones available inline on the ticket payload, used as fallback. */
  inlineFallback?: Array<{ number?: string | null; label: string }>;
}

/**
 * Loads all phone numbers reachable for a ticket: location phones, location-bound
 * contacts, then the full client anagraphic plus any general contacts.
 * Numbers are deduplicated and grouped (Sede vs Anagrafica).
 */
export function useTicketContactDirectory({
  clientId,
  locationId,
  enabled = true,
  inlineFallback = [],
}: Args) {
  const query = useQuery({
    queryKey: ["ticket_contact_directory", clientId ?? null, locationId ?? null],
    queryFn: async () => {
      const [clientFull, locationRow, contacts] = await Promise.all([
        clientId
          ? supabase
              .from("clients")
              .select(
                "phone, phone2, tech_contact_name, tech_contact_phone, admin_contact_name, admin_contact_phone, decision_maker_name, decision_maker_phone, economic_referent_name, economic_referent_phone, economic_referent_secondary_phone"
              )
              .eq("id", clientId)
              .maybeSingle()
          : Promise.resolve({ data: null } as any),
        locationId
          ? supabase
              .from("client_locations")
              .select("name, phone, phone2, contact_name, contact_phone")
              .eq("id", locationId)
              .maybeSingle()
          : Promise.resolve({ data: null } as any),
        clientId
          ? supabase
              .from("client_contacts")
              .select("first_name, last_name, role, phone, mobile, location_id")
              .eq("client_id", clientId)
          : Promise.resolve({ data: [] } as any),
      ]);
      return {
        client: (clientFull as any)?.data || null,
        location: (locationRow as any)?.data || null,
        contacts: ((contacts as any)?.data || []) as any[],
      };
    },
    enabled: !!clientId && enabled,
    staleTime: 60_000,
  });

  const phoneEntries: PhoneEntry[] = (() => {
    const list: PhoneEntry[] = [];
    const seen = new Set<string>();
    const push = (
      number: string | null | undefined,
      label: string,
      group: "sede" | "anagrafica"
    ) => {
      if (!number) return;
      const norm = String(number).trim();
      if (!norm) return;
      const key = norm.replace(/\s+/g, "");
      if (seen.has(key)) return;
      seen.add(key);
      list.push({ number: norm, label, group });
    };

    const data = query.data;
    const loc = data?.location;
    if (loc) {
      const locName = loc.name ? `Sede ${loc.name}` : "Sede";
      push(loc.phone, `${locName} · Tel`, "sede");
      push(loc.phone2, `${locName} · Tel 2`, "sede");
      push(
        loc.contact_phone,
        loc.contact_name ? `${locName} · ${loc.contact_name}` : `${locName} · Referente`,
        "sede"
      );
    }
    (data?.contacts || [])
      .filter((c: any) => locationId && c.location_id === locationId)
      .forEach((c: any) => {
        const fullName = [c.first_name, c.last_name].filter(Boolean).join(" ").trim();
        const base = fullName || c.role || "Contatto sede";
        push(c.phone, `Sede · ${base}${c.role && fullName ? ` (${c.role})` : ""}`, "sede");
        push(c.mobile, `Sede · ${base} (cell)`, "sede");
      });
    const cli = data?.client;
    if (cli) {
      push(cli.phone, "Cliente · Telefono", "anagrafica");
      push(cli.phone2, "Cliente · Telefono 2", "anagrafica");
      push(
        cli.tech_contact_phone,
        cli.tech_contact_name ? `Tecnico · ${cli.tech_contact_name}` : "Referente tecnico",
        "anagrafica"
      );
      push(
        cli.admin_contact_phone,
        cli.admin_contact_name ? `Amministrativo · ${cli.admin_contact_name}` : "Referente amministrativo",
        "anagrafica"
      );
      push(
        cli.decision_maker_phone,
        cli.decision_maker_name ? `Decisore · ${cli.decision_maker_name}` : "Decisore",
        "anagrafica"
      );
      push(
        cli.economic_referent_phone,
        cli.economic_referent_name ? `Economico · ${cli.economic_referent_name}` : "Referente economico",
        "anagrafica"
      );
      push(cli.economic_referent_secondary_phone, "Referente economico (alt.)", "anagrafica");
    }
    (data?.contacts || [])
      .filter((c: any) => !locationId || c.location_id !== locationId)
      .forEach((c: any) => {
        const fullName = [c.first_name, c.last_name].filter(Boolean).join(" ").trim();
        const base = fullName || c.role || "Contatto";
        push(c.phone, `Anagrafica · ${base}${c.role && fullName ? ` (${c.role})` : ""}`, "anagrafica");
        push(c.mobile, `Anagrafica · ${base} (cell)`, "anagrafica");
      });

    inlineFallback.forEach(({ number, label }) => push(number, label, "anagrafica"));

    return list;
  })();

  return { ...query, phoneEntries };
}