import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const MPS_BASE_URL = "https://api.mpsmonitor.com/api3";

interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

interface MPSCredentials {
  client_id: string;
  client_secret: string;
  username: string;
  password: string;
  dealer_id: string;
  dealer_code: string;
}

async function getCredentialsFromDB(supabase: any): Promise<MPSCredentials | null> {
  const { data } = await supabase
    .from("app_settings")
    .select("key, value")
    .in("key", [
      "mps_client_id",
      "mps_client_secret",
      "mps_username",
      "mps_password",
      "mps_dealer_id",
      "mps_dealer_code",
    ]);

  if (!data || data.length === 0) return null;

  const settings: Record<string, string> = {};
  data.forEach((item: any) => {
    settings[item.key] = item.value || "";
  });

  // Check if all required fields are present and non-empty
  if (
    settings.mps_client_id &&
    settings.mps_client_secret &&
    settings.mps_username &&
    settings.mps_password
  ) {
    return {
      client_id: settings.mps_client_id,
      client_secret: settings.mps_client_secret,
      username: settings.mps_username,
      password: settings.mps_password,
      dealer_id: settings.mps_dealer_id || "",
      dealer_code: settings.mps_dealer_code || "",
    };
  }

  return null;
}

function getCredentialsFromEnv(): MPSCredentials {
  return {
    client_id: Deno.env.get("MPS_MONITOR_CLIENT_ID") || "",
    client_secret: Deno.env.get("MPS_MONITOR_CLIENT_SECRET") || "",
    username: Deno.env.get("MPS_MONITOR_USERNAME") || "",
    password: Deno.env.get("MPS_MONITOR_PASSWORD") || "",
    dealer_id: Deno.env.get("MPS_MONITOR_DEALER_ID") || "",
    dealer_code: Deno.env.get("MPS_MONITOR_DEALER_CODE") || "",
  };
}

async function getAccessToken(credentials: MPSCredentials): Promise<string> {
  if (!credentials.client_id || !credentials.client_secret || !credentials.username || !credentials.password) {
    throw new Error("Missing MPS Monitor credentials");
  }

  const body = new URLSearchParams({
    client_id: credentials.client_id,
    client_secret: credentials.client_secret,
    grant_type: "password",
    username: credentials.username,
    password: credentials.password,
    scope: "account",
  });

  const response = await fetch(`${MPS_BASE_URL}/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  if (!response.ok) {
    const raw = await response.text();
    throw new Error(`Token error: ${response.status} - ${raw.slice(0, 200)}`);
  }

  const data: TokenResponse = await response.json();
  return data.access_token;
}

async function mpsPost(endpoint: string, accessToken: string, formData: Record<string, string>) {
  const url = `${MPS_BASE_URL}/${endpoint}`;
  const body = new URLSearchParams(formData).toString();
  
  // Headers esattamente come li invia .NET/PowerShell
  const headers: Record<string, string> = {
    "Content-Type": "application/x-www-form-urlencoded",
    "Authorization": `Bearer ${accessToken}`,
    "Accept": "application/json, text/plain, */*",
    "Accept-Language": "en-US,en;q=0.9,it;q=0.8",
    "Cache-Control": "no-cache",
  };
  
  console.log(`MPS POST: ${endpoint}`);
  
  const response = await fetch(url, {
    method: "POST",
    headers,
    body,
  });

  const raw = await response.text();
  console.log(`MPS Response ${endpoint}: ${response.status} - ${raw.slice(0, 500)}`);
  
  if (!response.ok) {
    throw new Error(`API error: ${response.status} - ${raw.slice(0, 300)}`);
  }

  return raw ? JSON.parse(raw) : null;
}

async function mpsPostAllPages(endpoint: string, accessToken: string, baseParams: Record<string, string>) {
  const allResults: unknown[] = [];
  let pageNumber = 1;
  const pageSize = 500;
  
  while (true) {
    const params = {
      ...baseParams,
      PageNumber: String(pageNumber),
      PageRows: String(pageSize),
    };
    
    const response = await mpsPost(endpoint, accessToken, params);
    
    if (response?.Result && Array.isArray(response.Result)) {
      allResults.push(...response.Result);
      if (response.Result.length < pageSize) break;
      pageNumber++;
    } else {
      break;
    }
    
    if (pageNumber > 50) break;
  }
  
  return allResults;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  let syncLogId: string | null = null;
  let companyId: string | null = null;
  
  try {
    const { action, company_id, credentials: providedCredentials } = await req.json().catch(() => ({ 
      action: "sync", 
      company_id: null,
      credentials: null 
    }));
    companyId = company_id;
    
    console.log("MPS Sync Cache - Action:", action);

    // Get credentials from DB first, fallback to env vars
    let credentials: MPSCredentials;
    
    if (providedCredentials) {
      // Use provided credentials (for test-connection)
      credentials = providedCredentials;
    } else {
      const dbCredentials = await getCredentialsFromDB(supabase);
      credentials = dbCredentials || getCredentialsFromEnv();
    }

    // Handle test-connection action
    if (action === "test-connection") {
      try {
        const accessToken = await getAccessToken(credentials);
        
        // Try to get devices to verify full access
        const testResponse = await mpsPost("Device/List", accessToken, {
          FilterDealerId: credentials.dealer_id,
          Status: "IsInsideProject",
          PageNumber: "1",
          PageRows: "1",
        });

        return new Response(JSON.stringify({ 
          success: true, 
          message: "Connessione riuscita",
          devices_available: testResponse?.TotalRows || 0
        }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      } catch (error) {
        console.error("Test connection error:", error);
        return new Response(JSON.stringify({ 
          success: false, 
          error: error instanceof Error ? error.message : "Errore di connessione"
        }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // Get company ID if not provided (for scheduled runs, get all companies with MPS machines)
    let companiesToSync: string[] = [];
    
    if (companyId) {
      companiesToSync = [companyId];
    } else {
      const { data: companies } = await supabase
        .from("machines")
        .select("company_id")
        .not("mps_device_id", "is", null)
        .not("company_id", "is", null);
      
      if (companies) {
        companiesToSync = [...new Set(companies.map(c => c.company_id))];
      }
    }

    console.log(`Syncing ${companiesToSync.length} companies`);

    const dealerId = credentials.dealer_id;
    const dealerCode = credentials.dealer_code;
    const accessToken = await getAccessToken(credentials);

    let totalDevicesSynced = 0;
    let totalReadingsCreated = 0;
    let totalErrors = 0;
    const errorDetails: unknown[] = [];

    for (const cId of companiesToSync) {
      // Create sync log
      const { data: logData } = await supabase
        .from("mps_sync_log")
        .insert({
          company_id: cId,
          sync_type: companyId ? "manual" : "scheduled",
          status: "running"
        })
        .select("id")
        .single();
      
      syncLogId = logData?.id || null;

      try {
        // Get all devices from MPS
        const devices = await mpsPostAllPages("Device/List", accessToken, {
          FilterDealerId: dealerId,
          Status: "IsInsideProject",
        });

        console.log(`Got ${devices.length} devices from MPS`);

        // Get alerts
        const alerts = await mpsPostAllPages("SupplyAlert/List", accessToken, {
          DealerCode: dealerCode,
          OutputType: "All",
          ManageOption: "All",
          HiddenOption: "Visible",
          CancelOption: "NotCancelled",
          InstallationOption: "NotInstalled",
          SortColumn: "LastUpdateUTC",
          SortOrder: "Desc",
        });

        console.log(`Got ${alerts.length} alerts from MPS`);

        // Get machines for this company that have MPS IDs
        const { data: machines } = await supabase
          .from("machines")
          .select("id, mps_device_id, serial_number")
          .eq("company_id", cId)
          .not("mps_device_id", "is", null);

        if (!machines || machines.length === 0) {
          console.log(`No MPS machines found for company ${cId}`);
          continue;
        }

        // Process machines in parallel batches to avoid 150s idle timeout
        const BATCH_SIZE = 8;
        const processMachine = async (machine: any) => {
          const device = (devices as any[]).find(d => d.Id === machine.mps_device_id);
          if (!device) {
            console.log(`Device ${machine.mps_device_id} not found in MPS`);
            return;
          }

          // Get device alerts
          const deviceAlerts = (alerts as any[]).filter(a => a.DeviceId === machine.mps_device_id);

          // Get detailed device info (for network, maintenance kit data)
          let deviceDetails: any = null;
          try {
            const detailsResponse = await mpsPost("Device/Get", accessToken, {
              Id: machine.mps_device_id,
            });
            deviceDetails = detailsResponse?.Result || detailsResponse;
            
            // Log message fields from MaintenanceAlerts
            if (deviceDetails?.MaintenanceAlerts?.length > 0) {
              console.log(`[Alerts] Device ${machine.serial_number}:`, JSON.stringify(deviceDetails.MaintenanceAlerts.map((a: any) => ({ Code: a.Code, Desc: a.Description }))));
            }
            
            // (waste toner debug removed - see [Keys] log above)
          } catch (e) {
            console.log(`Error getting device details for ${machine.mps_device_id}:`, e);
          }

          // Merge device data with details
          const mergedDevice = { ...device, ...deviceDetails };

          // Log top-level keys for first device to help debug field discovery
          if (totalDevicesSynced === 0 && totalErrors === 0) {
            const keys = Object.keys(mergedDevice).filter(k => 
              mergedDevice[k] != null && !['CustomFieldValues','Product','Project'].includes(k)
            );
            console.log(`[Keys] First device fields: ${keys.join(', ')}`);
          }

          // ──────────────────────────────────────────────────────────
          // Extract toner + waste box from MPS SupplyAlerts
          // alerts_data semantics on Epson + many brands:
          //   SupplyType=1 / Description "ManteinanceKit"  -> waste box
          //   SupplyType=3 / Description "Toner"           -> toner
          //   ColorType: vendor-dependent. Use PartNumber suffix when
          //   possible (Epson: ...140=K, ...240=C, ...340=M, ...440=Y).
          // ──────────────────────────────────────────────────────────
          type Slot = "K" | "C" | "M" | "Y" | "WST";
          const slotData: Record<Slot, { level: number | null; pn: string | null; expiry: string | null }> = {
            K: { level: null, pn: null, expiry: null },
            C: { level: null, pn: null, expiry: null },
            M: { level: null, pn: null, expiry: null },
            Y: { level: null, pn: null, expiry: null },
            WST: { level: null, pn: null, expiry: null },
          };
          const shipments: any[] = [];

          // Detect numbering scheme used by this device:
          // some Epson lines: ColorType 2=K, 3=C, 4=M, 5=Y (and 1=Maint)
          // legacy:           ColorType 0=K, 1=C, 2=M, 3=Y
          const ctSet = new Set<number>(
            deviceAlerts.map((a: any) => Number(a.ColorType)).filter((n: number) => !Number.isNaN(n))
          );
          const useEpsonScheme = ctSet.has(5) || ctSet.has(4);
          const ctToSlot = (ct: number, isWaste: boolean): Slot | null => {
            if (isWaste) return "WST";
            if (useEpsonScheme) {
              if (ct === 2) return "K";
              if (ct === 3) return "C";
              if (ct === 4) return "M";
              if (ct === 5) return "Y";
            } else {
              if (ct === 0) return "K";
              if (ct === 1) return "C";
              if (ct === 2) return "M";
              if (ct === 3) return "Y";
            }
            return null;
          };
          const pnToSlot = (pn: string | null): Slot | null => {
            if (!pn) return null;
            // Epson: ends with 140/240/340/440 → K/C/M/Y
            const m = pn.replace(/[\s-]/g, "").match(/([1-4])40$/);
            if (m) return (["K", "C", "M", "Y"][parseInt(m[1], 10) - 1] as Slot);
            return null;
          };

          for (const a of deviceAlerts as any[]) {
            const std = String(a.SupplyTypeDescription || "").toLowerCase();
            const stdt = String(a.SupplyTypeDescriptionTranslated || "").toLowerCase();
            const desc = String(a.Description || "").toLowerCase();
            const supplyTypeNum = Number(a.SupplyType);
            const isWaste =
              supplyTypeNum === 1 ||
              std.includes("maint") || stdt.includes("maint") ||
              std.includes("waste") || std.includes("vaschetta") ||
              desc.includes("waste") || desc.includes("maint") || desc.includes("vaschetta");
            const isToner =
              !isWaste && (
                supplyTypeNum === 3 ||
                std.includes("toner") || stdt.includes("toner") ||
                std.includes("ink") || stdt.includes("ink") ||
                desc.includes("toner") || desc.includes("ink")
              );
            if (!isWaste && !isToner) continue;

            const pn: string | null = a.SupplyPartNumber || a.PartNumber || a.PartCode || null;
            const ct = Number(a.ColorType);
            const slot: Slot | null = isWaste ? "WST" : (pnToSlot(pn) || ctToSlot(ct, false));
            if (!slot) continue;

            const level = a.ActualResidualPercentage;
            if (level != null && slotData[slot].level == null) slotData[slot].level = Number(level);
            if (pn && !slotData[slot].pn) slotData[slot].pn = pn;
            if (a.ExhaustedExpiration && !slotData[slot].expiry) slotData[slot].expiry = a.ExhaustedExpiration;

            // Track shipment if MPS reports one (toner already shipped to client)
            if (a.ShippedSupplyId || a.ShippedSupplyDocumentNumber || a.ShippedSupplyCreation) {
              shipments.push({
                color: slot,
                pn,
                qty: a.ShippedSupplyQuantity ?? null,
                shipped_at: a.ShippedSupplyCreation ?? null,
                doc_number: a.ShippedSupplyDocumentNumber ?? null,
                shipped_supply_id: a.ShippedSupplyId ?? null,
              });
            }
          }

          // Fallback waste level from device fields if alerts didn't have it
          let wasteTonerLevel: number | null = slotData.WST.level;
          if (wasteTonerLevel == null) {
            wasteTonerLevel = mergedDevice.WasteToner ?? mergedDevice.WasteTonerBottle ??
                              mergedDevice.WasteTonerBox ?? mergedDevice.WasteContainer ??
                              mergedDevice.MaintenanceBox ?? mergedDevice.WasteInkBox ??
                              mergedDevice.WasteTonerContainer ?? mergedDevice.CollectorUnit ?? null;
          }
          // Fallback dai MaintenanceAlerts (alcuni modelli Epson espongono solo testo)
          if (wasteTonerLevel == null) {
            const mAlerts: any[] = mergedDevice.MaintenanceAlerts || [];
            for (const ma of mAlerts) {
              const desc = String(ma?.Description || "").toLowerCase();
              const isWasteMsg = /(waste\s*(toner|ink)?\s*(box|bottle|container)|maintenance\s*box|vaschetta|recupero)/i.test(desc);
              if (!isWasteMsg) continue;
              // "replace" / "full" / "esaurit" => critico, altrimenti warning
              const critical = /(replace|full|piena|esaurit|finit|sostit)/i.test(desc);
              const warning = /(prepare|near|low|prossim|prepar)/i.test(desc);
              wasteTonerLevel = critical ? 0 : warning ? 10 : 25;
              if (!slotData.WST.pn && ma?.PartNumber) slotData.WST.pn = String(ma.PartNumber);
              console.log(`[WT] ${machine.serial_number}: waste from MaintenanceAlerts -> ${wasteTonerLevel}% (msg: "${ma.Description}")`);
              break;
            }
          }
          if (wasteTonerLevel != null) {
            console.log(`[WT] ${machine.serial_number}: waste=${wasteTonerLevel}% pn=${slotData.WST.pn} expiry=${slotData.WST.expiry}`);
          }

          // Extract drum levels from supply alerts (ColorType: 0=Black, 1=Cyan, 2=Magenta, 3=Yellow; SupplyType for drum)
          let drumBlack = mergedDevice.DrumBlack ?? mergedDevice.OpcBlack ?? mergedDevice.DrumUnitBlack;
          let drumCyan = mergedDevice.DrumCyan ?? mergedDevice.OpcCyan ?? mergedDevice.DrumUnitCyan;
          let drumMagenta = mergedDevice.DrumMagenta ?? mergedDevice.OpcMagenta ?? mergedDevice.DrumUnitMagenta;
          let drumYellow = mergedDevice.DrumYellow ?? mergedDevice.OpcYellow ?? mergedDevice.DrumUnitYellow;
          
          // Try extracting from alerts data if direct fields are missing
          if (drumBlack == null || drumCyan == null) {
            for (const alert of deviceAlerts) {
              // SupplyType 3 or description containing "drum"/"opc"/"tamburo"
              const desc = (alert.Description || '').toLowerCase();
              const isDrum = desc.includes('drum') || desc.includes('opc') || desc.includes('tamburo') || desc.includes('photoconductor');
              if (!isDrum) continue;
              const level = alert.ActualResidualPercentage;
              if (level == null) continue;
              
              const colorType = alert.ColorType;
              if (colorType === 0 && drumBlack == null) drumBlack = level;
              else if (colorType === 1 && drumCyan == null) drumCyan = level;
              else if (colorType === 2 && drumMagenta == null) drumMagenta = level;
              else if (colorType === 3 && drumYellow == null) drumYellow = level;
            }
          }

          // Extract fuser from alerts
          let fuserLevel = mergedDevice.FuserUnit ?? mergedDevice.Fuser ?? mergedDevice.FuserKit;
          if (fuserLevel == null) {
            const fuserAlert = deviceAlerts.find((a: any) => {
              const desc = (a.Description || '').toLowerCase();
              return desc.includes('fuser') || desc.includes('fusore');
            });
            if (fuserAlert?.ActualResidualPercentage != null) {
              fuserLevel = fuserAlert.ActualResidualPercentage;
            }
          }

          // Extract page coverage from Device/Get API fields: MonoCoverage and ColorCoverage
          const pageCoverage: number | null = mergedDevice.MonoCoverage ?? null;
          const colorCoverage: number | null = mergedDevice.ColorCoverage ?? null;

          // Extract toner Part Numbers (try direct fields, Supplies array, then alerts)
          const pickPN = (...vals: any[]) => {
            for (const v of vals) {
              if (v && typeof v === "string" && v.trim()) return v.trim();
            }
            return null;
          };
          let tonerBlackPn = slotData.K.pn || pickPN(
            mergedDevice.BlackTonerPartNumber, mergedDevice.BlackTonerPN,
            mergedDevice.BlackTonerCode, mergedDevice.BlackPartNumber
          );
          let tonerCyanPn = slotData.C.pn || pickPN(
            mergedDevice.CyanTonerPartNumber, mergedDevice.CyanTonerPN,
            mergedDevice.CyanTonerCode, mergedDevice.CyanPartNumber
          );
          let tonerMagentaPn = slotData.M.pn || pickPN(
            mergedDevice.MagentaTonerPartNumber, mergedDevice.MagentaTonerPN,
            mergedDevice.MagentaTonerCode, mergedDevice.MagentaPartNumber
          );
          let tonerYellowPn = slotData.Y.pn || pickPN(
            mergedDevice.YellowTonerPartNumber, mergedDevice.YellowTonerPN,
            mergedDevice.YellowTonerCode, mergedDevice.YellowPartNumber
          );

          // Try Supplies array (some MPS Monitor responses include it on Device/Get)
          const supplies: any[] = mergedDevice.Supplies || mergedDevice.SupplyList || [];
          if (Array.isArray(supplies) && supplies.length > 0) {
            for (const s of supplies) {
              const pn = pickPN(s.PartNumber, s.PartCode, s.Sku, s.Code, s.OEMPartNumber);
              if (!pn) continue;
              const desc = ((s.Description || s.Name || s.SupplyName || "") + "").toLowerCase();
              const stype = ((s.SupplyType || s.Type || "") + "").toLowerCase();
              const isToner = stype.includes("toner") || desc.includes("toner") || desc.includes("ink") || desc.includes("inchiostro");
              if (!isToner) continue;
              const ct = s.ColorType;
              if ((ct === 0 || /black|nero/i.test(desc)) && !tonerBlackPn) tonerBlackPn = pn;
              else if ((ct === 1 || /cyan|ciano/i.test(desc)) && !tonerCyanPn) tonerCyanPn = pn;
              else if ((ct === 2 || /magenta/i.test(desc)) && !tonerMagentaPn) tonerMagentaPn = pn;
              else if ((ct === 3 || /yellow|giallo/i.test(desc)) && !tonerYellowPn) tonerYellowPn = pn;
            }
          }

          // Fallback: extract from MaintenanceAlerts/SupplyAlerts (PartNumber on alert)
          const allAlerts = [...deviceAlerts, ...(mergedDevice.MaintenanceAlerts || [])];
          for (const a of allAlerts) {
            const pn = pickPN(a.PartNumber, a.PartCode, a.SupplyPartNumber, a.Code);
            if (!pn) continue;
            const desc = ((a.Description || "") + "").toLowerCase();
            const isToner = desc.includes("toner") || desc.includes("ink") || desc.includes("inchiostro") || desc.includes("cartridge") || desc.includes("cartuccia");
            if (!isToner) continue;
            const ct = a.ColorType;
            if ((ct === 0 || /black|nero/i.test(desc)) && !tonerBlackPn) tonerBlackPn = pn;
            else if ((ct === 1 || /cyan|ciano/i.test(desc)) && !tonerCyanPn) tonerCyanPn = pn;
            else if ((ct === 2 || /magenta/i.test(desc)) && !tonerMagentaPn) tonerMagentaPn = pn;
            else if ((ct === 3 || /yellow|giallo/i.test(desc)) && !tonerYellowPn) tonerYellowPn = pn;
          }

          if (totalDevicesSynced === 0 && (tonerBlackPn || tonerCyanPn || tonerMagentaPn || tonerYellowPn)) {
            console.log(`[PN] Resolved for ${mergedDevice.SerialNumber}: K=${tonerBlackPn} C=${tonerCyanPn} M=${tonerMagentaPn} Y=${tonerYellowPn}`);
          }

          // Upsert cache
          const cacheData = {
            company_id: cId,
            mps_device_id: machine.mps_device_id,
            serial_number: mergedDevice.SerialNumber,
            machine_id: machine.id,
            customer_description: mergedDevice.CustomerDescription,
            office_description: mergedDevice.OfficeDescription,
            product_brand: mergedDevice.Product?.Brand || mergedDevice.ProductBrand,
            product_model: mergedDevice.Product?.Model || mergedDevice.ProductModel,
            is_offline: mergedDevice.IsOffline,
            last_update: mergedDevice.LastUpdate,
            installation_date: mergedDevice.InstallationDate || mergedDevice.Project?.Start,
            counter_mono: mergedDevice.CounterMono,
            counter_color: mergedDevice.CounterColor,
            monthly_mono_volume: mergedDevice.MonthlyMonoVolume,
            monthly_color_volume: mergedDevice.MonthlyColorVolume,
            toner_black: mergedDevice.BlackToner,
            toner_cyan: mergedDevice.CyanToner,
            toner_magenta: mergedDevice.MagentaToner,
            toner_yellow: mergedDevice.YellowToner,
            toner_black_pn: tonerBlackPn,
            toner_cyan_pn: tonerCyanPn,
            toner_magenta_pn: tonerMagentaPn,
            toner_yellow_pn: tonerYellowPn,
            maintenance_kit_black: mergedDevice.MaintenanceKitBlack ?? mergedDevice.MkBlack,
            maintenance_kit_color: mergedDevice.MaintenanceKitColor ?? mergedDevice.MkColor,
            drum_black: drumBlack,
            drum_cyan: drumCyan,
            drum_magenta: drumMagenta,
            drum_yellow: drumYellow,
            fuser_unit: fuserLevel,
            transfer_belt: mergedDevice.TransferBelt ?? mergedDevice.TransferUnit,
            transfer_roller: mergedDevice.TransferRoller,
            waste_toner: wasteTonerLevel,
            waste_toner_pn: slotData.WST.pn,
            waste_toner_expiry: slotData.WST.expiry,
            toner_black_expiry: slotData.K.expiry,
            toner_cyan_expiry: slotData.C.expiry,
            toner_magenta_expiry: slotData.M.expiry,
            toner_yellow_expiry: slotData.Y.expiry,
            mps_shipments: shipments.length > 0 ? shipments : null,
            ip_address: mergedDevice.IPAddress || mergedDevice.IpAddress,
            gateway: mergedDevice.Gateway,
            subnet_mask: mergedDevice.SubnetMask,
            mac_address: mergedDevice.MACAddress || mergedDevice.MacAddress,
            host_name: mergedDevice.HostName || mergedDevice.SystemName,
            // Device/Get API doesn't have PanelMessage/DeviceStatus directly.
            // Extract from MaintenanceAlerts and IsOnline/IsOffline/WalkStatus.
            device_status: (() => {
              if (mergedDevice.IsOffline) return "Offline";
              if (mergedDevice.IsOnline === false) return "Offline";
              const walkStatus = mergedDevice.WalkStatus;
              if (walkStatus === 1) return "Warning";
              if (walkStatus === 2) return "Error";
              return "Online";
            })(),
            device_status_description: (() => {
              const alerts = mergedDevice.MaintenanceAlerts || [];
              if (alerts.length === 0) {
                if (mergedDevice.IsOffline) return "Dispositivo offline";
                return mergedDevice.IsOnline ? "Operativo" : null;
              }
              // Join all alert descriptions
              return alerts.map((a: any) => a.Description).filter(Boolean).join('; ');
            })(),
            panel_message: (() => {
              const alerts = mergedDevice.MaintenanceAlerts || [];
              const meaningful = alerts.find((a: any) => a.Description && a.Description !== 'Risparmio');
              return meaningful?.Description || alerts[0]?.Description || null;
            })(),
            last_error_message: (() => {
              const alerts = mergedDevice.MaintenanceAlerts || [];
              const errorAlerts = alerts.filter((a: any) =>
                a.Code && a.Code !== '0' && a.Description && a.Description !== 'Risparmio'
              );
              return errorAlerts.map((a: any) => a.Description).join('; ') || null;
            })(),
            page_coverage: pageCoverage,
            color_coverage: colorCoverage,
            coverage_source: (pageCoverage != null || colorCoverage != null) ? "mps_monitor" : undefined,
            alerts_data: deviceAlerts,
            cached_at: new Date().toISOString(),
          };

          // ── Track panel message / error / status changes (history) ──
          try {
            const { data: prevCache } = await supabase
              .from("mps_device_cache")
              .select("panel_message, last_error_message, device_status_description")
              .eq("company_id", cId)
              .eq("mps_device_id", machine.mps_device_id)
              .maybeSingle();

            const newPanel = (cacheData as any).panel_message ?? null;
            const newError = (cacheData as any).last_error_message ?? null;
            const newStatus = (cacheData as any).device_status_description ?? null;
            const prevPanel = prevCache?.panel_message ?? null;
            const prevError = prevCache?.last_error_message ?? null;
            const prevStatus = prevCache?.device_status_description ?? null;

            const criticalKeywords = /(error|errore|jam|inceppam|guasto|fail|critical|empty|exhausted|fault|service|service call|toner.*finit|fine.*toner)/i;
            const warningKeywords = /(low|basso|attenz|warning|prepare|replace|near.*end|maintenance|manutenz)/i;

            const evalSeverity = (msg: string | null): { severity: string; critical: boolean } => {
              if (!msg) return { severity: "info", critical: false };
              if (criticalKeywords.test(msg)) return { severity: "critical", critical: true };
              if (warningKeywords.test(msg)) return { severity: "warning", critical: false };
              return { severity: "info", critical: false };
            };

            const events: any[] = [];
            if (newPanel !== prevPanel) {
              const sev = evalSeverity(newPanel);
              events.push({
                company_id: cId,
                mps_device_id: machine.mps_device_id,
                serial_number: mergedDevice.SerialNumber || machine.serial_number || null,
                machine_id: machine.id || null,
                message_type: "panel",
                message: newPanel,
                previous_message: prevPanel,
                severity: sev.severity,
                is_critical: sev.critical,
                raw_data: { alerts: mergedDevice.MaintenanceAlerts || [] },
              });
            }
            if (newError !== prevError && newError) {
              events.push({
                company_id: cId,
                mps_device_id: machine.mps_device_id,
                serial_number: mergedDevice.SerialNumber || machine.serial_number || null,
                machine_id: machine.id || null,
                message_type: "error",
                message: newError,
                previous_message: prevError,
                severity: "critical",
                is_critical: true,
                raw_data: { alerts: mergedDevice.MaintenanceAlerts || [] },
              });
            }
            if (newStatus !== prevStatus && newStatus) {
              const sev = evalSeverity(newStatus);
              events.push({
                company_id: cId,
                mps_device_id: machine.mps_device_id,
                serial_number: mergedDevice.SerialNumber || machine.serial_number || null,
                machine_id: machine.id || null,
                message_type: "status",
                message: newStatus,
                previous_message: prevStatus,
                severity: sev.severity,
                is_critical: sev.critical,
                raw_data: null,
              });
            }
            if (events.length > 0) {
              const { error: hErr } = await supabase
                .from("mps_panel_message_history")
                .insert(events);
              if (hErr) console.error(`Panel history insert error for ${machine.mps_device_id}:`, hErr);
            }
          } catch (histErr) {
            console.error(`Panel history tracking failed for ${machine.mps_device_id}:`, histErr);
          }

          const { error: cacheError } = await supabase
            .from("mps_device_cache")
            .upsert(cacheData, {
              onConflict: "company_id,mps_device_id",
            });

          if (cacheError) {
            console.error(`Cache upsert error for ${machine.mps_device_id}:`, cacheError);
            totalErrors++;
            errorDetails.push({ device: machine.mps_device_id, error: cacheError.message });
          } else {
            totalDevicesSynced++;
          }

          // Auto-create meter reading if counter changed
          const newBw = mergedDevice.CounterMono ?? 0;
          const newColor = mergedDevice.CounterColor ?? 0;
          
          console.log(`Device ${machine.serial_number}: MPS counters BW=${newBw}, Color=${newColor}`);
          
          if (newBw > 0 || newColor > 0) {
            const { data: lastReading, error: lastReadingError } = await supabase
              .from("meter_readings")
              .select("counter_bw, counter_color")
              .eq("machine_id", machine.id)
              .order("reading_at", { ascending: false })
              .limit(1)
              .maybeSingle();

            const lastBw = lastReading?.counter_bw ?? 0;
            const lastColor = lastReading?.counter_color ?? 0;
            
            console.log(`Device ${machine.serial_number}: Last reading BW=${lastBw}, Color=${lastColor}`);

            // Only create reading if counters increased
            if (newBw > lastBw || newColor > lastColor) {
              console.log(`Device ${machine.serial_number}: Creating new reading (BW +${newBw - lastBw}, Color +${newColor - lastColor})`);
              
              const { error: readingError } = await supabase
                .from("meter_readings")
                .insert({
                  machine_id: machine.id,
                  reading_date: new Date().toISOString().split("T")[0],
                  reading_at: new Date().toISOString(),
                  counter_bw: newBw,
                  counter_color: newColor,
                  delta_bw: newBw - lastBw,
                  delta_color: newColor - lastColor,
                  source: "mps_monitor",
                  notes: `Lettura automatica da sync MPS (ogni 30 min)`,
                });

              if (readingError) {
                console.error(`Device ${machine.serial_number}: Error creating reading:`, readingError);
              } else {
                console.log(`Device ${machine.serial_number}: Reading created successfully`);
                totalReadingsCreated++;
                
                // Update machine counters
                await supabase
                  .from("machines")
                  .update({
                    current_counter_bw: newBw,
                    current_counter_color: newColor,
                    last_reading_date: new Date().toISOString().split("T")[0],
                    mps_last_sync: new Date().toISOString(),
                  })
                  .eq("id", machine.id);
              }
            } else {
              console.log(`Device ${machine.serial_number}: No counter change detected`);
            }
          } else {
            console.log(`Device ${machine.serial_number}: No valid counters from MPS (BW=${newBw}, Color=${newColor})`);
          }
        }; // end processMachine

        // Run in parallel batches
        for (let i = 0; i < machines.length; i += BATCH_SIZE) {
          const batch = machines.slice(i, i + BATCH_SIZE);
          await Promise.all(batch.map(m => processMachine(m).catch(e => {
            console.error(`Machine ${m.mps_device_id} processing error:`, e);
            totalErrors++;
            errorDetails.push({ device: m.mps_device_id, error: String(e) });
          })));
        }

        // Update sync log
        if (syncLogId) {
          await supabase
            .from("mps_sync_log")
            .update({
              devices_synced: totalDevicesSynced,
              readings_created: totalReadingsCreated,
              errors_count: totalErrors,
              error_details: errorDetails.length > 0 ? errorDetails : null,
              completed_at: new Date().toISOString(),
              status: totalErrors > 0 ? "completed_with_errors" : "completed"
            })
            .eq("id", syncLogId);
        }

      } catch (companyError) {
        console.error(`Error syncing company ${cId}:`, companyError);
        totalErrors++;
        
        if (syncLogId) {
          await supabase
            .from("mps_sync_log")
            .update({
              errors_count: totalErrors,
              error_details: [{ error: String(companyError) }],
              completed_at: new Date().toISOString(),
              status: "failed"
            })
            .eq("id", syncLogId);
        }
      }
    }

    return new Response(JSON.stringify({ 
      success: true, 
      data: {
        companies_synced: companiesToSync.length,
        devices_synced: totalDevicesSynced,
        readings_created: totalReadingsCreated,
        errors: totalErrors
      }
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("MPS Sync error:", error);
    
    if (syncLogId) {
      await supabase
        .from("mps_sync_log")
        .update({
          error_details: [{ error: String(error) }],
          completed_at: new Date().toISOString(),
          status: "failed"
        })
        .eq("id", syncLogId);
    }

    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
