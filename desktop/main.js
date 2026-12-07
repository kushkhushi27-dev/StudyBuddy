const { app, BrowserWindow, dialog, ipcMain, session } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const { autoUpdater } = require('electron-updater');
const net = require('net');

const isDev = !app.isPackaged;
const SERVER_PORT = process.env.SERVER_PORT || '5000';
const SERVER_URL = `http://localhost:${SERVER_PORT}`;

let mainWindow;
let backendProcess;
let splashWindow;

const logFile = path.join(app.getPath('userData'), 'studybuddy.log');
const log = (msg) => {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  try {
    fs.appendFileSync(logFile, line);
  } catch {}
  if (isDev) console.log(line.trim());
};

const sendToWindow = (channel, data) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, data);
  }
};

const updateSplash = (text) => {
  if (!splashWindow || splashWindow.isDestroyed()) return;
  splashWindow.webContents
    .executeJavaScript(`document.getElementById('status').textContent = ${JSON.stringify(text)}`)
    .catch(() => {});
};

const getBackendPath = () => {
  return isDev
    ? path.join(__dirname, '../backend/server.js')
    : path.join(process.resourcesPath, 'backend/server.js');
};

const getIconPath = () => {
  return isDev
    ? path.join(__dirname, '../frontend/public/icon.ico')
    : path.join(process.resourcesPath, 'frontend/dist/icon.ico');
};

const isPortInUse = (port) => {
  return new Promise((resolve) => {
    const tester = net
      .createServer()
      .once('error', () => resolve(true))
      .once('listening', () => {
        tester.close();
        resolve(false);
      })
      .listen(port);
  });
};

const startBackend = async () => {
  if (isDev) return;

  const serverPath = getBackendPath();

  if (await isPortInUse(SERVER_PORT)) {
    log(`Port ${SERVER_PORT} is already in use; assuming another StudyBuddy instance is running.`);
    return;
  }

  // Clean up any orphaned lock files in the data directory before starting.
  const dbPath = process.env.MONGOMS_DB_PATH || path.join(app.getPath('userData'), 'mongodb-data');
  try {
    const lockFile = path.join(dbPath, 'mongod.lock');
    if (fs.existsSync(lockFile)) {
      fs.unlinkSync(lockFile);
      log('Removed stale mongod.lock');
    }
  } catch (error) {
    log(`Could not clean lock file: ${error.message}`);
  }

  const env = {
    ...process.env,
    NODE_ENV: 'production',
    PORT: SERVER_PORT,
    JWT_SECRET: process.env.JWT_SECRET || 'studybuddy_desktop_secret_change_me',
    JWT_EXPIRE: process.env.JWT_EXPIRE || '7d',
    USE_MEMORY_DB: process.env.USE_MEMORY_DB || 'true',
    MONGOMS_DOWNLOAD_DIR: process.env.MONGOMS_DOWNLOAD_DIR || path.join(app.getPath('userData'), 'mongodb-binaries'),
    MONGOMS_DB_PATH: process.env.MONGOMS_DB_PATH || path.join(app.getPath('userData'), 'mongodb-data'),
    CLIENT_URL: SERVER_URL,
  };

  backendProcess = spawn(process.execPath, [serverPath], {
    env: { ...env, ELECTRON_RUN_AS_NODE: '1' },
    stdio: 'pipe',
  });

  backendProcess.stdout?.on('data', (data) => {
    const text = data.toString().trim();
    log(`[backend] ${text}`);
    if (text.includes('MongoDB connected') || text.includes('In-memory MongoDB started')) {
      updateSplash('Database ready, loading app...');
    } else if (text.includes('download') || text.includes('Downloading')) {
      updateSplash('Downloading MongoDB binary (one-time, ~500 MB)...');
    }
  });

  backendProcess.stderr?.on('data', (data) => {
    log(`[backend] ${data.toString().trim()}`);
  });

  backendProcess.on('error', (error) => {
    log(`Failed to start backend: ${error.message}`);
    dialog.showErrorBox(
      'Backend Error',
      'Could not start the StudyBuddy server. Please try again or check the logs.'
    );
  });

  backendProcess.on('exit', (code) => {
    log(`Backend exited with code ${code}`);
  });
};

const waitForBackend = async (retries = 120) => {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(`${SERVER_URL}/api/health`);
      if (response.ok) return true;
      if (response.status === 503) {
        updateSplash('Database is still starting...');
      }
    } catch {
      // server not ready yet
      if (i === 10) updateSplash('Still waiting for the server...');
      if (i === 30) updateSplash('First run can take a few minutes while MongoDB downloads...');
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  return false;
};

const createWindow = async () => {
  splashWindow = new BrowserWindow({
    width: 500,
    height: 320,
    frame: false,
    alwaysOnTop: true,
    transparent: true,
    icon: getIconPath(),
    webPreferences: { nodeIntegration: false, contextIsolation: true },
  });
  splashWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`
    <!DOCTYPE html>
    <html style="height:100%;margin:0;display:flex;align-items:center;justify-content:center;background:#1e1b4b;color:#fff;font-family:sans-serif;text-align:center;">
      <div style="max-width:420px;padding:20px;">
        <h2 style="margin:0 0 16px;">StudyBuddy</h2>
        <p style="margin:0;opacity:.8;">Starting up...</p>
        <p id="status" style="margin:10px 0 0;font-size:13px;opacity:.75;min-height:20px;">First run may download the database. This can take a few minutes.</p>
      </div>
    </html>
  `)}`);

  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    title: 'StudyBuddy',
    icon: getIconPath(),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  if (isDev) {
    splashWindow.close();
    await mainWindow.loadURL('http://localhost:5173');
  } else {
    const ready = await waitForBackend();
    if (!ready) {
      splashWindow.close();
      dialog.showErrorBox(
        'Server Timeout',
        'StudyBuddy server did not start in time. Please check your internet connection (first run may download MongoDB binaries), close any other StudyBuddy windows, and try again.'
      );
      app.quit();
      return;
    }
    await mainWindow.loadURL(SERVER_URL);
  }

  mainWindow.once('ready-to-show', () => {
    splashWindow?.close();
    mainWindow.show();
    if (isDev) mainWindow.webContents.openDevTools();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
};

// Camera / microphone permission handler for the desktop app.
const setupPermissions = () => {
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback, details) => {
    const allowed = ['media', 'videoCapture', 'audioCapture'];
    if (allowed.includes(permission)) {
      log(`Granting permission: ${permission}`);
      return callback(true);
    }
    if (permission === 'notifications') {
      return callback(true);
    }
    log(`Denying permission: ${permission}`);
    callback(false);
  });

  session.defaultSession.setPermissionCheckHandler((webContents, permission, requestingOrigin, details) => {
    const allowed = ['media', 'videoCapture', 'audioCapture', 'notifications'];
    return allowed.includes(permission);
  });
};

// Auto-updater setup
const setupAutoUpdater = () => {
  if (isDev) return;

  autoUpdater.logger = { info: (m) => log(`[updater] ${m}`), warn: (m) => log(`[updater] ${m}`), error: (m) => log(`[updater] ${m}`), debug: (m) => log(`[updater] ${m}`) };
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    sendToWindow('update:checking');
  });

  autoUpdater.on('update-available', (info) => {
    log(`Update available: ${info.version}`);
    sendToWindow('update:available', { version: info.version, releaseNotes: info.releaseNotes });
  });

  autoUpdater.on('update-not-available', (info) => {
    log(`No update available (current: ${info.version})`);
    sendToWindow('update:not-available', { version: info.version });
  });

  autoUpdater.on('error', (err) => {
    log(`Updater error: ${err.message}`);
    sendToWindow('update:error', { message: err.message });
  });

  autoUpdater.on('download-progress', (progress) => {
    sendToWindow('update:progress', { percent: progress.percent, transferred: progress.transferred, total: progress.total });
  });

  autoUpdater.on('update-downloaded', (info) => {
    log(`Update downloaded: ${info.version}`);
    sendToWindow('update:downloaded', { version: info.version });
  });

  ipcMain.handle('update:check', () => autoUpdater.checkForUpdates());
  ipcMain.handle('update:download', () => autoUpdater.downloadUpdate());
  ipcMain.handle('update:install', () => {
    autoUpdater.quitAndInstall(false, true);
  });
  ipcMain.handle('update:get-version', () => app.getVersion());

  // Check silently on startup after the window is ready.
  setTimeout(() => {
    autoUpdater.checkForUpdates().catch((err) => log(`Startup update check failed: ${err.message}`));
  }, 30000);
};

app.whenReady().then(async () => {
  log('StudyBuddy starting');
  setupPermissions();
  setupAutoUpdater();
  await startBackend();
  createWindow();
});

app.on('window-all-closed', () => {
  if (backendProcess) {
    backendProcess.kill();
    backendProcess = null;
  }
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

process.on('uncaughtException', (err) => log(`Uncaught exception: ${err.message}\n${err.stack}`));
process.on('unhandledRejection', (reason) => log(`Unhandled rejection: ${reason}`));

ipcMain.handle('app:restart', () => {
  app.relaunch();
  app.quit();
});
