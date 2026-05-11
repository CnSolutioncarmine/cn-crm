/**
 * Security Reporter — v4.9.0
 *
 * Raccoglie metriche di hardening (anti-tampering, bridge tokens, secure memory,
 * resource throttler) e le invia settimanalmente alla Edge Function
 * `agent-security-report` per persistenza in `agent_security_reports`.
 *
 * Calcola un posture_score 0-100 utilizzato dalla dashboard CRM.
 */

const fetch = require('node-fetch');

const SUPABASE_URL = 'https://rfkvdqxtgozshtmypwis.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJma3ZkcXh0Z296c2h0bXlwd2lzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MjIxNzUsImV4cCI6MjA4MzE5ODE3NX0.dWU3uqpVbaVwXq-iwgXliy1ahfJsKeEtX_o-3TIylNM';
const REPORT_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000; // 7 giorni

class SecurityReporter {
  constructor({ service, antiTampering, tokenManager, secureMemory, throttler }) {
    this.service = service;
    this.antiTampering = antiTampering;
    this.tokenManager = tokenManager;
    this.secureMemory = secureMemory;
    this.throttler = throttler;
    this.periodStart = new Date();
    this._timer = null;
  }

  start() {
    this.stop();
    // primo invio dopo 5 minuti, poi settimanale
    setTimeout(() => this.sendReport().catch(() => {}), 5 * 60 * 1000);
    this._timer = setInterval(() => this.sendReport().catch(() => {}), REPORT_INTERVAL_MS);
    if (this._timer.unref) this._timer.unref();
  }

  stop() {
    if (this._timer) { clearInterval(this._timer); this._timer = null; }
  }

  _computePostureScore(report) {
    let score = 100;
    if (report.tampering_detected) score -= 60;
    if (report.binary_signature_valid === false) score -= 20;
    if (!report.secure_memory_active) score -= 5;
    if (report.bridge_ip_pinning_violations > 0) score -= 10;
    if (report.bridge_blocked_attempts > 50) score -= 5;
    if (report.avg_cpu_percent != null && report.avg_cpu_percent > 80) score -= 5;
    return Math.max(0, Math.min(100, score));
  }

  async sendReport() {
    if (!this.service?.agentId) return;

    const at = this.antiTampering?.getReport?.() || {};
    const tk = this.tokenManager?.getReport?.() || {};
    const sm = this.secureMemory?.getStats?.() || {};
    const th = this.throttler?.getStats?.() || {};

    const periodEnd = new Date();
    const payload = {
      agent_instance_id: this.service.agentId,
      company_id: this.service.companyId || null,
      period_start: this.periodStart.toISOString(),
      period_end: periodEnd.toISOString(),
      agent_version: require('./version.cjs').APP_VERSION,
      binary_checksum: at.binary_checksum || null,
      binary_signature_valid: at.binary_signature_valid,
      electron_signature_valid: at.electron_signature_valid,
      tampering_detected: !!at.tampering_detected,
      bridge_blocked_attempts: tk.bridge_blocked_attempts || 0,
      bridge_token_rejections: tk.bridge_token_rejections || 0,
      bridge_ip_pinning_violations: tk.bridge_ip_pinning_violations || 0,
      bridge_rate_limited: tk.bridge_rate_limited || 0,
      bridge_active_sessions: tk.bridge_active_sessions || 0,
      secure_memory_active: !!sm.cookies_encrypted_count || !!sm.zeroization_runs || !!this.secureMemory,
      cookies_encrypted_count: sm.cookies_encrypted_count || 0,
      zeroization_runs: sm.zeroization_runs || 0,
      avg_cpu_percent: th.avg_cpu_percent ?? null,
      avg_ram_mb: th.avg_ram_mb ?? null,
      peak_ram_mb: th.peak_ram_mb ?? null,
      throttling_events: th.throttling_events || 0,
      scans_deferred_idle: th.scans_deferred_idle || 0,
      details: {
        recent_audit: tk.recent_audit || [],
        tampering_violations: this.antiTampering?.violations || [],
      },
    };
    payload.posture_score = this._computePostureScore(payload);

    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/agent-security-report`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_ANON_KEY,
          authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const t = await res.text().catch(() => '');
        console.warn('[SecurityReporter] HTTP', res.status, t.slice(0, 200));
      } else {
        // nuovo periodo
        this.periodStart = periodEnd;
        this.tokenManager?.resetStats?.();
        this.throttler?.resetStats?.();
      }
    } catch (err) {
      console.warn('[SecurityReporter] send failed:', err.message);
    }
  }
}

module.exports = { SecurityReporter };
