/**
 * Bridge Token Manager — v4.9.0
 *
 * Gestione sicura dei token per i bridge remoti (SSH/VNC/RDP/WebProxy):
 *  - Token rotanti short-TTL (default 5 min, max 15)
 *  - IP pinning: il token è valido solo per l'IP che lo ha richiesto
 *  - Single-use opzionale (consumato al primo open)
 *  - Audit log in RAM + flush periodico verso il logger di service
 *
 * Tutti i token sono mantenuti in SecureMemory cifrata.
 */

const crypto = require('crypto');

const DEFAULT_TTL_SEC = 5 * 60;
const MAX_TTL_SEC = 15 * 60;

class BridgeTokenManager {
  constructor({ secureMemory, logger } = {}) {
    if (!secureMemory) throw new Error('SecureMemory required');
    this.sm = secureMemory;
    this.logger = logger || console;
    this.tokens = new Map(); // id -> { kind, target, pinIp, expiresAt, singleUse, used, requestedBy }
    this.audit = [];
    this.stats = {
      issued: 0,
      blockedAttempts: 0,
      tokenRejections: 0,
      ipPinningViolations: 0,
      rateLimited: 0,
      activeSessions: 0,
    };

    this._gcTimer = setInterval(() => this._gc(), 30000);
    if (this._gcTimer.unref) this._gcTimer.unref();
  }

  /**
   * Emette un nuovo token bridge.
   * @param {Object} opts
   * @param {string} opts.kind  'ssh' | 'vnc' | 'rdp' | 'webproxy'
   * @param {string} opts.targetIp
   * @param {number} opts.targetPort
   * @param {string} opts.pinIp  IP autorizzato a riscattare il token
   * @param {string} [opts.requestedBy]
   * @param {number} [opts.ttlSec]
   * @param {boolean} [opts.singleUse=true]
   */
  issue({ kind, targetIp, targetPort, pinIp, requestedBy, ttlSec, singleUse = true }) {
    if (!kind || !targetIp || !pinIp) throw new Error('kind, targetIp, pinIp required');
    const ttl = Math.min(MAX_TTL_SEC, Math.max(60, ttlSec || DEFAULT_TTL_SEC));
    const id = crypto.randomBytes(18).toString('base64url');
    const secret = crypto.randomBytes(32).toString('base64url');
    const expiresAt = Date.now() + ttl * 1000;

    this.tokens.set(id, {
      kind, targetIp, targetPort, pinIp, requestedBy,
      expiresAt, singleUse, used: false, issuedAt: Date.now(),
    });

    // Salva il secret cifrato in SecureMemory
    this.sm.set(`bridge:${id}`, secret, ttl * 1000);
    this.stats.issued++;

    this._audit('issued', { id, kind, targetIp, pinIp, requestedBy, ttl });
    return { token_id: id, secret, expires_at: new Date(expiresAt).toISOString() };
  }

  /**
   * Verifica un token al momento dell'apertura del bridge.
   * @returns {Object} { ok, reason?, meta? }
   */
  redeem({ tokenId, secret, clientIp, kind, targetIp }) {
    const meta = this.tokens.get(tokenId);
    if (!meta) {
      this.stats.tokenRejections++;
      this.stats.blockedAttempts++;
      this._audit('reject_unknown', { tokenId, clientIp });
      return { ok: false, reason: 'unknown_token' };
    }
    if (meta.used && meta.singleUse) {
      this.stats.tokenRejections++;
      this.stats.blockedAttempts++;
      this._audit('reject_used', { tokenId, clientIp });
      return { ok: false, reason: 'already_used' };
    }
    if (Date.now() > meta.expiresAt) {
      this.stats.tokenRejections++;
      this.stats.blockedAttempts++;
      this._audit('reject_expired', { tokenId, clientIp });
      this._delete(tokenId);
      return { ok: false, reason: 'expired' };
    }
    if (meta.pinIp && clientIp && meta.pinIp !== clientIp) {
      this.stats.ipPinningViolations++;
      this.stats.blockedAttempts++;
      this._audit('reject_ip_pin', { tokenId, expected: meta.pinIp, got: clientIp });
      return { ok: false, reason: 'ip_pin_mismatch' };
    }
    if (kind && meta.kind !== kind) {
      this.stats.tokenRejections++;
      this.stats.blockedAttempts++;
      return { ok: false, reason: 'kind_mismatch' };
    }
    if (targetIp && meta.targetIp !== targetIp) {
      this.stats.tokenRejections++;
      this.stats.blockedAttempts++;
      return { ok: false, reason: 'target_mismatch' };
    }
    const expected = this.sm.get(`bridge:${tokenId}`);
    if (!expected || !secret) {
      this.stats.tokenRejections++;
      return { ok: false, reason: 'secret_missing' };
    }
    let valid = false;
    try {
      const a = Buffer.from(expected);
      const b = Buffer.from(secret);
      valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    } catch { valid = false; }
    if (!valid) {
      this.stats.tokenRejections++;
      this.stats.blockedAttempts++;
      this._audit('reject_secret', { tokenId, clientIp });
      return { ok: false, reason: 'bad_secret' };
    }

    meta.used = true;
    if (meta.singleUse) {
      // teniamo l'entry per logging finché non scade, ma il secret lo rimuoviamo
      this.sm.delete(`bridge:${tokenId}`);
    }
    this.stats.activeSessions++;
    this._audit('redeem_ok', { tokenId, kind: meta.kind, targetIp: meta.targetIp });
    return { ok: true, meta };
  }

  closeSession(tokenId) {
    const m = this.tokens.get(tokenId);
    if (!m) return;
    this.stats.activeSessions = Math.max(0, this.stats.activeSessions - 1);
    this._audit('session_closed', { tokenId, kind: m.kind });
  }

  revoke(tokenId) {
    this._delete(tokenId);
    this._audit('revoked', { tokenId });
  }

  _delete(id) {
    this.tokens.delete(id);
    this.sm.delete(`bridge:${id}`);
  }

  _gc() {
    const now = Date.now();
    for (const [id, m] of this.tokens) {
      if (now > m.expiresAt + 60000) this._delete(id);
    }
    if (this.audit.length > 500) this.audit = this.audit.slice(-500);
  }

  _audit(event, data) {
    const entry = { event, t: new Date().toISOString(), ...data };
    this.audit.push(entry);
    try { this.logger.info?.('[BridgeToken] ' + event, data); } catch {}
  }

  getReport() {
    return {
      bridge_blocked_attempts: this.stats.blockedAttempts,
      bridge_token_rejections: this.stats.tokenRejections,
      bridge_ip_pinning_violations: this.stats.ipPinningViolations,
      bridge_rate_limited: this.stats.rateLimited,
      bridge_active_sessions: this.stats.activeSessions,
      recent_audit: this.audit.slice(-50),
    };
  }

  resetStats() {
    this.stats.issued = 0;
    this.stats.blockedAttempts = 0;
    this.stats.tokenRejections = 0;
    this.stats.ipPinningViolations = 0;
    this.stats.rateLimited = 0;
    this.audit = [];
  }

  destroy() {
    if (this._gcTimer) clearInterval(this._gcTimer);
    for (const id of Array.from(this.tokens.keys())) this._delete(id);
  }
}

module.exports = { BridgeTokenManager };
