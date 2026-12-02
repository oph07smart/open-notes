// electron-main.cjs — Ultra-Low RAM Open Notes for Windows & macOS
const { app, BrowserWindow, Menu, ipcMain, nativeTheme } = require('electron');
const path = require('path');
const fs = require('fs');

// Target 100-250MB low-memory architecture flags
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=256');
app.commandLine.appendSwitch('disable-gpu-memory-buffer-compositor-resources');
app.commandLine.appendSwitch('disable-renderer-backgrounding');

const bundledIndex = path.join(__dirname, 'dist', 'index.html');


// ---- File-backed note storage (userData/data/<key>.json) ----
// Writes are atomic (temp file + rename) and keep the previous version as <key>.json.bak.
const dataDir = () => path.join(app.getPath('userData'), 'data');
const safeKey = (k) => String(k).replace(/[^a-zA-Z0-9_.-]/g, '_').slice(0, 100);
const keyFile = (k) => path.join(dataDir(), safeKey(k) + '.json');

ipcMain.on('store:get', (event, key) => {
  try {
    const f = keyFile(key);
    event.returnValue = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null;
  } catch (e) {
    // Fall back to the last good copy if the main file is unreadable.
    try { event.returnValue = fs.readFileSync(keyFile(key) + '.bak', 'utf8'); } catch { event.returnValue = null; }
  }
});
ipcMain.on('store:set', (event, key, value) => {
  try {
    fs.mkdirSync(dataDir(), { recursive: true });
    const f = keyFile(key);
    const tmp = f + '.tmp';
    fs.writeFileSync(tmp, value, 'utf8');
    if (fs.existsSync(f)) fs.copyFileSync(f, f + '.bak');
    fs.renameSync(tmp, f);
    event.returnValue = true;
  } catch (e) {
    console.error('Open Notes could not save', key, e);
    event.returnValue = false;
  }
});
ipcMain.on('store:remove', (event, key) => {
  try { fs.rmSync(keyFile(key), { force: true }); event.returnValue = true; } catch { event.returnValue = false; }
});
ipcMain.on('store:dir', (event) => { event.returnValue = dataDir(); });

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    title: 'Open Notes',
    frame: true,
    titleBarStyle: 'default',
    // Stay hidden until the first paint so the user never sees a white flash.
    show: false,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#1C1C1E' : '#F5F5F7',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      spellcheck: true,
      backgroundThrottling: true,
      preload: path.join(__dirname, 'preload.cjs'),
    },
    icon: path.join(__dirname, 'logo.png'),
  });

  // Show the window once the renderer has painted, with a safety timeout in case
  // 'ready-to-show' never fires (e.g. a slow or failed load).
  let hasShown = false;
  const showWindow = () => {
    if (hasShown || win.isDestroyed()) return;
    hasShown = true;
    win.show();
  };
  win.once('ready-to-show', showWindow);
  const showFallback = setTimeout(showWindow, 3000);
  win.once('closed', () => clearTimeout(showFallback));

  win.loadURL(process.env.OPEN_NOTES_URL || (fs.existsSync(bundledIndex) ? `file://${bundledIndex}` : 'http://localhost:3000'));
  Menu.setApplicationMenu(null);

  // F11 toggles full screen (there is no app menu to provide it).
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      win.setFullScreen(!win.isFullScreen());
      event.preventDefault();
    }
  });

  // Harden navigation and external link handling
  win.webContents.setWindowOpenHandler(({ url }) => {
    // Prevent arbitrary popups or child windows
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (event, navigationUrl) => {
    const parsedUrl = new URL(navigationUrl);
    // Allow navigation to localhost or file:// only
    if (parsedUrl.protocol !== 'file:' && parsedUrl.hostname !== 'localhost' && parsedUrl.hostname !== '127.0.0.1') {
      event.preventDefault();
    }
  });

  // Allow only audio capture (microphone for voice memos); block everything else
  // (camera, geolocation, notifications, ...).
  win.webContents.session.setPermissionRequestHandler((_webContents, permission, callback, details) => {
    const types = (details && details.mediaTypes) || [];
    callback(permission === 'media' && types.length > 0 && types.every((t) => t === 'audio'));
  });
  win.webContents.session.setPermissionCheckHandler((_webContents, permission, _origin, details) => {
    return permission === 'media' && (!details || !details.mediaType || details.mediaType === 'audio');
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
