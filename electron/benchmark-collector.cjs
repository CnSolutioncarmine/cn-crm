/**
 * Benchmark Collector — Sprint 5 v4.8.0 (Group D)
 *
 * Raccoglie KPI ANONIMI dal parco macchine locale per alimentare i benchmark
 * cross-client lato server. NIENTE dati identificativi del cliente vengono
 * inviati: solo aggregati per categoria/brand/modello.
 *
 * Esempi di KPI:
 *   - Pagine/mese per modello
 *   - MTBF (Mean Time Between Failures) per modello
 *   - Uptime % per categoria
 *   - Cost-per-page stimato
 *   - Energia kWh/pagina
 */
const crypto = require('crypto');

class BenchmarkCollector {
  constructor(service) {
    this.service = service;
  }

  /**
   * @param {object} params
   *   { devices: [{brand, model, category, pages_30d, errors_30d, uptime_pct,
   *                avg_kwh_per_page?, cost_per_page?}] }
   */
  async collect(params = {}) {
    const { devices = [] } = params;
    if (!Array.isArray(devices) || devices.length === 0) {
      return { count: 0, snapshot: {} };
    }

    // Aggregazione per (brand|model|category)
    const groups = new Map();
    for (const d of devices) {
      const key = `${d.brand || 'unknown'}|${d.model || 'unknown'}|${d.category || 'unknown'}`;
      if (!groups.has(key)) {
        groups.set(key, {
          brand: d.brand || 'unknown',
          model: d.model || 'unknown',
          category: d.category || 'unknown',
          sample_count: 0,
          pages_30d: [],
          errors_30d: [],
          uptime_pct: [],
          kwh_per_page: [],
          cost_per_page: [],
        });
      }
      const g = groups.get(key);
      g.sample_count++;
      if (d.pages_30d != null) g.pages_30d.push(d.pages_30d);
      if (d.errors_30d != null) g.errors_30d.push(d.errors_30d);
      if (d.uptime_pct != null) g.uptime_pct.push(d.uptime_pct);
      if (d.avg_kwh_per_page != null) g.kwh_per_page.push(d.avg_kwh_per_page);
      if (d.cost_per_page != null) g.cost_per_page.push(d.cost_per_page);
    }

    // Riduzione a statistiche descrittive
    const snapshot = Array.from(groups.values()).map((g) => ({
      brand: g.brand,
      model: g.model,
      category: g.category,
      sample_count: g.sample_count,
      pages_30d: this._stats(g.pages_30d),
      errors_30d: this._stats(g.errors_30d),
      uptime_pct: this._stats(g.uptime_pct),
      kwh_per_page: this._stats(g.kwh_per_page),
      cost_per_page: this._stats(g.cost_per_page),
    }));

    // Hash del fingerprint dell'agent per consentire deduplica server-side
    // SENZA esporre l'agent_id reale
    const agentHash = crypto.createHash('sha256')
      .update(String(this.service?.agentInstanceId || 'unknown'))
      .digest('hex')
      .slice(0, 16);

    return {
      submitted_at: new Date().toISOString(),
      agent_hash: agentHash,
      sample_size: devices.length,
      groups_count: snapshot.length,
      snapshot,
    };
  }

  _stats(arr) {
    if (!arr || arr.length === 0) return null;
    const sorted = [...arr].sort((a, b) => a - b);
    const sum = sorted.reduce((s, x) => s + x, 0);
    const mean = sum / sorted.length;
    const variance = sorted.reduce((s, x) => s + (x - mean) ** 2, 0) / sorted.length;
    return {
      n: sorted.length,
      min: Number(sorted[0].toFixed(3)),
      max: Number(sorted[sorted.length - 1].toFixed(3)),
      mean: Number(mean.toFixed(3)),
      median: Number(sorted[Math.floor(sorted.length / 2)].toFixed(3)),
      p25: Number(sorted[Math.floor(sorted.length * 0.25)].toFixed(3)),
      p75: Number(sorted[Math.floor(sorted.length * 0.75)].toFixed(3)),
      stddev: Number(Math.sqrt(variance).toFixed(3)),
    };
  }
}

module.exports = { BenchmarkCollector };
