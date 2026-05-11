const { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage } = require('electron');
const path = require('path');
const { exec } = require('child_process');
const fs = require('fs');
const { interceptConsole } = require('./logger.cjs');

// Mirror all console output to logs/agent.log
interceptConsole();
const { AgentService } = require('./service.cjs');

let mainWindow = null;
let tray = null;
let service = null;
let isConnected = false;

const { install: installService, uninstall: uninstallService, SERVICE_NAME } = require('./win-service.cjs');
const SERVICE_MARKER = path.join(__dirname, '.service-installed');

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 520, height: 560,
    webPreferences: { contextIsolation: true, nodeIntegration: false, preload: path.join(__dirname, 'preload.cjs') },
    icon: path.join(__dirname, 'assets', 'icon.png'),
    title: 'CN Agent', autoHideMenuBar: true, resizable: false,
  });
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWindow.on('close', (e) => { if (app.isQuiting) return; e.preventDefault(); mainWindow.hide(); });
}

function updateTrayMenu() {
  if (!tray) return;
  const statusLabel = isConnected ? 'Stato: Connesso' : 'Stato: Disconnesso';
  const contextMenu = Menu.buildFromTemplate([
    { label: 'Apri CN Agent', click: () => mainWindow && mainWindow.show() },
    { label: statusLabel, enabled: false },
    { type: 'separator' },
    { label: 'Scansiona ora', click: () => service && service.runScan('full') },
    { type: 'separator' },
    { label: 'Esci', click: () => { app.isQuiting = true; app.quit(); } }
  ]);
  tray.setContextMenu(contextMenu);
  tray.setToolTip(isConnected ? 'CN Agent — Connesso' : 'CN Agent — Disconnesso');
}

function createTray() {
  const iconPath = path.join(__dirname, 'assets', 'icon.png');
  const icon = nativeImage.createFromPath(iconPath);
  tray = new Tray(icon.resize({ width: 16, height: 16 }));
  updateTrayMenu();
  tray.on('double-click', () => mainWindow && mainWindow.show());
}

// Forward service events to renderer + update tray status
function sendToRenderer(msg) {
  if (msg.event === 'status') {
    const newConnected = !!msg.data?.connected;
    if (newConnected !== isConnected) {
      isConnected = newConnected;
      updateTrayMenu();
    }
  }
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (msg.event === 'scan-progress') mainWindow.webContents.send('scan-progress', msg.data);
    else if (msg.event === 'scan-complete') mainWindow.webContents.send('scan-complete', msg.data);
    else if (msg.event === 'status') mainWindow.webContents.send('auto-connected', msg.data);
  }
}

// ==================== AUTO-INSTALL SERVICE ====================

function isServiceInstalled() {
  return fs.existsSync(SERVICE_MARKER);
}

function checkWindowsServiceRunning() {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') { resolve({ installed: false, running: false }); return; }
    exec(`sc query "${SERVICE_NAME}"`, (error, stdout) => {
      if (error) { resolve({ installed: false, running: false }); return; }
      const installed = stdout.includes(SERVICE_NAME);
      const running = stdout.includes('RUNNING');
      resolve({ installed, running, stopped: installed && !running });
    });
  });
}

function autoInstallService() {
  if (process.platform !== 'win32') return;
  if (isServiceInstalled()) return;

  console.log('[Main] First launch detected — installing Windows Service (NSSM/schtasks)...');

  // Run install with UAC elevation
  const installerScript = path.join(__dirname, 'win-service.cjs').replace(/\\/g, '\\\\');
  const nodePath = process.execPath.replace(/\\/g, '\\\\');

  const psCommand = `Start-Process -FilePath '${nodePath}' -ArgumentList '"${installerScript}"','install' -Verb RunAs -Wait -WindowStyle Hidden`;
  
  exec(`powershell -Command "${psCommand}"`, { cwd: __dirname }, (error) => {
    if (error) {
      console.error('[Main] Service install failed (user may have declined UAC):', error.message);
    } else {
      console.log('[Main] Windows Service installed successfully.');
    }
    // Marker is now written by win-service.cjs install
  });
}

function ensureServiceRunning() {
  if (process.platform !== 'win32') return;
  
  // Try NSSM first, then sc, then schtasks
  exec(`sc query ${SERVICE_NAME}`, (error, stdout) => {
    if (!error && stdout.includes('STOPPED')) {
      console.log('[Main] Service is stopped, starting...');
      exec(`sc start ${SERVICE_NAME}`, (err) => {
        if (err) {
          // Fallback: try schtasks
          exec(`schtasks /run /tn "${SERVICE_NAME}"`, (err2) => {
            if (err2) console.error('[Main] Failed to start service:', err2.message);
            else console.log('[Main] Service started via schtasks.');
          });
        } else {
          console.log('[Main] Service started.');
        }
      });
    } else if (error) {
      // Service not found via sc — try schtasks
      exec(`schtasks /query /tn "${SERVICE_NAME}" /fo CSV /nh`, (err2, stdout2) => {
        if (!err2 && stdout2 && !stdout2.includes('Running')) {
          exec(`schtasks /run /tn "${SERVICE_NAME}"`, () => {});
        }
      });
    }
  });
}

function ensureStartupEntry() {
  if (process.platform !== 'win32') return;
  try {
    const exePath = process.execPath;
    const regKey = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
    exec(`reg query "${regKey}" /v "CN Agent"`, (error) => {
      if (error) {
        exec(`reg add "${regKey}" /v "CN Agent" /t REG_SZ /d "${exePath} --minimized" /f`, (err) => {
          if (!err) console.log('[Main] Added to Windows Startup.');
        });
      }
    });
  } catch { /* ignore */ }
}

// ==================== IPC HANDLERS ====================

ipcMain.handle('activate', async (_, code) => {
  const result = await service.activate(code);
  if (result && !result.error && result.success) {
    isConnected = true;
    updateTrayMenu();
  }
  return result;
});
ipcMain.handle('get-status', async () => service.getStatus());
ipcMain.handle('scan-now', async () => service.runScan('full'));
ipcMain.handle('scan-incremental', async () => service.runScan('incremental'));
ipcMain.handle('logout', async () => {
  const result = await service.logout();
  isConnected = false;
  updateTrayMenu();
  return result;
});
ipcMain.handle('get-logs', async () => service.db.getRecentLogs(50));
ipcMain.handle('get-known-devices', async () => service.db.getKnownDevices());
ipcMain.handle('get-service-status', async () => checkWindowsServiceRunning());
ipcMain.handle('install-service', async () => { autoInstallService(); return { started: true }; });
ipcMain.handle('uninstall-service', async () => {
  const scriptPath = path.join(__dirname, 'win-service.cjs');
  exec(`node "${scriptPath}" uninstall`, { cwd: __dirname });
  return { started: true };
});
ipcMain.handle('remote-command', async (_, commandType, params) => {
  if (service && service.remoteCommands) {
    return service.remoteCommands.execute(commandType, params);
  }
  return { success: false, error: 'Service not initialized' };
});

// ==================== APP LIFECYCLE ====================

const isMinimized = process.argv.includes('--minimized');

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      mainWindow.show();
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    service = new AgentService();
    createWindow();
    createTray();

    if (isMinimized) {
      mainWindow.hide();
    }

    mainWindow.webContents.on('did-finish-load', async () => {
      await service.init(sendToRenderer);
    });

    autoInstallService();
    ensureStartupEntry();
    setTimeout(ensureServiceRunning, 5000);
  });

  app.on('window-all-closed', () => { /* Stay in tray */ });
  app.on('activate', () => { if (mainWindow) mainWindow.show(); });
  app.on('before-quit', () => { if (service) service.shutdown(); });
}
