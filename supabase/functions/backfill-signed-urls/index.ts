import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const BUCKETS = [
  "ticket-photos",
  "ticket-signatures",
  "ticket-reports",
  "intervention-photos",
];
const TTL_SECONDS = 60 * 60 * 24 * 365; // 1 anno

interface TableTarget {
  table: string;
  column: string;
}

const TARGETS: TableTarget[] = [
  { table: "ticket_photos", column: "photo_url" },
  { table: "ticket_signatures", column: "signature_url" },
  { table: "ticket_reports", column: "report_url" },
  { table: "photo_report_entries", column: "photo_url" },
];

function extractPath(url: string, bucket: string): string | null {
  if (!url) return null;
  const markers = [
    `/object/public/${bucket}/`,
    `/object/sign/${bucket}/`,
  ];
  for (const m of markers) {
    const idx = url.indexOf(m);
    if (idx >= 0) {
      return url.substring(idx + m.length).split("?")[0];
    }
  }
  return null;
}

function detectBucket(url: string): string | null {
  for (const b of BUCKETS) {
    if (url.includes(`/${b}/`)) return b;
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(supabaseUrl, serviceKey);

    let dryRun = false;
    let targetFilter: string | null = null;
    try {
      const body = await req.json();
      dryRun = !!body?.dryRun;
      targetFilter = body?.table ?? null;
    } catch {
      // no body
    }

    const summary: Record<string, { scanned: number; updated: number; skipped: number; errors: number }> = {};
    const errors: string[] = [];

    for (const t of TARGETS) {
      if (targetFilter && targetFilter !== t.table) continue;
      summary[t.table] = { scanned: 0, updated: 0, skipped: 0, errors: 0 };

      const PAGE = 500;
      let from = 0;
      while (true) {
        const { data, error } = await admin
          .from(t.table)
          .select(`id, ${t.column}`)
          .like(t.column, "%/object/public/%")
          .range(from, from + PAGE - 1);

        if (error) {
          errors.push(`${t.table}: ${error.message}`);
          break;
        }
        if (!data || data.length === 0) break;

        for (const row of data as any[]) {
          summary[t.table].scanned++;
          const oldUrl: string = row[t.column];
          const bucket = detectBucket(oldUrl);
          if (!bucket) { summary[t.table].skipped++; continue; }
          const path = extractPath(oldUrl, bucket);
          if (!path) { summary[t.table].skipped++; continue; }

          const { data: signed, error: signErr } = await admin.storage
            .from(bucket)
            .createSignedUrl(path, TTL_SECONDS);

          if (signErr || !signed?.signedUrl) {
            summary[t.table].errors++;
            continue;
          }

          if (dryRun) { summary[t.table].updated++; continue; }

          const { error: updErr } = await admin
            .from(t.table)
            .update({ [t.column]: signed.signedUrl })
            .eq("id", row.id);

          if (updErr) summary[t.table].errors++;
          else summary[t.table].updated++;
        }

        if (data.length < PAGE) break;
        from += PAGE;
      }
    }

    return new Response(
      JSON.stringify({ ok: true, dryRun, summary, errors }, null, 2),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    return new Response(
      JSON.stringify({ ok: false, error: (e as Error).message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
