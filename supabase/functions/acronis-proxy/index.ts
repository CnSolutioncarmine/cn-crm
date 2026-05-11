import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

let cachedToken: string | null = null;
let tokenExpiresAt = 0;

async function getToken(): Promise<string> {
  if (cachedToken && Date.now() < tokenExpiresAt) {
    return cachedToken;
  }

  const clientId = (Deno.env.get('ACRONIS_CLIENT_ID') || '').trim();
  const clientSecret = (Deno.env.get('ACRONIS_CLIENT_SECRET') || '').trim();
  const datacenterUrl = (Deno.env.get('ACRONIS_DATACENTER_URL') || '').trim().replace(/\/+$/, '');

  console.log('Acronis config - clientId length:', clientId.length, 'secretLength:', clientSecret.length, 'datacenterUrl:', datacenterUrl);

  const credentials = btoa(`${clientId}:${clientSecret}`);

  const tokenUrl = `${datacenterUrl}/api/2/idp/token`;
  console.log('Acronis token URL:', tokenUrl);

  const res = await fetch(tokenUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${credentials}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });

  const bodyText = await res.text();
  console.log('Acronis token response status:', res.status, 'content-type:', res.headers.get('content-type'));

  if (!res.ok) {
    throw new Error(`Acronis token request failed: ${res.status} ${bodyText.substring(0, 500)}`);
  }

  let data: any;
  try {
    data = JSON.parse(bodyText);
  } catch {
    throw new Error(`Acronis token response is not JSON (status ${res.status}): ${bodyText.substring(0, 300)}`);
  }
  cachedToken = data.access_token;
  const expiresIn = (data.expires_in || 1800) - 60;
  tokenExpiresAt = Date.now() + expiresIn * 1000;
  return cachedToken!;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { action, agentId, resourceId, tenantId: reqTenantId, policyId } = await req.json();
    const datacenterUrl = Deno.env.get('ACRONIS_DATACENTER_URL')!;
    const token = await getToken();
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/json',
    };

    let data: unknown;

    switch (action) {
      case 'test-connection': {
        const res = await fetch(`${datacenterUrl}/api/2/tenants?uuids=${Deno.env.get('ACRONIS_CLIENT_ID')}`, { headers });
        if (!res.ok) {
          const body = await res.text();
          throw new Error(`Test failed: ${res.status} ${body}`);
        }
        data = { ok: true, message: 'Connessione Acronis riuscita' };
        break;
      }

      case 'get-agents': {
        const res = await fetch(`${datacenterUrl}/api/agent_manager/v2/agents`, { headers });
        if (!res.ok) {
          const body = await res.text();
          throw new Error(`Agents API error: ${res.status} ${body}`);
        }
        data = await res.json();
        break;
      }

      case 'get-agent-details': {
        if (!agentId) throw new Error('agentId required');
        const res = await fetch(`${datacenterUrl}/api/agent_manager/v2/agents/${agentId}`, { headers });
        if (!res.ok) {
          const body = await res.text();
          throw new Error(`Agent detail error: ${res.status} ${body}`);
        }
        data = await res.json();
        break;
      }

      case 'get-alerts': {
        const res = await fetch(`${datacenterUrl}/api/alert_manager/v1/alerts`, { headers });
        if (!res.ok) {
          const body = await res.text();
          throw new Error(`Alerts API error: ${res.status} ${body}`);
        }
        data = await res.json();
        break;
      }

      case 'get-resource-status': {
        // Get resource/protection statuses — optionally filtered by agent
        let url = `${datacenterUrl}/api/resource_management/v4/resource_statuses`;
        if (agentId) {
          url += `?agent_id=${encodeURIComponent(agentId)}`;
        }
        const res = await fetch(url, { headers });
        if (!res.ok) {
          const body = await res.text();
          throw new Error(`Resource status API error: ${res.status} ${body}`);
        }
        data = await res.json();
        break;
      }

      case 'get-resources': {
        // Fetch machine resources, filtering by type and optionally by agent_id
        // Use type filter to reduce result set, then paginate if needed
        let url = `${datacenterUrl}/api/resource_management/v4/resources?type=resource.machine&limit=500`;
        const resRes = await fetch(url, { headers });
        if (!resRes.ok) {
          const body = await resRes.text();
          throw new Error(`Resources API error: ${resRes.status} ${body}`);
        }
        const allResources = await resRes.json();
        const allItems = allResources?.items || [];
        if (agentId) {
          const aid = agentId.toLowerCase();
          const filtered = allItems.filter((r: any) => 
            r.agent_id && r.agent_id.toLowerCase() === aid
          );
          data = { ...allResources, items: filtered };
        } else {
          data = allResources;
        }
        break;
      }

      case 'get-resource-attributes': {
        const rid = resourceId || agentId;
        if (!rid) throw new Error('resourceId required');
        // Use the /attributes sub-endpoint for hardware details
        const resAttr = await fetch(`${datacenterUrl}/api/resource_management/v4/resources/${encodeURIComponent(rid)}/attributes`, { headers });
        if (!resAttr.ok) {
          const body = await resAttr.text();
          throw new Error(`Resource attributes API error: ${resAttr.status} ${body}`);
        }
        data = await resAttr.json();
        break;
      }

      case 'get-network-devices': {
        if (!agentId) throw new Error('agentId required for get-network-devices');
        
        // First, get the agent details to find its tenant_id
        const agentInfoUrl = `${datacenterUrl}/api/agent_manager/v2/agents/${agentId}`;
        const agentInfoRes = await fetch(agentInfoUrl, { headers });
        if (!agentInfoRes.ok) {
          throw new Error(`Agent info error: ${agentInfoRes.status}`);
        }
        const agentInfo = await agentInfoRes.json();
        const tenantId = agentInfo?.tenant?.id;
        
        // Get all agents for the same tenant - these have real network info (IPs, interfaces)
        let agentsUrl = `${datacenterUrl}/api/agent_manager/v2/agents?limit=500`;
        if (tenantId) {
          agentsUrl += `&tenant_id=${tenantId}`;
        }
        const agentsRes = await fetch(agentsUrl, { headers });
        if (!agentsRes.ok) {
          throw new Error(`Agents list error: ${agentsRes.status}`);
        }
        const agentsData = await agentsRes.json();
        
        // Transform agents into network device entries with IP extraction
        const agents = agentsData?.items || [];
        const networkDevices = agents.map((agent: any) => {
          const interfaces = agent?.network?.network_interfaces || [];
          const ips: string[] = [];
          const macs: string[] = [];
          
          for (const iface of interfaces) {
            const cidrs = iface?.cidr_notations || [];
            for (const cidr of cidrs) {
              // Extract IPv4 addresses only
              const ipMatch = cidr.match(/^(\d+\.\d+\.\d+\.\d+)/);
              if (ipMatch) ips.push(ipMatch[1]);
            }
            if (iface.mac_address) macs.push(iface.mac_address);
          }
          
          return {
            id: agent.id,
            name: agent.hostname || agent.name || '—',
            type: 'agent',
            ip: ips.join(', ') || null,
            mac: macs.join(', ') || null,
            online: agent.online ?? false,
            platform: agent.platform?.name || null,
            agent_id: agent.id,
            tenant_name: agent.tenant?.name || null,
            updated_at: agent.last_seen_at || null,
          };
        });
        
        data = { items: networkDevices, tenant_id: tenantId, tenant_name: agentInfo?.tenant?.name };
        break;
      }

      case 'get-agent-activities': {
        if (!agentId) throw new Error('agentId required for get-agent-activities');

        // Acronis Task Manager does not accept `agent_id` as direct query field.
        // We fetch recent tasks and filter server-side by known agent/resource id fields.
        const url = `${datacenterUrl}/api/task_manager/v2/tasks?limit=50`;
        const res = await fetch(url, { headers });
        if (!res.ok) {
          const body = await res.text();
          throw new Error(`Activities API error: ${res.status} ${body}`);
        }

        const raw = await res.json();
        const items = Array.isArray(raw?.items)
          ? raw.items
          : Array.isArray(raw)
            ? raw
            : [];

        const targetAgentId = String(agentId).toLowerCase();
        const filteredItems = items.filter((task: any) => {
          const candidateIds = [
            task?.agent_id,
            task?.agentId,
            task?.agent?.id,
            task?.resource_id,
            task?.resourceId,
            task?.target_id,
            task?.target?.id,
            task?.context?.agent_id,
            task?.context?.agentId,
            task?.context?.resource_id,
            task?.context?.resourceId,
          ];

          return candidateIds.some((value) => String(value ?? '').toLowerCase() === targetAgentId);
        });

        data = raw && typeof raw === 'object' && !Array.isArray(raw)
          ? { ...raw, items: filteredItems.slice(0, 15) }
          : filteredItems.slice(0, 15);
        break;
      }

      case 'generate-registration-token': {
        // Generate a registration token for installing new agents on a tenant
        const tId = reqTenantId;
        if (!tId) throw new Error('tenantId required for generate-registration-token');
        
        const regTokenUrl = `${datacenterUrl}/api/2/tenants/${tId}/registration_tokens`;
        console.log('[Acronis] Generating registration token for tenant:', tId, 'URL:', regTokenUrl);
        
        const regBody = JSON.stringify({
          expires_in: 86400,
          scopes: [`urn:acronis.com:tenant-id:${tId}:backup_agent_admin`]
        });
        
        const regRes = await fetch(regTokenUrl, {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: regBody,
        });
        
        if (!regRes.ok) {
          const body = await regRes.text();
          console.error('[Acronis] Registration token failed:', regRes.status, body);
          
          // Fallback: try the bc/api path used by some Acronis deployments
          const altUrl = `${datacenterUrl}/bc/api/account_server/registration_tokens`;
          console.log('[Acronis] Trying alternative URL:', altUrl);
          const altRes = await fetch(altUrl, {
            method: 'POST',
            headers: { ...headers, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              tenant_id: tId,
              expires_in: 3600,
              scopes: [`urn:acronis.com:tenant-id:${tId}:backup_agent_admin`]
            }),
          });
          if (!altRes.ok) {
            const altBody = await altRes.text();
            throw new Error(`Registration token error: primary=${regRes.status}, fallback=${altRes.status} ${altBody.substring(0, 300)}`);
          }
          data = await altRes.json();
        } else {
          data = await regRes.json();
        }
        break;
      }

      case 'get-protection-plans': {
        // Get protection plans (policies) applied to this agent/resource
        let plansUrl = `${datacenterUrl}/api/policy_management/v4/policies?limit=100`;
        const plansRes = await fetch(plansUrl, { headers });
        if (!plansRes.ok) {
          const body = await plansRes.text();
          throw new Error(`Protection plans error: ${plansRes.status} ${body}`);
        }
        const plansData = await plansRes.json();
        
        // Also get applications (plan-to-resource mappings) if we have a resourceId
        let applications: any = null;
        if (resourceId) {
          const appsUrl = `${datacenterUrl}/api/policy_management/v4/applications?context_id=${encodeURIComponent(resourceId)}&limit=100`;
          const appsRes = await fetch(appsUrl, { headers });
          if (appsRes.ok) {
            applications = await appsRes.json();
          }
        }
        
        data = { policies: plansData, applications };
        break;
      }

      case 'run-backup': {
        // Run an on-demand backup using PUT /policy_management/v4/applications/run
        if (!resourceId) throw new Error('resourceId required for run-backup');
        if (!policyId) throw new Error('policyId required for run-backup');
        
        const runRes = await fetch(`${datacenterUrl}/api/policy_management/v4/applications/run`, {
          method: 'PUT',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            context: { items: [resourceId] },
            policy_id: policyId,
          }),
        });
        if (!runRes.ok) {
          const body = await runRes.text();
          throw new Error(`Run backup error: ${runRes.status} ${body}`);
        }
        // 204 or 200 with no body is fine
        try {
          data = await runRes.json();
        } catch {
          data = { ok: true, message: 'Backup avviato con successo' };
        }
        break;
      }

      default:
        throw new Error(`Unknown action: ${action}`);
    }

    return new Response(JSON.stringify({ success: true, data }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Acronis proxy error:', error);
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
