/**
 * CN Agent — Windows Service Manager (NSSM-based)
 * 
 * Uses NSSM (Non-Sucking Service Manager) for reliable Windows service registration.
 * Falls back to sc.exe + schtasks if NSSM is not available.
 * 
 * Usage:
 *   node win-service.cjs install    — Install and start the service
 *   node win-service.cjs uninstall  — Stop and remove the service
 *   node win-service.cjs status     — Check service status
 *   node win-service.cjs restart    — Restart the service
 */

const path = require('path');
const fs = require('fs');
const { execSync, exec } = require('child_process');

const SERVICE_NAME = 'CNAgentService';
const SERVICE_DISPLAY = 'CN Agent Service';
const SERVICE_DESC = 'CN Agent — Monitoraggio Stampanti di Rete (CN Solution)';
const SERVICE_SCRIPT = path.join(__dirname, 'service-runner.cjs');
const LOG_DIR = path.join(__dirname, 'logs');

// Ensure log directory exists
if (!fs.existsSync(LOG_DIR)) {
  fs.mkdirSync(LOG_DIR, { recursive: true });
}

// ==================== NSSM DETECTION ====================

function findNssm() {
  // Check bundled NSSM first
  const bundled = path.join(__dirname, 'tools', 'nssm.exe');
  if (fs.existsSync(bundled)) return bundled;

  // Check in PATH
  try {
    execSync('nssm version', { stdio: 'pipe' });
    return 'nssm';
  } catch { /* not in PATH */ }

  // Check common locations
  const locations = [
    path.join(process.env.ProgramFiles || '', 'nssm', 'win64', 'nssm.exe'),
    path.join(process.env.ProgramFiles || '', 'nssm', 'nssm.exe'),
    'C:\\nssm\\nssm.exe',
  ];
  for (const loc of locations) {
    if (fs.existsSync(loc)) return loc;
  }
  return null;
}

function findNodeExe() {
  // In packaged Electron app, use the bundled Node
  const electronExe = process.execPath;
  if (electronExe && !electronExe.includes('electron')) {
    // We're in a packaged app — use the app's exe itself? No.
    // For service mode we need node.exe
  }
  
  // Try to find node.exe
  try {
    const nodePath = execSync('where node', { stdio: 'pipe' }).toString().trim().split('\n')[0].trim();
    if (nodePath && fs.existsSync(nodePath)) return nodePath;
  } catch { /* not found */ }

  // Fallback to process.execPath (works when running from node directly)
  return process.execPath;
}

// ==================== INSTALL METHODS ====================

function installWithNssm(nssmPath) {
  const nodeExe = findNodeExe();
  console.log(`📦 Installazione servizio con NSSM...`);
  console.log(`   Node: ${nodeExe}`);
  console.log(`   Script: ${SERVICE_SCRIPT}`);

  try {
    // Remove existing service if any
    try { execSync(`"${nssmPath}" stop ${SERVICE_NAME}`, { stdio: 'pipe' }); } catch { /* ok */ }
    try { execSync(`"${nssmPath}" remove ${SERVICE_NAME} confirm`, { stdio: 'pipe' }); } catch { /* ok */ }

    // Install new service
    execSync(`"${nssmPath}" install ${SERVICE_NAME} "${nodeExe}" "${SERVICE_SCRIPT}"`, { stdio: 'pipe' });

    // Configure service properties
    execSync(`"${nssmPath}" set ${SERVICE_NAME} DisplayName "${SERVICE_DISPLAY}"`, { stdio: 'pipe' });
    execSync(`"${nssmPath}" set ${SERVICE_NAME} Description "${SERVICE_DESC}"`, { stdio: 'pipe' });
    execSync(`"${nssmPath}" set ${SERVICE_NAME} AppDirectory "${__dirname}"`, { stdio: 'pipe' });
    execSync(`"${nssmPath}" set ${SERVICE_NAME} Start SERVICE_DELAYED_AUTO_START`, { stdio: 'pipe' });

    // Restart on failure (NSSM handles this natively)
    execSync(`"${nssmPath}" set ${SERVICE_NAME} AppExit Default Restart`, { stdio: 'pipe' });
    execSync(`"${nssmPath}" set ${SERVICE_NAME} AppRestartDelay 3000`, { stdio: 'pipe' });
    execSync(`"${nssmPath}" set ${SERVICE_NAME} AppThrottle 5000`, { stdio: 'pipe' });

    // Stdout/stderr logging
    const stdoutLog = path.join(LOG_DIR, 'service-stdout.log');
    const stderrLog = path.join(LOG_DIR, 'service-stderr.log');
    execSync(`"${nssmPath}" set ${SERVICE_NAME} AppStdout "${stdoutLog}"`, { stdio: 'pipe' });
    execSync(`"${nssmPath}" set ${SERVICE_NAME} AppStderr "${stderrLog}"`, { stdio: 'pipe' });
    execSync(`"${nssmPath}" set ${SERVICE_NAME} AppStdoutCreationDisposition 4`, { stdio: 'pipe' }); // append
    execSync(`"${nssmPath}" set ${SERVICE_NAME} AppStderrCreationDisposition 4`, { stdio: 'pipe' }); // append
    execSync(`"${nssmPath}" set ${SERVICE_NAME} AppRotateFiles 1`, { stdio: 'pipe' });
    execSync(`"${nssmPath}" set ${SERVICE_NAME} AppRotateBytes 5242880`, { stdio: 'pipe' }); // 5MB

    // Start the service
    execSync(`"${nssmPath}" start ${SERVICE_NAME}`, { stdio: 'pipe' });

    console.log(`✅ Servizio "${SERVICE_DISPLAY}" installato e avviato con NSSM.`);
    console.log(`   Il servizio si avvierà automaticamente al boot (Delayed Auto Start).`);
    console.log(`   In caso di crash, NSSM lo riavvierà automaticamente.`);
    return true;
  } catch (err) {
    console.error(`❌ Errore installazione NSSM:`, err.message);
    return false;
  }
}

function installWithScExe() {
  const nodeExe = findNodeExe();
  console.log(`📦 Installazione servizio con sc.exe (fallback)...`);

  try {
    // Create a wrapper batch file that sc.exe can use
    const batchPath = path.join(__dirname, 'service-start.bat');
    const batchContent = `@echo off\r\n"${nodeExe}" "${SERVICE_SCRIPT}"\r\n`;
    fs.writeFileSync(batchPath, batchContent);

    // Use schtasks as alternative for auto-start at boot (more reliable than sc for Node.js)
    try { execSync(`schtasks /delete /tn "${SERVICE_NAME}" /f`, { stdio: 'pipe' }); } catch { /* ok */ }

    execSync(`schtasks /create /tn "${SERVICE_NAME}" /tr "\\"${nodeExe}\\" \\"${SERVICE_SCRIPT}\\"" /sc onstart /ru SYSTEM /rl HIGHEST /delay 0000:30 /f`, { stdio: 'pipe' });

    // Also configure failure recovery
    try {
      execSync(`schtasks /change /tn "${SERVICE_NAME}" /enable`, { stdio: 'pipe' });
    } catch { /* ok */ }

    // Start immediately
    execSync(`schtasks /run /tn "${SERVICE_NAME}"`, { stdio: 'pipe' });

    console.log(`✅ Servizio "${SERVICE_DISPLAY}" installato come Scheduled Task.`);
    console.log(`   Si avvierà automaticamente al boot di Windows (30s delay).`);
    console.log(`   ⚠️  Per una migliore gestione, installare NSSM nella cartella tools/.`);
    return true;
  } catch (err) {
    console.error(`❌ Errore installazione sc.exe:`, err.message);
    return false;
  }
}

// ==================== UNINSTALL ====================

function uninstall() {
  const nssmPath = findNssm();

  console.log(`🗑️  Rimozione servizio "${SERVICE_DISPLAY}"...`);

  // Try NSSM first
  if (nssmPath) {
    try {
      execSync(`"${nssmPath}" stop ${SERVICE_NAME}`, { stdio: 'pipe' });
      console.log(`   Servizio fermato.`);
    } catch { /* ok */ }
    try {
      execSync(`"${nssmPath}" remove ${SERVICE_NAME} confirm`, { stdio: 'pipe' });
      console.log(`✅ Servizio rimosso (NSSM).`);
    } catch { /* ok */ }
  }

  // Also remove scheduled task if exists
  try {
    execSync(`schtasks /end /tn "${SERVICE_NAME}"`, { stdio: 'pipe' });
  } catch { /* ok */ }
  try {
    execSync(`schtasks /delete /tn "${SERVICE_NAME}" /f`, { stdio: 'pipe' });
    console.log(`✅ Scheduled Task rimosso.`);
  } catch { /* ok */ }

  // Also try sc.exe removal
  try {
    execSync(`sc stop ${SERVICE_NAME}`, { stdio: 'pipe' });
  } catch { /* ok */ }
  try {
    execSync(`sc delete ${SERVICE_NAME}`, { stdio: 'pipe' });
  } catch { /* ok */ }

  // Clean up old node-windows service
  try {
    execSync(`sc stop "CN Agent Service"`, { stdio: 'pipe' });
    execSync(`sc delete "CN Agent Service"`, { stdio: 'pipe' });
    console.log(`✅ Vecchio servizio node-windows rimosso.`);
  } catch { /* ok */ }

  // Remove marker file
  const markerFile = path.join(__dirname, '.service-installed');
  try { fs.unlinkSync(markerFile); } catch { /* ok */ }

  console.log(`   Il servizio non si avvierà più al boot.`);
}

// ==================== STATUS ====================

function status() {
  const nssmPath = findNssm();

  console.log(`📊 Stato servizio "${SERVICE_DISPLAY}":`);
  console.log('');

  // Check NSSM service
  if (nssmPath) {
    try {
      const result = execSync(`"${nssmPath}" status ${SERVICE_NAME}`, { stdio: 'pipe' }).toString().trim();
      console.log(`   NSSM: ${result}`);
      if (result.includes('SERVICE_RUNNING')) {
        console.log(`   ✅ Il servizio è IN ESECUZIONE.`);
      } else if (result.includes('SERVICE_STOPPED')) {
        console.log(`   ⚠️  Il servizio è FERMO.`);
      }
    } catch {
      console.log(`   NSSM: Servizio non trovato.`);
    }
  }

  // Check scheduled task
  try {
    const result = execSync(`schtasks /query /tn "${SERVICE_NAME}" /fo CSV /nh`, { stdio: 'pipe' }).toString().trim();
    if (result) {
      const parts = result.split(',');
      const taskStatus = parts[2] ? parts[2].replace(/"/g, '') : 'Sconosciuto';
      console.log(`   Scheduled Task: ${taskStatus}`);
    }
  } catch {
    console.log(`   Scheduled Task: Non trovato.`);
  }

  // Check sc.exe
  try {
    const result = execSync(`sc query ${SERVICE_NAME}`, { stdio: 'pipe' }).toString();
    if (result.includes('RUNNING')) console.log(`   sc.exe: RUNNING`);
    else if (result.includes('STOPPED')) console.log(`   sc.exe: STOPPED`);
  } catch { /* not found via sc */ }

  // Check process running
  try {
    const result = execSync(`tasklist /FI "WINDOWTITLE eq CN Agent*" /FO CSV /NH`, { stdio: 'pipe' }).toString();
    // Also check for node.exe running service-runner
    const nodeProcs = execSync(`wmic process where "commandline like '%service-runner%'" get processid,commandline /format:csv`, { stdio: 'pipe' }).toString();
    if (nodeProcs.includes('service-runner')) {
      console.log(`   Processo: service-runner.cjs è in esecuzione.`);
    }
  } catch { /* ok */ }

  console.log('');
  console.log(`   NSSM disponibile: ${nssmPath ? 'Sì (' + nssmPath + ')' : 'No'}`);
  console.log(`   Node.js: ${findNodeExe()}`);
}

// ==================== RESTART ====================

function restart() {
  const nssmPath = findNssm();

  if (nssmPath) {
    try {
      execSync(`"${nssmPath}" restart ${SERVICE_NAME}`, { stdio: 'pipe' });
      console.log(`✅ Servizio riavviato (NSSM).`);
      return;
    } catch { /* fall through */ }
  }

  // Scheduled task restart
  try {
    execSync(`schtasks /end /tn "${SERVICE_NAME}"`, { stdio: 'pipe' });
    setTimeout(() => {
      execSync(`schtasks /run /tn "${SERVICE_NAME}"`, { stdio: 'pipe' });
      console.log(`✅ Servizio riavviato (Scheduled Task).`);
    }, 2000);
    return;
  } catch { /* fall through */ }

  console.log(`❌ Impossibile riavviare il servizio. Verificare l'installazione.`);
}

// ==================== INSTALL (MAIN) ====================

function install() {
  if (process.platform !== 'win32') {
    console.error('❌ Questo script è solo per Windows.');
    process.exit(1);
  }

  const nssmPath = findNssm();

  if (nssmPath) {
    console.log(`🔧 NSSM trovato: ${nssmPath}`);
    installWithNssm(nssmPath);
  } else {
    console.log(`⚠️  NSSM non trovato. Uso metodo fallback (Scheduled Task).`);
    console.log(`   Per una gestione migliore, scaricare NSSM da https://nssm.cc`);
    console.log(`   e copiare nssm.exe in: ${path.join(__dirname, 'tools', 'nssm.exe')}`);
    console.log('');
    installWithScExe();
  }

  // Write marker file for main.cjs compatibility
  const markerFile = path.join(__dirname, '.service-installed');
  try { fs.writeFileSync(markerFile, JSON.stringify({ 
    installed_at: new Date().toISOString(),
    method: nssmPath ? 'nssm' : 'schtasks',
    nssm_path: nssmPath || null,
    service_name: SERVICE_NAME,
  })); } catch { /* ok */ }
}

// ==================== CLI ====================

const command = process.argv[2];
switch (command) {
  case 'install':
    install();
    break;
  case 'uninstall':
  case 'remove':
    uninstall();
    break;
  case 'status':
    status();
    break;
  case 'restart':
    restart();
    break;
  default:
    console.log('CN Agent — Gestione Servizio Windows v2.0');
    console.log('');
    console.log('Comandi disponibili:');
    console.log('  node win-service.cjs install     Installa e avvia il servizio');
    console.log('  node win-service.cjs uninstall   Rimuovi il servizio');
    console.log('  node win-service.cjs status      Verifica stato installazione');
    console.log('  node win-service.cjs restart     Riavvia il servizio');
    console.log('');
    console.log('Metodi di installazione (in ordine di preferenza):');
    console.log('  1. NSSM (Non-Sucking Service Manager) — raccomandato');
    console.log('  2. Scheduled Task con SYSTEM — fallback');
    console.log('');
    console.log('Per usare NSSM, copiare nssm.exe in:');
    console.log(`  ${path.join(__dirname, 'tools', 'nssm.exe')}`);
    console.log('');
    console.log('Nota: Eseguire come Amministratore per install/uninstall.');
}

// Export for programmatic use from main.cjs
module.exports = { install, uninstall, status, restart, findNssm, SERVICE_NAME };
