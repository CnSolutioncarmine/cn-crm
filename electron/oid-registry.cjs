/**
 * OID Registry — Dynamic OID management inspired by MPS Monitor DCA 4.1.9
 * 
 * v4.3.6: Full command_type support (Get/Walk/GetThenWalk).
 * Agent fetches OID tables per brand/model and executes the correct
 * SNMP command type for each OID, exactly like MPS Monitor.
 */

const fetch = require('node-fetch');

const SUPABASE_URL = 'https://rfkvdqxtgozshtmypwis.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJma3ZkcXh0Z296c2h0bXlwd2lzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MjIxNzUsImV4cCI6MjA4MzE5ODE3NX0.dWU3uqpVbaVwXq-iwgXliy1ahfJsKeEtX_o-3TIylNM';

class OIDRegistry {
  constructor(localDb) {
    this.db = localDb;
    this._oidMappings = []; // flat list from backend
    this._macPrefixes = new Map();
    this._lastFetch = null;
    this._fetchIntervalMs = 60 * 60 * 1000;
  }

  async init() {
    const cached = this.db.getConfig('oid_registry_v3_cache');
    if (cached && Array.isArray(cached)) {
      this._oidMappings = cached;
    }

    const macCache = this.db.getConfig('mac_prefix_cache');
    if (macCache && typeof macCache === 'object') {
      for (const [prefix, brand] of Object.entries(macCache)) {
        this._macPrefixes.set(prefix.toUpperCase(), brand);
      }
    }

    this._fetchAll().catch(err => {
      console.warn('[OIDRegistry] Background fetch failed:', err.message);
    });
  }

  /**
   * Get OID commands to execute for a brand/category.
   * Returns array of { oid, command_type, field_name, value_type, priority }
   * matching MPS Monitor's OidItem structure.
   */
  getOIDCommands(brand, model, category = 'all') {
    if (!brand) brand = '*';
    const b = brand.toLowerCase();
    const m = (model || '*').toLowerCase();

    return this._oidMappings
      .filter(mapping => {
        // Match brand: exact or wildcard
        const brandMatch = mapping.brand === '*' || mapping.brand.toLowerCase() === b;
        if (!brandMatch) return false;

        // Match category
        if (category !== 'all' && mapping.category !== category) return false;

        // Match model pattern
        if (mapping.model_pattern && mapping.model_pattern !== '*') {
          const pattern = mapping.model_pattern.toLowerCase();
          if (pattern.endsWith('*')) {
            if (!m.startsWith(pattern.slice(0, -1))) return false;
          } else if (pattern !== m) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => (b.priority || 0) - (a.priority || 0))
      .map(m => ({
        oid: m.oid,
        command_type: m.command_type || 'Get',
        field_name: m.field_name,
        value_type: m.value_type || 'string',
        priority: m.priority || 0,
        category: m.category,
        brand: m.brand,
        description: m.description,
      }));
  }

  /**
   * Get all unique brands in the registry
   */
  getRegisteredBrands() {
    const brands = new Set();
    for (const m of this._oidMappings) {
      if (m.brand !== '*') brands.add(m.brand.toLowerCase());
    }
    return [...brands];
  }

  /**
   * Get enterprise OIDs for a specific brand (meters + supplies + attributes)
   */
  getEnterpriseOIDsForBrand(brand) {
    return this.getOIDCommands(brand, '*', 'all')
      .filter(cmd => cmd.brand !== '*'); // Only brand-specific, not RFC standard
  }

  detectBrandByMAC(macAddress) {
    if (!macAddress) return null;
    const normalized = macAddress.toUpperCase().replace(/-/g, ':');
    const prefix = normalized.substring(0, 8);
    return this._macPrefixes.get(prefix) || null;
  }

  needsRefresh() {
    if (!this._lastFetch) return true;
    return (Date.now() - this._lastFetch) > this._fetchIntervalMs;
  }

  async _fetchAll() {
    try {
      await Promise.all([
        this._fetchOIDRegistry(),
        this._fetchMACPrefixes(),
      ]);
      this._lastFetch = Date.now();
    } catch (err) {
      console.error('[OIDRegistry] Fetch error:', err.message);
    }
  }

  async _fetchOIDRegistry() {
    const url = `${SUPABASE_URL}/rest/v1/oid_registry?is_active=eq.true&select=oid,brand,model_pattern,field_name,value_type,priority,category,command_type,transform_rule,description&order=priority.desc`;
    const res = await fetch(url, {
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
      },
    });
    if (!res.ok) throw new Error(`OID registry fetch failed: ${res.status}`);
    
    const mappings = await res.json();
    this._oidMappings = mappings;

    this.db.setConfig('oid_registry_v3_cache', mappings);
    console.log(`[OIDRegistry] Loaded ${mappings.length} OID mappings (with command_type) from backend`);
  }

  async _fetchMACPrefixes() {
    try {
      const url = `${SUPABASE_URL}/rest/v1/mac_prefix_brands?select=mac_prefix,brand`;
      const res = await fetch(url, {
        headers: {
          'apikey': SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        },
      });
      if (!res.ok) {
        console.log('[OIDRegistry] MAC prefix table not available, using local cache');
        return;
      }
      
      const prefixes = await res.json();
      const macObj = {};
      for (const p of prefixes) {
        const normalized = p.mac_prefix.toUpperCase();
        this._macPrefixes.set(normalized, p.brand);
        macObj[normalized] = p.brand;
      }
      if (Object.keys(macObj).length > 0) {
        this.db.setConfig('mac_prefix_cache', macObj);
      }
      console.log(`[OIDRegistry] Loaded ${prefixes.length} MAC prefixes from backend`);
    } catch (err) {
      console.log('[OIDRegistry] MAC prefix fetch skipped:', err.message);
    }
  }

  async refreshIfNeeded() {
    if (this.needsRefresh()) {
      await this._fetchAll();
    }
  }

  getStats() {
    const categories = {};
    for (const m of this._oidMappings) {
      categories[m.category] = (categories[m.category] || 0) + 1;
    }
    return {
      total_mappings: this._oidMappings.length,
      brands: new Set(this._oidMappings.map(m => m.brand)).size,
      mac_prefixes: this._macPrefixes.size,
      categories,
      last_fetch: this._lastFetch ? new Date(this._lastFetch).toISOString() : null,
    };
  }
}

module.exports = { OIDRegistry };
