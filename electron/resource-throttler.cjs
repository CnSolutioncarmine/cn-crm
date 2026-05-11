/**
 * Resource Throttler — v4.9.0
 *
 * Riduce l'impatto su CPU/rete del PC client:
 *  - Limita parallelismo SNMP/HTTP (semaphore)
 *  - Inserisce micro-pause tra batch (event-loop yield)
 *  - Idle detection: rinvia scan se l'utente sta usando attivamente il PC
 *  - Limita CPU process via micro-sleep adattivo basato su loadavg
 */

const os = require('os');
const { performance } = require('perf_hooks');

let powerMonitor = null;
try {
  ({ powerMonitor } = require('electron'));
} catch { /* non in Electron */ }

class Semaphore {
  constructor(max) {
    this.max = Math.max(1, max | 0);
    this.active = 0;
    this.queue = [];
  }
  async acquire() {
    if (this.active < this.max) { this.active++; return; }
    await new Promise((res) => this.queue.push(res));
    this.active++;
  }
  release() {
    this.active--;
    const next = this.queue.shift();
    if (next) next();
  }
  async run(fn) {
    await this.acquire();
    try { return await fn(); }
    finally { this.release(); }
  }
}

class ResourceThrottler {
  constructor(opts = {}) {
    this.snmpConcurrency = opts.snmpConcurrency || 8;     // era illimitato
    this.httpConcurrency = opts.httpConcurrency || 4;
    this.batchPauseMs = opts.batchPauseMs || 25;          // pausa tra batch
    this.idleThresholdSec = opts.idleThresholdSec || 120; // utente "idle" oltre 2 min
    this.cpuSoftCap = opts.cpuSoftCap || 0.6;             // soft cap normalizzato (0..1)
    this.snmpSem = new Semaphore(this.snmpConcurrency);
    this.httpSem = new Semaphore(this.httpConcurrency);

    this.stats = {
      throttlingEvents: 0,
      scansDeferredIdle: 0,
      cpuSamples: [],
      ramSamples: [],
      peakRamMb: 0,
    };

    this._sampleTimer = setInterval(() => this._sampleResources(), 30000);
    if (this._sampleTimer.unref) this._sampleTimer.unref();
  }

  /** Esegue una funzione SNMP rispettando il cap di parallelismo */
  runSnmp(fn) { return this.snmpSem.run(fn); }
  runHttp(fn) { return this.httpSem.run(fn); }

  /** Yield al loop + pausa configurata */
  async yieldBatch() {
    await new Promise((res) => setTimeout(res, this.batchPauseMs));
  }

  /** Mappa con concorrenza limitata (preserva ordine) */
  async mapLimited(items, fn, kind = 'snmp') {
    const sem = kind === 'http' ? this.httpSem : this.snmpSem;
    const out = new Array(items.length);
    let idx = 0;
    const workers = Array.from({ length: sem.max }, async () => {
      while (true) {
        const i = idx++;
        if (i >= items.length) return;
        out[i] = await sem.run(() => fn(items[i], i));
        if (i % 20 === 19) await this.yieldBatch();
      }
    });
    await Promise.all(workers);
    return out;
  }

  /**
   * Restituisce true se il PC è idle (utente non attivo) o se siamo fuori orario lavorativo.
   * Se l'utente è attivo e siamo in orario di lavoro, ritorna false → lo scan può essere rinviato.
   */
  shouldDeferScan({ workHours = [8, 19], requireIdle = true } = {}) {
    const hour = new Date().getHours();
    const inWorkHours = hour >= workHours[0] && hour < workHours[1];
    if (!inWorkHours) return false; // fuori orario: procedi sempre

    if (!requireIdle) return false;

    let idleSec = Infinity;
    try {
      if (powerMonitor && typeof powerMonitor.getSystemIdleTime === 'function') {
        idleSec = powerMonitor.getSystemIdleTime();
      }
    } catch { /* fallback */ }

    if (idleSec < this.idleThresholdSec) {
      this.stats.scansDeferredIdle++;
      return true;
    }
    return false;
  }

  /** Pausa adattiva se loadavg è elevato (solo Linux/macOS; Windows = noop) */
  async maybeCoolDown() {
    if (process.platform === 'win32') return;
    const load = os.loadavg()[0] / Math.max(1, os.cpus().length);
    if (load > this.cpuSoftCap) {
      this.stats.throttlingEvents++;
      const sleep = Math.min(500, Math.floor((load - this.cpuSoftCap) * 1000));
      await new Promise((res) => setTimeout(res, sleep));
    }
  }

  _sampleResources() {
    try {
      const mem = process.memoryUsage();
      const ramMb = mem.rss / 1024 / 1024;
      this.stats.ramSamples.push(ramMb);
      if (ramMb > this.stats.peakRamMb) this.stats.peakRamMb = ramMb;

      // CPU normalizzato (load1 / nCores)
      if (process.platform !== 'win32') {
        const load = os.loadavg()[0] / Math.max(1, os.cpus().length);
        this.stats.cpuSamples.push(Math.min(1, load) * 100);
      }

      // mantieni ultimi 200 campioni (~100 min)
      if (this.stats.cpuSamples.length > 200) this.stats.cpuSamples.shift();
      if (this.stats.ramSamples.length > 200) this.stats.ramSamples.shift();
    } catch { /* ignore */ }
  }

  getStats() {
    const avg = (arr) => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
    return {
      throttling_events: this.stats.throttlingEvents,
      scans_deferred_idle: this.stats.scansDeferredIdle,
      avg_cpu_percent: avg(this.stats.cpuSamples),
      avg_ram_mb: avg(this.stats.ramSamples),
      peak_ram_mb: this.stats.peakRamMb,
    };
  }

  resetStats() {
    this.stats.throttlingEvents = 0;
    this.stats.scansDeferredIdle = 0;
    this.stats.cpuSamples = [];
    this.stats.ramSamples = [];
    this.stats.peakRamMb = 0;
  }

  destroy() {
    if (this._sampleTimer) clearInterval(this._sampleTimer);
  }
}

module.exports = { ResourceThrottler, Semaphore };
