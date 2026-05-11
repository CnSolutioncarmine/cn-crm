import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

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

async function getAccessToken(): Promise<string> {
  const clientId = Deno.env.get("MPS_MONITOR_CLIENT_ID");
  const clientSecret = Deno.env.get("MPS_MONITOR_CLIENT_SECRET");
  const username = Deno.env.get("MPS_MONITOR_USERNAME");
  const password = Deno.env.get("MPS_MONITOR_PASSWORD");

  if (!clientId || !clientSecret || !username || !password) {
    throw new Error("Missing MPS Monitor credentials");
  }

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: "password",
    username: username,
    password: password,
    scope: "account",
  });

  const response = await fetch(`${MPS_BASE_URL}/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  const raw = await response.text();
  console.log("=== TOKEN RESPONSE ===");
  console.log("Status:", response.status);
  console.log("Raw response:", raw.slice(0, 500));

  if (!response.ok) {
    throw new Error(`Token error: ${response.status} - ${raw.slice(0, 200)}`);
  }

  const data: TokenResponse = JSON.parse(raw);
  console.log("Token type:", data.token_type);
  console.log("Expires in:", data.expires_in);
  console.log("Access token (first 30):", data.access_token?.slice(0, 30));
  
  return data.access_token;
}

// POST con body FORM-URLENCODED (come richiede l'API MPS)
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
  
  console.log("=== MPS POST REQUEST ===");
  console.log("URL:", url);
  console.log("Body:", body);
  console.log("Token (first 20 chars):", accessToken.slice(0, 20) + "...");
  
  const response = await fetch(url, {
    method: "POST",
    headers,
    body,
  });

  const raw = await response.text();
  console.log("=== MPS RESPONSE ===");
  console.log("Status:", response.status);
  console.log("Body:", raw.slice(0, 2000));

  if (!response.ok) {
    throw new Error(`API error: ${response.status} - ${raw.slice(0, 500)}`);
  }

  return raw ? JSON.parse(raw) : null;
}

// Fetch ALL pages of a paginated endpoint
async function mpsPostAllPages(endpoint: string, accessToken: string, baseParams: Record<string, string>) {
  const allResults: unknown[] = [];
  let pageNumber = 1;
  const pageSize = 500; // Max per page
  
  while (true) {
    const params = {
      ...baseParams,
      PageNumber: String(pageNumber),
      PageRows: String(pageSize),
    };
    
    console.log(`Fetching page ${pageNumber} of ${endpoint}...`);
    const response = await mpsPost(endpoint, accessToken, params);
    
    if (response?.Result && Array.isArray(response.Result)) {
      allResults.push(...response.Result);
      console.log(`Page ${pageNumber}: got ${response.Result.length} items, total: ${allResults.length}`);
      
      // If we got less than pageSize, we're done
      if (response.Result.length < pageSize) {
        break;
      }
      pageNumber++;
    } else {
      break;
    }
    
    // Safety limit
    if (pageNumber > 50) {
      console.log("Reached page limit, stopping");
      break;
    }
  }
  
  return { Result: allResults, TotalCount: allResults.length };
}

// GET senza Content-Type
async function mpsGet(endpoint: string, accessToken: string, queryParams?: Record<string, string>) {
  let url = `${MPS_BASE_URL}/${endpoint}`;
  
  if (queryParams && Object.keys(queryParams).length > 0) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(queryParams)) {
      if (value) params.append(key, value);
    }
    url += `?${params.toString()}`;
  }
  
  console.log("MPS GET:", url);
  
  const response = await fetch(url, {
    method: "GET",
    headers: { "Authorization": `Bearer ${accessToken}` },
  });

  const raw = await response.text();
  console.log("MPS Response:", response.status, raw.slice(0, 1000));

  if (!response.ok) {
    throw new Error(`API error: ${response.status} - ${raw.slice(0, 300)}`);
  }

  return raw ? JSON.parse(raw) : null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { action, params } = await req.json();
    console.log("MPS action:", action);
    
    const accessToken = await getAccessToken();
    const dealerId = Deno.env.get("MPS_MONITOR_DEALER_ID") || "";
    
    let result;
    
    switch (action) {
      // Test account
      case "getAccount":
        result = await mpsPost("Account/GetProfile", accessToken, {});
        break;
      
      // Device List - ALL PAGES
      case "getDevices":
        result = await mpsPostAllPages("Device/List", accessToken, {
          FilterDealerId: dealerId,
          Status: params?.status || "IsInsideProject",
        });
        break;
      
      // Device details
      case "getDeviceDetails":
        if (!params?.deviceId) throw new Error("deviceId required");
        result = await mpsPost("Device/Get", accessToken, {
          Id: params.deviceId,
        });
        break;
      
      // Customers
      case "getCustomers":
        result = await mpsPost("Customer/List", accessToken, {
          PageNumber: "1",
          PageRows: "100",
          FilterDealerId: dealerId,
        });
        break;
      
      // Offices
      case "getOffices":
        if (!params?.customerId) throw new Error("customerId required");
        result = await mpsPost("Office/List", accessToken, {
          PageNumber: "1",
          PageRows: "100",
          FilterCustomerId: params.customerId,
        });
        break;
      
      // Counters
      case "getCounters": {
        if (!params?.deviceId) throw new Error("deviceId required");
        const dealerCode = Deno.env.get("MPS_MONITOR_DEALER_CODE") || "";

        // Some MPS Monitor tenants require DealerCode and a date range even for simple counters.
        // Use a very wide valid range.
        const toDate = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
        const fromDate = "1900-01-02"; // must be > 1900

        result = await mpsPost("Counter/List", accessToken, {
          DeviceId: params.deviceId,
          DealerCode: dealerCode,
          FromDate: fromDate,
          ToDate: toDate,
        });
        break;
      }

      case "getCountersDetailed": {
        if (!params?.deviceId) throw new Error("deviceId required");
        const dealerCode = Deno.env.get("MPS_MONITOR_DEALER_CODE") || "";
        const toDate = new Date().toISOString().slice(0, 10);
        const fromDate = "1900-01-02";

        result = await mpsPost("Counter/ListDetailed", accessToken, {
          DeviceId: params.deviceId,
          DealerCode: dealerCode,
          FromDate: fromDate,
          ToDate: toDate,
        });
        break;
      }

      // Active Supply Alerts - POST /SupplyAlert/List
      // Returns opened alerts (supplies not installed yet)
      case "getAlerts":
      case "getOpenSupplyAlerts":
      case "getLowSupplies":
        const dealerCode = Deno.env.get("MPS_MONITOR_DEALER_CODE") || "";
        console.log("getAlerts - Using DealerCode:", dealerCode);
        result = await mpsPostAllPages("SupplyAlert/List", accessToken, {
          DealerCode: dealerCode,
          // Get all types of alerts
          OutputType: "All",
          // ManageOption: All = both managed and unmanaged
          ManageOption: "All",
          // HiddenOption: Visible = show only visible alerts
          HiddenOption: "Visible",
          // CancelOption: NotCancelled = exclude cancelled alerts
          CancelOption: "NotCancelled",
          // InstallationOption: NotInstalled = show alerts for supplies not yet installed
          InstallationOption: "NotInstalled",
          // SortColumn is REQUIRED by the API
          SortColumn: "LastUpdateUTC",
          SortOrder: "Desc",
        });
        console.log(
          "getAlerts - Response TotalCount:",
          (result as Record<string, unknown>)?.TotalCount || (result as Record<string, unknown>)?.TotalRows || 0,
        );
        break;

      // Supplies for a specific device
      case "getSupplies": {
        if (!params?.deviceId) throw new Error("deviceId required");
        const dealerCode = Deno.env.get("MPS_MONITOR_DEALER_CODE") || "";

        // Consumable/List does NOT filter by device - it returns ALL devices.
        // We fetch all and filter client-side by DeviceId.
        const allSupplies = await mpsPost("Consumable/List", accessToken, {
          DealerCode: dealerCode,
        });

        // Filter to find only the matching device
        const deviceResult = Array.isArray(allSupplies?.Result)
          ? allSupplies.Result.find((d: any) => d.DeviceId === params.deviceId)
          : null;

        result = {
          ...allSupplies,
          Result: deviceResult ? [deviceResult] : [],
          FilteredByDeviceId: params.deviceId,
        };
        break;
      }
      
      // Note: Delivery/List and Stock/List endpoints do not exist in MPS Monitor API
      // These features would need to be implemented differently or removed from UI
      case "getDeliveries":
        // Return empty array - endpoint doesn't exist
        console.log("getDeliveries: endpoint not available in MPS Monitor API");
        result = { Result: [], TotalCount: 0, message: "Endpoint not available" };
        break;
      
      case "getSpareStock":
        // Return empty array - endpoint doesn't exist
        console.log("getSpareStock: endpoint not available in MPS Monitor API");
        result = { Result: [], TotalCount: 0, message: "Endpoint not available" };
        break;
      
      case "createDelivery":
        if (!params?.alertId || !params?.deviceId || !params?.supplyId) {
          throw new Error("alertId, deviceId, supplyId required");
        }
        result = await mpsPost("Delivery/Create", accessToken, {
          AlertId: String(params.alertId),
          DeviceId: String(params.deviceId),
          SupplyId: String(params.supplyId),
          Quantity: String(params.quantity || 1),
        });
        break;
      
      // Search devices
      case "searchDevices":
        result = await mpsPost("Device/List", accessToken, {
          PageNumber: "1",
          PageRows: "100",
          FilterDealerId: dealerId,
          FilterText: params?.query || "",
          Status: "IsInsideProject",
        });
        break;
        
      default:
        throw new Error(`Unknown action: ${action}`);
    }

    return new Response(JSON.stringify({ success: true, data: result }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("MPS error:", error);
    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
