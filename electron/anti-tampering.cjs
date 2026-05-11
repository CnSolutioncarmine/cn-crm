/**
 * Anti-Tampering — v4.9.0
 *
 * Verifica integrità del codice agent al boot:
 *  - Calcola SHA-256 dei file .cjs critici
 *  - Confronta con manifest atteso (electron/integrity.json) se presente
 *  - In Electron: verifica che app.isPackaged e che exePath sia firmato (Win)
 *
 * In modalità "monitor" logga e segnala; in modalità "enforce" può rifiutare
 * di completare il bootstrap (l'agent uscirà con codice 9).
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// File la cui integrità è critica (codice di sicurezza/networking)
const CRITICAL_FILES = [
  'service.cjs',
  'security.cjs',
  'api-client.cjs',
  'whitelist-enforcer.cjs',
  'ssh-tunnel.cjs',
  'vnc-rdp-bridge.cjs',
  'web-proxy-tunnel.cjs',
  'remote-commands.cjs',
  'update-checker.cjs',
  'main.cjs',
  'preload.cjs',
];

function sha256File(p) {
  try {
    const buf = fs.readFileSync(p);
    return crypto.createHash('sha256').update(buf).digest('hex');
  } catch { return null; }
}

class AntiTampering {
  constructor({ baseDir, enforce = false, manifestPath } = {}) {
    this.baseDir = baseDir || __dirname;
    this.enforce = !!enforce;
    this.manifestPath = manifestPath || path.join(this.baseDir, 'integrity.json');
    this.checksums = {};
    this.binarySignatureValid = null;
    this.electronSignatureValid = null;
    this.tamperingDetected = false;
    this.violations = [];
  }

  /** Calcola checksum di tutti i file critici */
  computeChecksums() {
    for (const file of CRITICAL_FILES) {
      const p = path.join(this.baseDir, file);
      const h = sha256File(p);
      if (h) this.checksums[file] = h;
    }
    return this.checksums;
  }

  /** Confronta con manifest atteso */
  verifyAgainstManifest() {
    let manifest = null;
    try {
      if (fs.existsSync(this.manifestPath)) {
        manifest = JSON.parse(fs.readFileSync(this.manifestPath, 'utf8'));
      }
    } catch { /* ignore */ }

    if (!manifest || !manifest.checksums) {
      // Nessun manifest: prima esecuzione → genera baseline
      this._writeBaseline();
      return { ok: true, reason: 'baseline_created' };
    }

    const mismatches = [];
    for (const file of CRITICAL_FILES) {
      const expected = manifest.checksums[file];
      const actual = this.checksums[file];
      if (expected && actual && expected !== actual) {
        mismatches.push({ file, expected, actual });
      }
    }
    if (mismatches.length > 0) {
      this.tamperingDetected = true;
      this.violations = mismatches;
      return { ok: false, mismatches };
    }
    return { ok: true };
  }

  _writeBaseline() {
    try {
      fs.writeFileSync(
        this.manifestPath,
        JSON.stringify({ generated_at: new Date().toISOString(), checksums: this.checksums }, null, 2)
      );
    } catch { /* read-only fs ok */ }
  }

  /** Verifica firma Electron / exe Windows (best-effort) */
  verifyExecutableSignature() {
    try {
      const electron = require('electron');
      if (!electron.app || !electron.app.isPackaged) {
        this.binarySignatureValid = null; // dev mode
        return;
      }
      const exePath = process.execPath;
      if (process.platform === 'win32') {
        // signtool/PowerShell per verificare
        try {
          const out = execSync(
            `powershell -NoProfile -Command "(Get-AuthenticodeSignature -FilePath '${exePath}').Status"`,
            { timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] }
          ).toString().trim();
          this.binarySignatureValid = out === 'Valid';
          this.electronSignatureValid = out === 'Valid';
        } catch {
          this.binarySignatureValid = false;
        }
      } else if (process.platform === 'darwin') {
        try {
          execSync(`codesign -v "${exePath}"`, { timeout: 5000, stdio: 'ignore' });
          this.binarySignatureValid = true;
          this.electronSignatureValid = true;
        } catch {
          this.binarySignatureValid = false;
        }
      } else {
        // Linux: nessuna verifica nativa standard
        this.binarySignatureValid = null;
      }
    } catch { this.binarySignatureValid = null; }
  }

  /**
   * Esecuzione completa: checksum + manifest + signature.
   * Ritorna { ok, report }. Se enforce=true e mismatch → throw.
   */
  run() {
    this.computeChecksums();
    const m = this.verifyAgainstManifest();
    this.verifyExecutableSignature();

    const report = {
      tampering_detected: this.tamperingDetected,
      binary_signature_valid: this.binarySignatureValid,
      electron_signature_valid: this.electronSignatureValid,
      violations: this.violations,
      manifest_status: m.reason || (m.ok ? 'ok' : 'mismatch'),
      checksums_count: Object.keys(this.checksums).length,
    };

    if (this.tamperingDetected && this.enforce) {
      const e = new Error('Agent integrity check failed: ' + JSON.stringify(this.violations));
      e.code = 'AGENT_TAMPERED';
      throw e;
    }
    return { ok: !this.tamperingDetected, report };
  }

  /** Aggregato per il report di sicurezza periodico */
  getReport() {
    return {
      tampering_detected: this.tamperingDetected,
      binary_signature_valid: this.binarySignatureValid,
      electron_signature_valid: this.electronSignatureValid,
      binary_checksum: this._aggregateChecksum(),
    };
  }

  _aggregateChecksum() {
    const concat = CRITICAL_FILES.map((f) => this.checksums[f] || '').join(':');
    return crypto.createHash('sha256').update(concat).digest('hex');
  }
}

module.exports = { AntiTampering, CRITICAL_FILES };
