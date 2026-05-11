/**
 * Predictive Supply Forecaster — Sprint 5 v4.8.0 (Group D)
 *
 * Predice quando un toner/drum/waste si esaurirà combinando:
 *   - Trend di consumo lineare degli ultimi N giorni (regressione semplice)
 *   - Velocità di stampa media settimanale
 *   - Soglia di pre-warning configurabile (default 15%)
 *
 * Genera proposte di "auto-order" che vengono inviate al backend per validazione.
 * Il backend (edge function) decide se aprire un ticket logistica o solo notificare.
 */
class PredictiveSupplyForecaster {
  constructor(service) {
    this.service = service;
    this.THRESHOLD_PERCENT = 15; // sotto il 15% → auto-order
    this.MIN_HISTORY_POINTS = 5; // serve almeno 5 letture per regressione
  }

  /**
   * @param {object} params
   *   { devices: [{serial, current_levels: {toner_black, toner_cyan, ...},
   *               history: [{date, levels}], avg_daily_pages?: number}] }
   */
  async forecast(params = {}) {
    const { devices = [], threshold_percent } = params;
    const threshold = Number(threshold_percent) || this.THRESHOLD_PERCENT;

    const predictions = [];

    for (const dev of devices) {
      const supplyTypes = ['toner_black', 'toner_cyan', 'toner_magenta', 'toner_yellow',
                           'drum_black', 'drum_cyan', 'drum_magenta', 'drum_yellow',
                           'waste_toner'];

      for (const supply of supplyTypes) {
        const current = dev.current_levels?.[supply];
        if (current == null) continue;

        const history = (dev.history || [])
          .map((h) => ({ date: new Date(h.date).getTime(), value: h.levels?.[supply] }))
          .filter((p) => p.value != null && Number.isFinite(p.value));

        if (history.length < this.MIN_HISTORY_POINTS) {
          predictions.push({
            serial: dev.serial,
            supply_type: supply,
            current_level: current,
            forecast: null,
            reason: 'insufficient_history',
          });
          continue;
        }

        // regressione lineare: value = a + b * t
        const reg = this._linearRegression(history);
        // Se il trend è positivo o piatto → consumabile riempito di recente, skip
        if (reg.slope >= -1e-9) {
          predictions.push({
            serial: dev.serial,
            supply_type: supply,
            current_level: current,
            forecast: { stable_or_rising: true },
          });
          continue;
        }

        // Stima quando il valore raggiungerà la soglia
        // value = a + b*t   →  t = (value - a) / b
        const tThreshold = (threshold - reg.intercept) / reg.slope;
        const tEmpty     = (0 - reg.intercept) / reg.slope;
        const daysToThreshold = Math.max(0, (tThreshold - Date.now()) / 86400000);
        const daysToEmpty     = Math.max(0, (tEmpty - Date.now()) / 86400000);

        const shouldOrder = current <= threshold || daysToThreshold <= 7;

        predictions.push({
          serial: dev.serial,
          supply_type: supply,
          current_level: current,
          forecast: {
            days_to_threshold: Math.round(daysToThreshold),
            days_to_empty: Math.round(daysToEmpty),
            estimated_threshold_date: new Date(tThreshold).toISOString(),
            estimated_empty_date: new Date(tEmpty).toISOString(),
            confidence: this._confidenceFromR2(reg.r2),
          },
          should_auto_order: shouldOrder,
          recommended_action: shouldOrder ? 'create_logistics_ticket' : 'monitor',
        });
      }
    }

    return {
      generated_at: new Date().toISOString(),
      threshold_percent: threshold,
      predictions,
      auto_order_count: predictions.filter((p) => p.should_auto_order).length,
    };
  }

  // === helpers ===

  _linearRegression(points) {
    const n = points.length;
    const sumX = points.reduce((s, p) => s + p.date, 0);
    const sumY = points.reduce((s, p) => s + p.value, 0);
    const sumXY = points.reduce((s, p) => s + p.date * p.value, 0);
    const sumXX = points.reduce((s, p) => s + p.date * p.date, 0);
    const meanY = sumY / n;

    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;

    // R²
    const ssTot = points.reduce((s, p) => s + (p.value - meanY) ** 2, 0);
    const ssRes = points.reduce((s, p) => {
      const pred = intercept + slope * p.date;
      return s + (p.value - pred) ** 2;
    }, 0);
    const r2 = ssTot > 0 ? 1 - ssRes / ssTot : 0;

    return { slope, intercept, r2 };
  }

  _confidenceFromR2(r2) {
    if (r2 >= 0.9) return 'high';
    if (r2 >= 0.7) return 'medium';
    if (r2 >= 0.4) return 'low';
    return 'very_low';
  }
}

module.exports = { PredictiveSupplyForecaster };
