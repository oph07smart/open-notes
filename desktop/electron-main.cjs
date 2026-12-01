// electron-main.cjs — Ultra-Low RAM Open Notes for Windows & macOS
const { app, BrowserWindow, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

// Target 100-250MB low-memory architecture flags
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=256');
app.commandLine.appendSwitch('disable-gpu-memory-buffer-compositor-resources');
app.commandLine.appendSwitch('disable-renderer-backgrounding');

const bundledIndex = path.join(__dirname, 'dist', 'index.html');

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    title: 'Open Notes',
    frame: true,
    titleBarStyle: 'default',
    backgroundMaterial: 'mica',
    backgroundColor: '#F5F5F7',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      spellcheck: true,
      backgroundThrottling: true,
    },
    icon: path.join(__dirname, 'logo.png'),
  });

  win.loadURL(process.env.OPEN_NOTES_URL || (fs.existsSync(bundledIndex) ? `file://${bundledIndex}` : 'http://localhost:3000'));
  Menu.setApplicationMenu(null);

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

  // Block sensitive permission requests (geolocation, notifications, camera, microphone)
  win.webContents.session.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false);
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
