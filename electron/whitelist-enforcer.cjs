/**
 * Whitelist Enforcer — Pre-check IP target contro CIDR whitelist/blacklist.
 * Cache TTL 5 minuti, sync da edge function `agent-whitelist`.
 */
const fetch = require('node-fetch');

const SUPABASE_URL = 'https://rfkvdqxtgozshtmypwis.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJma3ZkcXh0Z296c2h0bXlwd2lzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MjIxNzUsImV4cCI6MjA4MzE5ODE3NX0.dWU3uqpVbaVwXq-iwgXliy1ahfJsKeEtX_o-3TIylNM';
const CACHE_TTL_MS = 5 * 60 * 1000;

function ipToInt(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some(p => isNaN(p) || p < 0 || p > 255)) return null;
  return ((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3];
}

function cidrContains(cidr, ip) {
  const [base, prefixStr] = cidr.split('/');
  const prefix = parseInt(prefixStr || '32', 10);
  if (prefix < 0 || prefix > 32) return false;
  const baseInt = ipToInt(base);
  const ipInt = ipToInt(ip);
  if (baseInt === null || ipInt === null) return false;
  if (prefix === 0) return true;
  const mask = (~0 << (32 - prefix)) >>> 0;
  return (baseInt & mask) === (ipInt & mask);
}

class WhitelistEnforcer {
  constructor(db) {
    this.db = db;
    this.rules = []; // [{subnet_cidr, allowed}]
    this.mode = 'open'; // 'open' | 'enforced'
    this.lastFetch = 0;
    this.agentId = null;
    this._fetchPromise = null;
  }

  setAgentId(agentId) {
    this.agentId = agentId;
  }

  async _fetchRules() {
    if (!this.agentId) return;
    if (this._fetchPromise) return this._fetchPromise;

    this._fetchPromise = (async () => {
      try {
        const url = `${SUPABASE_URL}/functions/v1/agent-whitelist?agent_id=${this.agentId}`;
        const res = await fetch(url, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json', 'apikey': SUPABASE_ANON_KEY },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        this.rules = Array.isArray(data.rules) ? data.rules : [];
        this.mode = data.mode === 'enforced' ? 'enforced' : 'open';
        this.lastFetch = Date.now();
        if (this.db) {
          this.db.setConfig('whitelist_rules', this.rules);
          this.db.setConfig('whitelist_mode', this.mode);
        }
      } catch (err) {
        // Fallback: usa cache locale se disponibile
        if (this.db) {
          const cached = this.db.getConfig('whitelist_rules');
          if (cached) {
            this.rules = cached;
            this.mode = this.db.getConfig('whitelist_mode') || 'open';
          }
        }
      } finally {
        this._fetchPromise = null;
      }
    })();
    return this._fetchPromise;
  }

  async ensureFresh() {
    if (Date.now() - this.lastFetch > CACHE_TTL_MS) {
      await this._fetchRules();
    }
  }

  /**
   * Verifica se l'IP è autorizzato.
   * Mode 'open': allow all eccetto regole esplicite con allowed=false.
   * Mode 'enforced': default deny, allow solo se in regola con allowed=true.
   */
  isAllowed(ip) {
    if (!ip) return false;
    if (!this.rules || this.rules.length === 0) return this.mode === 'open';

    let matchedAllow = false;
    let matchedDeny = false;
    for (const rule of this.rules) {
      if (!rule.subnet_cidr) continue;
      if (cidrContains(rule.subnet_cidr, ip)) {
        if (rule.allowed === false) matchedDeny = true;
        else matchedAllow = true;
      }
    }

    if (matchedDeny) return false;
    if (this.mode === 'enforced') return matchedAllow;
    return true;
  }

  /**
   * Filtra una lista di IP, rimuovendo quelli non autorizzati.
   * Logga i rifiuti su DB locale.
   */
  filterIps(ips, context = 'scan') {
    if (!Array.isArray(ips)) return [];
    const allowed = [];
    const rejected = [];
    for (const ip of ips) {
      if (this.isAllowed(ip)) allowed.push(ip);
      else rejected.push(ip);
    }
    if (rejected.length > 0 && this.db) {
      this.db.log('warn', 'whitelist', `${rejected.length} IPs rejected by whitelist (${context})`, { rejected: rejected.slice(0, 20) });
    }
    return allowed;
  }
}

module.exports = { WhitelistEnforcer, cidrContains, ipToInt };
