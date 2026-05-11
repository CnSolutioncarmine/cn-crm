/**
 * Printer Config Backup — Snapshot configurazione stampanti.
 * Combina SNMP MIB dump + scraping HTTP delle pagine admin.
 * Ogni snapshot viene inviato all'edge function `printer-config-backup`.
 */
const fetch = require('node-fetch');
const snmp = require('net-snmp');

const SUPABASE_URL = 'https://rfkvdqxtgozshtmypwis.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJma3ZkcXh0Z296c2h0bXlwd2lzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MjIxNzUsImV4cCI6MjA4MzE5ODE3NX0.dWU3uqpVbaVwXq-iwgXliy1ahfJsKeEtX_o-3TIylNM';

// OID MIB-II principali da catturare
const SYSTEM_OIDS = {
  sysDescr: '1.3.6.1.2.1.1.1.0',
  sysName: '1.3.6.1.2.1.1.5.0',
  sysLocation: '1.3.6.1.2.1.1.6.0',
  sysContact: '1.3.6.1.2.1.1.4.0',
  sysUpTime: '1.3.6.1.2.1.1.3.0',
  sysObjectID: '1.3.6.1.2.1.1.2.0',
};

// Path admin comuni per scraping HTTP
const ADMIN_PATHS = {
  default: ['/', '/info.html', '/general/status.html'],
  brother: ['/general/status.html', '/general/information.html', '/net/net/airprint/info.html'],
  hp: ['/hp/device/info_deviceStatus.html', '/hp/device/InternalPages/Index?id=ConfigurationPage'],
  epson: ['/PRESENTATION/HTML/TOP/PRTINFO.HTML', '/PRESENTATION/ADVANCED/INFO_PRTINFO/TOP'],
  konica: ['/wcd/system_device.xml', '/wcd/index.html'],
  xerox: ['/properties/'],
};

function snmpGetBatch(ip, oids, community = 'public', timeout = 4000) {
  return new Promise((resolve) => {
    const session = snmp.createSession(ip, community, { timeout, retries: 1 });
    const oidList = Object.values(oids);
    session.get(oidList, (err, varbinds) => {
      const results = {};
      if (!err && varbinds) {
        const keys = Object.keys(oids);
        varbinds.forEach((vb, idx) => {
          if (!snmp.isVarbindError(vb)) {
            const key = keys[idx];
            results[key] = vb.value && Buffer.isBuffer(vb.value) ? vb.value.toString('utf8') : String(vb.value);
          }
        });
      }
      try { session.close(); } catch {}
      resolve(results);
    });
  });
}

async function scrapeAdminPages(ip, brand) {
  const paths = ADMIN_PATHS[(brand || '').toLowerCase()] || ADMIN_PATHS.default;
  const results = {};
  for (const path of paths.slice(0, 5)) {
    const url = `http://${ip}${path}`;
    try {
      const res = await fetch(url, {
        method: 'GET',
        timeout: 5000,
        headers: { 'User-Agent': 'CN-Agent/4.4.0 ConfigBackup' },
      });
      if (res.ok) {
        const text = await res.text();
        // Salva solo i primi 50KB per pagina
        results[path] = {
          status: res.status,
          content_type: res.headers.get('content-type'),
          length: text.length,
          html: text.substring(0, 50 * 1024),
        };
      } else {
        results[path] = { status: res.status, error: 'non-200' };
      }
    } catch (err) {
      results[path] = { error: err.message };
    }
  }
  return results;
}

/**
 * Esegue un backup completo della configurazione di una stampante.
 * @param {object} payload - { printer_serial, printer_ip, methods, agent_id, company_id, brand, community }
 */
async function runConfigBackup(payload, security) {
  const { printer_serial, printer_ip, brand, methods = ['snmp', 'http'], agent_id, company_id, community = 'public' } = payload || {};
  if (!printer_ip) throw new Error('printer_ip required');

  const startedAt = Date.now();
  const backup = {
    captured_at: new Date().toISOString(),
    printer_ip,
    printer_serial: printer_serial || null,
    brand: brand || null,
    methods_used: [],
    snmp_data: null,
    http_data: null,
  };

  if (methods.includes('snmp')) {
    backup.snmp_data = await snmpGetBatch(printer_ip, SYSTEM_OIDS, community);
    backup.methods_used.push('snmp');
  }

  if (methods.includes('http')) {
    backup.http_data = await scrapeAdminPages(printer_ip, brand);
    backup.methods_used.push('http');
  }

  backup.duration_ms = Date.now() - startedAt;

  // Invio backup all'edge function
  try {
    const url = `${SUPABASE_URL}/functions/v1/printer-config-backup/save`;
    const body = JSON.stringify({
      agent_id,
      company_id,
      printer_serial,
      printer_ip,
      brand,
      backup_method: backup.methods_used.join('+'),
      backup_data: backup,
    });
    const headers = { 'Content-Type': 'application/json', 'apikey': SUPABASE_ANON_KEY };
    if (security) {
      const ts = Date.now().toString();
      const sig = security.signPayload(`${body}:${ts}`);
      if (sig) {
        headers['X-Agent-Signature'] = sig;
        headers['X-Agent-Timestamp'] = ts;
      }
    }
    const res = await fetch(url, { method: 'POST', headers, body });
    if (!res.ok) {
      const err = await res.text();
      return { ...backup, upload_error: `HTTP ${res.status}: ${err.substring(0, 200)}` };
    }
    const data = await res.json();
    return { ...backup, upload_ok: true, backup_id: data.backup_id };
  } catch (err) {
    return { ...backup, upload_error: err.message };
  }
}

module.exports = { runConfigBackup, snmpGetBatch, scrapeAdminPages };
