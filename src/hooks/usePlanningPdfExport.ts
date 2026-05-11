import { useCallback } from "react";
import { format, startOfWeek, addDays } from "date-fns";
import { it } from "date-fns/locale";
import jsPDF from "jspdf";
import { supabase } from "@/integrations/supabase/client";
import { translateMPSMessage } from "@/lib/mpsAlertCodes";
import { QRCodeCanvas } from "qrcode.react";
import { createRoot } from "react-dom/client";
import { createElement } from "react";
import type { PlanningTicket, PlanningTechnician } from "@/components/ticket/planning/PlanningGrid";

interface UsePlanningPdfExportProps {
  technicians: PlanningTechnician[];
  tickets: PlanningTicket[];
  currentDate: Date;
  viewMode: "day" | "week" | "month";
  companyId?: string;
}

interface MPSData {
  machine_id: string;
  toner_black: number | null;
  toner_cyan: number | null;
  toner_magenta: number | null;
  toner_yellow: number | null;
  waste_toner: number | null;
  drum_black: number | null;
  device_status: string | null;
  is_offline: boolean;
  last_update: string | null;
  counter_mono: number | null;
  counter_color: number | null;
  panel_message: string | null;
}

interface PriceListData {
  hourly_rate_onsite: number;
  hourly_rate_lab: number;
  hourly_rate_remote: number;
  call_fee: number;
  km_rate: number;
  km_threshold_free: number;
  daily_rate: number;
  min_billable_hours: number;
}
interface TicketNoteData {
  note_text: string;
  created_at: string;
  author_name: string | null;
}

interface TicketCoords {
  lat: number;
  lon: number;
}

interface ContactData {
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  mobile: string | null;
  role: string | null;
  is_primary: boolean;
}

// ── Haversine distance ──

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c * 1.3; // 1.3 road multiplier
}

// ── QR Code generator ──

async function generateQrDataUrl(text: string, size: number = 120): Promise<string> {
  return new Promise((resolve) => {
    const container = document.createElement("div");
    container.style.position = "absolute";
    container.style.left = "-9999px";
    document.body.appendChild(container);
    
    const root = createRoot(container);
    root.render(
      createElement(QRCodeCanvas, {
        value: text,
        size,
        level: "L",
        includeMargin: false,
      })
    );
    
    setTimeout(() => {
      const canvas = container.querySelector("canvas");
      const dataUrl = canvas ? canvas.toDataURL("image/png") : "";
      root.unmount();
      document.body.removeChild(container);
      resolve(dataUrl);
    }, 100);
  });
}

// ── Data fetchers ──

async function fetchTicketCoords(ticketIds: string[]): Promise<Map<string, TicketCoords>> {
  const map = new Map<string, TicketCoords>();
  if (ticketIds.length === 0) return map;

  // 1) Try ticket-level coordinates first
  const { data: ticketData } = await supabase
    .from("tickets")
    .select("id, client_latitude, client_longitude, client_id")
    .in("id", ticketIds);

  const needsGeocode: { ticketId: string; address: string }[] = [];

  (ticketData || []).forEach((d: any) => {
    if (d.client_latitude && d.client_longitude) {
      map.set(d.id, { lat: d.client_latitude, lon: d.client_longitude });
    }
  });

  // 2) For tickets without coords, try client_location first, then installation_address, then machine
  const missingIds = ticketIds.filter(id => !map.has(id));
  if (missingIds.length > 0) {
    // 2a) Try client_locations (sede intervento from wizard)
    const { data: ticketLocations } = await supabase
      .from("tickets")
      .select("id, client_id, client_location_id, machine_id")
      .in("id", missingIds);

    const locationIds = [...new Set((ticketLocations || []).map((t: any) => t.client_location_id).filter(Boolean))];
    if (locationIds.length > 0) {
      const { data: locations } = await supabase
        .from("client_locations")
        .select("id, address, city, province, latitude, longitude")
        .in("id", locationIds);

      const locMap = new Map<string, any>();
      (locations || []).forEach((l: any) => locMap.set(l.id, l));

      (ticketLocations || []).forEach((t: any) => {
        if (t.client_location_id && locMap.has(t.client_location_id) && !map.has(t.id)) {
          const loc = locMap.get(t.client_location_id);
          if (loc.latitude && loc.longitude) {
            map.set(t.id, { lat: loc.latitude, lon: loc.longitude });
          } else {
            const addr = [loc.address, loc.city, loc.province].filter(Boolean).join(", ");
            if (addr) needsGeocode.push({ ticketId: t.id, address: addr });
          }
        }
      });
    }

    // 2b) For still missing, try client installation_address
    const stillMissingAfterLoc = missingIds.filter(id => !map.has(id) && !needsGeocode.some(g => g.ticketId === id));
    if (stillMissingAfterLoc.length > 0) {
      const missingTickets = (ticketLocations || []).filter((d: any) => stillMissingAfterLoc.includes(d.id) && d.client_id);
      const clientIds = [...new Set(missingTickets.map((d: any) => d.client_id))];

      if (clientIds.length > 0) {
        const { data: clients } = await supabase
          .from("clients")
          .select("id, installation_address")
          .in("id", clientIds);

        const clientAddrMap = new Map<string, string>();
        (clients || []).forEach((c: any) => {
          if (c.installation_address) clientAddrMap.set(c.id, c.installation_address);
        });

        missingTickets.forEach((t: any) => {
          const addr = clientAddrMap.get(t.client_id);
          if (addr && !needsGeocode.some(g => g.ticketId === t.id)) {
            needsGeocode.push({ ticketId: t.id, address: addr });
          }
        });
      }
    }

    // 2c) For tickets still missing, try machine installation address
    const stillMissing = missingIds.filter(id => !map.has(id) && !needsGeocode.some(g => g.ticketId === id));
    if (stillMissing.length > 0) {
      const machineTickets = (ticketLocations || []).filter((t: any) => stillMissing.includes(t.id) && t.machine_id);
      const machineIds = [...new Set(machineTickets.map((t: any) => t.machine_id))];
      if (machineIds.length > 0) {
        const { data: machines } = await supabase
          .from("machines")
          .select("id, installation_address, installation_city, installation_province")
          .in("id", machineIds);
        const machineAddrMap = new Map<string, string>();
        (machines || []).forEach((m: any) => {
          const addr = [m.installation_address, m.installation_city, m.installation_province].filter(Boolean).join(", ");
          if (addr) machineAddrMap.set(m.id, addr);
        });
        machineTickets.forEach((t: any) => {
          if (t.machine_id && machineAddrMap.has(t.machine_id) && !needsGeocode.some(g => g.ticketId === t.id)) {
            needsGeocode.push({ ticketId: t.id, address: machineAddrMap.get(t.machine_id)! });
          }
        });
      }
    }
  }

  // 3) Geocode addresses via Mapbox
  if (needsGeocode.length > 0) {
    const { data: settings } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", "mapbox_token")
      .single();
    const mapboxToken = settings?.value;

    if (mapboxToken) {
      // Batch geocode (max 5 at a time to avoid rate limits)
      for (let i = 0; i < needsGeocode.length; i += 5) {
        const batch = needsGeocode.slice(i, i + 5);
        await Promise.all(batch.map(async ({ ticketId, address }) => {
          try {
            const query = encodeURIComponent(`${address}, Italy`);
            const res = await fetch(
              `https://api.mapbox.com/geocoding/v5/mapbox.places/${query}.json?access_token=${mapboxToken}&country=IT&limit=1`
            );
            const data = await res.json();
            if (data.features?.length > 0) {
              const [lon, lat] = data.features[0].center;
              map.set(ticketId, { lat, lon });
            }
          } catch (e) {
            console.warn("Geocode failed for ticket", ticketId, e);
          }
        }));
      }
    }
  }

  return map;
}

async function fetchTicketNotes(ticketIds: string[]): Promise<Map<string, TicketNoteData[]>> {
  const map = new Map<string, TicketNoteData[]>();
  if (ticketIds.length === 0) return map;
  const { data, error } = await supabase
    .from("ticket_notes")
    .select("ticket_id, note_text, created_at, is_internal, user_id")
    .in("ticket_id", ticketIds)
    .eq("is_internal", true)
    .order("created_at", { ascending: false });
  if (error) {
    console.error("Error fetching ticket notes:", error);
    return map;
  }
  const userIds = [...new Set((data || []).map((d: any) => d.user_id).filter(Boolean))];
  let authorMap = new Map<string, string>();
  if (userIds.length > 0) {
    const { data: employees } = await supabase
      .from("employees")
      .select("user_id, first_name, last_name")
      .in("user_id", userIds);
    (employees || []).forEach((e: any) => {
      if (e.user_id) authorMap.set(e.user_id, `${e.first_name || ""} ${e.last_name || ""}`.trim());
    });
  }
  (data || []).forEach((d: any) => {
    if (!d.ticket_id) return;
    const existing = map.get(d.ticket_id) || [];
    existing.push({ note_text: d.note_text, created_at: d.created_at, author_name: authorMap.get(d.user_id) || null });
    map.set(d.ticket_id, existing);
  });
  return map;
}

async function fetchMPSData(machineIds: string[]): Promise<Map<string, MPSData>> {
  const map = new Map<string, MPSData>();
  if (machineIds.length === 0) return map;
  const { data } = await supabase
    .from("mps_device_cache")
    .select("machine_id, toner_black, toner_cyan, toner_magenta, toner_yellow, waste_toner, drum_black, device_status, is_offline, last_update, counter_mono, counter_color, panel_message")
    .in("machine_id", machineIds);
  (data || []).forEach((d: any) => { if (d.machine_id) map.set(d.machine_id, d); });
  return map;
}

async function fetchDefaultPriceList(companyId: string): Promise<PriceListData | null> {
  if (!companyId) return null;
  const { data } = await supabase
    .from("service_price_lists")
    .select("hourly_rate_onsite, hourly_rate_lab, hourly_rate_remote, call_fee, km_rate, km_threshold_free, daily_rate, min_billable_hours")
    .eq("company_id", companyId)
    .eq("is_default", true)
    .maybeSingle();
  return data as PriceListData | null;
}

async function fetchCompanyInfo(companyId: string) {
  if (!companyId) return null;
  const { data } = await supabase
    .from("companies")
    .select("name, logo_url, phone, email, address, sede_logistica_lat, sede_logistica_lon")
    .eq("id", companyId)
    .maybeSingle();
  // Normalize field names for downstream usage
  if (data) {
    (data as any).latitude = (data as any).sede_logistica_lat;
    (data as any).longitude = (data as any).sede_logistica_lon;
  }
  return data;
}

// Fetch client contacts for tickets
async function fetchClientContacts(tickets: PlanningTicket[]): Promise<Map<string, ContactData[]>> {
  const map = new Map<string, ContactData[]>();
  // Get unique client IDs - we need to fetch from tickets table since PlanningTicket doesn't have client_id
  const ticketIds = tickets.map(t => t.id).filter(Boolean);
  if (ticketIds.length === 0) return map;

  // First get client_ids from tickets
  const { data: ticketData } = await supabase
    .from("tickets")
    .select("id, client_id")
    .in("id", ticketIds);
  
  if (!ticketData) return map;

  const clientIdMap = new Map<string, string>(); // ticketId -> clientId
  const clientIds = new Set<string>();
  ticketData.forEach((t: any) => {
    if (t.client_id) {
      clientIdMap.set(t.id, t.client_id);
      clientIds.add(t.client_id);
    }
  });

  if (clientIds.size === 0) return map;

  // Fetch contacts for all clients
  const { data: contacts } = await supabase
    .from("client_contacts" as any)
    .select("client_id, first_name, last_name, email, phone, mobile, role, is_primary")
    .in("client_id", [...clientIds])
    .order("is_primary", { ascending: false })
    .order("first_name", { ascending: true });

  if (!contacts) return map;

  // Group contacts by client_id
  const contactsByClient = new Map<string, ContactData[]>();
  (contacts as any[]).forEach((c: any) => {
    const list = contactsByClient.get(c.client_id) || [];
    list.push({
      first_name: c.first_name,
      last_name: c.last_name,
      email: c.email,
      phone: c.phone,
      mobile: c.mobile,
      role: c.role,
      is_primary: c.is_primary,
    });
    contactsByClient.set(c.client_id, list);
  });

  // Map to ticket IDs
  ticketData.forEach((t: any) => {
    if (t.client_id && contactsByClient.has(t.client_id)) {
      map.set(t.id, contactsByClient.get(t.client_id)!);
    }
  });

  return map;
}

// ── PDF Drawing helpers ──

function getPriorityColor(priority: string): [number, number, number] {
  switch (priority) {
    case "fermo_macchina": return [185, 28, 28];
    case "alta": return [194, 65, 12];
    case "normale": return [29, 78, 216];
    case "bassa": return [21, 128, 61];
    default: return [100, 116, 139];
  }
}

function getPriorityBgColor(priority: string): [number, number, number] {
  switch (priority) {
    case "fermo_macchina": return [254, 226, 226];
    case "alta": return [255, 237, 213];
    case "normale": return [219, 234, 254];
    case "bassa": return [220, 252, 231];
    default: return [241, 245, 249];
  }
}

function getPriorityLabel(priority: string): string {
  switch (priority) {
    case "fermo_macchina": return "FERMO MACCHINA";
    case "alta": return "ALTA";
    case "normale": return "NORMALE";
    case "bassa": return "BASSA";
    default: return (priority || "—").toUpperCase();
  }
}

function getTypeLabel(type: string | null): string {
  switch (type) {
    case "on_site": return "On-site";
    case "remote": return "Remoto";
    case "laboratory": return "Laboratorio";
    default: return type || "—";
  }
}

function euroFmt(n: number): string {
  return n.toLocaleString("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function drawRoundedRect(doc: jsPDF, x: number, y: number, w: number, h: number, r: number, style: "F" | "S" | "FD" = "F") {
  doc.roundedRect(x, y, w, h, r, r, style);
}

function drawTonerBarV2(doc: jsPDF, x: number, y: number, label: string, level: number | null, color: [number, number, number], barW: number = 25) {
  if (level === null || level === undefined) return;
  const barH = 3.2;
  const r = 1.5;
  const isLow = level < 15;

  doc.setFontSize(7);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(70, 70, 70);
  doc.text(label, x, y + 2.5);

  const barX = x + 5;

  doc.setFillColor(226, 232, 240);
  drawRoundedRect(doc, barX, y, barW, barH, r, "F");

  const fillW = Math.max(0, Math.min(barW, (level / 100) * barW));
  if (fillW > 0) {
    doc.setFillColor(color[0], color[1], color[2]);
    if (fillW >= barW) {
      drawRoundedRect(doc, barX, y, fillW, barH, r, "F");
    } else {
      doc.rect(barX, y, Math.min(fillW, barW - r), barH, "F");
    }
  }

  doc.setFontSize(6.5);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(isLow ? 185 : 51, isLow ? 28 : 65, isLow ? 28 : 82);
  doc.text(`${level}%`, barX + barW + 1.5, y + 2.5);
}

function drawPageFooter(doc: jsPDF, pageW: number, pageH: number, margin: number, pageNum: number, totalPages: number) {
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.2);
  doc.line(margin, pageH - 9, pageW - margin, pageH - 9);
  doc.setFontSize(5.5);
  doc.setTextColor(148, 163, 184);
  doc.setFont("helvetica", "normal");
  doc.text(`Generato il ${format(new Date(), "dd/MM/yyyy HH:mm")}`, margin, pageH - 5);
  doc.text(`Pagina ${pageNum} di ${totalPages}`, pageW - margin, pageH - 5, { align: "right" });
}

function drawCompanyHeader(doc: jsPDF, company: any, margin: number, pageW: number) {
  if (!company) return;
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(100, 116, 139);
  doc.text((company.name || "").toUpperCase(), pageW - margin, 8, { align: "right" });
  if (company.phone || company.email) {
    doc.setFontSize(5.5);
    doc.setFont("helvetica", "normal");
    const info = [company.phone, company.email].filter(Boolean).join(" | ");
    doc.text(info, pageW - margin, 12, { align: "right" });
  }
}

// ── Distance badge between cards ──

function drawDistanceBadge(doc: jsPDF, y: number, margin: number, contentW: number, distanceKm: number | null, durationMin: number | null): number {
  const badgeH = 4.5;
  const isNA = distanceKm === null || durationMin === null;
  const badgeW = isNA ? 28 : 44;
  const badgeX = margin + (contentW - badgeW) / 2;

  // Dotted line above
  doc.setDrawColor(200, 210, 220);
  doc.setLineWidth(0.15);
  const lineX1 = margin + 10;
  const lineX2 = margin + contentW - 10;
  for (let dx = lineX1; dx < badgeX - 2; dx += 2) {
    doc.line(dx, y + badgeH / 2, dx + 1, y + badgeH / 2);
  }
  for (let dx = badgeX + badgeW + 2; dx < lineX2; dx += 2) {
    doc.line(dx, y + badgeH / 2, dx + 1, y + badgeH / 2);
  }

  doc.setFillColor(248, 250, 252);
  drawRoundedRect(doc, badgeX, y, badgeW, badgeH, 2, "F");
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);
  drawRoundedRect(doc, badgeX, y, badgeW, badgeH, 2, "S");

  // Arrow icon
  const arrowX = badgeX + 5;
  const arrowY = y + badgeH / 2;
  doc.setFillColor(100, 116, 139);
  doc.triangle(arrowX, arrowY - 1.3, arrowX, arrowY + 1.3, arrowX + 2.2, arrowY, "F");
  doc.setLineWidth(0.4);
  doc.setDrawColor(100, 116, 139);
  doc.line(arrowX - 2, arrowY, arrowX, arrowY);

  if (isNA) {
    doc.setFontSize(6.5);
    doc.setFont("helvetica", "italic");
    doc.setTextColor(148, 163, 184);
    doc.text("N/D", badgeX + 11, y + 4);
  } else {
    doc.setFontSize(7);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(51, 65, 85);
    doc.text(`${distanceKm.toFixed(1)} km`, badgeX + 11, y + 4);
    
    doc.setFontSize(6);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139);
    doc.text(`~${Math.round(durationMin)} min`, badgeX + 35, y + 4);
  }

  return y + badgeH + 1;
}

// ── Warning triangle (replaces ⚠ emoji) ──

function drawWarningTriangle(doc: jsPDF, x: number, y: number, size: number = 2.5) {
  doc.setFillColor(180, 83, 9);
  doc.triangle(x, y - size, x - size * 0.8, y + size * 0.4, x + size * 0.8, y + size * 0.4, "F");
  doc.setFillColor(255, 255, 255);
  doc.rect(x - 0.2, y - size * 0.5, 0.4, size * 0.6, "F");
  doc.circle(x, y + size * 0.1, 0.25, "F");
}

// ── Card height estimator (dry run) ──

function estimateCardHeight(
  t: PlanningTicket,
  mps: MPSData | undefined,
  priceList: PriceListData | null,
  internalNotes: TicketNoteData[],
  contacts: ContactData[],
  ticketKm?: number,
): number {
  const headerH = 7;
  const lineH = 4;
  let h = headerH + 2;
  h += lineH; // client
  const shownContacts = contacts.slice(0, 2);
  if (shownContacts.length > 0) {
    h += 3 + shownContacts.length * 3 + 0.5;
  }
  if (t.installation_address) h += lineH;
  if (ticketKm !== undefined) h += lineH * 0.8;
  if (t.machine_brand || t.machine_model || t.machine_serial) h += lineH;
  if (t.contract_number) h += lineH * 0.8;
  h += lineH; // subject
  if (mps && (mps.toner_black !== null || mps.toner_cyan !== null)) {
    h += 3 + 4 + 4 + 3;
    if (mps.panel_message) h += 3;
  }
  h += 1;
  const hasContract = !!t.contract_id;
  const showAsPagamento = !hasContract;
  if (hasContract) {
    h += 6;
  } else if (showAsPagamento) {
    const billingNote = (t.billing_status && t.billing_status !== 'pending') ? t.billing_status : (t.notes || null);
    const hasBillingNote = !!billingNote;
    h += priceList ? (hasBillingNote ? 17 : 14) : (hasBillingNote ? 9 : 6);
  } else {
    h += 5;
  }
  const noteShown = showAsPagamento && t.notes && (!t.billing_status || t.billing_status === 'pending');
  if (t.notes && !noteShown) h += 4 + Math.min(3, Math.ceil(t.notes.length / 80)) * 3.5;
  if (internalNotes.length > 0) {
    h += 4;
    internalNotes.slice(0, 4).forEach(n => {
      h += 3 * Math.min(2, Math.ceil(n.note_text.length / 80));
    });
    h += 0.5;
  }
  // QR sits inside the header (top-right) — no extra bottom space needed.
  h += 1;
  return h;
}

// ── Main card drawing ──

function drawTicketCardV3(
  doc: jsPDF,
  t: PlanningTicket,
  mps: MPSData | undefined,
  priceList: PriceListData | null,
  internalNotes: TicketNoteData[],
  contacts: ContactData[],
  y: number,
  pageW: number,
  margin: number,
  cardIndex: number,
  qrDataUrl?: string,
  ticketKm?: number,
): number {
  const contentW = pageW - margin * 2;
  const cardStartY = y;
  const [pr, pg, pb] = getPriorityColor(t.priority);
  const headerH = 7;
  const labelX = margin + 4;
  const valX = margin + 22;
  const lineH = 4;

  const shownContacts = contacts.slice(0, 2);
  const totalCardH = estimateCardHeight(t, mps, priceList, internalNotes, contacts, ticketKm);

  // ══════════════════════════════════════════════════
  // PHASE 1: Draw ALL backgrounds and borders FIRST
  // ══════════════════════════════════════════════════

  // Card shadow (subtle)
  doc.setFillColor(230, 233, 238);
  drawRoundedRect(doc, margin + 0.5, cardStartY + 0.5, contentW, totalCardH, 2.5, "F");

  // Card background
  doc.setFillColor(255, 255, 255);
  drawRoundedRect(doc, margin, cardStartY, contentW, totalCardH, 2.5, "F");

  // Card border
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  drawRoundedRect(doc, margin, cardStartY, contentW, totalCardH, 2.5, "S");

  // Priority side bar with rounded top
  doc.setFillColor(pr, pg, pb);
  doc.rect(margin, cardStartY + 2, 2.5, totalCardH - 4, "F");

  // Header background
  doc.setFillColor(pr, pg, pb);
  drawRoundedRect(doc, margin, cardStartY, contentW, headerH, 2.5, "F");
  doc.rect(margin, cardStartY + headerH - 2, contentW, 2, "F");

  // ══════════════════════════════════════════════════
  // PHASE 2: Draw ALL text and content ON TOP
  // ══════════════════════════════════════════════════

  let curY = cardStartY;

  // ── Header ──
  doc.setFontSize(8.5);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(255, 255, 255);
  doc.text(`#${t.ticket_number}`, margin + 5, curY + headerH / 2 + 1);

  const timeStr = `${t.scheduled_time?.slice(0, 5) || "—"} – ${t.scheduled_end_time?.slice(0, 5) || "—"}`;
  doc.setFontSize(7);
  doc.setFont("helvetica", "normal");
  doc.text(timeStr, margin + 42, curY + headerH / 2 + 1);

  // Type badge
  const typeLabel = getTypeLabel(t.ticket_type);
  const typeW = doc.getTextWidth(typeLabel) + 4;
  doc.setFillColor(255, 255, 255, 0.2);
  drawRoundedRect(doc, margin + 66, curY + (headerH - 4) / 2, typeW, 4, 1.2, "F");
  doc.setFontSize(6);
  doc.setTextColor(255, 255, 255);
  doc.text(typeLabel, margin + 68, curY + headerH / 2 + 0.8);

  // QR code in header (top-right) — replaces dedicated bottom row
  const qrSize = headerH - 1.4;
  const qrX = margin + contentW - qrSize - 1;
  const qrY = curY + 0.7;
  if (qrDataUrl) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.rect(qrX - 0.4, qrY - 0.4, qrSize + 0.8, qrSize + 0.8, "F");
      doc.addImage(qrDataUrl, "PNG", qrX, qrY, qrSize, qrSize);
    } catch { /* skip */ }
  }

  // Priority badge (positioned to the left of the QR)
  const prioLabel = getPriorityLabel(t.priority);
  const prioW = doc.getTextWidth(prioLabel) + 6;
  const prioRightEdge = margin + contentW - qrSize - 3;
  doc.setFillColor(255, 255, 255);
  drawRoundedRect(doc, prioRightEdge - prioW, curY + (headerH - 4.2) / 2, prioW, 4.2, 1.2, "F");
  doc.setFontSize(6.5);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(pr, pg, pb);
  doc.text(prioLabel, prioRightEdge - 1, curY + headerH / 2 + 1, { align: "right" });

  curY += headerH + 1.5;

  // ── Body rows ──
  const drawRow = (label: string, value: string, bold = false) => {
    doc.setFontSize(6.5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(100, 116, 139);
    doc.text(label, labelX, curY + 3.5);
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setTextColor(30, 41, 59);
    const maxTextW = contentW - (valX - margin) - 4;
    const trimmed = doc.splitTextToSize(value, maxTextW)[0] || value.substring(0, 100);
    doc.text(trimmed, valX, curY + 3.5);
    doc.setDrawColor(240, 242, 245);
    doc.setLineWidth(0.1);
    doc.line(labelX, curY + lineH, margin + contentW - 4, curY + lineH);
    curY += lineH;
  };

  // Cliente
  let clientVal = t.client_name;
  if (t.client_phone) clientVal += `  Tel: ${t.client_phone}`;
  if (t.requester_name) clientVal += `  |  Rif: ${t.requester_name}${t.requester_phone ? ` (${t.requester_phone})` : ""}`;
  drawRow("Cliente", clientVal, true);

  // ── Contatti cliente ──
  if (shownContacts.length > 0) {
    curY += 0.3;
    const contactBlockW = contentW - 8;
    const contactBlockH = 3 + shownContacts.length * 3;
    doc.setFillColor(239, 246, 255);
    drawRoundedRect(doc, labelX, curY, contactBlockW, contactBlockH, 1.5, "F");
    doc.setDrawColor(191, 219, 254);
    doc.setLineWidth(0.2);
    drawRoundedRect(doc, labelX, curY, contactBlockW, contactBlockH, 1.5, "S");
    doc.setFillColor(59, 130, 246);
    doc.rect(labelX, curY + 1, 1.2, contactBlockH - 2, "F");

    doc.setFontSize(5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(30, 64, 175);
    doc.text("CONTATTI", labelX + 4, curY + 2.4);
    curY += 3;

    shownContacts.forEach((c) => {
      doc.setFontSize(5.5);
      doc.setFont("helvetica", c.is_primary ? "bold" : "normal");
      doc.setTextColor(30, 41, 59);
      let contactLine = `${c.first_name} ${c.last_name}`;
      if (c.role) contactLine += ` (${c.role})`;
      if (c.is_primary) contactLine += " \u2605";
      const contactParts: string[] = [];
      if (c.phone) contactParts.push(`Tel: ${c.phone}`);
      if (c.mobile) contactParts.push(`Cell: ${c.mobile}`);
      if (c.email) contactParts.push(c.email);
      if (contactParts.length > 0) contactLine += `  —  ${contactParts.join("  |  ")}`;
      const maxW = contactBlockW - 8;
      const trimmedContact = doc.splitTextToSize(contactLine, maxW)[0] || contactLine.substring(0, 120);
      doc.text(trimmedContact, labelX + 4, curY + 2.2);
      curY += 3;
    });
    curY += 0.5;
  }

  if (t.installation_address) {
    drawRow("Indirizzo", t.installation_address);
  }

  // KM from HQ or previous ticket
  if (ticketKm !== undefined) {
    doc.setFontSize(6);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139);
    if (ticketKm < 0.5) {
      doc.text(`Distanza: presso sede`, valX, curY + 3);
    } else {
      const mins = Math.round((ticketKm / 50) * 60);
      doc.text(`Distanza: ${ticketKm.toFixed(1)} km  (~${mins} min)`, valX, curY + 3);
    }
    curY += lineH * 0.8;
  }

  if (t.machine_brand || t.machine_model || t.machine_serial) {
    let machVal = [t.machine_brand, t.machine_model].filter(Boolean).join(" ");
    if (t.machine_serial) machVal += `  |  S/N: ${t.machine_serial}`;
    drawRow("Macchina", machVal);
  }

  if (t.contract_number) {
    doc.setFontSize(6);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(71, 85, 105);
    doc.text(`Contratto: ${t.contract_number}${t.contract_type ? ` (${t.contract_type})` : ""}`, valX, curY + 3);
    curY += lineH * 0.8;
  }

  let subVal = t.subject || "—";
  if (t.description) subVal += " — " + t.description.substring(0, 80);
  drawRow("Oggetto", subVal);

  // ── Toner MPS section ──
  if (mps && (mps.toner_black !== null || mps.toner_cyan !== null)) {
    curY += 0.5;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.2);
    doc.line(labelX, curY, margin + contentW - 4, curY);
    curY += 1;

    doc.setFontSize(6);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(100, 116, 139);
    doc.text("CONSUMABILI MPS", labelX, curY + 2);
    curY += 3;

    const availW = contentW - (valX - margin) - 8;
    const tonerBarW = Math.min(25, (availW - 20) / 2);
    const col1X = valX;
    const col2X = valX + tonerBarW + 18;

    drawTonerBarV2(doc, col1X, curY, "K", mps.toner_black, [30, 30, 30], tonerBarW);
    drawTonerBarV2(doc, col2X, curY, "C", mps.toner_cyan, [6, 182, 212], tonerBarW);
    curY += 4;
    drawTonerBarV2(doc, col1X, curY, "M", mps.toner_magenta, [236, 72, 153], tonerBarW);
    drawTonerBarV2(doc, col2X, curY, "Y", mps.toner_yellow, [234, 179, 8], tonerBarW);
    curY += 4;

    doc.setFontSize(5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139);
    const parts: string[] = [];
    if (mps.counter_mono !== null) parts.push(`B/N: ${mps.counter_mono.toLocaleString("it-IT")}`);
    if (mps.counter_color !== null) parts.push(`Col: ${mps.counter_color.toLocaleString("it-IT")}`);
    if (mps.device_status) parts.push(`${mps.device_status}${mps.is_offline ? " [OFFLINE]" : ""}`);
    if (mps.last_update) parts.push(`Agg: ${format(new Date(mps.last_update), "dd/MM HH:mm")}`);
    if (parts.length > 0) {
      doc.text(parts.join("  |  "), valX, curY + 1.5);
      curY += 3;
    }
    if (mps.panel_message) {
      doc.setFontSize(5);
      doc.setFont("helvetica", "italic");
      doc.setTextColor(180, 83, 9);
      drawWarningTriangle(doc, valX + 1.5, curY + 1.2, 1.2);
      doc.text(` ${translateMPSMessage(mps.panel_message).substring(0, 90)}`, valX + 4, curY + 1.7);
      curY += 3;
    }
  }

  // ── Fatturazione section ──
  curY += 0.5;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.2);
  doc.line(labelX, curY, margin + contentW - 4, curY);
  curY += 0.5;

  const hasContract = !!t.contract_id;
  const showAsPagamento = !hasContract;

  if (hasContract) {
    const boxW = contentW - 8;
    const contractLabel = t.contract_number ? `IN CONTRATTO  -  ${t.contract_number}` : "IN CONTRATTO";
    doc.setFillColor(236, 253, 245);
    drawRoundedRect(doc, labelX, curY, boxW, 5, 1.2, "F");
    doc.setDrawColor(74, 222, 128);
    doc.setLineWidth(0.4);
    drawRoundedRect(doc, labelX, curY, boxW, 5, 1.2, "S");
    doc.setFillColor(34, 197, 94);
    doc.rect(labelX, curY + 0.7, 1.2, 3.6, "F");
    doc.setFontSize(6.5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(21, 128, 61);
    doc.text(contractLabel, labelX + 4, curY + 3.5);
    curY += 6;
  } else if (showAsPagamento) {
    const boxW = contentW - 8;
    const billingNote = (t.billing_status && t.billing_status !== 'pending') ? t.billing_status : (t.notes || null);
    const hasBillingNote = !!billingNote;
    const boxH = priceList ? (hasBillingNote ? 16 : 13) : (hasBillingNote ? 8 : 5);
    doc.setFillColor(254, 242, 242);
    drawRoundedRect(doc, labelX, curY, boxW, boxH, 1.5, "F");
    doc.setDrawColor(248, 113, 113);
    doc.setLineWidth(0.4);
    drawRoundedRect(doc, labelX, curY, boxW, boxH, 1.5, "S");
    doc.setFillColor(239, 68, 68);
    doc.rect(labelX, curY + 1, 1.2, boxH - 2, "F");

    doc.setFontSize(6.5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(185, 28, 28);
    doc.text("A PAGAMENTO", labelX + 4, curY + 3.8);

    if (hasBillingNote) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(6);
      doc.setTextColor(153, 27, 27);
      const noteText = doc.splitTextToSize(billingNote!, boxW - 12)[0] || billingNote!.substring(0, 80);
      doc.text(noteText, labelX + 4, curY + 7);
    }

    if (priceList) {
      let prY = curY + (hasBillingNote ? 9 : 5.5);
      doc.setFontSize(5);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(120, 53, 53);
      const rateType = t.ticket_type === "remote" ? "remoto" : t.ticket_type === "laboratory" ? "lab" : "on-site";
      const rate = t.ticket_type === "remote" ? priceList.hourly_rate_remote
        : t.ticket_type === "laboratory" ? priceList.hourly_rate_lab
        : priceList.hourly_rate_onsite;
      doc.text(`Tariffa ${rateType}: ${euroFmt(rate)} EUR/h  |  Chiamata: ${euroFmt(priceList.call_fee)} EUR`, labelX + 4, prY + 1.5);
      prY += 3;
      doc.text(`Km: ${euroFmt(priceList.km_rate)} EUR/km oltre ${priceList.km_threshold_free}km  |  Min. fatt.: ${priceList.min_billable_hours}h`, labelX + 4, prY + 1.5);
    }
    curY += boxH + 0.5;
  } else {
    doc.setFontSize(6);
    doc.setFont("helvetica", "italic");
    doc.setTextColor(180, 180, 180);
    doc.text("Fatturazione non specificata", labelX, curY + 3.5);
    curY += 5;
  }

  // ── Note ticket ──
  const noteAlreadyShown = showAsPagamento && t.notes && (!t.billing_status || t.billing_status === 'pending');
  if (t.notes && !noteAlreadyShown) {
    doc.setFontSize(6);
    doc.setFont("helvetica", "italic");
    doc.setTextColor(71, 85, 105);
    const noteLines = doc.splitTextToSize(`> ${t.notes}`, contentW - 10);
    noteLines.slice(0, 3).forEach((line: string) => {
      doc.text(line, labelX, curY + 2.5);
      curY += 3.5;
    });
  }

  // ── Note interne ──
  if (internalNotes.length > 0) {
    curY += 1;
    const notesBlockH = 4 + internalNotes.slice(0, 4).reduce((h, n) => h + 3.5 * Math.min(2, Math.ceil(n.note_text.length / 80)), 0) + 1;
    doc.setFillColor(254, 252, 232);
    drawRoundedRect(doc, labelX, curY, contentW - 8, notesBlockH, 1.5, "F");
    doc.setDrawColor(253, 224, 71);
    doc.setLineWidth(0.3);
    drawRoundedRect(doc, labelX, curY, contentW - 8, notesBlockH, 1.5, "S");
    doc.setFillColor(234, 179, 8);
    doc.rect(labelX, curY + 1, 1.2, notesBlockH - 2, "F");

    doc.setFontSize(6);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(133, 77, 14);
    doc.text("NOTE INTERNE", labelX + 4, curY + 3);
    curY += 4;

    internalNotes.slice(0, 4).forEach((note) => {
      doc.setFontSize(5.5);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(113, 63, 18);
      const dateStr = note.created_at ? format(new Date(note.created_at), "dd/MM HH:mm") : "";
      const author = note.author_name || "";
      const prefix = [dateStr, author].filter(Boolean).join(" - ");
      const noteLines = doc.splitTextToSize(`${prefix ? `[${prefix}] ` : ""}${note.note_text}`, contentW - 16);
      noteLines.slice(0, 2).forEach((line: string) => {
        doc.text(line, labelX + 4, curY + 2);
        curY += 3.5;
      });
    });
    curY += 1;
  }

  doc.setTextColor(0, 0, 0);
  return cardStartY + totalCardH;
}

// ── Helpers ──

function drawDaySummary(doc: jsPDF, tickets: PlanningTicket[], y: number, margin: number, contentW: number, totalKm?: number): number {
  let curY = y + 1;
  const summaryH = 9;
  
  // Background
  doc.setFillColor(30, 41, 59);
  drawRoundedRect(doc, margin, curY, contentW, summaryH, 2, "F");

  const total = tickets.length;
  const billable = tickets.filter(t => !t.contract_id).length;
  const contract = tickets.filter(t => !!t.contract_id).length;

  // Title
  doc.setFontSize(6.5);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(255, 255, 255);
  doc.text("RIEPILOGO", margin + 4, curY + 3.5);

  // Stats as badges
  let sx = margin + 28;
  const drawStatBadge = (label: string, value: string, bgColor: [number, number, number], textColor: [number, number, number]) => {
    const w = doc.getTextWidth(`${label}: ${value}`) + 8;
    doc.setFillColor(bgColor[0], bgColor[1], bgColor[2]);
    drawRoundedRect(doc, sx, curY + 1, w, 4, 1, "F");
    doc.setFontSize(5.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(textColor[0], textColor[1], textColor[2]);
    doc.text(`${label}: `, sx + 2, curY + 3.7);
    doc.setFont("helvetica", "bold");
    doc.text(value, sx + 2 + doc.getTextWidth(`${label}: `), curY + 3.7);
    sx += w + 3;
  };

  drawStatBadge("Interventi", `${total}`, [51, 65, 85], [226, 232, 240]);
  drawStatBadge("A pagamento", `${billable}`, [127, 29, 29], [254, 202, 202]);
  drawStatBadge("In contratto", `${contract}`, [20, 83, 45], [187, 247, 208]);
  if (totalKm !== undefined && totalKm > 0) {
    drawStatBadge("Km stimati", `${totalKm.toFixed(1)}`, [30, 58, 138], [191, 219, 254]);
  }

  // Bottom line
  doc.setFontSize(4.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(148, 163, 184);
  const durata = tickets.reduce((acc, t) => acc + ((t as any).estimated_duration_minutes || 60), 0);
  doc.text(`Durata stimata: ${Math.floor(durata / 60)}h ${durata % 60}min`, margin + 4, curY + 7.5);

  curY += summaryH + 2;
  return curY;
}

function drawTechNotesBox(doc: jsPDF, y: number, margin: number, contentW: number, pageH: number): number {
  let curY = y;
  if (curY > pageH - 22) return curY;
  
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  const boxH = Math.min(18, pageH - curY - 10);
  drawRoundedRect(doc, margin, curY, contentW, boxH, 1.5, "S");
  
  doc.setFontSize(6);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(148, 163, 184);
  doc.text("NOTE DEL TECNICO", margin + 3, curY + 4);
  
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.1);
  for (let lineY = curY + 7; lineY < curY + boxH - 1; lineY += 3.5) {
    doc.line(margin + 3, lineY, margin + contentW - 3, lineY);
  }
  
  curY += boxH + 2;
  return curY;
}

// ── Compute KM for each ticket (from HQ or previous) ──

function computeTicketKms(
  dayTickets: PlanningTicket[],
  coordsMap: Map<string, TicketCoords>,
  hqCoords: TicketCoords | null
): { kmMap: Map<string, number>; totalKm: number } {
  const kmMap = new Map<string, number>();
  let totalKm = 0;

  let lastKnownCoords: TicketCoords | null = hqCoords;

  dayTickets.forEach((t, idx) => {
    const toCoords = coordsMap.get(t.id);
    if (!toCoords) return;

    // Use the last known position (HQ, or last ticket with coords)
    const fromCoords = idx === 0 ? hqCoords : lastKnownCoords;

    if (fromCoords) {
      const km = haversineKm(fromCoords.lat, fromCoords.lon, toCoords.lat, toCoords.lon);
      kmMap.set(t.id, km);
      totalKm += km;
    }

    // Update last known position
    lastKnownCoords = toCoords;
  });

  return { kmMap, totalKm };
}

// ── Main export hook ──

export function usePlanningPdfExport({ technicians, tickets, currentDate, companyId }: UsePlanningPdfExportProps & { companyId?: string }) {
  
  const exportWeeklyPdf = useCallback(async () => {
    const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
    const days = Array.from({ length: 5 }, (_, i) => addDays(weekStart, i));
    const weekLabel = `${format(weekStart, "d MMM", { locale: it })} – ${format(addDays(weekStart, 4), "d MMM yyyy", { locale: it })}`;

    const machineIds = [...new Set(tickets.map((t) => t.machine_id).filter(Boolean))] as string[];
    const ticketIds = [...new Set(tickets.map((t) => t.id).filter(Boolean))] as string[];
    const [mpsMap, priceList, company, notesMap, coordsMap, contactsMap] = await Promise.all([
      fetchMPSData(machineIds),
      companyId ? fetchDefaultPriceList(companyId) : Promise.resolve(null),
      companyId ? fetchCompanyInfo(companyId) : Promise.resolve(null),
      fetchTicketNotes(ticketIds),
      fetchTicketCoords(ticketIds),
      fetchClientContacts(tickets),
    ]);

    // HQ coords from company
    const hqCoords: TicketCoords | null = company?.latitude && company?.longitude
      ? { lat: company.latitude, lon: company.longitude } : null;

    const qrMap = new Map<string, string>();
    const baseUrl = window.location.origin;
    await Promise.all(
      ticketIds.map(async (id) => {
        const url = `${baseUrl}/ticket?id=${id}`;
        const dataUrl = await generateQrDataUrl(url);
        if (dataUrl) qrMap.set(id, dataUrl);
      })
    );

    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const pageW = 297;
    const pageH = 210;
    const margin = 10;
    const contentW = pageW - margin * 2;
    let totalPages = 1;

    technicians.forEach((tech, techIdx) => {
      if (techIdx > 0) { doc.addPage(); totalPages++; }

      drawCompanyHeader(doc, company, margin, pageW);

      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(15, 23, 42);
      doc.text(`Planning Settimanale`, margin, 12);
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(71, 85, 105);
      doc.text(`${tech.name}  —  ${weekLabel}`, margin, 18);

      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.3);
      doc.line(margin, 20, pageW - margin, 20);

      let y = 24;
      let cardIndex = 0;

      days.forEach((day) => {
        const dayStr = format(day, "yyyy-MM-dd");
        const dayTickets = tickets
          .filter((t) => t.scheduled_date === dayStr && t.assigned_to === tech.id)
          .sort((a, b) => (a.scheduled_time || "").localeCompare(b.scheduled_time || ""));

        if (dayTickets.length === 0) return;

        if (y > pageH - 45) { doc.addPage(); totalPages++; y = 12; }
        doc.setFillColor(30, 41, 59);
        drawRoundedRect(doc, margin, y, contentW, 6, 1.5, "F");
        doc.setFontSize(8);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(255, 255, 255);
        doc.text(format(day, "EEEE d MMMM", { locale: it }).toUpperCase(), margin + 3, y + 4.2);
        doc.setFontSize(6);
        doc.setFont("helvetica", "normal");
        doc.text(`${dayTickets.length} interventi`, margin + contentW - 3, y + 4.2, { align: "right" });
        y += 8;

        const { kmMap, totalKm: dayTotalKm } = computeTicketKms(dayTickets, coordsMap, hqCoords);

        dayTickets.forEach((t, idx) => {
          const mps = t.machine_id ? mpsMap.get(t.machine_id) : undefined;
          const ticketKm = kmMap.get(t.id);
          const cardH = estimateCardHeight(t, mps, priceList, notesMap.get(t.id) || [], contactsMap.get(t.id) || [], ticketKm);
          if (y + cardH > pageH - 12) { doc.addPage(); totalPages++; y = 12; }
          y = drawTicketCardV3(doc, t, mps, priceList, notesMap.get(t.id) || [], contactsMap.get(t.id) || [], y, pageW, margin, cardIndex++, qrMap.get(t.id), ticketKm);

          if (idx < dayTickets.length - 1) {
            const fromCoords = coordsMap.get(t.id);
            const toCoords = coordsMap.get(dayTickets[idx + 1].id);
            if (fromCoords && toCoords) {
              const km = haversineKm(fromCoords.lat, fromCoords.lon, toCoords.lat, toCoords.lon);
              const mins = (km / 50) * 60;
              y = drawDistanceBadge(doc, y, margin, contentW, km, mins);
            } else {
              y = drawDistanceBadge(doc, y, margin, contentW, null, null);
            }
          }
        });

        if (y > pageH - 20) { doc.addPage(); totalPages++; y = 12; }
        y = drawDaySummary(doc, dayTickets, y, margin, contentW, dayTotalKm > 0 ? dayTotalKm : undefined);
      });

      y = drawTechNotesBox(doc, y, margin, contentW, pageH);
    });

    const pages = doc.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      drawPageFooter(doc, pageW, pageH, margin, i, pages);
    }

    doc.save(`planning_${format(weekStart, "yyyy-MM-dd")}.pdf`);
  }, [technicians, tickets, currentDate, companyId]);

  const exportDailyPdf = useCallback(async (techId?: string) => {
    const dayStr = format(currentDate, "yyyy-MM-dd");
    const dayLabel = format(currentDate, "EEEE d MMMM yyyy", { locale: it });
    const targetTechs = techId ? technicians.filter((t) => t.id === techId) : technicians;

    const machineIds = [...new Set(tickets.map((t) => t.machine_id).filter(Boolean))] as string[];
    const ticketIds = [...new Set(tickets.map((t) => t.id).filter(Boolean))] as string[];
    const [mpsMap, priceList, company, notesMap, coordsMap, contactsMap] = await Promise.all([
      fetchMPSData(machineIds),
      companyId ? fetchDefaultPriceList(companyId) : Promise.resolve(null),
      companyId ? fetchCompanyInfo(companyId) : Promise.resolve(null),
      fetchTicketNotes(ticketIds),
      fetchTicketCoords(ticketIds),
      fetchClientContacts(tickets),
    ]);

    const hqCoords: TicketCoords | null = company?.latitude && company?.longitude
      ? { lat: company.latitude, lon: company.longitude } : null;

    const qrMap = new Map<string, string>();
    const baseUrl = window.location.origin;
    await Promise.all(
      ticketIds.map(async (id) => {
        const url = `${baseUrl}/ticket?id=${id}`;
        const dataUrl = await generateQrDataUrl(url);
        if (dataUrl) qrMap.set(id, dataUrl);
      })
    );

    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const pageW = 210;
    const pageH = 297;
    const margin = 15;
    const contentW = pageW - margin * 2;

    // Filter out technicians with no tickets for the day
    const techsWithTickets = targetTechs.filter(tech => 
      tickets.some(t => t.scheduled_date === dayStr && t.assigned_to === tech.id)
    );
    // If filtering by techId, keep the tech even if empty
    const techsToRender = techId ? targetTechs : (techsWithTickets.length > 0 ? techsWithTickets : targetTechs.slice(0, 1));

    techsToRender.forEach((tech, techIdx) => {
      if (techIdx > 0) doc.addPage();

      drawCompanyHeader(doc, company, margin, pageW);

      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(15, 23, 42);
      doc.text("Planning Giornaliero", margin, 14);
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(71, 85, 105);
      doc.text(`${tech.name}  —  ${dayLabel}`, margin, 20);

      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.3);
      doc.line(margin, 22, pageW - margin, 22);

      const dayTickets = tickets
        .filter((t) => t.scheduled_date === dayStr && t.assigned_to === tech.id)
        .sort((a, b) => (a.scheduled_time || "").localeCompare(b.scheduled_time || ""));

      let y = 26;

      if (dayTickets.length === 0) {
        doc.setFontSize(9);
        doc.setTextColor(148, 163, 184);
        doc.text("Nessun intervento pianificato", margin, y + 8);
      } else {
        const { kmMap, totalKm: dayTotalKm } = computeTicketKms(dayTickets, coordsMap, hqCoords);

        dayTickets.forEach((t, idx) => {
          const mps = t.machine_id ? mpsMap.get(t.machine_id) : undefined;
          const ticketKm = kmMap.get(t.id);
          const cardH = estimateCardHeight(t, mps, priceList, notesMap.get(t.id) || [], contactsMap.get(t.id) || [], ticketKm);
          
          // Smart page break: if card won't fit, start new page
          if (y + cardH > pageH - 10) { doc.addPage(); y = 12; }
          
          y = drawTicketCardV3(doc, t, mps, priceList, notesMap.get(t.id) || [], contactsMap.get(t.id) || [], y, pageW, margin, idx, qrMap.get(t.id), ticketKm);

          if (idx < dayTickets.length - 1) {
            const fromCoords = coordsMap.get(t.id);
            const toCoords = coordsMap.get(dayTickets[idx + 1].id);
            if (fromCoords && toCoords) {
              const km = haversineKm(fromCoords.lat, fromCoords.lon, toCoords.lat, toCoords.lon);
              const mins = (km / 50) * 60;
              y = drawDistanceBadge(doc, y, margin, contentW, km, mins);
            } else {
              // Show N/D badge when coordinates are missing
              y = drawDistanceBadge(doc, y, margin, contentW, null, null);
            }
          }
        });

        // Always render summary (add page if needed)
        if (y > pageH - 14) { doc.addPage(); y = 12; }
        y = drawDaySummary(doc, dayTickets, y, margin, contentW, dayTotalKm > 0 ? dayTotalKm : undefined);

        // Always render notes box (add page if needed)
        if (y > pageH - 22) { doc.addPage(); y = 12; }
        y = drawTechNotesBox(doc, y, margin, contentW, pageH);
      }
    });

    const pages = doc.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      drawPageFooter(doc, pageW, pageH, margin, i, pages);
    }

    doc.save(`planning_${dayStr}${techId ? `_${techId.slice(0, 8)}` : ""}.pdf`);
  }, [technicians, tickets, currentDate, companyId]);

  return { exportWeeklyPdf, exportDailyPdf };
}
