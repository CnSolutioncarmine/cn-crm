/**
 * Advanced Proxy Module v1.0 — YARP-like Reverse Proxy
 * 
 * Inspired by MPS Monitor's YARP reverse proxy:
 * - Stream-based forwarding (no full buffering)
 * - Response caching with TTL
 * - Path-based routing with granular whitelist
 * - Request queuing with priority
 * - Audit logging for compliance
 * - Rate limiting per target IP
 * - Content-type aware response handling
 */

const http = require('http');
const https = require('https');
const { EventEmitter } = require('events');

const DEFAULT_TIMEOUT_MS = 15000;
const DEFAULT_MAX_RESPONSE_SIZE = 1024 * 1024; // 1MB (up from 500KB)
const CACHE_TTL_MS = 30 * 1000; // 30s cache for static pages
const MAX_CONCURRENT_REQUESTS = 5;
const RATE_LIMIT_PER_IP = 30; // max 30 req/min per target IP

// v5.0.1: HTTPS agent that ignores self-signed certs (printers always have them)
const insecureHttpsAgent = new https.Agent({ rejectUnauthorized: false, keepAlive: true });

// Extended whitelist with more device web interfaces
const PATH_WHITELIST = [
  // Generic
  '/', '/index.html', '/index.htm', '/status.html', '/status.htm',
  // Toshiba TopAccess
  '/TopAccess/', '/PRESENTATION/',
  // HP
  '/hp/device/', '/DevMgmt/', '/IoMgmt/',
  // Kyocera
  '/startwlm/', '/js/', '/css/',
  // Ricoh/Gestetner
  '/web/', '/websys/',
  // Xerox
  '/general/', '/properties/', '/status/',
  // Canon
  '/rps/', '/timg.cgi/',
  // Epson
  '/PRESENTATION/ADVANCED/',
  // Brother
  '/general/status.html', '/general/information.html',
  // Konica Minolta
  '/wcd/', '/p/',
  // Samsung
  '/sws/', '/sec/',
  // Lexmark
  '/cgi-bin/', '/webconfig/',
  // Static assets (for device UIs)
  '/images/', '/img/', '/icons/', '/favicon.ico',
];

// Content types we allow through
const ALLOWED_CONTENT_TYPES = [
  'text/html', 'text/plain', 'text/xml', 'text/css',
  'application/json', 'application/xml', 'application/xhtml+xml',
  'image/png', 'image/jpeg', 'image/gif', 'image/svg+xml', 'image/x-icon',
];

class ProxyModule extends EventEmitter {
  constructor(options = {}) {
    super();
    this.timeout = options.timeout || DEFAULT_TIMEOUT_MS;
    this.maxResponseSize = options.maxResponseSize || DEFAULT_MAX_RESPONSE_SIZE;
    this.maxConcurrent = options.maxConcurrent || MAX_CONCURRENT_REQUESTS;
    
    // Response cache: key = `${ip}:${path}`, value = { data, contentType, cachedAt }
    this._cache = new Map();
    this._cacheTTL = options.cacheTTL || CACHE_TTL_MS;
    
    // Active request tracking
    this._activeRequests = 0;
    this._requestQueue = []; // { req, resolve, reject, priority }
    
    // Rate limiting per IP
    this._rateLimits = new Map(); // ip -> { count, resetAt }
    
    // Audit log
    this._auditLog = [];
    this._maxAuditEntries = 1000;
    
    // Stats
    this._stats = {
      total_requests: 0,
      cache_hits: 0,
      cache_misses: 0,
      errors: 0,
      rate_limited: 0,
      bytes_transferred: 0,
      avg_response_ms: 0,
      _responseTimes: [],
    };
  }

  /**
   * Check if a path is allowed
   */
  isPathAllowed(targetPath) {
    if (!targetPath) return false;
    return PATH_WHITELIST.some(prefix => targetPath.startsWith(prefix));
  }

  /**
   * Fetch a page from a device (with caching, rate limiting, queueing)
   */
  async fetch(targetIp, targetPath = '/', options = {}) {
    const requestId = options.requestId || `req-${Date.now()}`;
    const priority = options.priority || 0;
    const noCache = options.noCache || false;
    const createdAt = options.createdAt;

    this._stats.total_requests++;

    // 1. Path whitelist check
    if (!this.isPathAllowed(targetPath)) {
      const error = `Path not whitelisted: ${targetPath}`;
      this._audit(requestId, targetIp, targetPath, 'blocked', error);
      throw new Error(error);
    }

    // 2. Request TTL is enforced server-side when polling pending proxy jobs.
    // Avoid duplicating that check locally because agent/server clock skew can
    // cause fresh requests to be rejected immediately. Keep createdAt available
    // for auditing/future diagnostics, but do not expire here.

    // 3. Rate limiting per target IP
    if (!this._checkRateLimit(targetIp)) {
      this._stats.rate_limited++;
      const error = `Rate limit exceeded for ${targetIp}`;
      this._audit(requestId, targetIp, targetPath, 'rate_limited', error);
      throw new Error(error);
    }

    // 4. Cache check
    if (!noCache) {
      const cached = this._getCached(targetIp, targetPath);
      if (cached) {
        this._stats.cache_hits++;
        this._audit(requestId, targetIp, targetPath, 'cache_hit', null, cached.data.length);
        return {
          html: cached.data,
          contentType: cached.contentType,
          fromCache: true,
          responseSize: cached.data.length,
          durationMs: 0,
        };
      }
    }
    this._stats.cache_misses++;

    // 5. Queue if too many concurrent requests
    if (this._activeRequests >= this.maxConcurrent) {
      return new Promise((resolve, reject) => {
        this._requestQueue.push({ 
          fn: () => this._doFetch(requestId, targetIp, targetPath),
          resolve, reject, priority 
        });
        // Sort by priority (higher first)
        this._requestQueue.sort((a, b) => b.priority - a.priority);
      });
    }

    return this._doFetch(requestId, targetIp, targetPath);
  }

  /**
   * Actual HTTP fetch with streaming
   */
  async _doFetch(requestId, targetIp, targetPath) {
    this._activeRequests++;
    const startMs = Date.now();

    // v5.0.1: try HTTP first; if it returns a redirect to HTTPS or fails, retry with HTTPS
    const tryFetch = (protocol) => new Promise((resolve, reject) => {
      const isHttps = protocol === 'https';
      const targetUrl = `${protocol}://${targetIp}${targetPath}`;
      const lib = isHttps ? https : http;
      const opts = { timeout: this.timeout };
      if (isHttps) opts.agent = insecureHttpsAgent;

      const req = lib.get(targetUrl, opts, (res) => {
        // v5.0.1: handle 301/302/307/308 redirect to HTTPS
        if ([301, 302, 307, 308].includes(res.statusCode) && res.headers.location) {
          const loc = res.headers.location;
          if (loc.startsWith('https://') && !isHttps) {
            req.destroy();
            return reject({ __redirect: 'https' });
          }
        }

        const contentType = res.headers['content-type'] || 'text/html';
        const baseType = contentType.split(';')[0].trim().toLowerCase();
        const isAllowed = ALLOWED_CONTENT_TYPES.some(t => baseType.startsWith(t));
        if (!isAllowed) {
          req.destroy();
          reject(new Error(`Content type not allowed: ${contentType}`));
          return;
        }

        const chunks = [];
        let totalSize = 0;
        res.on('data', (chunk) => {
          totalSize += chunk.length;
          if (totalSize > this.maxResponseSize) {
            req.destroy();
            reject(new Error(`Response too large (>${Math.round(this.maxResponseSize / 1024)}KB)`));
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () => {
          const data = Buffer.concat(chunks).toString('utf8');
          resolve({ data, contentType: baseType, statusCode: res.statusCode });
        });
        res.on('error', reject);
      });
      req.on('error', reject);
      req.on('timeout', () => { req.destroy(); reject(new Error('Connection timeout')); });
    });

    try {
      let result;
      try {
        result = await tryFetch('http');
      } catch (err) {
        if (err && err.__redirect === 'https') {
          result = await tryFetch('https');
        } else {
          // Try HTTPS as last resort if HTTP failed (timeout / refused)
          try {
            result = await tryFetch('https');
          } catch {
            throw err;
          }
        }
      }

      const durationMs = Date.now() - startMs;
      
      // Update stats
      this._stats.bytes_transferred += result.data.length;
      this._stats._responseTimes.push(durationMs);
      if (this._stats._responseTimes.length > 100) this._stats._responseTimes.shift();
      this._stats.avg_response_ms = Math.round(
        this._stats._responseTimes.reduce((a, b) => a + b, 0) / this._stats._responseTimes.length
      );

      // Cache the response (only successful HTML/text)
      if (result.statusCode === 200 && (result.contentType.startsWith('text/') || result.contentType.includes('json'))) {
        this._setCache(targetIp, targetPath, result.data, result.contentType);
      }

      this._audit(requestId, targetIp, targetPath, 'success', null, result.data.length, durationMs);

      this.emit('request-complete', { requestId, targetIp, targetPath, durationMs, size: result.data.length });

      return {
        html: result.data,
        contentType: result.contentType,
        fromCache: false,
        responseSize: result.data.length,
        durationMs,
        statusCode: result.statusCode,
      };
    } catch (err) {
      this._stats.errors++;
      this._audit(requestId, targetIp, targetPath, 'error', err.message);
      this.emit('request-error', { requestId, targetIp, targetPath, error: err.message });
      throw err;
    } finally {
      this._activeRequests--;
      this._processQueue();
    }
  }

  /**
   * Process queued requests
   */
  _processQueue() {
    if (this._requestQueue.length === 0 || this._activeRequests >= this.maxConcurrent) return;
    
    const next = this._requestQueue.shift();
    next.fn().then(next.resolve).catch(next.reject);
  }

  // ==================== CACHE ====================

  _getCached(ip, path) {
    const key = `${ip}:${path}`;
    const entry = this._cache.get(key);
    if (!entry) return null;
    if (Date.now() - entry.cachedAt > this._cacheTTL) {
      this._cache.delete(key);
      return null;
    }
    return entry;
  }

  _setCache(ip, path, data, contentType) {
    const key = `${ip}:${path}`;
    this._cache.set(key, { data, contentType, cachedAt: Date.now() });
    
    // Evict old entries if cache grows too large
    if (this._cache.size > 200) {
      const oldest = [...this._cache.entries()]
        .sort((a, b) => a[1].cachedAt - b[1].cachedAt)
        .slice(0, 50);
      for (const [k] of oldest) this._cache.delete(k);
    }
  }

  clearCache(ip) {
    if (ip) {
      for (const key of this._cache.keys()) {
        if (key.startsWith(`${ip}:`)) this._cache.delete(key);
      }
    } else {
      this._cache.clear();
    }
  }

  // ==================== RATE LIMITING ====================

  _checkRateLimit(ip) {
    const now = Date.now();
    let entry = this._rateLimits.get(ip);
    if (!entry || now > entry.resetAt) {
      entry = { count: 0, resetAt: now + 60000 };
      this._rateLimits.set(ip, entry);
    }
    entry.count++;
    return entry.count <= RATE_LIMIT_PER_IP;
  }

  // ==================== AUDIT ====================

  _audit(requestId, targetIp, targetPath, status, error, responseSize, durationMs) {
    const entry = {
      request_id: requestId,
      target_ip: targetIp,
      target_path: targetPath,
      status,
      error: error || null,
      response_size: responseSize || 0,
      duration_ms: durationMs || 0,
      timestamp: new Date().toISOString(),
    };
    this._auditLog.push(entry);
    if (this._auditLog.length > this._maxAuditEntries) {
      this._auditLog = this._auditLog.slice(-500);
    }
  }

  getAuditLog(limit = 50) {
    return this._auditLog.slice(-limit);
  }

  getStats() {
    return {
      total_requests: this._stats.total_requests,
      cache_hits: this._stats.cache_hits,
      cache_misses: this._stats.cache_misses,
      cache_hit_rate: this._stats.total_requests > 0 
        ? Math.round((this._stats.cache_hits / this._stats.total_requests) * 100) + '%' 
        : '0%',
      errors: this._stats.errors,
      rate_limited: this._stats.rate_limited,
      bytes_transferred: this._stats.bytes_transferred,
      avg_response_ms: this._stats.avg_response_ms,
      active_requests: this._activeRequests,
      queued_requests: this._requestQueue.length,
      cache_entries: this._cache.size,
    };
  }
}

module.exports = { ProxyModule };
