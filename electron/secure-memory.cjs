/**
 * Secure Memory — v4.9.0
 *
 * Cifra in RAM dati sensibili (cookie scraper, sessioni TopAccess, token bridge)
 * usando AES-256-GCM con chiave random per-process. Alla chiusura zeroizza tutti
 * i buffer chiave per evitare residui in memoria/swap/dump.
 *
 * Uso:
 *   const sm = new SecureMemory();
 *   sm.set('toshiba:192.168.1.241:cookie', 'session=abc');
 *   const v = sm.get('toshiba:192.168.1.241:cookie');
 *   sm.delete(...); sm.wipeAll();
 */

const crypto = require('crypto');

const ALG = 'aes-256-gcm';
const IV_LEN = 12;

function zeroize(buf) {
  if (Buffer.isBuffer(buf)) buf.fill(0);
}

class SecureMemory {
  constructor() {
    this._key = crypto.randomBytes(32); // chiave per-process, mai persistita
    this._store = new Map();             // key -> { iv, tag, data, expiresAt }
    this._encryptedCount = 0;
    this._zeroizationRuns = 0;

    // Hook shutdown per wipe
    this._installExitHandlers();
  }

  /** @param {string} key @param {string} plaintext @param {number} [ttlMs] */
  set(key, plaintext, ttlMs = 0) {
    if (typeof plaintext !== 'string') plaintext = String(plaintext);
    const iv = crypto.randomBytes(IV_LEN);
    const cipher = crypto.createCipheriv(ALG, this._key, iv);
    const data = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    // Wipe entry esistente se presente
    this._wipeEntry(key);
    this._store.set(key, {
      iv, tag, data,
      expiresAt: ttlMs > 0 ? Date.now() + ttlMs : 0,
    });
    this._encryptedCount++;
  }

  /** @returns {string|null} */
  get(key) {
    const entry = this._store.get(key);
    if (!entry) return null;
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      this._wipeEntry(key);
      return null;
    }
    try {
      const decipher = crypto.createDecipheriv(ALG, this._key, entry.iv);
      decipher.setAuthTag(entry.tag);
      const out = Buffer.concat([decipher.update(entry.data), decipher.final()]);
      const str = out.toString('utf8');
      zeroize(out);
      return str;
    } catch {
      this._wipeEntry(key);
      return null;
    }
  }

  has(key) {
    const e = this._store.get(key);
    if (!e) return false;
    if (e.expiresAt && Date.now() > e.expiresAt) { this._wipeEntry(key); return false; }
    return true;
  }

  delete(key) { this._wipeEntry(key); }

  _wipeEntry(key) {
    const e = this._store.get(key);
    if (!e) return;
    zeroize(e.iv); zeroize(e.tag); zeroize(e.data);
    this._store.delete(key);
  }

  wipeAll() {
    for (const k of Array.from(this._store.keys())) this._wipeEntry(k);
    this._zeroizationRuns++;
  }

  /** Zeroizza chiave master (chiamare solo a shutdown) */
  destroy() {
    this.wipeAll();
    zeroize(this._key);
  }

  getStats() {
    return {
      cookies_encrypted_count: this._encryptedCount,
      zeroization_runs: this._zeroizationRuns,
      active_entries: this._store.size,
    };
  }

  _installExitHandlers() {
    if (this._installed) return;
    this._installed = true;
    const wipe = () => { try { this.destroy(); } catch {} };
    process.once('exit', wipe);
    process.once('SIGINT', wipe);
    process.once('SIGTERM', wipe);
    process.once('beforeExit', wipe);
  }
}

module.exports = { SecureMemory };
