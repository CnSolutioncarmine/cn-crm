/**
 * Energy & CO2 Calculator — Sprint 5 v4.8.0 (Group D)
 *
 * Calcola consumo energetico e CO2 per ogni dispositivo monitorato basandosi su:
 *   - Stato device (active / standby / sleep / off)
 *   - Tempo trascorso in ciascuno stato (heartbeat history)
 *   - Profilo energetico del modello (lookup table built-in + override DB)
 *
 * Output va in tabella public.agent_energy_metrics (già esistente).
 */
class EnergyCO2Calculator {
  constructor(service) {
    this.service = service;
    // CO2 emission factor (kg CO2 / kWh) — Italia mix 2024
    this.CO2_FACTOR = 0.331;
    // Costo medio EUR/kWh (configurabile)
    this.COST_FACTOR = 0.28;
    // Profilo energetico di default (Watt) per categoria
    this.DEFAULT_PROFILES = {
      mfp_a3_color: { active: 850, standby: 80, sleep: 3 },
      mfp_a4_color: { active: 550, standby: 50, sleep: 2 },
      mfp_a3_mono:  { active: 700, standby: 65, sleep: 2 },
      mfp_a4_mono:  { active: 450, standby: 40, sleep: 1.5 },
      printer_color:{ active: 380, standby: 25, sleep: 1.2 },
      printer_mono: { active: 320, standby: 18, sleep: 1 },
      ups:          { active: 35,  standby: 35,  sleep: 35 },
      switch_24p:   { active: 28,  standby: 28,  sleep: 28 },
      camera_ip:    { active: 8,   standby: 8,   sleep: 8 },
      voip_phone:   { active: 4,   standby: 4,   sleep: 2 },
      nas_4bay:     { active: 45,  standby: 25,  sleep: 8 },
    };
  }

  /**
   * Calcola le metriche per un periodo
   * @param {object} params { period_start, period_end, devices: [{serial, brand, model, category, hours_active, hours_standby, hours_sleep}] }
   */
  async calculate(params = {}) {
    const { period_start, period_end, devices = [] } = params;
    if (!period_start || !period_end) throw new Error('period_start, period_end required');

    const results = devices.map((d) => {
      const profile = this._getProfile(d);
      const hoursActive  = Number(d.hours_active  || 0);
      const hoursStandby = Number(d.hours_standby || 0);
      const hoursSleep   = Number(d.hours_sleep   || 0);

      const kwh = (
        (profile.active  * hoursActive)  +
        (profile.standby * hoursStandby) +
        (profile.sleep   * hoursSleep)
      ) / 1000;

      const co2 = kwh * this.CO2_FACTOR;
      const cost = kwh * this.COST_FACTOR;

      return {
        serial_number: d.serial,
        device_brand: d.brand || null,
        device_model: d.model || null,
        period_start,
        period_end,
        active_hours: hoursActive,
        standby_hours: hoursStandby,
        sleep_hours: hoursSleep,
        power_active_watts: profile.active,
        power_standby_watts: profile.standby,
        power_sleep_watts: profile.sleep,
        estimated_kwh: Number(kwh.toFixed(3)),
        estimated_co2_kg: Number(co2.toFixed(3)),
        estimated_cost_eur: Number(cost.toFixed(2)),
        calculation_method: profile.source,
      };
    });

    return {
      count: results.length,
      total_kwh: Number(results.reduce((s, r) => s + r.estimated_kwh, 0).toFixed(3)),
      total_co2_kg: Number(results.reduce((s, r) => s + r.estimated_co2_kg, 0).toFixed(3)),
      total_cost_eur: Number(results.reduce((s, r) => s + r.estimated_cost_eur, 0).toFixed(2)),
      metrics: results,
    };
  }

  _getProfile(device) {
    // 1) override esplicito (da DB consumable_specifications.power_profile)
    if (device.power_profile) {
      return { ...device.power_profile, source: 'device_override' };
    }
    // 2) categoria → profilo default
    const cat = device.category || this._inferCategory(device);
    if (this.DEFAULT_PROFILES[cat]) {
      return { ...this.DEFAULT_PROFILES[cat], source: `default:${cat}` };
    }
    // 3) fallback genrico printer_mono
    return { ...this.DEFAULT_PROFILES.printer_mono, source: 'fallback' };
  }

  _inferCategory(device) {
    const m = (device.model || '').toLowerCase();
    if (m.includes('mfp') && m.includes('a3') && m.includes('color')) return 'mfp_a3_color';
    if (m.includes('mfp') && m.includes('color')) return 'mfp_a4_color';
    if (m.includes('mfp') && m.includes('a3')) return 'mfp_a3_mono';
    if (m.includes('mfp')) return 'mfp_a4_mono';
    if (m.includes('color')) return 'printer_color';
    return 'printer_mono';
  }
}

module.exports = { EnergyCO2Calculator };
