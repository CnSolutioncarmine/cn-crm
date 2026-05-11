/**
 * Unit tests for SecurityManager
 * Run: node --test electron/tests/security.test.cjs
 */
const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert');
const { SecurityManager } = require('../security.cjs');

describe('SecurityManager', () => {
  let security;

  beforeEach(() => {
    security = new SecurityManager();
  });

  describe('HMAC', () => {
    it('should initialize with provided secret', () => {
      const secret = security.init('test-secret');
      assert.strictEqual(secret, 'test-secret');
    });

    it('should generate random secret when none provided', () => {
      const secret = security.init(null);
      assert.ok(secret);
      assert.strictEqual(secret.length, 64); // 32 bytes hex
    });

    it('should sign payload deterministically', () => {
      security.init('test-secret');
      const sig1 = security.signPayload({ data: 'hello' });
      const sig2 = security.signPayload({ data: 'hello' });
      assert.strictEqual(sig1, sig2);
    });

    it('should produce different signatures for different data', () => {
      security.init('test-secret');
      const sig1 = security.signPayload('hello');
      const sig2 = security.signPayload('world');
      assert.notStrictEqual(sig1, sig2);
    });

    it('should verify valid signature', () => {
      security.init('test-secret');
      const sig = security.signPayload('hello');
      assert.ok(security.verifySignature('hello', sig));
    });

    it('should reject invalid signature', () => {
      security.init('test-secret');
      assert.ok(!security.verifySignature('hello', 'invalid'));
    });

    it('should return null signature without init', () => {
      const sig = security.signPayload('hello');
      assert.strictEqual(sig, null);
    });
  });

  describe('AES-256-GCM Encryption', () => {
    it('should encrypt and decrypt string', () => {
      const plaintext = 'Hello, World!';
      const encrypted = security.encrypt(plaintext);
      assert.ok(encrypted);
      assert.notStrictEqual(encrypted, plaintext);
      
      const decrypted = security.decrypt(encrypted);
      assert.strictEqual(decrypted, plaintext);
    });

    it('should encrypt and decrypt JSON object', () => {
      const data = { api_key: 'secret123', token: 'abc' };
      const encrypted = security.encrypt(data);
      const decrypted = JSON.parse(security.decrypt(encrypted));
      assert.deepStrictEqual(decrypted, data);
    });

    it('should produce different ciphertexts for same plaintext', () => {
      const plaintext = 'same data';
      const enc1 = security.encrypt(plaintext);
      const enc2 = security.encrypt(plaintext);
      assert.notStrictEqual(enc1, enc2); // different salt/IV each time
    });

    it('should fail decryption with tampered data', () => {
      const encrypted = security.encrypt('test');
      const tampered = Buffer.from(encrypted, 'base64');
      tampered[10] ^= 0xFF; // flip a byte
      
      assert.throws(() => {
        security.decrypt(tampered.toString('base64'));
      });
    });

    it('should handle empty string encryption', () => {
      const encrypted = security.encrypt('');
      const decrypted = security.decrypt(encrypted);
      assert.strictEqual(decrypted, '');
    });

    it('should handle large data', () => {
      const large = 'x'.repeat(100000);
      const encrypted = security.encrypt(large);
      const decrypted = security.decrypt(encrypted);
      assert.strictEqual(decrypted, large);
    });
  });

  describe('Config Encryption', () => {
    it('should encrypt and decrypt config', () => {
      const config = { db_password: 'secret', api_key: '12345' };
      const encrypted = security.encryptConfig(config);
      const decrypted = security.decryptConfig(encrypted);
      assert.deepStrictEqual(decrypted, config);
    });
  });

  describe('Rate Limiting', () => {
    it('should allow requests under limit', () => {
      for (let i = 0; i < 5; i++) {
        assert.ok(security.checkRateLimit('test-endpoint', 10));
      }
    });

    it('should block requests over limit', () => {
      for (let i = 0; i < 3; i++) {
        security.checkRateLimit('test-endpoint-2', 3);
      }
      assert.ok(!security.checkRateLimit('test-endpoint-2', 3));
    });

    it('should provide rate limit status', () => {
      security.checkRateLimit('status-test', 10);
      security.checkRateLimit('status-test', 10);
      
      const status = security.getRateLimitStatus('status-test');
      assert.strictEqual(status.used, 2);
      assert.strictEqual(status.remaining, 58); // default 60 - 2
    });

    it('should return full remaining for unknown endpoint', () => {
      const status = security.getRateLimitStatus('unknown');
      assert.strictEqual(status.remaining, 60);
    });
  });

  describe('Utilities', () => {
    it('should generate activation token in correct format', () => {
      const token = SecurityManager.generateActivationToken();
      assert.ok(token.includes('-'));
      assert.strictEqual(token.length, 9); // 4 + '-' + 4
    });

    it('should generate random tokens', () => {
      const t1 = SecurityManager.generateToken();
      const t2 = SecurityManager.generateToken();
      assert.notStrictEqual(t1, t2);
      assert.strictEqual(t1.length, 64); // 32 bytes hex
    });

    it('should hash data consistently', () => {
      const h1 = SecurityManager.hash('test');
      const h2 = SecurityManager.hash('test');
      assert.strictEqual(h1, h2);
    });
  });
});
