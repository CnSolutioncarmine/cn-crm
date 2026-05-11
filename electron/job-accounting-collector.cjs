/**
 * Job Accounting Collector — v4.6.0 (Sprint 3 / Group B.2)
 *
 * Raccoglie storico job (chi ha stampato cosa, quando, quanti fogli)
 * tramite:
 *   1) SNMP MIB Job-Monitoring (RFC 2707) — jmGeneralAttributes / jmJobAttributes
 *   2) Parsing log-pages brand-specific (best-effort)
 *
 * Tutti i job vengono restituiti con flag `gdpr_anonymized` quando il payload
 * richiede anonimizzazione (es. hash dell'username invece del valore reale).
 *
 * Output:
 *   { jobs: [{ job_id, user, document_name, pages_total, pages_color,
 *              pages_mono, started_at, completed_at, status, gdpr_anonymized }],
 *     source, partial }
 */

const snmp = require('net-snmp');
const crypto = require('crypto');

// RFC 2707 — Job Monitoring MIB
const JM_OID_BASE = '1.3.6.1.2.1.43.16'; // jobMonitoringMIB? (some vendors use different paths)
const JM_JOB_NAME = '1.3.6.1.2.1.43.16.5.1.5'; // table jmJobIDDeviceJobNumberToJobIndex
const JM_JOB_USER = '1.3.6.1.2.1.43.16.5.1.6';
const JM_JOB_PAGES = '1.3.6.1.2.1.43.16.5.1.13';

class JobAccountingCollector {
  constructor(service) {
    this.service = service;
  }

  /**
   * @param {Object} params
   * @param {string} params.ip
   * @param {string} [params.community='public']
   * @param {boolean} [params.anonymize=true] — se true, hash sha256 di username
   * @param {number} [params.max_jobs=500]
   */
  async collect(params = {}) {
    const { ip, community = 'public', anonymize = true, max_jobs = 500 } = params;
    if (!ip) throw new Error('ip required');

    const result = {
      ip,
      collected_at: new Date().toISOString(),
      gdpr_anonymized: !!anonymize,
      jobs: [],
      source: null,
      partial: false,
      errors: [],
    };

    // Try RFC 2707 walk
    try {
      const rfcJobs = await this._walkRfc2707(ip, community, max_jobs);
      if (rfcJobs.length > 0) {
        result.jobs = rfcJobs.map((j) => this._normalize(j, anonymize));
        result.source = 'snmp_rfc2707';
      }
    } catch (e) {
      result.errors.push({ source: 'snmp_rfc2707', message: e.message });
    }

    // TODO: brand-specific log-page parsers (HP CHAI, Konica audit log, ...)
    if (result.jobs.length === 0) result.partial = true;
    return result;
  }

  _normalize(raw, anonymize) {
    const user = raw.user || null;
    return {
      job_id: raw.job_id || null,
      user: anonymize && user ? this._hash(user) : user,
      document_name: raw.document_name || null,
      pages_total: typeof raw.pages_total === 'number' ? raw.pages_total : null,
      pages_color: typeof raw.pages_color === 'number' ? raw.pages_color : null,
      pages_mono: typeof raw.pages_mono === 'number' ? raw.pages_mono : null,
      started_at: raw.started_at || null,
      completed_at: raw.completed_at || null,
      status: raw.status || null,
      gdpr_anonymized: !!anonymize,
    };
  }

  _hash(value) {
    return 'sha256:' + crypto.createHash('sha256').update(String(value)).digest('hex').slice(0, 16);
  }

  _walkRfc2707(ip, community, maxJobs) {
    return new Promise((resolve, reject) => {
      const session = snmp.createSession(ip, community, {
        version: snmp.Version2c,
        timeout: 5000,
        retries: 1,
      });

      const jobs = new Map(); // jobIndex -> partial
      const finish = (err) => {
        try { session.close(); } catch {}
        if (err) return reject(err);
        resolve(Array.from(jobs.values()).slice(0, maxJobs));
      };

      const handleVarbinds = (varbinds) => {
        for (const vb of varbinds) {
          if (snmp.isVarbindError(vb)) continue;
          const oid = vb.oid;
          const idx = oid.split('.').pop();
          if (!jobs.has(idx)) jobs.set(idx, { job_id: idx });
          const j = jobs.get(idx);
          if (oid.startsWith(JM_JOB_NAME)) j.document_name = String(vb.value);
          else if (oid.startsWith(JM_JOB_USER)) j.user = String(vb.value);
          else if (oid.startsWith(JM_JOB_PAGES)) j.pages_total = Number(vb.value);
        }
      };

      const walkOne = (oid) =>
        new Promise((res, rej) => {
          session.subtree(
            oid,
            20,
            (vbs) => handleVarbinds(vbs),
            (e) => (e ? rej(e) : res()),
          );
        });

      (async () => {
        try {
          await walkOne(JM_JOB_NAME);
          await walkOne(JM_JOB_USER);
          await walkOne(JM_JOB_PAGES);
          finish();
        } catch (e) {
          finish(e);
        }
      })();
    });
  }
}

module.exports = { JobAccountingCollector };
