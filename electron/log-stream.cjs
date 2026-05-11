/**
 * Log Stream Handler — Streaming log temporaneo via edge function.
 * Cattura log dal LocalDB e li invia in batch per debug remoto live.
 */
const fetch = require('node-fetch');

const SUPABASE_URL = 'https://rfkvdqxtgozshtmypwis.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJma3ZkcXh0Z296c2h0bXlwd2lzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MjIxNzUsImV4cCI6MjA4MzE5ODE3NX0.dWU3uqpVbaVwXq-iwgXliy1ahfJsKeEtX_o-3TIylNM';

class LogStreamer {
  constructor(db, security) {
    this.db = db;
    this.security = security;
    this.agentId = null;
    this.companyId = null;
    this.active = false;
    this.timer = null;
    this.endsAt = null;
    this.lastSentId = null;
    this.intervalMs = 2000;
    this.minLevel = 'debug';
  }

  setIdentity(agentId, companyId) {
    this.agentId = agentId;
    this.companyId = companyId;
  }

  /**
   * Avvia streaming per N secondi.
   * @param {object} payload - { duration_sec, min_level, interval_ms }
   */
  start(payload = {}) {
    const duration = Math.min(Math.max(payload.duration_sec || 300, 10), 1800); // 10s - 30min
    this.minLevel = payload.min_level || 'debug';
    this.intervalMs = Math.min(Math.max(payload.interval_ms || 2000, 1000), 10000);
    this.endsAt = Date.now() + duration * 1000;
    this.active = true;

    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => this._flush(), this.intervalMs);
    if (this.db) this.db.log('info', 'log-stream', `Started: duration=${duration}s, level=${this.minLevel}`);

    // Auto-stop al termine
    setTimeout(() => this.stop(), duration * 1000);
    return { started: true, duration_sec: duration, ends_at: new Date(this.endsAt).toISOString() };
  }

  stop() {
    if (!this.active) return { stopped: true, already_inactive: true };
    this.active = false;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (this.db) this.db.log('info', 'log-stream', 'Stopped');
    return { stopped: true };
  }

  isActive() {
    return this.active && Date.now() < (this.endsAt || 0);
  }

  async _flush() {
    if (!this.active || !this.agentId) return;
    if (Date.now() > this.endsAt) {
      this.stop();
      return;
    }

    try {
      const logs = this.db.getRecentLogs(100) || [];
      // Filtra log nuovi (non ancora inviati) e per livello minimo
      const levels = ['debug', 'info', 'warn', 'error'];
      const minIdx = levels.indexOf(this.minLevel);
      const newLogs = [];
      for (const log of logs) {
        if (this.lastSentId && log.id === this.lastSentId) break;
        const lvlIdx = levels.indexOf((log.level || 'info').toLowerCase());
        if (lvlIdx >= minIdx) newLogs.push(log);
      }
      if (newLogs.length === 0) return;

      const entries = newLogs.reverse().map(l => ({
        agent_instance_id: this.agentId,
        company_id: this.companyId,
        log_level: (l.level || 'info').toLowerCase(),
        message: String(l.message || '').substring(0, 2000),
        context: l.context || null,
        logged_at: l.timestamp || new Date().toISOString(),
      }));

      const url = `${SUPABASE_URL}/functions/v1/agent-log-stream`;
      const body = JSON.stringify({ agent_id: this.agentId, entries });
      const headers = { 'Content-Type': 'application/json', 'apikey': SUPABASE_ANON_KEY };
      if (this.security) {
        const ts = Date.now().toString();
        const sig = this.security.signPayload(`${body}:${ts}`);
        if (sig) {
          headers['X-Agent-Signature'] = sig;
          headers['X-Agent-Timestamp'] = ts;
        }
      }
      const res = await fetch(url, { method: 'POST', headers, body });
      if (res.ok) {
        this.lastSentId = newLogs[newLogs.length - 1].id;
      }
    } catch {
      // silent fail — è uno stream best-effort
    }
  }
}

module.exports = { LogStreamer };
