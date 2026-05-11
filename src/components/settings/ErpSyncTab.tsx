import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  useErpSyncLogs,
  useErpFieldMappings,
  useErpSyncAgent,
  useCreateErpAgent,
  useUpdateFieldMapping,
  useInitFieldMappings,
} from "@/hooks/useErpSync";
import {
  Database,
  Download,
  Activity,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  Copy,
  Loader2,
  ArrowRightLeft,
  Settings2,
  AlertTriangle,
} from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { it } from "date-fns/locale";
import { toast } from "sonner";

export function ErpSyncTab() {
  const { data: agent, isLoading: agentLoading } = useErpSyncAgent();
  const { data: logs, isLoading: logsLoading } = useErpSyncLogs();
  const { data: mappings, isLoading: mappingsLoading } = useErpFieldMappings();
  const createAgent = useCreateErpAgent();
  const updateMapping = useUpdateFieldMapping();
  const initMappings = useInitFieldMappings();
  const [showKey, setShowKey] = useState(false);

  const isOnline = agent?.last_seen_at
    ? Date.now() - new Date(agent.last_seen_at).getTime() < 5 * 60 * 1000
    : false;

  const copyKey = () => {
    if (agent?.agent_key) {
      navigator.clipboard.writeText(agent.agent_key);
      toast.success("API Key copiata");
    }
  };

  const generatePythonScript = (onlyFile?: string) => {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    const AGENT_VERSION = "2.5.0";

    // ===================== HTML TEMPLATE (embedded in Python) =====================
    const htmlTemplate = `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>CN Solution — CRM Sync Agent</title>
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='6' fill='%230f172a'/><text x='50%25' y='55%25' dominant-baseline='middle' text-anchor='middle' fill='%2338bdf8' font-size='18' font-weight='bold'>CN</text></svg>">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:'Segoe UI',system-ui,-apple-system,sans-serif;background:#0f172a;color:#e2e8f0;min-height:100vh}
.header{background:linear-gradient(135deg,#0c1929,#1a2744);padding:16px 30px;border-bottom:1px solid #1e3a5f;display:flex;align-items:center;justify-content:space-between}
.header-left{display:flex;align-items:center;gap:16px}
.header-logo{height:40px;filter:brightness(1.1)}
.header-brand{display:flex;flex-direction:column}
.header-brand h1{font-size:1.1rem;font-weight:700;color:#f1f5f9;letter-spacing:.02em}
.header-brand .sub{font-size:.7rem;color:#64748b;letter-spacing:.04em}
.header .status{display:flex;align-items:center;gap:8px;font-size:.85rem}
.header .dot{width:10px;height:10px;border-radius:50%;background:#ef4444;box-shadow:0 0 8px #ef444488}
.header .dot.online{background:#22c55e;box-shadow:0 0 8px #22c55e88}
.container{max-width:1200px;margin:0 auto;padding:24px}
.tabs{display:flex;gap:4px;margin-bottom:20px;background:#1e293b;border-radius:10px;padding:4px;border:1px solid #334155}
.tab{padding:8px 16px;border-radius:8px;font-size:.8rem;font-weight:600;cursor:pointer;color:#94a3b8;border:none;background:none;transition:all .2s}
.tab.active{background:linear-gradient(135deg,#3b82f6,#6366f1);color:#fff}
.tab:hover:not(.active){color:#e2e8f0;background:#334155}
.tab-content{display:none}
.tab-content.active{display:block}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:24px}
@media(max-width:900px){.grid{grid-template-columns:1fr 1fr}}
@media(max-width:500px){.grid{grid-template-columns:1fr}}
.card{background:#1e293b;border:1px solid #334155;border-radius:12px;padding:18px;transition:border-color .2s}
.card:hover{border-color:#475569}
.card h3{font-size:.7rem;text-transform:uppercase;letter-spacing:.05em;color:#94a3b8;margin-bottom:6px}
.card .value{font-size:1.6rem;font-weight:700;color:#f1f5f9}
.card .value.error{color:#f87171}
.card .value.success{color:#4ade80}
.actions{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:24px}
.btn{padding:10px 20px;border:none;border-radius:8px;font-size:.85rem;font-weight:600;cursor:pointer;transition:all .2s;display:flex;align-items:center;gap:8px}
.btn:disabled{opacity:.5;cursor:not-allowed}
.btn-primary{background:linear-gradient(135deg,#3b82f6,#6366f1);color:#fff}
.btn-primary:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 4px 12px #3b82f644}
.btn-secondary{background:#334155;color:#e2e8f0;border:1px solid #475569}
.btn-secondary:hover:not(:disabled){background:#3b4d63}
.btn-danger{background:#dc2626;color:#fff}
.btn-danger:hover:not(:disabled){background:#b91c1c}
.btn-success{background:#16a34a;color:#fff}
.btn-success:hover:not(:disabled){background:#15803d}
.btn-warning{background:#d97706;color:#fff}
.btn-warning:hover:not(:disabled){background:#b45309}
.log-panel{background:#0f172a;border:1px solid #334155;border-radius:12px;overflow:hidden}
.log-header{background:#1e293b;padding:12px 20px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #334155}
.log-header h2{font-size:.9rem;font-weight:600}
.log-header-actions{display:flex;gap:8px;align-items:center}
.log-body{padding:16px;max-height:500px;overflow-y:auto;font-family:'Cascadia Code','Fira Code',monospace;font-size:.78rem;line-height:1.7}
.log-line{padding:2px 0;border-bottom:1px solid #1e293b}
.log-line .ts{color:#64748b}
.log-line .lvl-INFO{color:#38bdf8}
.log-line .lvl-WARNING{color:#fbbf24}
.log-line .lvl-ERROR{color:#f87171;font-weight:600}
.log-line .lvl-DEBUG{color:#64748b}
.progress-bar{width:100%;height:6px;background:#334155;border-radius:3px;overflow:hidden;margin-top:12px}
.progress-bar .fill{height:100%;background:linear-gradient(90deg,#3b82f6,#8b5cf6);transition:width .3s;border-radius:3px}
.badge{display:inline-block;padding:3px 10px;border-radius:20px;font-size:.7rem;font-weight:600}
.badge-running{background:#3b82f622;color:#60a5fa;border:1px solid #3b82f644}
.badge-idle{background:#22c55e22;color:#4ade80;border:1px solid #22c55e44}
.badge-error{background:#ef444422;color:#f87171;border:1px solid #ef444444}
.spinner{display:inline-block;width:14px;height:14px;border:2px solid #ffffff44;border-top-color:#fff;border-radius:50%;animation:spin .6s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
.footer{text-align:center;padding:24px;color:#475569;font-size:.7rem;border-top:1px solid #1e293b;margin-top:32px}
.download-section{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:24px}
.download-section .btn{font-size:.8rem;padding:8px 16px}
.sys-info{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;margin-bottom:24px}
.sys-info-item{background:#1e293b;border:1px solid #334155;border-radius:8px;padding:10px 14px;font-size:.75rem;color:#94a3b8;display:flex;justify-content:space-between}
.sys-info-item .label{color:#64748b}
.sys-info-item .val{color:#e2e8f0;font-weight:600}
.schedule-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px;margin-bottom:24px}
.schedule-card{background:#1e293b;border:1px solid #334155;border-radius:12px;padding:16px}
.schedule-card h4{font-size:.8rem;color:#f1f5f9;margin-bottom:12px;font-weight:600}
.schedule-row{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
.schedule-row label{font-size:.75rem;color:#94a3b8}
.schedule-row input,.schedule-row select{background:#0f172a;border:1px solid #475569;color:#e2e8f0;padding:6px 10px;border-radius:6px;font-size:.78rem;width:80px}
.schedule-row input[type=checkbox]{width:auto;accent-color:#3b82f6}
.chart-container{background:#1e293b;border:1px solid #334155;border-radius:12px;padding:20px;margin-bottom:24px}
.chart-container h3{font-size:.85rem;font-weight:600;margin-bottom:16px;color:#f1f5f9}
.chart-bar-row{display:flex;align-items:center;gap:10px;margin-bottom:6px;font-size:.72rem}
.chart-bar-row .bar-label{width:60px;text-align:right;color:#94a3b8;flex-shrink:0}
.chart-bar-row .bar-track{flex:1;height:18px;background:#0f172a;border-radius:4px;overflow:hidden;position:relative}
.chart-bar-row .bar-fill{height:100%;border-radius:4px;transition:width .5s}
.chart-bar-row .bar-fill.synced{background:linear-gradient(90deg,#22c55e,#4ade80)}
.chart-bar-row .bar-fill.errors{background:linear-gradient(90deg,#ef4444,#f87171)}
.chart-bar-row .bar-val{width:40px;font-weight:600;color:#e2e8f0}
.backup-section{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:24px}
.email-form{background:#1e293b;border:1px solid #334155;border-radius:12px;padding:20px;margin-bottom:24px}
.email-form h3{font-size:.85rem;font-weight:600;margin-bottom:16px;color:#f1f5f9}
.form-row{display:flex;gap:10px;margin-bottom:10px;align-items:center;flex-wrap:wrap}
.form-row label{font-size:.75rem;color:#94a3b8;width:120px;flex-shrink:0}
.form-row input{background:#0f172a;border:1px solid #475569;color:#e2e8f0;padding:8px 12px;border-radius:6px;font-size:.78rem;flex:1;min-width:150px}
.form-row input[type=checkbox]{flex:none;width:auto;accent-color:#3b82f6}
</style>
</head>
<body>
<div class="header">
  <div class="header-left">
    <img src="/api/logo" alt="CN Solution" class="header-logo" onerror="this.style.display='none'">
    <div class="header-brand">
      <h1>CN SOLUTION</h1>
      <span class="sub">CRM Sync Agent &mdash; Business Cube v${AGENT_VERSION}</span>
    </div>
  </div>
  <div class="status">
    <div class="dot" id="statusDot"></div>
    <span id="statusText">Connessione...</span>
    <span class="badge badge-idle" id="statusBadge">Idle</span>
  </div>
</div>
<div class="container">
  <!-- TABS -->
  <div class="tabs">
     <button class="tab active" onclick="switchTab('dashboard',this)">&#x1f4ca; Dashboard</button>
    <button class="tab" onclick="switchTab('scheduler',this)">&#x23f0; Schedulazione</button>
    <button class="tab" onclick="switchTab('stats',this)">&#x1f4c8; Statistiche</button>
    <button class="tab" onclick="switchTab('settings',this)">&#x2699; Impostazioni</button>
  </div>

  <!-- TAB: DASHBOARD -->
  <div class="tab-content active" id="tab-dashboard">
    <div class="grid" id="statsGrid">
      <div class="card"><h3>Ultimo Sync</h3><div class="value" id="lastSync">&mdash;</div></div>
      <div class="card"><h3>Record Sincronizzati</h3><div class="value success" id="totalSynced">0</div></div>
      <div class="card"><h3>Errori</h3><div class="value error" id="totalErrors">0</div></div>
      <div class="card"><h3>Uptime</h3><div class="value" id="uptime">0m</div></div>
    </div>
    <div class="sys-info" id="sysInfo">
      <div class="sys-info-item"><span class="label">Server</span><span class="val" id="cfgServer">&mdash;</span></div>
      <div class="sys-info-item"><span class="label">Database</span><span class="val" id="cfgDb">&mdash;</span></div>
      <div class="sys-info-item"><span class="label">Intervallo Base</span><span class="val" id="cfgInterval">&mdash; min</span></div>
      <div class="sys-info-item"><span class="label">Versione</span><span class="val">${AGENT_VERSION}</span></div>
    </div>
    <div class="actions">
      <button class="btn btn-primary" onclick="runAction('once')" id="btnOnce">&#x25b6; Sync Completo</button>
      <button class="btn btn-secondary" onclick="runAction('clients-only')" id="btnClients">&#x1f465; Solo Anagrafiche</button>
      <button class="btn btn-secondary" onclick="runAction('docs-only')" id="btnDocs">&#x1f4c4; Solo Documenti</button>
      <button class="btn btn-secondary" onclick="runAction('push-crm-docs')" id="btnPushDocs">&#x1f4e4; CRM Docs &rarr; BC</button>
      <button class="btn btn-secondary" onclick="runAction('locations-only')" id="btnLocs">&#x1f3e2; Solo Sedi</button>
       <button class="btn btn-secondary" onclick="runAction('deduplicate')" id="btnDedup">&#x1f9f9; Rimuovi Duplicati</button>
       <button class="btn btn-warning" onclick="runAction('deduplicate-bc')" id="btnDedupBC">&#x1f5d1; Pulisci Duplicati BC</button>
       <button class="btn btn-warning" onclick="runAction('deduplicate-crm')" id="btnDedupCRM">&#x1f501; Dedup CRM</button>
      <button class="btn btn-danger" onclick="runAction('full')" id="btnFull">&#x1f504; Re-import Completo</button>
      <button class="btn btn-success" onclick="runAction('smart-loop')" id="btnLoop">&#x267b; Avvia Loop Smart</button>
      <button class="btn btn-warning" onclick="stopSync()" id="btnStop" style="display:none">&#x23f9; Ferma Sync</button>
    </div>
    <div id="progressContainer" style="display:none">
      <div class="progress-bar"><div class="fill" id="progressFill" style="width:0%"></div></div>
      <p style="font-size:.75rem;color:#94a3b8;margin-top:6px" id="progressText"></p>
    </div>
    <div class="download-section">
      <button class="btn btn-secondary" onclick="downloadLog('all')">&#x1f4e5; Log Completo</button>
      <button class="btn btn-secondary" onclick="downloadLog('errors')">&#x26a0; Log Errori</button>
      <button class="btn btn-secondary" onclick="downloadLog('today')">&#x1f4c5; Log Oggi</button>
      <button class="btn btn-secondary" onclick="exportStats()">&#x1f4ca; Esporta CSV</button>
    </div>
    <div class="log-panel">
      <div class="log-header">
        <h2>&#x1f4cb; Log in tempo reale</h2>
        <div class="log-header-actions">
          <select id="logFilter" onchange="filterLogs()" style="background:#334155;color:#e2e8f0;border:1px solid #475569;border-radius:6px;padding:4px 8px;font-size:.75rem">
            <option value="all">Tutti</option>
            <option value="INFO">Info</option>
            <option value="WARNING">Warning</option>
            <option value="ERROR">Errori</option>
          </select>
          <button class="btn btn-secondary" style="padding:6px 12px;font-size:.75rem" onclick="clearLogs()">Pulisci</button>
        </div>
      </div>
      <div class="log-body" id="logBody"><div class="log-line"><span class="ts">[avvio]</span> Dashboard pronta. Configura config.ini e avvia un sync.</div></div>
    </div>
  </div>

  <!-- TAB: SCHEDULER -->
  <div class="tab-content" id="tab-scheduler">
    <h2 style="font-size:1rem;margin-bottom:16px;color:#f1f5f9">&#x23f0; Schedulazione Granulare</h2>
    <p style="font-size:.8rem;color:#94a3b8;margin-bottom:20px">Configura intervalli diversi per ogni tipo di sincronizzazione. Il loop smart eseguira\\' ogni task al suo intervallo.</p>
    <div class="schedule-grid" id="scheduleGrid">
      <div class="schedule-card">
        <h4>&#x1f465; Anagrafiche (Clienti)</h4>
        <div class="schedule-row"><label>Attivo</label><input type="checkbox" id="sched_clients_enabled" checked onchange="updateSchedule()"></div>
        <div class="schedule-row"><label>Ogni (minuti)</label><input type="number" id="sched_clients_interval" value="5" min="1" max="1440" onchange="updateSchedule()"></div>
      </div>
      <div class="schedule-card">
        <h4>&#x1f3e2; Sedi Diverse</h4>
        <div class="schedule-row"><label>Attivo</label><input type="checkbox" id="sched_locations_enabled" checked onchange="updateSchedule()"></div>
        <div class="schedule-row"><label>Ogni (minuti)</label><input type="number" id="sched_locations_interval" value="15" min="1" max="1440" onchange="updateSchedule()"></div>
      </div>
      <div class="schedule-card">
        <h4>&#x1f4c4; Documenti BC &rarr; CRM</h4>
        <div class="schedule-row"><label>Attivo</label><input type="checkbox" id="sched_docs_enabled" checked onchange="updateSchedule()"></div>
        <div class="schedule-row"><label>Ogni (minuti)</label><input type="number" id="sched_docs_interval" value="30" min="1" max="1440" onchange="updateSchedule()"></div>
      </div>
      <div class="schedule-card">
        <h4>&#x1f4e4; Documenti CRM &rarr; BC</h4>
        <div class="schedule-row"><label>Attivo</label><input type="checkbox" id="sched_crmdocs_enabled" checked onchange="updateSchedule()"></div>
        <div class="schedule-row"><label>Ogni (minuti)</label><input type="number" id="sched_crmdocs_interval" value="30" min="1" max="1440" onchange="updateSchedule()"></div>
      </div>
      <div class="schedule-card">
        <h4>&#x1f9f9; Deduplicazione</h4>
        <div class="schedule-row"><label>Attivo</label><input type="checkbox" id="sched_dedup_enabled" onchange="updateSchedule()"></div>
        <div class="schedule-row"><label>Ogni (minuti)</label><input type="number" id="sched_dedup_interval" value="1440" min="60" max="10080" onchange="updateSchedule()"></div>
      </div>
    </div>
    <div class="actions">
      <button class="btn btn-primary" onclick="saveSchedule()">&#x1f4be; Salva Schedulazione</button>
      <button class="btn btn-success" onclick="runAction('smart-loop')">&#x267b; Avvia Loop Smart</button>
      <button class="btn btn-secondary" onclick="loadSchedule()">&#x1f504; Ricarica da config</button>
    </div>
    <div class="card" style="margin-top:16px">
      <h3>Prossime Esecuzioni</h3>
      <div id="nextRuns" style="font-size:.78rem;color:#94a3b8;margin-top:8px">Avvia il loop smart per vedere le prossime esecuzioni.</div>
    </div>
  </div>

  <!-- TAB: STATS -->
  <div class="tab-content" id="tab-stats">
    <h2 style="font-size:1rem;margin-bottom:16px;color:#f1f5f9">&#x1f4c8; Statistiche Sync</h2>
    <div class="chart-container">
      <h3>Ultimi 7 giorni — Record Sincronizzati</h3>
      <div id="chartSynced"></div>
    </div>
    <div class="chart-container">
      <h3>Ultimi 7 giorni — Errori</h3>
      <div id="chartErrors"></div>
    </div>
    <div class="chart-container">
      <h3>Dettaglio per Tipo</h3>
      <div id="chartByType"></div>
    </div>
  </div>

  <!-- TAB: SETTINGS -->
  <div class="tab-content" id="tab-settings">
    <h2 style="font-size:1rem;margin-bottom:16px;color:#f1f5f9">&#x2699; Impostazioni</h2>

    <div class="email-form">
      <h3>&#x1f4e7; Notifiche Email su Errori</h3>
      <div class="form-row"><label>Attivo</label><input type="checkbox" id="email_enabled"></div>
      <div class="form-row"><label>Server SMTP</label><input type="text" id="email_smtp" placeholder="smtp.gmail.com"></div>
      <div class="form-row"><label>Porta</label><input type="number" id="email_port" value="587" style="width:80px"></div>
      <div class="form-row"><label>Username</label><input type="text" id="email_user" placeholder="user@gmail.com"></div>
      <div class="form-row"><label>Password</label><input type="password" id="email_pass" placeholder="password o app password"></div>
      <div class="form-row"><label>Destinatario</label><input type="text" id="email_to" placeholder="admin@azienda.it"></div>
      <div class="form-row"><label>Soglia errori</label><input type="number" id="email_threshold" value="5" style="width:80px"></div>
      <div style="margin-top:12px">
        <button class="btn btn-primary" onclick="saveEmailConfig()">&#x1f4be; Salva Config Email</button>
        <button class="btn btn-secondary" onclick="testEmail()" style="margin-left:8px">&#x1f4e8; Invia Email Test</button>
      </div>
    </div>

    <h3 style="font-size:.85rem;font-weight:600;margin-bottom:12px;color:#f1f5f9">&#x1f4e6; Backup & Restore</h3>
    <div class="backup-section">
      <button class="btn btn-secondary" onclick="downloadBackup('config')">&#x1f4e5; Scarica config.ini</button>
      <button class="btn btn-secondary" onclick="downloadBackup('state')">&#x1f4e5; Scarica stato sync</button>
      <button class="btn btn-secondary" onclick="downloadBackup('full')">&#x1f4e5; Backup Completo</button>
      <label class="btn btn-secondary" style="cursor:pointer">&#x1f4e4; Ripristina config.ini
        <input type="file" accept=".ini,.txt" onchange="restoreConfig(event)" style="display:none">
      </label>
    </div>
  </div>
</div>
<div class="footer">
  <p>&copy; CN Solution &mdash; One Partner. Every Solution. &bull; CRM Sync Agent v${AGENT_VERSION}</p>
</div>
<script>
let running=false;
let allLogLines=[];
const startTime=Date.now();

function switchTab(name,btn){
  document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(t=>t.classList.remove('active'));
  var tabEl=document.getElementById('tab-'+name);
  if(tabEl)tabEl.classList.add('active');
  if(btn)btn.classList.add('active');
  if(name==='stats')loadStats();
  if(name==='scheduler')loadSchedule();
  if(name==='settings')loadEmailConfig();
}

function updateUptime(){
  const s=Math.floor((Date.now()-startTime)/1000);
  const h=Math.floor(s/3600),m=Math.floor((s%3600)/60);
  document.getElementById('uptime').textContent=h>0?h+'h '+m+'m':m+'m';
}
setInterval(updateUptime,10000);

function addLog(msg,level){
  allLogLines.push({msg,level,ts:new Date().toLocaleTimeString('it-IT')});
  const filter=document.getElementById('logFilter').value;
  if(filter!=='all'&&level!==filter)return;
  const body=document.getElementById('logBody');
  const div=document.createElement('div');
  div.className='log-line';div.dataset.level=level;
  const ts=new Date().toLocaleTimeString('it-IT');
  div.innerHTML='<span class="ts">['+ts+']</span> <span class="lvl-'+level+'">['+level+']</span> '+msg;
  body.appendChild(div);body.scrollTop=body.scrollHeight;
  if(body.children.length>500)body.removeChild(body.firstChild);
}
function clearLogs(){document.getElementById('logBody').innerHTML='';allLogLines=[]}
function filterLogs(){
  const body=document.getElementById('logBody');body.innerHTML='';
  const filter=document.getElementById('logFilter').value;
  allLogLines.forEach(l=>{
    if(filter!=='all'&&l.level!==filter)return;
    const div=document.createElement('div');div.className='log-line';div.dataset.level=l.level;
    div.innerHTML='<span class="ts">['+l.ts+']</span> <span class="lvl-'+l.level+'">['+l.level+']</span> '+l.msg;
    body.appendChild(div);
  });body.scrollTop=body.scrollHeight;
}

function setRunning(r,label){
  running=r;
  const badge=document.getElementById('statusBadge');
  const dot=document.getElementById('statusDot');
  const stopBtn=document.getElementById('btnStop');
  document.querySelectorAll('.actions .btn:not(#btnStop)').forEach(b=>b.disabled=r);
  if(r){
    badge.className='badge badge-running';badge.textContent=label||'Sync...';
    dot.className='dot online';
    document.getElementById('progressContainer').style.display='block';
    stopBtn.style.display='flex';
  }else{
    badge.className='badge badge-idle';badge.textContent='Idle';
    document.getElementById('progressContainer').style.display='none';
    stopBtn.style.display='none';
  }
}

function runAction(action){
  if(running)return;
  setRunning(true,action==='smart-loop'?'Loop Smart':action==='loop'?'Loop attivo':'Sync in corso');
  addLog('Avvio azione: '+action,'INFO');
  fetch('/api/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action})})
    .then(r=>r.json()).then(d=>{
      if(d.error){addLog('Errore: '+d.error,'ERROR');setRunning(false)}
      else{addLog('Azione avviata: '+action,'INFO')}
      refreshStats();
      if(action!=='loop'&&action!=='smart-loop')setTimeout(()=>setRunning(false),2000);
    }).catch(e=>{addLog('Errore: '+e,'ERROR');setRunning(false)});
}

function stopSync(){
  addLog('Richiesta interruzione sync...','WARNING');
  fetch('/api/stop',{method:'POST'}).then(r=>r.json()).then(d=>{
    addLog('Sync interrotto: '+(d.message||'OK'),'WARNING');setRunning(false);
  }).catch(e=>{addLog('Errore stop: '+e,'ERROR')});
}

function downloadLog(type){window.open('/api/download/'+type,'_blank')}

function exportStats(){
  fetch('/api/status').then(r=>r.json()).then(d=>{
    const csv='Campo,Valore\\\\nServer,'+d.server+'\\\\nDatabase,'+d.database+'\\\\nUltimo Sync,'+d.last_sync+'\\\\nRecord Sincronizzati,'+d.total_synced+'\\\\nErrori,'+d.total_errors+'\\\\n';
    const blob=new Blob([csv],{type:'text/csv'});const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);a.download='sync_stats_'+new Date().toISOString().slice(0,10)+'.csv';a.click();
  });
}

function refreshStats(){
  fetch('/api/status').then(r=>r.json()).then(d=>{
    document.getElementById('lastSync').textContent=d.last_sync||'Mai';
    document.getElementById('totalSynced').textContent=d.total_synced||'0';
    document.getElementById('totalErrors').textContent=d.total_errors||'0';
    document.getElementById('cfgServer').textContent=d.server||'\\u2014';
    document.getElementById('cfgDb').textContent=d.database||'\\u2014';
    document.getElementById('cfgInterval').textContent=(d.interval||'\\u2014')+' min';
    document.getElementById('statusDot').className='dot'+(d.db_connected?' online':'');
    document.getElementById('statusText').textContent=d.db_connected?'Connessione: OK':'Connessione: ' + (d.db_error||'DB non connesso');
    if(d.is_running){setRunning(true,d.current_action||'Sync...')}
    if(d.next_runs){
      let html='';d.next_runs.forEach(n=>{html+='<div style="margin-bottom:4px"><strong>'+n.task+'</strong>: prossimo in '+n.next_in+'</div>'});
      document.getElementById('nextRuns').innerHTML=html||'Nessun loop attivo';
    }
  }).catch(e=>{
    document.getElementById('statusDot').className='dot';
    document.getElementById('statusText').textContent='Dashboard non raggiungibile';
  });
}

function pollLogs(){
  fetch('/api/logs').then(r=>r.json()).then(d=>{
    (d.new_lines||[]).forEach(l=>addLog(l.msg,l.level));
    if(d.progress!==undefined){
      document.getElementById('progressFill').style.width=d.progress+'%';
      document.getElementById('progressText').textContent=d.progress_text||'';
    }
    if(d.is_running===false&&running){setRunning(false)}
  }).catch(()=>{});
}

// Schedule
function updateSchedule(){}
function saveSchedule(){
  const sched={
    clients:{enabled:document.getElementById('sched_clients_enabled').checked,interval:parseInt(document.getElementById('sched_clients_interval').value)},
    locations:{enabled:document.getElementById('sched_locations_enabled').checked,interval:parseInt(document.getElementById('sched_locations_interval').value)},
    docs:{enabled:document.getElementById('sched_docs_enabled').checked,interval:parseInt(document.getElementById('sched_docs_interval').value)},
    crmdocs:{enabled:document.getElementById('sched_crmdocs_enabled').checked,interval:parseInt(document.getElementById('sched_crmdocs_interval').value)},
    dedup:{enabled:document.getElementById('sched_dedup_enabled').checked,interval:parseInt(document.getElementById('sched_dedup_interval').value)}
  };
  fetch('/api/schedule',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(sched)})
    .then(r=>r.json()).then(d=>{addLog('Schedulazione salvata: '+JSON.stringify(d),'INFO');alert('Schedulazione salvata!')})
    .catch(e=>alert('Errore: '+e));
}
function loadSchedule(){
  fetch('/api/schedule').then(r=>r.json()).then(d=>{
    if(d.clients){document.getElementById('sched_clients_enabled').checked=d.clients.enabled;document.getElementById('sched_clients_interval').value=d.clients.interval}
    if(d.locations){document.getElementById('sched_locations_enabled').checked=d.locations.enabled;document.getElementById('sched_locations_interval').value=d.locations.interval}
    if(d.docs){document.getElementById('sched_docs_enabled').checked=d.docs.enabled;document.getElementById('sched_docs_interval').value=d.docs.interval}
    if(d.crmdocs){document.getElementById('sched_crmdocs_enabled').checked=d.crmdocs.enabled;document.getElementById('sched_crmdocs_interval').value=d.crmdocs.interval}
    if(d.dedup){document.getElementById('sched_dedup_enabled').checked=d.dedup.enabled;document.getElementById('sched_dedup_interval').value=d.dedup.interval}
  }).catch(()=>{});
}

// Stats charts
function loadStats(){
  fetch('/api/stats/history').then(r=>r.json()).then(d=>{
    renderBarChart('chartSynced',d.daily||[],'synced','synced');
    renderBarChart('chartErrors',d.daily||[],'errors','errors');
    renderTypeChart('chartByType',d.by_type||{});
  }).catch(()=>{});
}
function renderBarChart(containerId,data,field,cssClass){
  const el=document.getElementById(containerId);if(!el)return;
  const max=Math.max(1,...data.map(d=>d[field]||0));
  el.innerHTML=data.map(d=>{
    const pct=Math.round(((d[field]||0)/max)*100);
    return '<div class="chart-bar-row"><span class="bar-label">'+d.date+'</span><div class="bar-track"><div class="bar-fill '+cssClass+'" style="width:'+pct+'%"></div></div><span class="bar-val">'+(d[field]||0)+'</span></div>';
  }).join('');
}
function renderTypeChart(containerId,data){
  const el=document.getElementById(containerId);if(!el)return;
  const entries=Object.entries(data);if(!entries.length){el.innerHTML='<p style="color:#64748b;font-size:.78rem">Nessun dato disponibile</p>';return}
  const max=Math.max(1,...entries.map(e=>e[1]));
  el.innerHTML=entries.map(e=>{
    const pct=Math.round((e[1]/max)*100);
    return '<div class="chart-bar-row"><span class="bar-label">'+e[0]+'</span><div class="bar-track"><div class="bar-fill synced" style="width:'+pct+'%"></div></div><span class="bar-val">'+e[1]+'</span></div>';
  }).join('');
}

// Email config
function loadEmailConfig(){
  fetch('/api/email-config').then(r=>r.json()).then(d=>{
    document.getElementById('email_enabled').checked=d.enabled||false;
    document.getElementById('email_smtp').value=d.smtp_server||'';
    document.getElementById('email_port').value=d.smtp_port||587;
    document.getElementById('email_user').value=d.smtp_user||'';
    document.getElementById('email_to').value=d.recipient||'';
    document.getElementById('email_threshold').value=d.error_threshold||5;
  }).catch(()=>{});
}
function saveEmailConfig(){
  const cfg={enabled:document.getElementById('email_enabled').checked,smtp_server:document.getElementById('email_smtp').value,smtp_port:parseInt(document.getElementById('email_port').value),smtp_user:document.getElementById('email_user').value,smtp_pass:document.getElementById('email_pass').value,recipient:document.getElementById('email_to').value,error_threshold:parseInt(document.getElementById('email_threshold').value)};
  fetch('/api/email-config',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(cfg)})
    .then(r=>r.json()).then(d=>{alert(d.message||'Salvato!')}).catch(e=>alert('Errore: '+e));
}
function testEmail(){
  fetch('/api/email-test',{method:'POST'}).then(r=>r.json()).then(d=>{alert(d.message||'Email inviata!')}).catch(e=>alert('Errore: '+e));
}

// Backup
function downloadBackup(type){window.open('/api/backup/'+type,'_blank')}
function restoreConfig(ev){
  const file=ev.target.files[0];if(!file)return;
  const reader=new FileReader();
  reader.onload=function(e){
    fetch('/api/restore/config',{method:'POST',headers:{'Content-Type':'text/plain'},body:e.target.result})
      .then(r=>r.json()).then(d=>{alert(d.message||'Ripristinato!');location.reload()}).catch(e=>alert('Errore: '+e));
  };reader.readAsText(file);
}

refreshStats();
setInterval(pollLogs,2000);
setInterval(refreshStats,15000);
</script>
</body>
</html>`;
    // ===================== PYTHON SCRIPT =====================
    const script = `#!/usr/bin/env python3
"""
Business Cube <-> CRM Sync Agent con Web Dashboard
Installare: pip install pyodbc requests flask
Oppure: pip install -r requirements.txt
"""
import configparser
import pyodbc
import requests
import logging
import time
import json
import os
import sys
import threading
import webbrowser
from datetime import datetime
from decimal import Decimal
from collections import deque
from flask import Flask, render_template_string, jsonify, request as flask_request
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

# ======= LOGGING =======
log_dir = os.path.dirname(os.path.abspath(__file__))
log_file = os.path.join(log_dir, 'sync_agent.log')
error_log_file = os.path.join(log_dir, 'sync_errors.log')

formatter = logging.Formatter('%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger('SyncAgent')
logger.setLevel(logging.DEBUG)

console_handler = logging.StreamHandler()
console_handler.setLevel(logging.INFO)
console_handler.setFormatter(formatter)
logger.addHandler(console_handler)

file_handler = logging.FileHandler(log_file, encoding='utf-8')
file_handler.setLevel(logging.DEBUG)
file_handler.setFormatter(formatter)
logger.addHandler(file_handler)

error_handler = logging.FileHandler(error_log_file, encoding='utf-8')
error_handler.setLevel(logging.ERROR)
error_handler.setFormatter(logging.Formatter('%(asctime)s - %(message)s'))
logger.addHandler(error_handler)

# Buffer circolare per la dashboard
log_buffer = deque(maxlen=200)
log_buffer_lock = threading.Lock()
stats = {'total_synced': 0, 'total_errors': 0, 'last_sync': None, 'progress': 0, 'progress_text': ''}
stats_lock = threading.Lock()

class DashboardHandler(logging.Handler):
    def emit(self, record):
        with log_buffer_lock:
            log_buffer.append({'msg': record.getMessage(), 'level': record.levelname, 'ts': record.created})

dashboard_handler = DashboardHandler()
dashboard_handler.setLevel(logging.INFO)
logger.addHandler(dashboard_handler)

# ======= SYNC AGENT =======
class SyncAgent:
    def __init__(self, config_path='config.ini'):
        config = configparser.ConfigParser()
        config.read(config_path)

        self.sql_server = config.get('database', 'server')
        self.sql_database = config.get('database', 'database')
        self.sql_username = config.get('database', 'username')
        self.sql_password = config.get('database', 'password')
        self.sql_driver = config.get('database', 'driver', fallback='{ODBC Driver 17 for SQL Server}')
        self.codditt = config.get('database', 'codditt', fallback='1').strip()

        self.crm_url = config.get('crm', 'url', fallback='${supabaseUrl}/functions/v1/sync-erp')
        self.agent_key = config.get('crm', 'agent_key')
        self.sync_interval = config.getint('crm', 'sync_interval_minutes', fallback=15)

        self.last_sync_file = 'last_sync.txt'
        self._running = False

    def _make_session(self):
        s = requests.Session()
        retry = Retry(total=5, connect=5, read=3, backoff_factor=2,
                      status_forcelist=[429, 500, 502, 503, 504],
                      allowed_methods=['POST'], raise_on_status=False)
        adapter = HTTPAdapter(max_retries=retry, pool_connections=1, pool_maxsize=1)
        s.mount('https://', adapter)
        s.mount('http://', adapter)
        return s

    def get_sql_connection(self):
        conn_str = (f"DRIVER={self.sql_driver};SERVER={self.sql_server};"
                    f"DATABASE={self.sql_database};UID={self.sql_username};"
                    f"PWD={self.sql_password};TrustServerCertificate=yes;")
        return pyodbc.connect(conn_str)

    def test_db_connection(self):
        try:
            conn = self.get_sql_connection()
            conn.close()
            return True, ''
        except Exception as e:
            return False, str(e)[:200]

    def _safe_erp_column(self, column_name):
        return bool(column_name) and all(ch.isalnum() or ch == '_' for ch in str(column_name))

    def _load_anagra_schema(self, conn):
        cursor = conn.cursor()
        cursor.execute("""
            SELECT COLUMN_NAME, DATA_TYPE, CHARACTER_MAXIMUM_LENGTH, IS_NULLABLE, COLUMN_DEFAULT
            FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'anagra'
        """)
        schema = {}
        for row in cursor.fetchall():
            name = str(row[0]).strip().lower()
            col_default = str(row[4]).strip() if row[4] else None
            schema[name] = {
                'data_type': str(row[1]).strip().lower() if row[1] else '',
                'max_length': row[2],
                'is_nullable': str(row[3]).strip().upper() == 'YES' if row[3] is not None else True,
                'column_default': col_default,
            }
        return schema

    def _is_valid_sql_datetime(self, dt_value, data_type):
        try:
            year = dt_value.year
        except Exception:
            return False

        if data_type == 'smalldatetime':
            return 1900 <= year <= 2079
        if data_type == 'datetime':
            return 1753 <= year <= 9999
        if data_type in ('date', 'datetime2', 'datetimeoffset'):
            return 1 <= year <= 9999
        return True

    def _normalize_for_sql(self, value, field_meta, erp_field, erp_id):
        if value is None:
            return None
        data_type = (field_meta or {}).get('data_type', '')
        max_length = (field_meta or {}).get('max_length')

        if isinstance(value, str) and data_type in ('char','nchar','varchar','nvarchar','text','ntext'):
            text_value = str(value).strip()
            if len(text_value) > 10 and ('T' in text_value or '+' in text_value):
                try:
                    parsed_dt = datetime.fromisoformat(text_value.replace('Z', '+00:00'))
                    if max_length and isinstance(max_length, int) and max_length <= 10:
                        text_value = parsed_dt.strftime('%Y-%m-%d')
                    else:
                        text_value = parsed_dt.strftime('%Y-%m-%d %H:%M:%S')
                except Exception:
                    pass
            if max_length and isinstance(max_length, int) and max_length > 0 and len(text_value) > max_length:
                text_value = text_value[:max_length]
            return text_value

        if data_type in ('char','nchar','varchar','nvarchar','text','ntext'):
            text_value = str(value).strip()
            if max_length and isinstance(max_length, int) and max_length > 0 and len(text_value) > max_length:
                text_value = text_value[:max_length]
            return text_value

        if data_type == 'bit':
            if isinstance(value, bool):
                return 1 if value else 0
            text_value = str(value).strip().lower()
            return 1 if text_value in ('1','true','t','yes','y','si','s') else 0 if text_value in ('0','false','f','no','n') else None

        if data_type in ('tinyint','smallint','int','bigint'):
            text_value = str(value).strip()
            if text_value == '': return None
            try: return int(float(text_value))
            except: return None

        if data_type in ('decimal','numeric','money','smallmoney','float','real'):
            text_value = str(value).strip()
            if text_value == '': return None
            try: return float(text_value)
            except: return None

        if data_type in ('date','datetime','datetime2','smalldatetime','datetimeoffset','timestamp'):
            parsed = None
            if isinstance(value, datetime):
                parsed = value
            else:
                text_value = str(value).strip()
                if text_value == '' or text_value.lower() in ('none', 'null'):
                    return None
                for fmt in ('%Y-%m-%dT%H:%M:%S.%f%z', '%Y-%m-%dT%H:%M:%S%z', '%Y-%m-%dT%H:%M:%S.%f', '%Y-%m-%dT%H:%M:%S', '%Y-%m-%d %H:%M:%S', '%Y-%m-%d'):
                    try:
                        parsed = datetime.strptime(text_value.replace('Z', '+0000').replace('+00:00', '+0000'), fmt)
                        break
                    except Exception:
                        continue
                if parsed is None:
                    try: parsed = datetime.fromisoformat(text_value.replace('Z', '+00:00'))
                    except Exception: return None

            if parsed.tzinfo is not None:
                parsed = parsed.replace(tzinfo=None)

            if not self._is_valid_sql_datetime(parsed, data_type):
                return None

            if data_type == 'date':
                return parsed.date()
            return parsed

        # Catch-all: if value looks like ISO date, return datetime OBJECT (not string)
        if isinstance(value, str) and len(value) > 10 and 'T' in value:
            try:
                dt = datetime.fromisoformat(value.replace('Z', '+00:00'))
                if dt.tzinfo is not None: dt = dt.replace(tzinfo=None)
                return dt
            except: pass

        return value

    def get_last_sync_time(self):
        try:
            with open(self.last_sync_file, 'r') as f: return f.read().strip()
        except FileNotFoundError:
            return '2000-01-01T00:00:00'

    def save_last_sync_time(self):
        with open(self.last_sync_file, 'w') as f: f.write(datetime.now().isoformat())

    def _post_crm(self, session, payload, timeout=120):
        resp = session.post(self.crm_url, json=payload, timeout=(30, timeout))
        resp.raise_for_status()
        data = resp.json()
        resp.close()
        return data

    def _get_push_columns(self, session):
        fields = {'an_conto','an_ultagg','an_tipo','codditt','an_cap','an_citta','an_prov','an_cognomerapp','an_nomerapp'}
        try:
            result = self._post_crm(session, {'action': 'get_mapping', 'agent_key': self.agent_key}, timeout=30)
            mappings = result.get('mappings', []) if isinstance(result, dict) else []
            for m in mappings:
                erp_field = str(m.get('erp_field', '')).strip()
                if erp_field: fields.add(erp_field)
        except Exception as e:
            logger.warning(f"Impossibile leggere mappature, uso colonne base: {e}")
        return sorted([f for f in fields if f and all(ch.isalnum() or ch == '_' for ch in f)])

    def push_to_crm(self):
        logger.info("=== PUSH: Business Cube -> CRM ===")
        last_sync = self.get_last_sync_time()
        session = self._make_session()
        try: push_columns = self._get_push_columns(session)
        except Exception as e:
            logger.error(f"Errore lettura mappatura: {e}"); session.close(); raise

        conn = self.get_sql_connection()
        try:
            cursor = conn.cursor()
            try: last_sync_dt = datetime.fromisoformat(last_sync) if last_sync != '2000-01-01T00:00:00' else None
            except: last_sync_dt = None
            select_clause = ', '.join([f'[{c}]' for c in push_columns])
            if last_sync_dt:
                cursor.execute(f"SELECT {select_clause} FROM anagra WHERE RTRIM(an_tipo)='C' AND RTRIM(codditt)=? AND TRY_CONVERT(DATETIME,an_ultagg)>?", (self.codditt, last_sync_dt))
            else:
                cursor.execute(f"SELECT {select_clause} FROM anagra WHERE RTRIM(an_tipo)='C' AND RTRIM(codditt)=?", (self.codditt,))
            columns = [desc[0].strip() for desc in cursor.description]
            records = []
            for row in cursor.fetchall():
                record = {}
                for i, col in enumerate(columns):
                    val = row[i]
                    if isinstance(val, datetime): val = val.isoformat()
                    elif isinstance(val, Decimal): val = float(val)
                    elif isinstance(val, bytes):
                        try: val = val.decode('utf-8', errors='ignore').strip()
                        except: val = None
                    elif isinstance(val, str): val = val.strip()
                    record[col] = val
                records.append(record)
        finally: conn.close()

        logger.info(f"Trovate {len(records)} anagrafiche modificate dal {last_sync}")
        if not records: session.close(); return True

        batch_size = 25
        unrecoverable = 0
        total_batches = (len(records) + batch_size - 1) // batch_size
        for i in range(0, len(records), batch_size):
            batch = records[i:i+batch_size]
            bn = i // batch_size + 1
            with stats_lock:
                stats['progress'] = int(bn / total_batches * 100)
                stats['progress_text'] = f'Push batch {bn}/{total_batches}'
            try:
                result = self._post_crm(session, {'action': 'push', 'agent_key': self.agent_key, 'records': batch})
                logger.info(f"Batch {bn}/{total_batches}: synced={result.get('synced',0)}, failed={result.get('failed',0)}")
                with stats_lock: stats['total_synced'] += result.get('synced', 0)
                if result.get('errors'):
                    for err in result['errors']: logger.warning(f"  Errore {err.get('erp_id')}: {err.get('error')}")
            except Exception as e:
                logger.warning(f"Batch {bn} fallito, fallback 1x1: {e}")
                try: session.close()
                except: pass
                time.sleep(3); session = self._make_session()
                for rec in batch:
                    erp_id = rec.get('an_conto', 'N/D')
                    try:
                        self._post_crm(session, {'action': 'push', 'agent_key': self.agent_key, 'records': [rec]})
                        with stats_lock: stats['total_synced'] += 1
                    except Exception as re:
                        unrecoverable += 1
                        with stats_lock: stats['total_errors'] += 1
                        logger.error(f"  Record {erp_id} fallito: {re}")
            time.sleep(0.5)
        session.close()
        if unrecoverable > 0:
            raise RuntimeError(f"Sync incompleto: {unrecoverable} record non inviati.")
        # Auto-dedup CRM after push to merge any duplicates
        try:
            self.deduplicate_crm()
        except Exception as de:
            logger.warning(f"Auto-dedup dopo push fallita: {de}")
        return True

    def _get_next_an_conto(self, cursor):
        cursor.execute("SELECT MAX(CAST(RTRIM(an_conto) AS INT)) FROM anagra WHERE RTRIM(codditt)=? AND RTRIM(an_tipo)='C' AND an_conto LIKE '901%' AND ISNUMERIC(RTRIM(an_conto))=1", (self.codditt,))
        row = cursor.fetchone()
        return int(row[0] if row and row[0] else 9010000) + 1

    def pull_from_crm(self):
        logger.info("=== PULL: CRM -> Business Cube ===")
        last_sync = self.get_last_sync_time()
        session = self._make_session()
        conn = self.get_sql_connection()
        cursor = conn.cursor()
        anagra_schema = self._load_anagra_schema(conn)
        total_updated = total_inserted = total_failed = iteration = 0
        max_iterations = 50
        try:
            while iteration < max_iterations:
                iteration += 1
                logger.info(f"--- Pull iterazione {iteration} ---")
                try:
                    result = self._post_crm(session, {'action': 'pull', 'agent_key': self.agent_key, 'since': last_sync if iteration == 1 else None}, timeout=120)
                except Exception as e:
                    logger.error(f"Errore pull: {e}"); break
                records = result.get('records', []) if isinstance(result, dict) else []
                new_records = result.get('new_records', []) if isinstance(result, dict) else []
                logger.info(f"Ricevute {len(records)} da aggiornare, {len(new_records)} nuove")
                if not records and not new_records: break
                updated_count = inserted_count = failed_count = 0
                confirmed_inserts = []
                if iteration == 1:
                    for rec in records:
                        erp_id = rec.get('erp_external_id')
                        fields = rec.get('fields', {})
                        if not erp_id or not fields: continue
                        set_parts, values = [], []
                        for erp_field, value in fields.items():
                            sf = str(erp_field).strip()
                            if sf in ('an_conto','an_tipo','codditt') or not self._safe_erp_column(sf): continue
                            fm = anagra_schema.get(sf.lower())
                            if not fm: continue
                            try: nv = self._normalize_for_sql(value, fm, sf, erp_id)
                            except: nv = None
                            set_parts.append(f"[{sf}] = ?"); values.append(nv)
                        if set_parts:
                            set_parts.append("an_ultagg = ?"); values.append(datetime.now())
                            values.extend([erp_id, self.codditt])
                            try:
                                cursor.execute(f"UPDATE anagra SET {', '.join(set_parts)} WHERE an_conto=? AND codditt=?", values)
                                updated_count += 1
                            except Exception as e:
                                failed_count += 1; logger.error(f"  Errore update {erp_id}: {e}")
                for new_rec in new_records:
                    crm_id = new_rec.get('crm_id')
                    fields = new_rec.get('fields', {})
                    company_name = new_rec.get('company_name', '')
                    if not crm_id: continue
                    try:
                        # === DEDUP CHECK: verifica se esiste già in BC per P.IVA, CF o Ragione Sociale ===
                        existing_code = None
                        piva = fields.get('an_pariva', '').strip() if fields.get('an_pariva') else ''
                        codfis = fields.get('an_codfis', '').strip() if fields.get('an_codfis') else ''
                        descr1 = company_name.strip().upper() if company_name else ''
                        
                        if piva and len(piva) >= 5:
                            cursor.execute(f"SELECT an_conto FROM anagra WHERE codditt=? AND LTRIM(RTRIM(an_pariva))=? AND an_tipo='C'", [self.codditt, piva])
                            row = cursor.fetchone()
                            if row: existing_code = row[0]
                        
                        if not existing_code and codfis and len(codfis) >= 5:
                            cursor.execute(f"SELECT an_conto FROM anagra WHERE codditt=? AND LTRIM(RTRIM(an_codfis))=? AND an_tipo='C'", [self.codditt, codfis])
                            row = cursor.fetchone()
                            if row: existing_code = row[0]
                        
                        if not existing_code and descr1 and len(descr1) >= 4:
                            cursor.execute(f"SELECT an_conto FROM anagra WHERE codditt=? AND UPPER(LTRIM(RTRIM(an_descr1)))=? AND an_tipo='C'", [self.codditt, descr1])
                            row = cursor.fetchone()
                            if row: existing_code = row[0]
                        
                        if existing_code:
                            # Record già presente in BC: collega senza re-inserire
                            confirmed_inserts.append({'crm_id': crm_id, 'erp_external_id': str(existing_code)})
                            logger.info(f"  DEDUP: {company_name} già presente in BC come {existing_code}, collegato")
                            inserted_count += 1
                            continue
                        # === FINE DEDUP CHECK ===
                        
                        new_code = self._get_next_an_conto(cursor)
                        ic, iv = ['an_conto','an_tipo','codditt','an_ultagg'], [new_code, 'C', self.codditt, datetime.now()]
                        if not any(str(k).strip().lower() == 'an_descr1' for k in fields.keys()) and company_name:
                            fm = anagra_schema.get('an_descr1')
                            if fm: ic.append('an_descr1'); iv.append(self._normalize_for_sql(company_name, fm, 'an_descr1', new_code))
                        for ef, v in fields.items():
                            sf = str(ef).strip()
                            if sf in ('an_conto','an_tipo','codditt') or not self._safe_erp_column(sf): continue
                            fm = anagra_schema.get(sf.lower())
                            if not fm: continue
                            try: nv = self._normalize_for_sql(v, fm, sf, new_code)
                            except: nv = None
                            ic.append(sf); iv.append(nv)
                        # Gestione robusta campi datetime mancanti:
                        # - nullable -> NULL esplicito (evita DEFAULT invalidi)
                        # - NOT NULL -> usa DEFAULT reale dalla tabella, o datetime.now() come fallback
                        ic_lower = set(c.lower() for c in ic)
                        for col_name, col_meta in anagra_schema.items():
                            dt = col_meta.get('data_type')
                            if dt in ('datetime','smalldatetime','datetime2','datetimeoffset','date','timestamp') and col_name not in ic_lower:
                                if col_meta.get('is_nullable', True):
                                    ic.append(col_name); iv.append(None)
                                else:
                                    # Prova a parsare il DEFAULT dalla tabella (es. '1900/1/1', '2099/12/31')
                                    fallback_dt = datetime.now()
                                    raw_def = col_meta.get('column_default', '') or ''
                                    # Rimuovi parentesi e apici dal default SQL: ('1900/1/1') -> 1900/1/1
                                    cleaned = raw_def.replace('(', '').replace(')', '').replace("'", '').strip()
                                    if cleaned:
                                        for dfmt in ('%Y/%m/%d', '%Y-%m-%d', '%Y/%m/%d %H:%M:%S', '%Y-%m-%d %H:%M:%S'):
                                            try:
                                                fallback_dt = datetime.strptime(cleaned, dfmt)
                                                break
                                            except Exception:
                                                continue
                                    if dt == 'date':
                                        ic.append(col_name); iv.append(fallback_dt.date())
                                    else:
                                        ic.append(col_name); iv.append(fallback_dt)
                        cursor.execute(f"INSERT INTO anagra ({', '.join([f'[{c}]' for c in ic])}) VALUES ({', '.join(['?']*len(ic))})", iv)
                        inserted_count += 1
                        confirmed_inserts.append({'crm_id': crm_id, 'erp_external_id': str(new_code)})
                        logger.info(f"  Inserito {company_name} -> {new_code}")
                    except Exception as e:
                        failed_count += 1
                        # Log dettagliato per debug: mostra colonne e tipi dei valori
                        debug_types = ', '.join([f"{c}={type(v).__name__}" for c, v in zip(ic, iv)])
                        logger.error(f"  Errore inserimento {company_name}: {e}")
                        logger.error(f"  DEBUG colonne: {debug_types}")
                conn.commit()
                total_updated += updated_count; total_inserted += inserted_count; total_failed += failed_count
                with stats_lock:
                    stats['total_synced'] += updated_count + inserted_count
                    stats['total_errors'] += failed_count
                if confirmed_inserts:
                    try: self._post_crm(session, {'action': 'confirm_insert', 'agent_key': self.agent_key, 'inserts': confirmed_inserts}, timeout=60)
                    except Exception as e: logger.error(f"  Errore conferma: {e}")
                if len(new_records) == 0: break
                time.sleep(2)
            logger.info(f"PULL completato: aggiornati={total_updated}, inseriti={total_inserted}, falliti={total_failed}")
        finally: conn.close(); session.close()

    def get_last_doc_sync_time(self):
        try:
            with open('last_doc_sync.txt', 'r') as f: return f.read().strip()
        except FileNotFoundError: return '2000-01-01T00:00:00'

    def save_last_doc_sync_time(self):
        with open('last_doc_sync.txt', 'w') as f: f.write(datetime.now().isoformat())

    def push_documents_to_crm(self):
        logger.info("=== PUSH DOCUMENTI: BC -> CRM ===")
        last_sync = self.get_last_doc_sync_time()
        session = self._make_session()
        conn = self.get_sql_connection()
        try:
            cursor = conn.cursor()
            try: last_sync_dt = datetime.fromisoformat(last_sync) if last_sync != '2000-01-01T00:00:00' else None
            except: last_sync_dt = None
            tm_cols = ['tm_tipork','tm_anno','tm_serie','tm_numdoc','tm_datdoc','tm_conto',
                'tm_causale','tm_totdoc','tm_flfatt','tm_scont1','tm_scont2','tm_scopag',
                'tm_codpaga','tm_datapag','tm_pagato','tm_codagen','tm_riferim','tm_numfat',
                'tm_alffat','tm_porto','tm_vettor','tm_totcoll','tm_peso','tm_aspetto',
                'tm_dtiniz','tm_coddest','tm_note','tm_ultagg','tm_totmerce','tm_totlordo',
                'tm_imposta_1','tm_imposta_2','tm_imposta_3','tm_imposta_4',
                'tm_imposta_5','tm_imposta_6','tm_imposta_7','tm_imposta_8']
            select_tm = ', '.join([f'[{c}]' for c in tm_cols])
            if last_sync_dt:
                cursor.execute(f"SELECT {select_tm} FROM testmag WHERE RTRIM(codditt)=? AND tm_tipork IN ('A','B','D','L','M','N','Z') AND TRY_CONVERT(DATETIME,tm_ultagg)>? ORDER BY tm_anno,tm_numdoc", (self.codditt, last_sync_dt))
            else:
                cursor.execute(f"SELECT {select_tm} FROM testmag WHERE RTRIM(codditt)=? AND tm_tipork IN ('A','B','D','L','M','N','Z') ORDER BY tm_anno,tm_numdoc", (self.codditt,))
            columns = [desc[0].strip() for desc in cursor.description]
            headers = []
            for row in cursor.fetchall():
                rec = {}
                for i, col in enumerate(columns):
                    val = row[i]
                    if isinstance(val, datetime): val = val.isoformat()
                    elif isinstance(val, Decimal): val = float(val)
                    elif isinstance(val, str): val = val.strip()
                    rec[col] = val
                headers.append(rec)
            logger.info(f"Trovati {len(headers)} documenti")
            if not headers: session.close(); return True
            mm_cols = ['mm_riga','mm_codart','mm_descr','mm_unmis','mm_quant','mm_colli',
                'mm_prezzo','mm_preziva','mm_scont1','mm_scont2','mm_scont3','mm_scont4',
                'mm_scont5','mm_scont6','mm_codiva','mm_valore','mm_magaz','mm_lotto',
                'mm_matric','mm_ubicaz','mm_provv','mm_provv2','mm_ortipo','mm_oranno',
                'mm_orserie','mm_ornum','mm_orriga','mm_note','mm_ultagg']
            select_mm = ', '.join([f'[{c}]' for c in mm_cols])
            for h in headers:
                try:
                    cursor.execute(f"SELECT {select_mm} FROM movmag WHERE RTRIM(codditt)=? AND RTRIM(mm_tipork)=? AND mm_anno=? AND RTRIM(mm_serie)=? AND mm_numdoc=? ORDER BY mm_riga",
                        (self.codditt, h['tm_tipork'], h['tm_anno'], str(h.get('tm_serie','')).strip(), h['tm_numdoc']))
                    lc = [desc[0].strip() for desc in cursor.description]
                    lines = []
                    for lr in cursor.fetchall():
                        lrec = {}
                        for i, col in enumerate(lc):
                            val = lr[i]
                            if isinstance(val, datetime): val = val.isoformat()
                            elif isinstance(val, Decimal): val = float(val)
                            elif isinstance(val, str): val = val.strip()
                            lrec[col] = val
                        lines.append(lrec)
                    h['_lines'] = lines
                except Exception as le:
                    h['_lines'] = []
            batch_size = 5
            tb = (len(headers) + batch_size - 1) // batch_size
            for i in range(0, len(headers), batch_size):
                batch = headers[i:i+batch_size]
                bn = i // batch_size + 1
                try:
                    result = self._post_crm(session, {'action': 'push_documents', 'agent_key': self.agent_key, 'documents': batch}, timeout=180)
                    logger.info(f"Batch doc {bn}/{tb}: synced={result.get('synced',0)}")
                    with stats_lock: stats['total_synced'] += result.get('synced', 0)
                except Exception as e: logger.error(f"Batch doc {bn} fallito: {e}")
                time.sleep(1.5)
        finally: conn.close(); session.close()
        return True

    def push_crm_documents_to_bc(self):
        logger.info("=== PUSH CRM DOCUMENTS: CRM -> BC ===")
        session = self._make_session()
        try:
            result = self._post_crm(session, {'action': 'get_pending_documents', 'agent_key': self.agent_key}, timeout=60)
            documents = result.get('documents', [])
            if not documents: logger.info("Nessun documento CRM pendente"); return True
            logger.info(f"Trovati {len(documents)} documenti CRM")
        except Exception as e: logger.error(f"Errore lettura documenti: {e}"); return False

        conn = self.get_sql_connection()
        confirmed = []
        try:
            cursor = conn.cursor()
            for doc in documents:
                crm_id = doc.get('crm_id'); source = doc.get('source')
                tipork = doc.get('tipork', 'A'); causale = doc.get('causale', 21)
                erp_conto = doc.get('erp_conto')
                if not erp_conto:
                    confirmed.append({'crm_id': crm_id, 'source': source, 'error': 'No erp_external_id'}); continue
                try:
                    anno = int(doc.get('document_date','')[:4]) if doc.get('document_date') else datetime.now().year
                    cursor.execute("SELECT ISNULL(MAX(tm_numdoc),0)+1 FROM testmag WHERE RTRIM(codditt)=? AND RTRIM(tm_tipork)=? AND tm_anno=?", (self.codditt, tipork, anno))
                    numdoc = cursor.fetchone()[0]
                    doc_date = datetime.fromisoformat(doc['document_date'][:10]) if doc.get('document_date') else datetime.now()
                    tc = ['codditt','tm_tipork','tm_anno','tm_serie','tm_numdoc','tm_datdoc','tm_conto','tm_causale','tm_totdoc','tm_totmerce','tm_scont1','tm_scont2','tm_codpaga','tm_note','tm_ultagg']
                    tv = [self.codditt, tipork, anno, ' ', numdoc, doc_date, int(erp_conto), int(causale), float(doc.get('total_amount',0)), float(doc.get('subtotal',0)), float(doc.get('discount1',0)), float(doc.get('discount2',0)), 0, str(doc.get('notes','') or '')[:200], datetime.now()]
                    cursor.execute(f"INSERT INTO testmag ({', '.join([f'[{c}]' for c in tc])}) VALUES ({', '.join(['?']*len(tc))})", tv)
                    for line in doc.get('lines', []):
                        mc = ['codditt','mm_tipork','mm_anno','mm_serie','mm_numdoc','mm_riga','mm_codart','mm_descr','mm_unmis','mm_quant','mm_prezzo','mm_scont1','mm_scont2','mm_scont3','mm_scont4','mm_codiva','mm_valore','mm_ultagg']
                        mv = [self.codditt, tipork, anno, ' ', numdoc, int(line.get('riga',10)), str(line.get('codart',''))[:30], str(line.get('descr',''))[:60], str(line.get('unmis','PZ'))[:5], float(line.get('quant',0)), float(line.get('prezzo',0)), float(line.get('scont1',0)), float(line.get('scont2',0)), float(line.get('scont3',0)), float(line.get('scont4',0)), int(line.get('codiva',22)), float(line.get('valore',0)), datetime.now()]
                        cursor.execute(f"INSERT INTO movmag ({', '.join([f'[{c}]' for c in mc])}) VALUES ({', '.join(['?']*len(mc))})", mv)
                    conn.commit()
                    confirmed.append({'crm_id': crm_id, 'source': source, 'erp_tipork': tipork, 'erp_anno': anno, 'erp_serie': ' ', 'erp_numdoc': numdoc})
                    logger.info(f"  Inserito {tipork}{anno}/{numdoc}")
                except Exception as e:
                    conn.rollback()
                    confirmed.append({'crm_id': crm_id, 'source': source, 'error': str(e)[:200]})
                    logger.error(f"  Errore doc {crm_id}: {e}")
            if confirmed:
                try: self._post_crm(session, {'action': 'confirm_document_sync', 'agent_key': self.agent_key, 'synced_documents': confirmed}, timeout=30)
                except Exception as e: logger.error(f"  Errore conferma: {e}")
        finally: conn.close(); session.close()
        return True

    def deduplicate_clients(self):
        logger.info("=== DEDUPLICAZIONE CLIENTI (CRM + BC) ===")
        # 1. Dedup CRM (via edge function)
        session = self._make_session()
        try:
            result = self._post_crm(session, {'action': 'deduplicate', 'agent_key': self.agent_key}, timeout=300)
            merged = result.get('groups_merged', 0)
            deleted = result.get('clients_deleted', 0)
            logger.info(f"CRM: {merged} gruppi unificati, {deleted} duplicati rimossi")
            with stats_lock:
                stats['total_synced'] += merged
                stats['last_sync'] = datetime.now().strftime('%H:%M:%S %d/%m')
            if result.get('details'):
                for d in result['details']:
                    logger.info(f"  Unificato: {d.get('name')} (rimossi {len(d.get('removed',[]))} duplicati)")
        except Exception as e:
            logger.error(f"Errore dedup CRM: {e}")
        finally: session.close()
        # 2. Dedup BC
        self.deduplicate_bc()

    def deduplicate_crm(self):
        logger.info("=== DEDUPLICAZIONE CRM (SERVER-SIDE) ===")
        session = self._make_session()
        try:
            result = self._post_crm(session, {'action': 'deduplicate_crm', 'agent_key': self.agent_key}, timeout=120)
            merged = result.get('merged', 0)
            errors = result.get('errors', [])
            details = result.get('details', [])
            logger.info(f"Dedup CRM completata: {merged} duplicati fusi")
            for d in details[:20]:
                logger.info(f"  Fuso: {d.get('company_name')} - master ERP: {d.get('master_erp')}, rimosso ERP: {d.get('deleted_erp')}")
            if errors:
                for e in errors[:10]:
                    logger.warning(f"  Errore dedup: {e}")
        except Exception as e:
            logger.error(f"Errore dedup CRM: {e}")
        finally: session.close()

        logger.info("=== PULIZIA DUPLICATI BUSINESS CUBE ===")
        try:
            conn = self._get_db_connection()
            cursor = conn.cursor()
            # Trova duplicati per P.IVA (non vuota)
            cursor.execute(f"""
                SELECT LTRIM(RTRIM(an_pariva)) as piva, COUNT(*) as cnt,
                       MIN(an_conto) as keep_code,
                       STRING_AGG(CAST(an_conto AS VARCHAR), ',') as all_codes
                FROM anagra 
                WHERE codditt=? AND an_tipo='C' 
                  AND an_pariva IS NOT NULL AND LTRIM(RTRIM(an_pariva)) != ''
                  AND LEN(LTRIM(RTRIM(an_pariva))) >= 5
                GROUP BY LTRIM(RTRIM(an_pariva))
                HAVING COUNT(*) > 1
            """, [self.codditt])
            piva_dupes = cursor.fetchall()
            
            # Trova duplicati per Ragione Sociale (non vuota, solo dove P.IVA è vuota)
            cursor.execute(f"""
                SELECT UPPER(LTRIM(RTRIM(an_descr1))) as descr, COUNT(*) as cnt,
                       MIN(an_conto) as keep_code,
                       STRING_AGG(CAST(an_conto AS VARCHAR), ',') as all_codes
                FROM anagra 
                WHERE codditt=? AND an_tipo='C'
                  AND (an_pariva IS NULL OR LTRIM(RTRIM(an_pariva)) = '')
                  AND an_descr1 IS NOT NULL AND LTRIM(RTRIM(an_descr1)) != ''
                GROUP BY UPPER(LTRIM(RTRIM(an_descr1)))
                HAVING COUNT(*) > 1
            """, [self.codditt])
            name_dupes = cursor.fetchall()
            
            total_removed = 0
            total_groups = 0
            
            all_dupes = []
            for row in piva_dupes:
                all_dupes.append(('P.IVA: ' + str(row[0]), int(row[2]), [int(x) for x in str(row[3]).split(',')]))
            for row in name_dupes:
                all_dupes.append(('Nome: ' + str(row[0]), int(row[2]), [int(x) for x in str(row[3]).split(',')]))
            
            logger.info(f"Trovati {len(all_dupes)} gruppi di duplicati in BC")
            
            session = self._make_session()
            for label, keep_code, all_codes in all_dupes:
                remove_codes = [c for c in all_codes if c != keep_code]
                if not remove_codes: continue
                
                logger.info(f"  {label}: mantengo {keep_code}, rimuovo {remove_codes}")
                
                # Verifica che i codici da rimuovere non siano collegati a documenti (testmag)
                safe_to_remove = []
                for rc in remove_codes:
                    cursor.execute(f"SELECT COUNT(*) FROM testmag WHERE codditt=? AND tm_conto=?", [self.codditt, rc])
                    doc_count = cursor.fetchone()[0]
                    if doc_count > 0:
                        logger.warning(f"    Codice {rc} ha {doc_count} documenti, NON rimosso (richiede merge manuale)")
                    else:
                        safe_to_remove.append(rc)
                
                for rc in safe_to_remove:
                    try:
                        # Rimuovi sedi diverse collegate
                        cursor.execute(f"DELETE FROM destdiv WHERE codditt=? AND dd_conto=?", [self.codditt, rc])
                        # Rimuovi l'anagrafica duplicata
                        cursor.execute(f"DELETE FROM anagra WHERE codditt=? AND an_conto=? AND an_tipo='C'", [self.codditt, rc])
                        total_removed += 1
                        logger.info(f"    Rimosso {rc} da BC")
                    except Exception as e:
                        logger.error(f"    Errore rimozione {rc}: {e}")
                
                # Aggiorna il CRM: collega tutti i record che puntavano ai codici rimossi al codice mantenuto
                for rc in safe_to_remove:
                    try:
                        self._post_crm(session, {
                            'action': 'relink_erp_id',
                            'agent_key': self.agent_key,
                            'old_erp_id': str(rc),
                            'new_erp_id': str(keep_code)
                        }, timeout=30)
                    except Exception as e:
                        logger.error(f"    Errore relink CRM {rc}->{keep_code}: {e}")
                
                total_groups += 1
            
            conn.commit()
            session.close()
            logger.info(f"PULIZIA BC completata: {total_groups} gruppi processati, {total_removed} duplicati rimossi")
            with stats_lock:
                stats['total_synced'] += total_removed
                stats['last_sync'] = datetime.now().strftime('%H:%M:%S %d/%m')
        except Exception as e:
            logger.error(f"Errore pulizia duplicati BC: {e}")
            with stats_lock: stats['total_errors'] += 1

    # ======= SYNC SEDI DIVERSE (destdiv) =======
    def push_locations_to_crm(self):
        logger.info("=== PUSH SEDI: Business Cube destdiv -> CRM ===")
        session = self._make_session()
        conn = self.get_sql_connection()
        try:
            cursor = conn.cursor()
            dd_cols = ['codditt','dd_conto','dd_coddest','dd_nomdest','dd_inddest','dd_capdest',
                'dd_locdest','dd_prodest','dd_telef','dd_email','dd_note','dd_latitud','dd_longitud',
                'dd_cell','dd_obsoleto']
            # Check which columns exist
            cursor.execute("SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='destdiv'")
            existing_cols = set(str(r[0]).strip().lower() for r in cursor.fetchall())
            dd_cols = [c for c in dd_cols if c.lower() in existing_cols]
            select_dd = ', '.join([f'[{c}]' for c in dd_cols])
            cursor.execute(f"SELECT {select_dd} FROM destdiv WHERE RTRIM(codditt)=?", (self.codditt,))
            columns = [desc[0].strip() for desc in cursor.description]
            records = []
            for row in cursor.fetchall():
                rec = {}
                for i, col in enumerate(columns):
                    val = row[i]
                    if isinstance(val, datetime): val = val.isoformat()
                    elif isinstance(val, Decimal): val = float(val)
                    elif isinstance(val, str): val = val.strip()
                    rec[col] = val
                # Skip obsolete
                if str(rec.get('dd_obsoleto', 'N')).strip().upper() == 'S':
                    continue
                records.append(rec)
        finally: conn.close()
        logger.info(f"Trovate {len(records)} sedi diverse")
        if not records: session.close(); return True
        batch_size = 50
        total_batches = (len(records) + batch_size - 1) // batch_size
        for i in range(0, len(records), batch_size):
            batch = records[i:i+batch_size]
            bn = i // batch_size + 1
            with stats_lock:
                stats['progress'] = int(bn / total_batches * 100)
                stats['progress_text'] = f'Push sedi {bn}/{total_batches}'
            try:
                result = self._post_crm(session, {'action': 'push_locations', 'agent_key': self.agent_key, 'records': batch}, timeout=120)
                logger.info(f"Batch sedi {bn}/{total_batches}: synced={result.get('synced',0)}, failed={result.get('failed',0)}, skipped={result.get('skipped',0)}")
                with stats_lock: stats['total_synced'] += result.get('synced', 0)
                if result.get('errors'):
                    for err in result['errors']: logger.warning(f"  Errore sede {err.get('dd_conto')}/{err.get('dd_coddest')}: {err.get('error')}")
            except Exception as e:
                logger.error(f"Batch sedi {bn} fallito: {e}")
                with stats_lock: stats['total_errors'] += 1
            time.sleep(0.5)
        session.close()
        return True

    def pull_locations_from_crm(self):
        logger.info("=== PULL SEDI: CRM -> Business Cube destdiv ===")
        session = self._make_session()
        conn = self.get_sql_connection()
        try:
            # Get schema for destdiv
            cursor = conn.cursor()
            cursor.execute("SELECT COLUMN_NAME, DATA_TYPE, CHARACTER_MAXIMUM_LENGTH, IS_NULLABLE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='destdiv'")
            destdiv_schema = {}
            for row in cursor.fetchall():
                name = str(row[0]).strip().lower()
                destdiv_schema[name] = {'data_type': str(row[1]).strip().lower(), 'max_length': row[2], 'is_nullable': str(row[3]).strip().upper() == 'YES'}

            result = self._post_crm(session, {'action': 'pull_locations', 'agent_key': self.agent_key}, timeout=120)
            records = result.get('records', [])
            new_records = result.get('new_records', [])
            logger.info(f"Ricevute {len(records)} sedi da aggiornare, {len(new_records)} nuove")
            updated_count = inserted_count = failed_count = 0
            confirmed_inserts = []

            # Update existing
            for rec in records:
                erp_conto = rec.get('erp_conto')
                erp_dest = rec.get('erp_destination_code')
                fields = rec.get('fields', {})
                if not erp_conto or not erp_dest or not fields: continue
                set_parts, values = [], []
                for dd_field, value in fields.items():
                    sf = str(dd_field).strip()
                    if sf in ('dd_conto','dd_coddest','codditt') or not self._safe_erp_column(sf): continue
                    fm = destdiv_schema.get(sf.lower())
                    if not fm: continue
                    nv = self._normalize_for_sql(value, fm, sf, f"{erp_conto}/{erp_dest}")
                    set_parts.append(f"[{sf}] = ?"); values.append(nv)
                if set_parts:
                    values.extend([erp_conto, erp_dest, self.codditt])
                    try:
                        cursor.execute(f"UPDATE destdiv SET {', '.join(set_parts)} WHERE dd_conto=? AND dd_coddest=? AND RTRIM(codditt)=?", values)
                        updated_count += 1
                    except Exception as e:
                        failed_count += 1; logger.error(f"  Errore update sede {erp_conto}/{erp_dest}: {e}")

            # Insert new
            for new_rec in new_records:
                crm_id = new_rec.get('crm_id')
                erp_conto = new_rec.get('erp_conto')
                fields = new_rec.get('fields', {})
                if not crm_id or not erp_conto: continue
                try:
                    # Get next dd_coddest for this client
                    cursor.execute("SELECT ISNULL(MAX(dd_coddest),4)+1 FROM destdiv WHERE dd_conto=? AND RTRIM(codditt)=?", (erp_conto, self.codditt))
                    new_dest = cursor.fetchone()[0]
                    ic = ['codditt','dd_conto','dd_coddest']
                    iv = [self.codditt, int(erp_conto), int(new_dest)]
                    for dd_field, value in fields.items():
                        sf = str(dd_field).strip()
                        if sf in ('dd_conto','dd_coddest','codditt') or not self._safe_erp_column(sf): continue
                        fm = destdiv_schema.get(sf.lower())
                        if not fm: continue
                        nv = self._normalize_for_sql(value, fm, sf, f"{erp_conto}/NEW")
                        ic.append(sf); iv.append(nv)
                    cursor.execute(f"INSERT INTO destdiv ({', '.join([f'[{c}]' for c in ic])}) VALUES ({', '.join(['?']*len(ic))})", iv)
                    inserted_count += 1
                    confirmed_inserts.append({'crm_id': crm_id, 'erp_destination_code': str(new_dest), 'erp_conto': str(erp_conto)})
                    logger.info(f"  Sede inserita: {erp_conto}/{new_dest}")
                except Exception as e:
                    failed_count += 1; logger.error(f"  Errore inserimento sede per conto {erp_conto}: {e}")

            conn.commit()
            with stats_lock:
                stats['total_synced'] += updated_count + inserted_count
                stats['total_errors'] += failed_count
            if confirmed_inserts:
                try: self._post_crm(session, {'action': 'confirm_location_insert', 'agent_key': self.agent_key, 'inserts': confirmed_inserts}, timeout=60)
                except Exception as e: logger.error(f"  Errore conferma sedi: {e}")
            logger.info(f"PULL SEDI completato: aggiornate={updated_count}, inserite={inserted_count}, fallite={failed_count}")
        except Exception as e:
            logger.error(f"Errore pull sedi: {e}")
        finally: conn.close(); session.close()

    def heartbeat(self):
        session = self._make_session()
        try: self._post_crm(session, {'action': 'heartbeat', 'agent_key': self.agent_key, 'version': '2.0.0'}, timeout=10)
        except Exception as e: logger.warning(f"Heartbeat fallito: {e}")
        finally: session.close()

    def run_once(self):
        try:
            push_ok = self.push_to_crm()
            self.pull_from_crm()
            self.push_locations_to_crm()
            self.pull_locations_from_crm()
            doc_ok = self.push_documents_to_crm()
            self.push_crm_documents_to_bc()
            if push_ok: self.save_last_sync_time()
            if doc_ok: self.save_last_doc_sync_time()
            self.heartbeat()
            with stats_lock:
                stats['last_sync'] = datetime.now().strftime('%H:%M:%S %d/%m')
                record_daily_stat(stats['total_synced'], stats['total_errors'])
            logger.info("Sync completato con successo")
            return {'status': 'ok'}
        except Exception as e:
            logger.error(f"Errore sync: {e}"); self.heartbeat()
            check_error_threshold()
            return {'status': 'error', 'message': str(e)}

    def run_loop(self):
        logger.info(f"Loop avviato. Intervallo: {self.sync_interval} min")
        self._running = True
        while self._running:
            self.run_once()
            for _ in range(self.sync_interval * 60):
                if not self._running: break
                time.sleep(1)

    def run_smart_loop(self, schedule):
        logger.info("Smart Loop avviato con schedulazione granulare")
        self._running = True
        task_last_run = {}
        while self._running:
            now = time.time()
            for task_key, task_cfg in schedule.items():
                if not task_cfg.get('enabled', False):
                    continue
                interval_sec = task_cfg.get('interval', 15) * 60
                last = task_last_run.get(task_key, 0)
                if now - last >= interval_sec:
                    try:
                        logger.info(f"[Smart Loop] Esecuzione: {task_key}")
                        if task_key == 'clients':
                            push_ok = self.push_to_crm()
                            self.pull_from_crm()
                            if push_ok: self.save_last_sync_time()
                        elif task_key == 'locations':
                            self.push_locations_to_crm()
                            self.pull_locations_from_crm()
                        elif task_key == 'docs':
                            doc_ok = self.push_documents_to_crm()
                            if doc_ok: self.save_last_doc_sync_time()
                        elif task_key == 'crmdocs':
                            self.push_crm_documents_to_bc()
                        elif task_key == 'dedup':
                            self.deduplicate_clients()
                        self.heartbeat()
                        with stats_lock:
                            stats['last_sync'] = datetime.now().strftime('%H:%M:%S %d/%m')
                            record_daily_stat(stats['total_synced'], stats['total_errors'])
                    except Exception as e:
                        logger.error(f"[Smart Loop] Errore {task_key}: {e}")
                        check_error_threshold()
                    task_last_run[task_key] = time.time()
            # Update next_runs info
            with stats_lock:
                nr = []
                for tk, tc in schedule.items():
                    if not tc.get('enabled'): continue
                    interval_sec = tc.get('interval', 15) * 60
                    last = task_last_run.get(tk, 0)
                    remaining = max(0, interval_sec - (time.time() - last))
                    m = int(remaining // 60)
                    s = int(remaining % 60)
                    nr.append({'task': tk, 'next_in': f'{m}m {s}s'})
                stats['next_runs'] = nr
            for _ in range(10):
                if not self._running: break
                time.sleep(1)

    def stop_loop(self):
        self._running = False

# ======= STATS HISTORY =======
stats_history_file = os.path.join(log_dir, 'sync_stats_history.json')

def load_stats_history():
    try:
        with open(stats_history_file, 'r') as f: return json.load(f)
    except: return {'daily': [], 'by_type': {}}

def save_stats_history(history):
    try:
        with open(stats_history_file, 'w') as f: json.dump(history, f)
    except: pass

def record_daily_stat(synced, errors):
    history = load_stats_history()
    today = datetime.now().strftime('%d/%m')
    daily = history.get('daily', [])
    if daily and daily[-1].get('date') == today:
        daily[-1]['synced'] = synced
        daily[-1]['errors'] = errors
    else:
        daily.append({'date': today, 'synced': synced, 'errors': errors})
    if len(daily) > 30: daily = daily[-30:]
    history['daily'] = daily
    save_stats_history(history)

# ======= EMAIL NOTIFICATIONS =======
def load_email_config():
    try:
        with open(os.path.join(log_dir, 'email_config.json'), 'r') as f: return json.load(f)
    except: return {'enabled': False}

def save_email_config(cfg):
    with open(os.path.join(log_dir, 'email_config.json'), 'w') as f: json.dump(cfg, f)

def send_error_email(subject, body):
    cfg = load_email_config()
    if not cfg.get('enabled'): return
    try:
        import smtplib
        from email.mime.text import MIMEText
        msg = MIMEText(body, 'html')
        msg['Subject'] = f'[CN Solution Sync] {subject}'
        msg['From'] = cfg.get('smtp_user', '')
        msg['To'] = cfg.get('recipient', '')
        with smtplib.SMTP(cfg.get('smtp_server', ''), cfg.get('smtp_port', 587)) as s:
            s.starttls()
            s.login(cfg.get('smtp_user', ''), cfg.get('smtp_pass', ''))
            s.send_message(msg)
        logger.info(f"Email notifica inviata a {cfg.get('recipient')}")
    except Exception as e:
        logger.error(f"Errore invio email: {e}")

def check_error_threshold():
    cfg = load_email_config()
    if not cfg.get('enabled'): return
    threshold = cfg.get('error_threshold', 5)
    with stats_lock:
        if stats['total_errors'] > 0 and stats['total_errors'] % threshold == 0:
            send_error_email(
                f"Soglia errori raggiunta ({stats['total_errors']})",
                f"<h2>\\u26a0 Attenzione</h2><p>Il sync agent ha accumulato <strong>{stats['total_errors']}</strong> errori.</p><p>Ultimo sync: {stats['last_sync'] or 'N/D'}</p><p>Record sincronizzati: {stats['total_synced']}</p><hr><p style='color:#999;font-size:12px'>CN Solution - CRM Sync Agent</p>"
            )

# ======= SCHEDULE =======
schedule_file = os.path.join(log_dir, 'schedule.json')

def load_schedule():
    try:
        with open(schedule_file, 'r') as f: return json.load(f)
    except:
        return {
            'clients': {'enabled': True, 'interval': 5},
            'locations': {'enabled': True, 'interval': 15},
            'docs': {'enabled': True, 'interval': 30},
            'crmdocs': {'enabled': True, 'interval': 30},
            'dedup': {'enabled': False, 'interval': 1440}
        }

def save_schedule(sched):
    with open(schedule_file, 'w') as f: json.dump(sched, f, indent=2)

# ======= FLASK APP =======
app = Flask(__name__)
agent = None
last_log_index = 0
current_action = None
is_running = False
action_lock = threading.Lock()

HTML_TEMPLATE = """${htmlTemplate.replace(/`/g, "\\`").replace(/\$/g, "\\$")}"""

@app.route('/')
def index():
    return render_template_string(HTML_TEMPLATE)

@app.route('/api/logo')
def api_logo():
    from flask import send_file
    logo_paths = ['logo.png', 'logo_cn.png', 'cn_solution_logo.png']
    for lp in logo_paths:
        full = os.path.join(os.path.dirname(os.path.abspath(__file__)), lp)
        if os.path.exists(full):
            return send_file(full, mimetype='image/png')
    import base64
    from io import BytesIO
    pixel = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPj/HwADBwIAMCbHYQAAAABJRU5ErkJggg==')
    return send_file(BytesIO(pixel), mimetype='image/png')

@app.route('/api/status')
def api_status():
    global agent, is_running, current_action
    db_ok = False
    db_error = ''
    try:
        if agent:
            db_ok, db_msg = agent.test_db_connection()
            if not db_ok:
                db_error = db_msg or 'Verifica credenziali in config.ini'
        else:
            db_error = 'Agent non inizializzato'
    except Exception as e:
        db_error = str(e)[:100]
    with stats_lock:
        return jsonify({
            'db_connected': db_ok,
            'db_error': db_error,
            'last_sync': stats['last_sync'],
            'total_synced': stats['total_synced'],
            'total_errors': stats['total_errors'],
            'server': agent.sql_server if agent else '—',
            'database': agent.sql_database if agent else '—',
            'interval': agent.sync_interval if agent else '—',
            'is_running': is_running,
            'current_action': current_action,
            'next_runs': stats.get('next_runs', []),
        })

@app.route('/api/logs')
def api_logs():
    global last_log_index, is_running
    with log_buffer_lock:
        new_lines = list(log_buffer)[last_log_index:]
        last_log_index = len(log_buffer)
    with stats_lock:
        return jsonify({'new_lines': new_lines, 'progress': stats['progress'], 'progress_text': stats['progress_text'], 'is_running': is_running})

@app.route('/api/run', methods=['POST'])
def api_run():
    global agent, is_running, current_action
    with action_lock:
        if is_running:
            return jsonify({'error': 'Sync gia in corso. Attendi il completamento o fermalo.'})
    data = flask_request.json or {}
    action = data.get('action', 'once')
    def do_action():
        global is_running, current_action
        with action_lock:
            is_running = True
            current_action = action
        with stats_lock: stats['progress'] = 0; stats['progress_text'] = ''
        try:
            if action == 'full':
                for f in ['last_sync.txt', 'last_doc_sync.txt']:
                    if os.path.exists(f): os.remove(f)
                agent.run_once()
            elif action == 'once':
                agent.run_once()
            elif action == 'clients-only':
                push_ok = agent.push_to_crm()
                agent.pull_from_crm()
                if push_ok: agent.save_last_sync_time()
            elif action == 'docs-only':
                doc_ok = agent.push_documents_to_crm()
                if doc_ok: agent.save_last_doc_sync_time()
            elif action == 'push-crm-docs':
                agent.push_crm_documents_to_bc()
            elif action == 'locations-only':
                agent.push_locations_to_crm()
                agent.pull_locations_from_crm()
            elif action == 'deduplicate':
                agent.deduplicate_clients()
            elif action == 'deduplicate-bc':
                agent.deduplicate_bc()
            elif action == 'deduplicate-crm':
                agent.deduplicate_crm()
            elif action == 'loop':
                agent.run_loop()
            elif action == 'smart-loop':
                sched = load_schedule()
                agent.run_smart_loop(sched)
        except Exception as e:
            logger.error(f"Azione '{action}' fallita: {e}")
        with stats_lock: stats['progress'] = 0
        with action_lock:
            is_running = False
            current_action = None
    t = threading.Thread(target=do_action, daemon=True)
    t.start()
    return jsonify({'status': 'started', 'action': action})

@app.route('/api/stop', methods=['POST'])
def api_stop():
    global agent, is_running, current_action
    if agent:
        agent.stop_loop()
        agent._running = False
    logger.warning("Interruzione sync richiesta dall'utente")
    with action_lock:
        is_running = False
        current_action = None
    with stats_lock:
        stats['progress'] = 0
        stats['progress_text'] = ''
    return jsonify({'status': 'stopped', 'message': 'Sync interrotto con successo'})

@app.route('/api/download/<log_type>')
def api_download(log_type):
    from flask import send_file, Response
    base_dir = os.path.dirname(os.path.abspath(__file__))
    if log_type == 'all':
        fp = os.path.join(base_dir, 'sync_agent.log')
        if os.path.exists(fp):
            return send_file(fp, as_attachment=True, download_name='sync_agent.log')
        return Response('Nessun file di log trovato.', status=404)
    elif log_type == 'errors':
        fp = os.path.join(base_dir, 'sync_errors.log')
        if os.path.exists(fp):
            return send_file(fp, as_attachment=True, download_name='sync_errors.log')
        return Response('Nessun file di errori trovato.', status=404)
    elif log_type == 'today':
        fp = os.path.join(base_dir, 'sync_agent.log')
        if not os.path.exists(fp):
            return Response('Nessun file di log trovato.', status=404)
        today = datetime.now().strftime('%Y-%m-%d')
        lines = []
        with open(fp, 'r', encoding='utf-8', errors='ignore') as f:
            for line in f:
                if today in line[:10]:
                    lines.append(line)
        content = ''.join(lines) if lines else 'Nessun log per oggi.'
        return Response(content, mimetype='text/plain',
                       headers={'Content-Disposition': f'attachment; filename=sync_log_{today}.log'})
    return Response('Tipo non valido.', status=400)

@app.route('/api/schedule', methods=['GET', 'POST'])
def api_schedule():
    if flask_request.method == 'POST':
        sched = flask_request.json or {}
        save_schedule(sched)
        return jsonify({'status': 'saved', 'schedule': sched})
    return jsonify(load_schedule())

@app.route('/api/stats/history')
def api_stats_history():
    history = load_stats_history()
    return jsonify(history)

@app.route('/api/email-config', methods=['GET', 'POST'])
def api_email_config():
    if flask_request.method == 'POST':
        cfg = flask_request.json or {}
        save_email_config(cfg)
        return jsonify({'status': 'saved', 'message': 'Configurazione email salvata'})
    cfg = load_email_config()
    cfg.pop('smtp_pass', None)
    return jsonify(cfg)

@app.route('/api/email-test', methods=['POST'])
def api_email_test():
    send_error_email('Test Notifica', '<h2>Test</h2><p>Questa e una email di test dal CRM Sync Agent.</p><p>Se ricevi questa email, le notifiche sono configurate correttamente.</p><hr><p style="color:#999;font-size:12px">CN Solution - CRM Sync Agent</p>')
    return jsonify({'status': 'sent', 'message': 'Email di test inviata (controlla la posta)'})

@app.route('/api/backup/<backup_type>')
def api_backup(backup_type):
    from flask import send_file, Response
    base_dir = os.path.dirname(os.path.abspath(__file__))
    if backup_type == 'config':
        fp = os.path.join(base_dir, 'config.ini')
        if os.path.exists(fp):
            return send_file(fp, as_attachment=True, download_name='config.ini')
        return Response('config.ini non trovato.', status=404)
    elif backup_type == 'state':
        state = {}
        for fn in ['last_sync.txt', 'last_doc_sync.txt', 'schedule.json', 'sync_stats_history.json', 'email_config.json']:
            fp = os.path.join(base_dir, fn)
            if os.path.exists(fp):
                with open(fp, 'r', encoding='utf-8', errors='ignore') as f:
                    state[fn] = f.read()
        return Response(json.dumps(state, indent=2), mimetype='application/json',
                       headers={'Content-Disposition': 'attachment; filename=sync_state_backup.json'})
    elif backup_type == 'full':
        state = {}
        for fn in ['config.ini', 'last_sync.txt', 'last_doc_sync.txt', 'schedule.json', 'sync_stats_history.json', 'email_config.json']:
            fp = os.path.join(base_dir, fn)
            if os.path.exists(fp):
                with open(fp, 'r', encoding='utf-8', errors='ignore') as f:
                    state[fn] = f.read()
        return Response(json.dumps(state, indent=2), mimetype='application/json',
                       headers={'Content-Disposition': 'attachment; filename=sync_full_backup.json'})
    return Response('Tipo non valido.', status=400)

@app.route('/api/restore/config', methods=['POST'])
def api_restore_config():
    content = flask_request.get_data(as_text=True)
    if not content:
        return jsonify({'error': 'Nessun contenuto ricevuto'}), 400
    base_dir = os.path.dirname(os.path.abspath(__file__))
    fp = os.path.join(base_dir, 'config.ini')
    # Backup before overwriting
    if os.path.exists(fp):
        import shutil
        shutil.copy2(fp, fp + '.bak')
    with open(fp, 'w', encoding='utf-8') as f:
        f.write(content)
    logger.info("config.ini ripristinato da backup")
    return jsonify({'status': 'restored', 'message': 'config.ini ripristinato. Riavvia l\\'agent per applicare.'})


def main():
    global agent
    config_path = 'config.ini'
    if not os.path.exists(config_path):
        logger.error("config.ini non trovato! Creane uno nella stessa cartella.")
        input("Premi INVIO per chiudere...")
        sys.exit(1)

    agent = SyncAgent(config_path)
    port = 5555
    logger.info(f"Dashboard disponibile su http://localhost:{port}")

    if '--no-browser' not in sys.argv:
        threading.Timer(1.5, lambda: webbrowser.open(f'http://localhost:{port}')).start()

    if '--once' in sys.argv:
        agent.run_once()
        return
    if '--full' in sys.argv:
        for f in ['last_sync.txt', 'last_doc_sync.txt']:
            if os.path.exists(f): os.remove(f)
        agent.run_once()
        return
    if '--smart-loop' in sys.argv:
        sched = load_schedule()
        def run_smart():
            global is_running, current_action
            with action_lock:
                is_running = True
                current_action = 'smart-loop'
            agent.run_smart_loop(sched)
        t = threading.Thread(target=run_smart, daemon=True)
        t.start()

    app.run(host='0.0.0.0', port=port, debug=False, use_reloader=False)


if __name__ == '__main__':
    main()
`;

    const configIni = `[database]
server = NOME_SERVER\\ISTANZA
database = NOME_DATABASE
username = sa
password = LA_TUA_PASSWORD
driver = {ODBC Driver 17 for SQL Server}
codditt = ZINCONE

[crm]
url = ${supabaseUrl}/functions/v1/sync-erp
agent_key = ${agent?.agent_key || "INSERISCI_LA_TUA_API_KEY"}
sync_interval_minutes = 15
`;

    const requirementsTxt = `pyodbc>=4.0.35
requests>=2.31.0
flask>=3.0.0
`;

    const smartLoopBat = `@echo off
echo ==========================================
echo   CN Solution CRM Sync Agent v${AGENT_VERSION}
echo   Avvio Smart Loop
echo ==========================================
echo.
cd /d "C:\\SyncAgent"
CRM_Sync_Agent.exe --smart-loop
pause
`;

    const buildBat = `@echo off
echo ==========================================
echo   BUILD CN Solution CRM Sync Agent v${AGENT_VERSION}
echo ==========================================
echo.

REM Crea cartella di destinazione
if not exist "C:\\SyncAgent" mkdir "C:\\SyncAgent"

REM Chiudi eventuale exe in esecuzione (evita WinError 5)
taskkill /F /IM CRM_Sync_Agent.exe >nul 2>nul
timeout /t 1 >nul

REM Installa dipendenze
pip install pyodbc requests flask pyinstaller

REM Compila in un singolo .exe
python -m PyInstaller --onefile --name "CRM_Sync_Agent" --distpath "C:\\SyncAgent" --workpath "%TEMP%\\syncagent_build" --specpath "%TEMP%\\syncagent_build" sync_agent.py

if errorlevel 1 (
    echo.
    echo ==========================================
    echo   Build FALLITA. Controlla gli errori sopra.
    echo ==========================================
    pause
    exit /b 1
)

REM Copia file nella cartella di destinazione
if not "%CD%"=="C:\\SyncAgent" (
    if exist "config.ini" copy /Y "config.ini" "C:\\SyncAgent\\config.ini"
    if exist "logo.png" copy /Y "logo.png" "C:\\SyncAgent\\logo.png"
)

echo.
echo ==========================================
echo   Build completata!
echo   L'eseguibile si trova in: C:\\SyncAgent\\CRM_Sync_Agent.exe
echo   Ricorda di mettere logo.png nella stessa cartella
echo ==========================================
pause
`;

    // Helper per download singolo file
    const downloadFile = (content: string, name: string) => {
      const blob = new Blob([content], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.click();
      URL.revokeObjectURL(url);
    };

    const allFiles: Record<string, { content: string; name: string }> = {
      script: { content: script, name: "sync_agent.py" },
      configIni: { content: configIni, name: "config.ini" },
      requirementsTxt: { content: requirementsTxt, name: "requirements.txt" },
      buildBat: { content: buildBat, name: "BUILD.bat" },
      smartLoopBat: { content: smartLoopBat, name: "START_SMART_LOOP.bat" },
    };

    if (onlyFile && allFiles[onlyFile]) {
      const f = allFiles[onlyFile];
      downloadFile(f.content, f.name);
      toast.success(`Scaricato: ${f.name}`);
      return;
    }

    // Download tutti i file
    Object.values(allFiles).forEach((file, index) => {
      setTimeout(() => downloadFile(file.content, file.name), index * 400);
    });

    toast.success(`Scaricati: sync_agent.py, config.ini, requirements.txt, BUILD.bat, START_SMART_LOOP.bat (v${AGENT_VERSION})`);
  };

  return (
    <div className="space-y-6">
      {/* Agent Status */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="w-5 h-5" />
            Connettore ERP — Business Cube
          </CardTitle>
          <CardDescription>
            Sincronizzazione bidirezionale delle anagrafiche clienti con Business Cube (SQL Server)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {agentLoading ? (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" />
              Caricamento...
            </div>
          ) : !agent ? (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Nessun agent ERP configurato. Crea un agent per iniziare la sincronizzazione.
              </p>
              <Button onClick={() => createAgent.mutate()} disabled={createAgent.isPending}>
                {createAgent.isPending && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                <Database className="w-4 h-4 mr-2" />
                Crea Agent ERP
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-3 h-3 rounded-full ${isOnline ? "bg-green-500 animate-pulse" : "bg-red-500"}`} />
                  <div>
                    <p className="font-medium">{agent.agent_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {agent.last_seen_at
                        ? `Ultimo contatto: ${formatDistanceToNow(new Date(agent.last_seen_at), { addSuffix: true, locale: it })}`
                        : "Mai connesso"}
                    </p>
                  </div>
                </div>
                <Badge variant={isOnline ? "default" : "destructive"}>
                  {isOnline ? "Online" : "Offline"}
                </Badge>
              </div>

              <Separator />

              <div className="space-y-2">
                <p className="text-sm font-medium">API Key</p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 text-xs bg-muted p-2 rounded font-mono">
                    {showKey ? agent.agent_key : "••••••••••••••••••••••••••••••••"}
                  </code>
                  <Button variant="outline" size="sm" onClick={() => setShowKey(!showKey)}>
                    {showKey ? "Nascondi" : "Mostra"}
                  </Button>
                  <Button variant="outline" size="sm" onClick={copyKey}>
                    <Copy className="w-3 h-3" />
                  </Button>
                </div>
              </div>

              <Separator />

              <div className="flex gap-2 flex-wrap">
                <Button variant="outline" onClick={() => generatePythonScript()}>
                  <Download className="w-4 h-4 mr-2" />
                  Scarica Tutto
                </Button>
                <Button variant="ghost" size="sm" onClick={() => generatePythonScript('script')}>
                  sync_agent.py
                </Button>
                <Button variant="ghost" size="sm" onClick={() => generatePythonScript('configIni')}>
                  config.ini
                </Button>
                <Button variant="ghost" size="sm" onClick={() => generatePythonScript('requirementsTxt')}>
                  requirements.txt
                </Button>
                <Button variant="ghost" size="sm" onClick={() => generatePythonScript('buildBat')}>
                  BUILD.bat
                </Button>
                <Button variant="ghost" size="sm" onClick={() => generatePythonScript('smartLoopBat')}>
                  START_SMART_LOOP.bat
                </Button>
                {(!mappings || mappings.length === 0) && (
                  <Button variant="outline" onClick={() => initMappings.mutate()} disabled={initMappings.isPending}>
                    {initMappings.isPending && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                    <Settings2 className="w-4 h-4 mr-2" />
                    Inizializza Mappatura
                  </Button>
                )}
              </div>

              {agent.version && (
                <p className="text-xs text-muted-foreground">
                  Versione agent: {agent.version} • IP: {agent.local_ip || "N/D"}
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Field Mappings */}
      {mappings && mappings.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ArrowRightLeft className="w-4 h-4" />
              Mappatura Campi
            </CardTitle>
            <CardDescription>
              Configurazione della corrispondenza tra campi Business Cube e CRM
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ScrollArea className="max-h-[400px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Campo BC</TableHead>
                    <TableHead>Campo CRM</TableHead>
                    <TableHead>Trasformazione</TableHead>
                    <TableHead>Direzione</TableHead>
                    <TableHead className="w-16">Attivo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {mappings.map((m: any) => (
                    <TableRow key={m.id}>
                      <TableCell className="font-mono text-xs">{m.erp_field}</TableCell>
                      <TableCell className="font-mono text-xs">{m.crm_field}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {m.transform_rule || "—"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs">{m.sync_direction === "bidirectional" ? "↔" : m.sync_direction === "erp_to_crm" ? "→" : "←"}</TableCell>
                      <TableCell>
                        <Switch
                          checked={m.is_active}
                          onCheckedChange={(checked) =>
                            updateMapping.mutate({ id: m.id, is_active: checked })
                          }
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          </CardContent>
        </Card>
      )}

      {/* Sync Stats Summary */}
      {logs && logs.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="w-4 h-4" />
              Riepilogo Sincronizzazione
            </CardTitle>
          </CardHeader>
          <CardContent>
            {(() => {
              const lastPush = logs.find((l: any) => l.direction === "push_to_crm" && l.completed_at);
              const lastDoc = logs.find((l: any) => l.direction === "push_documents_to_crm" && l.completed_at);
              const lastPull = logs.find((l: any) => l.direction === "pull_from_crm" && l.completed_at);
              const totalSynced = logs.reduce((sum: number, l: any) => sum + (l.records_synced || 0), 0);
              const totalErrors = logs.reduce((sum: number, l: any) => sum + (l.records_failed || 0), 0);

              return (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">Ultimo push anagrafiche</p>
                    <p className="text-sm font-medium">
                      {lastPush?.completed_at
                        ? format(new Date(lastPush.completed_at), "dd/MM HH:mm", { locale: it })
                        : "Mai"}
                    </p>
                    {lastPush && <p className="text-xs text-muted-foreground">{lastPush.records_synced || 0} record</p>}
                  </div>
                  <div className="rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">Ultimo push documenti</p>
                    <p className="text-sm font-medium">
                      {lastDoc?.completed_at
                        ? format(new Date(lastDoc.completed_at), "dd/MM HH:mm", { locale: it })
                        : "Mai"}
                    </p>
                    {lastDoc && <p className="text-xs text-muted-foreground">{lastDoc.records_synced || 0} doc</p>}
                  </div>
                  <div className="rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">Totale sincronizzati</p>
                    <p className="text-sm font-bold">{totalSynced.toLocaleString("it-IT")}</p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">Totale errori</p>
                    <p className={`text-sm font-bold ${totalErrors > 0 ? "text-destructive" : ""}`}>{totalErrors}</p>
                  </div>
                </div>
              );
            })()}
          </CardContent>
        </Card>
      )}

      {/* Sync Logs */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Clock className="w-4 h-4" />
            Log Sincronizzazioni
          </CardTitle>
        </CardHeader>
        <CardContent>
          {logsLoading ? (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" />
              Caricamento...
            </div>
          ) : !logs || logs.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nessuna sincronizzazione registrata</p>
          ) : (
            <ScrollArea className="max-h-[400px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Data</TableHead>
                    <TableHead>Direzione</TableHead>
                    <TableHead>Sincronizzati</TableHead>
                    <TableHead>Errori</TableHead>
                    <TableHead>Stato</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((log: any) => {
                    const dirLabel: Record<string, string> = {
                      push_to_crm: "Anagrafe → CRM",
                      pull_from_crm: "CRM → BC",
                      push_to_erp: "Conferma ins.",
                      push_documents_to_crm: "Documenti → CRM",
                      pull_documents_from_crm: "Doc CRM → BC",
                    };

                    return (
                      <TableRow key={log.id}>
                        <TableCell className="text-xs">
                          {log.started_at
                            ? format(new Date(log.started_at), "dd/MM/yyyy HH:mm", { locale: it })
                            : "—"}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">
                            {dirLabel[log.direction] || log.direction}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <span className="flex items-center gap-1 text-sm">
                            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                            {log.records_synced || 0}
                            {log.records_skipped > 0 && (
                              <span className="text-xs text-muted-foreground ml-1">({log.records_skipped} saltati)</span>
                            )}
                          </span>
                        </TableCell>
                        <TableCell>
                          {(log.records_failed || 0) > 0 ? (
                            <span className="flex items-center gap-1 text-sm text-destructive">
                              <XCircle className="w-3 h-3" />
                              {log.records_failed}
                            </span>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {log.completed_at ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                          ) : (
                            <Clock className="w-4 h-4 text-amber-500 animate-pulse" />
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      {/* Instructions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <AlertTriangle className="w-4 h-4 text-yellow-500" />
            Istruzioni di Installazione
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-sm space-y-3 text-muted-foreground">
            <ol className="list-decimal list-inside space-y-2">
              <li><strong>Crea l'agent</strong> cliccando il pulsante sopra (se non già fatto)</li>
              <li><strong>Inizializza la mappatura</strong> campi Business Cube → CRM</li>
              <li><strong>Scarica</strong> lo script Python e il file config.ini</li>
              <li><strong>Installa Python 3.8+</strong> sul server con Business Cube</li>
              <li>Esegui: <code className="bg-muted px-1 py-0.5 rounded">pip install pyodbc requests</code></li>
              <li><strong>Modifica config.ini</strong> con i dati del vostro SQL Server</li>
              <li>Prima importazione: <code className="bg-muted px-1 py-0.5 rounded">python sync_agent.py --full</code></li>
              <li>Sync incrementale: <code className="bg-muted px-1 py-0.5 rounded">python sync_agent.py --once</code></li>
              <li>Solo documenti BC→CRM: <code className="bg-muted px-1 py-0.5 rounded">python sync_agent.py --docs-only</code></li>
              <li>Solo anagrafiche: <code className="bg-muted px-1 py-0.5 rounded">python sync_agent.py --clients-only</code></li>
              <li>Push documenti CRM→BC: <code className="bg-muted px-1 py-0.5 rounded">python sync_agent.py --push-crm-docs</code></li>
              <li>Loop continuo: <code className="bg-muted px-1 py-0.5 rounded">python sync_agent.py</code></li>
              <li>Per Windows Service: <code className="bg-muted px-1 py-0.5 rounded">nssm install SyncAgent python sync_agent.py</code></li>
            </ol>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
