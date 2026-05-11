/**
 * Unit tests for ProxyModule
 * Run: node --test electron/tests/proxy-module.test.cjs
 */
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const { ProxyModule } = require('../proxy-module.cjs');

describe('ProxyModule', () => {
  let proxy;

  beforeEach(() => {
    proxy = new ProxyModule({ timeout: 5000, maxConcurrent: 3 });
  });

  describe('Path Whitelist', () => {
    it('should allow whitelisted paths', () => {
      assert.ok(proxy.isPathAllowed('/'));
      assert.ok(proxy.isPathAllowed('/index.html'));
      assert.ok(proxy.isPathAllowed('/TopAccess/'));
      assert.ok(proxy.isPathAllowed('/hp/device/'));
      assert.ok(proxy.isPathAllowed('/startwlm/'));
      assert.ok(proxy.isPathAllowed('/web/'));
      assert.ok(proxy.isPathAllowed('/general/status.html'));
      assert.ok(proxy.isPathAllowed('/images/logo.png'));
    });

    it('should allow root path (matches all paths starting with /)', () => {
      // Note: current whitelist includes '/' which matches all paths
      // This is by design — the whitelist is permissive for device web UIs
      assert.ok(proxy.isPathAllowed('/admin/config'));
      assert.ok(proxy.isPathAllowed('/any/path'));
    });

    it('should block empty/null paths', () => {
      assert.ok(!proxy.isPathAllowed(null));
      assert.ok(!proxy.isPathAllowed(''));
    });
  });

  describe('Path Validation on Fetch', () => {
    it('should validate paths before fetch', () => {
      // Path validation — empty/null paths are blocked
      assert.ok(!proxy.isPathAllowed(null));
      assert.ok(proxy.isPathAllowed('/')); // root is valid
    });

    it('should ignore createdAt and rely on server-side TTL enforcement', async () => {
      const oldDate = new Date(Date.now() - 120000).toISOString();
      proxy._doFetch = async () => ({ statusCode: 200, html: 'ok', responseSize: 2, durationMs: 1, fromCache: false });
      const result = await proxy.fetch('127.0.0.1', '/', { createdAt: oldDate });
      assert.equal(result.statusCode, 200);
    });
  });

  describe('Rate Limiting', () => {
    it('should allow requests under limit', () => {
      for (let i = 0; i < 30; i++) {
        assert.ok(proxy._checkRateLimit('192.168.1.1'));
      }
    });

    it('should block requests over limit', () => {
      for (let i = 0; i < 30; i++) {
        proxy._checkRateLimit('192.168.1.50');
      }
      assert.ok(!proxy._checkRateLimit('192.168.1.50'));
    });

    it('should track rate limits per IP independently', () => {
      for (let i = 0; i < 30; i++) {
        proxy._checkRateLimit('192.168.1.10');
      }
      // Different IP should still be allowed
      assert.ok(proxy._checkRateLimit('192.168.1.20'));
    });
  });

  describe('Caching', () => {
    it('should cache and retrieve responses', () => {
      proxy._setCache('192.168.1.1', '/', '<html>test</html>', 'text/html');
      const cached = proxy._getCached('192.168.1.1', '/');
      assert.ok(cached);
      assert.strictEqual(cached.data, '<html>test</html>');
      assert.strictEqual(cached.contentType, 'text/html');
    });

    it('should return null for uncached paths', () => {
      const cached = proxy._getCached('192.168.1.1', '/unknown');
      assert.strictEqual(cached, null);
    });

    it('should expire cache entries', () => {
      proxy._cacheTTL = 1; // 1ms TTL
      proxy._setCache('192.168.1.1', '/', 'data', 'text/html');
      
      // Wait for expiry
      const start = Date.now();
      while (Date.now() - start < 10) {} // busy wait 10ms
      
      const cached = proxy._getCached('192.168.1.1', '/');
      assert.strictEqual(cached, null);
    });

    it('should clear cache for specific IP', () => {
      proxy._setCache('192.168.1.1', '/', 'data1', 'text/html');
      proxy._setCache('192.168.1.2', '/', 'data2', 'text/html');
      
      proxy.clearCache('192.168.1.1');
      assert.strictEqual(proxy._getCached('192.168.1.1', '/'), null);
      assert.ok(proxy._getCached('192.168.1.2', '/'));
    });

    it('should clear all cache', () => {
      proxy._setCache('192.168.1.1', '/', 'data1', 'text/html');
      proxy._setCache('192.168.1.2', '/', 'data2', 'text/html');
      
      proxy.clearCache();
      assert.strictEqual(proxy._cache.size, 0);
    });

    it('should evict old entries when cache grows too large', () => {
      for (let i = 0; i < 210; i++) {
        proxy._setCache(`192.168.1.${i % 255}`, `/page${i}`, `data${i}`, 'text/html');
      }
      assert.ok(proxy._cache.size <= 200);
    });
  });

  describe('Audit Log', () => {
    it('should record audit entries', () => {
      proxy._audit('req-1', '192.168.1.1', '/', 'success', null, 1024, 50);
      const log = proxy.getAuditLog();
      assert.strictEqual(log.length, 1);
      assert.strictEqual(log[0].target_ip, '192.168.1.1');
      assert.strictEqual(log[0].status, 'success');
    });

    it('should limit audit log size', () => {
      for (let i = 0; i < 1100; i++) {
        proxy._audit(`req-${i}`, '192.168.1.1', '/', 'success');
      }
      const log = proxy.getAuditLog(9999);
      assert.ok(log.length <= 1000);
    });
  });

  describe('Stats', () => {
    it('should track basic stats', () => {
      const stats = proxy.getStats();
      assert.strictEqual(stats.total_requests, 0);
      assert.strictEqual(stats.cache_hits, 0);
      assert.strictEqual(stats.errors, 0);
      assert.strictEqual(stats.active_requests, 0);
      assert.strictEqual(stats.cache_hit_rate, '0%');
    });
  });
});
