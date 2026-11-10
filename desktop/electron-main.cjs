// electron-main.cjs — Ultra-Low RAM Open Notes for Windows & macOS
const { app, BrowserWindow, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

// Target 100-250MB low-memory architecture flags
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=256');
app.commandLine.appendSwitch('disable-gpu-memory-buffer-compositor-resources');
app.commandLine.appendSwitch('disable-renderer-backgrounding');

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
    icon: path.join(__dirname, 'logo.svg'),
  });

  const bundledIndex = path.join(__dirname, 'dist', 'index.html');
  if (process.env.OPEN_NOTES_URL) {
    win.loadURL(process.env.OPEN_NOTES_URL);
  } else if (fs.existsSync(bundledIndex)) {
    win.loadFile(bundledIndex);
  } else {
    win.loadURL('http://localhost:3000');
  }

  Menu.setApplicationMenu(null);
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
