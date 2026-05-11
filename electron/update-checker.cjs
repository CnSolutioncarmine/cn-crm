/**
 * Agent Update Checker v2.0 — Full OTA auto-update system
 * 
 * Features:
 * - Periodic check for new versions
 * - Download with SHA-256 verification
 * - Backup current version before update
 * - Extract and apply update
 * - Rollback on failure
 * - Update log reporting
 */

const fetch = require('node-fetch');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { EventEmitter } = require('events');

const SUPABASE_URL = 'https://rfkvdqxtgozshtmypwis.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJma3ZkcXh0Z296c2h0bXlwd2lzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njc2MjIxNzUsImV4cCI6MjA4MzE5ODE3NX0.dWU3uqpVbaVwXq-iwgXliy1ahfJsKeEtX_o-3TIylNM';

class UpdateChecker extends EventEmitter {
  constructor(db, agentId, currentVersion, channel = 'stable') {
    super();
    this.db = db;
    this.agentId = agentId;
    this.currentVersion = currentVersion;
    this.channel = channel;
    this.baseUrl = `${SUPABASE_URL}/functions/v1/agent-update-check`;
    this.checkInterval = null;
    
    this._isUpdating = false;
    this._lastCheck = null;
    this._latestVersion = null;
    this._downloadProgress = 0;
    
    // Paths
    this._appDir = path.dirname(__dirname); // CN-Agent install directory
    this._tmpDir = path.join(require('os').tmpdir(), 'cn-agent-update');
    this._backupDir = path.join(require('os').tmpdir(), 'cn-agent-backup');
  }

  start(intervalHours = 6) {
    // First check after 30 seconds
    setTimeout(() => this.check(), 30000);
    this.checkInterval = setInterval(() => this.check(), intervalHours * 60 * 60 * 1000);
    this.db.log('info', 'updater', `Update checker started: every ${intervalHours}h, channel=${this.channel}`);
  }

  stop() {
    if (this.checkInterval) { clearInterval(this.checkInterval); this.checkInterval = null; }
  }

  /**
   * Check for available updates
   */
  async check() {
    try {
      const url = `${this.baseUrl}?agent_id=${this.agentId}&current_version=${this.currentVersion}&channel=${this.channel}`;
      const res = await fetch(url, {
        headers: { 'Content-Type': 'application/json', 'apikey': SUPABASE_ANON_KEY },
        timeout: 15000,
      });
      if (!res.ok) return null;
      const data = await res.json();

      this._lastCheck = new Date().toISOString();
      this._latestVersion = data.latest_version || this.currentVersion;

      if (data.update_available) {
        this.db.log('info', 'updater', `Update available: ${this.currentVersion} → ${data.latest_version}`, {
          download_url: data.download_url,
          channel: data.channel,
          file_size: data.file_size_bytes,
          checksum: data.checksum_sha256,
          min_version: data.min_version_required,
          release_notes: data.release_notes,
        });

        this.emit('update-available', {
          currentVersion: this.currentVersion,
          latestVersion: data.latest_version,
          releaseNotes: data.release_notes,
          downloadUrl: data.download_url,
          fileSize: data.file_size_bytes,
          checksum: data.checksum_sha256,
          requiresManual: data.requires_manual_update || false,
        });

        // Auto-update if not requiring manual intervention
        if (!data.requires_manual_update && data.download_url) {
          await this.performUpdate(data);
        }
      }

      return data;
    } catch (err) {
      this.db.log('error', 'updater', `Update check failed: ${err.message}`);
      return null;
    }
  }

  /**
   * Full OTA update process: download → verify → backup → apply → restart
   */
  async performUpdate(updateInfo) {
    if (this._isUpdating) {
      this.db.log('warn', 'updater', 'Update already in progress');
      return false;
    }

    this._isUpdating = true;
    const versionTo = updateInfo.latest_version;
    
    try {
      this.emit('update-started', { from: this.currentVersion, to: versionTo });
      this.db.log('info', 'updater', `Starting update: ${this.currentVersion} → ${versionTo}`);
      await this.logUpdate(this.currentVersion, versionTo, 'started');

      // Step 1: Download
      this.emit('update-progress', { phase: 'downloading', progress: 0 });
      const downloadUrl = updateInfo.download_url;
      const isHeadlessInstaller = /headless/i.test(downloadUrl) || /\.exe(\?|$)/i.test(downloadUrl);
      const pkgPath = await this.downloadUpdate(downloadUrl, updateInfo.checksum_sha256, isHeadlessInstaller ? '.exe' : '.zip');
      this.emit('update-progress', { phase: 'downloading', progress: 100 });

      // Step 2: Verify checksum
      if (updateInfo.checksum_sha256) {
        this.emit('update-progress', { phase: 'verifying', progress: 0 });
        const verified = await this.verifyChecksum(pkgPath, updateInfo.checksum_sha256);
        if (!verified) {
          throw new Error('Checksum verification failed — update may be corrupted');
        }
        this.emit('update-progress', { phase: 'verifying', progress: 100 });
        this.db.log('info', 'updater', 'Checksum verified');
      }

      // === MIGRAZIONE A HEADLESS (installer .exe) ===
      if (isHeadlessInstaller) {
        this.db.log('info', 'updater', 'Headless installer detected — launching silent migration');
        await this.runSilentInstaller(pkgPath);
        await this.logUpdate(this.currentVersion, versionTo, 'completed');
        this.emit('update-completed', { from: this.currentVersion, to: versionTo, migrated: true });
        // L'installer fermerà questo processo (taskkill + net stop) e avvierà il servizio NSSM headless
        return true;
      }

      // === Legacy: aggiornamento incrementale via .zip (Electron) ===
      // Step 3: Backup current version
      this.emit('update-progress', { phase: 'backup', progress: 0 });
      await this.backupCurrentVersion();
      this.emit('update-progress', { phase: 'backup', progress: 100 });

      // Step 4: Extract update
      this.emit('update-progress', { phase: 'extracting', progress: 0 });
      await this.extractUpdate(pkgPath);
      this.emit('update-progress', { phase: 'extracting', progress: 100 });

      // Step 5: Update version file
      this.emit('update-progress', { phase: 'finalizing', progress: 0 });
      this.updateVersionFile(versionTo);
      this.emit('update-progress', { phase: 'finalizing', progress: 100 });

      // Step 6: Log success
      await this.logUpdate(this.currentVersion, versionTo, 'completed');
      this.db.log('info', 'updater', `Update completed: ${this.currentVersion} → ${versionTo}`);
      
      this.emit('update-completed', { from: this.currentVersion, to: versionTo });

      // Step 7: Schedule restart
      this.db.log('info', 'updater', 'Scheduling restart in 5 seconds...');
      setTimeout(() => {
        this.emit('restart-required');
        this._scheduleRestart();
      }, 5000);

      return true;
    } catch (err) {
      this.db.log('error', 'updater', `Update failed: ${err.message}`);
      await this.logUpdate(this.currentVersion, versionTo, 'failed', err.message);
      
      // Attempt rollback
      try {
        await this.rollback();
        this.db.log('info', 'updater', 'Rollback completed');
      } catch (rollbackErr) {
        this.db.log('error', 'updater', `Rollback also failed: ${rollbackErr.message}`);
      }

      this.emit('update-failed', { error: err.message, from: this.currentVersion, to: versionTo });
      return false;
    } finally {
      this._isUpdating = false;
      this._cleanup();
    }
  }

  /**
   * Download update zip with progress tracking
   */
  async downloadUpdate(downloadUrl, checksum, ext = '.zip') {
    if (!fs.existsSync(this._tmpDir)) fs.mkdirSync(this._tmpDir, { recursive: true });
    const filePath = path.join(this._tmpDir, `update${ext}`);

    const res = await fetch(downloadUrl, { timeout: 300000 }); // 5 min timeout
    if (!res.ok) throw new Error(`Download failed: HTTP ${res.status}`);

    const contentLength = parseInt(res.headers.get('content-length') || '0', 10);
    const chunks = [];
    let downloaded = 0;

    for await (const chunk of res.body) {
      chunks.push(chunk);
      downloaded += chunk.length;
      
      if (contentLength > 0) {
        this._downloadProgress = Math.round((downloaded / contentLength) * 100);
        this.emit('download-progress', { downloaded, total: contentLength, percent: this._downloadProgress });
      }
    }

    const buffer = Buffer.concat(chunks);
    fs.writeFileSync(filePath, buffer);
    this.db.log('info', 'updater', `Downloaded: ${filePath} (${(buffer.length / 1024 / 1024).toFixed(1)} MB)`);
    return filePath;
  }

  /**
   * Verify SHA-256 checksum
   */
  async verifyChecksum(filePath, expectedChecksum) {
    return new Promise((resolve, reject) => {
      const hash = crypto.createHash('sha256');
      const stream = fs.createReadStream(filePath);
      stream.on('data', (data) => hash.update(data));
      stream.on('end', () => {
        const actual = hash.digest('hex');
        resolve(actual === expectedChecksum);
      });
      stream.on('error', reject);
    });
  }

  /**
   * Backup current app files before update
   */
  async backupCurrentVersion() {
    if (fs.existsSync(this._backupDir)) {
      fs.rmSync(this._backupDir, { recursive: true, force: true });
    }
    fs.mkdirSync(this._backupDir, { recursive: true });

    // Backup only essential files (not node_modules, logs, data)
    const filesToBackup = ['version.cjs', 'service.cjs', 'main.cjs', 'api-client.cjs',
      'discovery-engine.cjs', 'mqtt-client.cjs', 'proxy-module.cjs', 'statistics-engine.cjs',
      'security.cjs', 'snmp-scanner.cjs', 'sync-worker.cjs', 'alert-engine.cjs',
      'device-fingerprint.cjs', 'local-db.cjs', 'update-checker.cjs', 'service-runner.cjs',
      'win-service.cjs', 'topaccess-scraper.cjs', 'preload.cjs'];
    
    const resourcesApp = path.join(this._appDir, 'resources', 'app');
    const sourceDir = fs.existsSync(resourcesApp) ? resourcesApp : __dirname;

    for (const file of filesToBackup) {
      const src = path.join(sourceDir, file);
      if (fs.existsSync(src)) {
        fs.copyFileSync(src, path.join(this._backupDir, file));
      }
    }

    this.db.log('info', 'updater', `Backup created: ${filesToBackup.length} files`);
  }

  /**
   * Extract update zip over current installation
   */
  async extractUpdate(zipPath) {
    // Use Node.js built-in or bundled unzip
    try {
      const { execSync } = require('child_process');
      const extractDir = path.join(this._tmpDir, 'extracted');
      
      if (fs.existsSync(extractDir)) fs.rmSync(extractDir, { recursive: true, force: true });
      fs.mkdirSync(extractDir, { recursive: true });

      // Try PowerShell (Windows)
      try {
        execSync(`powershell -command "Expand-Archive -Path '${zipPath}' -DestinationPath '${extractDir}' -Force"`, { timeout: 60000 });
      } catch {
        // Try tar (Linux/macOS)
        execSync(`unzip -o "${zipPath}" -d "${extractDir}"`, { timeout: 60000 });
      }

      // Find the app directory in extracted files
      const resourcesApp = path.join(this._appDir, 'resources', 'app');
      const targetDir = fs.existsSync(resourcesApp) ? resourcesApp : __dirname;

      // Copy extracted files over current installation
      this._copyDir(extractDir, targetDir);
      
      this.db.log('info', 'updater', `Update extracted to: ${targetDir}`);
    } catch (err) {
      throw new Error(`Extraction failed: ${err.message}`);
    }
  }

  /**
   * Run silent installer .exe (NSIS /S) for headless migration.
   * Launches detached so installer survives this process termination.
   */
  async runSilentInstaller(exePath) {
    return new Promise((resolve, reject) => {
      try {
        const { spawn } = require('child_process');
        this.db.log('info', 'updater', `Launching silent installer: ${exePath}`);

        const child = spawn(exePath, ['/S'], {
          detached: true,
          stdio: 'ignore',
          windowsHide: true,
        });
        child.unref();

        // L'installer si occupa di taskkill CN-Agent.exe e net stop service.
        setTimeout(() => resolve(true), 3000);
      } catch (err) {
        reject(new Error(`Silent installer failed to launch: ${err.message}`));
      }
    });
  }

  /**
   * Rollback to backed-up version
   */
  async rollback() {
    if (!fs.existsSync(this._backupDir)) {
      throw new Error('No backup available for rollback');
    }

    const resourcesApp = path.join(this._appDir, 'resources', 'app');
    const targetDir = fs.existsSync(resourcesApp) ? resourcesApp : __dirname;

    const files = fs.readdirSync(this._backupDir);
    for (const file of files) {
      const src = path.join(this._backupDir, file);
      const dst = path.join(targetDir, file);
      fs.copyFileSync(src, dst);
    }

    this.db.log('info', 'updater', `Rollback completed: ${files.length} files restored`);
  }

  /**
   * Update the version.cjs file
   */
  updateVersionFile(newVersion) {
    const resourcesApp = path.join(this._appDir, 'resources', 'app');
    const targetDir = fs.existsSync(resourcesApp) ? resourcesApp : __dirname;
    const versionFile = path.join(targetDir, 'version.cjs');
    
    fs.writeFileSync(versionFile, `/**\n * Single source of truth for agent version\n */\nmodule.exports = { APP_VERSION: '${newVersion}' };\n`);
  }

  /**
   * Schedule process restart (works with NSSM service or standalone)
   */
  _scheduleRestart() {
    try {
      const { execSync } = require('child_process');
      
      // If running as NSSM service, restart via service manager
      try {
        execSync('net stop "CN Agent Service" && net start "CN Agent Service"', { timeout: 30000 });
        return;
      } catch { /* not a service */ }

      // Standalone: spawn new process and exit
      const { spawn } = require('child_process');
      const exe = process.execPath;
      const args = process.argv.slice(1);
      
      spawn(exe, args, {
        detached: true,
        stdio: 'ignore',
      }).unref();

      // Exit current process after delay
      setTimeout(() => process.exit(0), 2000);
    } catch (err) {
      this.db.log('error', 'updater', `Restart failed: ${err.message}. Manual restart required.`);
    }
  }

  /**
   * Log update event to backend
   */
  async logUpdate(versionFrom, versionTo, status, errorMessage = null) {
    try {
      await fetch(this.baseUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'apikey': SUPABASE_ANON_KEY },
        body: JSON.stringify({
          agent_id: this.agentId,
          action: 'log-update',
          version_from: versionFrom,
          version_to: versionTo,
          status,
          error_message: errorMessage,
        }),
        timeout: 10000,
      });
    } catch { /* ignore */ }
  }

  /**
   * Clean up temporary files
   */
  _cleanup() {
    try {
      if (fs.existsSync(this._tmpDir)) {
        fs.rmSync(this._tmpDir, { recursive: true, force: true });
      }
    } catch { /* ok */ }
  }

  /**
   * Recursively copy directory
   */
  _copyDir(src, dest) {
    if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
    const entries = fs.readdirSync(src, { withFileTypes: true });
    
    for (const entry of entries) {
      const srcPath = path.join(src, entry.name);
      const destPath = path.join(dest, entry.name);
      
      if (entry.isDirectory()) {
        // Skip directories that shouldn't be overwritten
        if (['node_modules', 'logs', 'data', '.cn-agent-data'].includes(entry.name)) continue;
        this._copyDir(srcPath, destPath);
      } else {
        fs.copyFileSync(srcPath, destPath);
      }
    }
  }

  /**
   * Get current update status
   */
  getStatus() {
    return {
      current_version: this.currentVersion,
      latest_version: this._latestVersion,
      channel: this.channel,
      is_updating: this._isUpdating,
      download_progress: this._downloadProgress,
      last_check: this._lastCheck,
      update_available: this._latestVersion && this._latestVersion !== this.currentVersion,
    };
  }
}

module.exports = { UpdateChecker };
