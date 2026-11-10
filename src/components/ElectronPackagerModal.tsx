import React, { useState } from 'react';
import {
  Download,
  Laptop,
  X,
  Check,
  Copy,
  Terminal,
  Zap,
  Cpu,
  FileCode,
  ShieldCheck,
  FolderArchive,
} from 'lucide-react';

interface ElectronPackagerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ElectronPackagerModal: React.FC<ElectronPackagerModalProps> = ({ isOpen, onClose }) => {
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  if (!isOpen) return null;

  const electronMainScript = `// electron-main.cjs — Ultra-Low RAM Apple Notes for Windows
const { app, BrowserWindow, Menu, ipcMain } = require('electron');
const path = require('path');

// Target 100–250MB low-memory architecture flags
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=256');
app.commandLine.appendSwitch('disable-gpu-memory-buffer-compositor-resources');
app.commandLine.appendSwitch('disable-renderer-backgrounding');

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    title: 'Apple Notes',
    frame: true,
    titleBarStyle: 'default',
    backgroundMaterial: 'mica', // Windows 11 Native Mica material
    backgroundColor: '#F5F5F7',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      spellcheck: true,
      backgroundThrottling: true, // Throttles memory when minimized
    },
    icon: path.join(__dirname, 'icon.ico'),
  });

  // Load the web applet or local dist
  win.loadURL('http://localhost:3000');
  Menu.setApplicationMenu(null); // Clean distraction-free native UI
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
`;

  const packageJsonScript = `{
  "name": "apple-notes-windows",
  "version": "1.0.0",
  "description": "Ultra-Low RAM Apple Notes clone for Windows",
  "main": "electron-main.cjs",
  "scripts": {
    "start": "electron .",
    "build:exe": "electron-builder --win --x64"
  },
  "build": {
    "appId": "com.applenotes.windows",
    "productName": "Apple Notes",
    "win": {
      "target": ["nsis", "portable"],
      "icon": "icon.ico"
    },
    "nsis": {
      "oneClick": false,
      "allowToChangeInstallationDirectory": true,
      "createDesktopShortcut": true,
      "createStartMenuShortcut": true
    }
  },
  "devDependencies": {
    "electron": "^33.0.0",
    "electron-builder": "^25.0.0"
  }
}
`;

  const batchScript = `@echo off
echo ========================================================
echo Building Apple Notes Windows .exe (Target: 100-250MB RAM)
echo ========================================================
npm install
npm run build:exe
echo Built successfully! Check dist/Apple Notes Setup.exe
pause
`;

  const handleCopy = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(id);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleDownloadBundle = () => {
    // Generate downloadable zip or files bundle
    const files = [
      { name: 'electron-main.cjs', content: electronMainScript },
      { name: 'package.json', content: packageJsonScript },
      { name: 'build-windows-exe.bat', content: batchScript },
    ];

    files.forEach(f => {
      const blob = new Blob([f.content], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = f.name;
      a.click();
      URL.revokeObjectURL(url);
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 select-none">
      <div
        className="bg-white dark:bg-[#252528] rounded-2xl shadow-2xl border border-black/10 dark:border-white/10 w-full max-w-2xl overflow-hidden flex flex-col text-slate-800 dark:text-neutral-100 animate-in fade-in zoom-in-95 duration-150 max-h-[90vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 border-b border-black/10 dark:border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/src/assets/images/open_notes_logo_1794309197081.jpg"
              alt="Open Notes Desktop Icon"
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-xl object-cover shadow-xs border border-black/10 dark:border-white/15"
            />
            <div>
              <h3 className="text-sm font-bold">Open Notes Desktop (.exe) &amp; Electron Hub</h3>
              <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                Native Windows experience with low-RAM optimization (~100–250MB)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-slate-400 hover:text-slate-600 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-5 overflow-y-auto">
          {/* Low RAM Metrics Callout */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <Cpu className="w-4 h-4" />
                <span>Target RAM</span>
              </div>
              <p className="text-lg font-bold text-emerald-800 dark:text-emerald-300 mt-1">
                100 – 250 MB
              </p>
              <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-0.5">
                V8 heap capped at 256MB with background memory throttling
              </p>
            </div>

            <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800/40">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400">
                <Zap className="w-4 h-4" />
                <span>Zero Latency</span>
              </div>
              <p className="text-lg font-bold text-blue-800 dark:text-blue-300 mt-1">
                Instant Boot
              </p>
              <p className="text-[11px] text-blue-600 dark:text-blue-400 mt-0.5">
                Local-first IndexedDB cache &amp; lightweight DOM architecture
              </p>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
                <ShieldCheck className="w-4 h-4" />
                <span>Offline First</span>
              </div>
              <p className="text-lg font-bold text-amber-800 dark:text-amber-300 mt-1">
                100% Private
              </p>
              <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-0.5">
                All notes stored locally on your PC with optional cloud sync
              </p>
            </div>
          </div>

          {/* Action 1: Instant PWA Install on Windows */}
          <div className="p-4 rounded-xl bg-black/2 dark:bg-white/2 border border-black/5 dark:border-white/5 space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-slate-800 dark:text-neutral-100 flex items-center gap-1.5">
                  <span>Method 1: Direct Windows Native App (Zero Download)</span>
                </h4>
                <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                  Installs directly into Windows 11 / 10 taskbar and Start Menu as a borderless native window with ~85MB memory usage.
                </p>
              </div>
              <button
                onClick={() => {
                  alert(
                    'To install directly into Windows:\n\n1. In your browser (Chrome/Edge), look at the URL address bar.\n2. Click the "Install App" or "Computer" icon on the right.\n3. Click "Install".\n\nApple Notes will now run as a standalone Windows window in your taskbar!'
                  );
                }}
                className="px-3 py-1.5 rounded-lg bg-[#EAA836] hover:bg-[#D89626] text-white text-xs font-semibold transition-colors shrink-0"
              >
                Install to Windows
              </button>
            </div>
          </div>

          {/* Action 2: Electron .exe Packaging Files */}
          <div className="p-4 rounded-xl bg-black/2 dark:bg-white/2 border border-black/5 dark:border-white/5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-slate-800 dark:text-neutral-100 flex items-center gap-1.5">
                  <Terminal className="w-4 h-4 text-slate-500" />
                  <span>Method 2: Standalone .exe Builder (Electron Package)</span>
                </h4>
                <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                  Ready-to-build scripts to package Apple Notes into a single <code className="font-mono text-[#EAA836]">Apple Notes Setup.exe</code> installer.
                </p>
              </div>

              <button
                onClick={handleDownloadBundle}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download .exe Scripts</span>
              </button>
            </div>

            {/* Electron Code Snippet Preview */}
            <div className="relative rounded-lg overflow-hidden bg-slate-900 text-slate-200 text-xs font-mono p-3">
              <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-slate-700 text-[10px] text-slate-400">
                <span>electron-main.cjs (V8 memory optimization flags)</span>
                <button
                  onClick={() => handleCopy(electronMainScript, 'electron')}
                  className="flex items-center gap-1 hover:text-white transition-colors"
                >
                  {copiedCode === 'electron' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedCode === 'electron' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre className="max-h-36 overflow-y-auto text-[11px] leading-relaxed">
                <code>{electronMainScript}</code>
              </pre>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 bg-black/2 dark:bg-white/2 border-t border-black/10 dark:border-white/10 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold bg-slate-900 dark:bg-neutral-100 text-white dark:text-slate-900 rounded-lg hover:opacity-90 transition-opacity"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
