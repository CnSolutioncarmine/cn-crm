// Geocode the client address of a ticket using Mapbox.
// Stores latitude/longitude on client_locations and returns coords.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const MAPBOX_TOKEN = Deno.env.get("MAPBOX_PUBLIC_TOKEN")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function buildAddress(loc: any): string {
  const parts = [loc.address, loc.zip_code, loc.city, loc.province, "Italia"]
    .filter(Boolean)
    .join(", ");
  return parts;
}

async function geocode(address: string): Promise<{ lat: number; lon: number } | null> {
  const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(
    address,
  )}.json?country=it&limit=1&access_token=${MAPBOX_TOKEN}`;
  const r = await fetch(url);
  if (!r.ok) return null;
  const j = await r.json();
  const f = j.features?.[0];
  if (!f) return null;
  return { lon: f.center[0], lat: f.center[1] };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { ticket_id } = await req.json();
    if (!ticket_id) {
      return new Response(JSON.stringify({ error: "ticket_id required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

    // Resolve ticket -> client_location
    const { data: ticket, error: tErr } = await supabase
      .from("tickets")
      .select("id, client_id, client_location_id, client_latitude, client_longitude")
      .eq("id", ticket_id)
      .maybeSingle();
    if (tErr || !ticket) throw tErr ?? new Error("ticket not found");

    if (ticket.client_latitude && ticket.client_longitude) {
      return new Response(
        JSON.stringify({
          ok: true,
          cached: true,
          latitude: ticket.client_latitude,
          longitude: ticket.client_longitude,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    let loc: any = null;
    if (ticket.client_location_id) {
      const { data } = await supabase
        .from("client_locations")
        .select("id, address, city, province, zip_code, latitude, longitude")
        .eq("id", ticket.client_location_id)
        .maybeSingle();
      loc = data;
    } else if (ticket.client_id) {
      const { data } = await supabase
        .from("client_locations")
        .select("id, address, city, province, zip_code, latitude, longitude")
        .eq("client_id", ticket.client_id)
        .order("is_primary", { ascending: false })
        .limit(1)
        .maybeSingle();
      loc = data;
    }

    if (!loc) throw new Error("no client location");

    let lat = loc.latitude;
    let lon = loc.longitude;
    if (!lat || !lon) {
      const g = await geocode(buildAddress(loc));
      if (!g) throw new Error("geocode failed");
      lat = g.lat;
      lon = g.lon;
      await supabase
        .from("client_locations")
        .update({ latitude: lat, longitude: lon, geocoded_at: new Date().toISOString() })
        .eq("id", loc.id);
    }

    await supabase
      .from("tickets")
      .update({ client_latitude: lat, client_longitude: lon })
      .eq("id", ticket_id);

    return new Response(
      JSON.stringify({ ok: true, latitude: lat, longitude: lon }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    return new Response(JSON.stringify({ error: String((e as Error).message ?? e) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});