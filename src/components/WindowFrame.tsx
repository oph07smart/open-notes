import React from 'react';
import { useNotes } from '../context/NotesContext';
import {
  Minus,
  Square,
  X,
  Laptop,
  Apple,
  Sun,
  Moon,
  Cloud,
  RefreshCw,
  Cpu,
  Download,
  FolderOpen,
  Droplets,
  Plug,
  Network,
} from 'lucide-react';

interface WindowFrameProps {
  onOpenSync: () => void;
  onOpenPackager: () => void;
  onOpenPerformance: () => void;
  onOpenMcp: () => void;
  onOpenGraph: () => void;
  isSidebarOpen: boolean;
  setIsSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

export const WindowFrame: React.FC<WindowFrameProps> = ({
  onOpenSync,
  onOpenPackager,
  onOpenPerformance,
  onOpenMcp,
  onOpenGraph,
  isSidebarOpen,
  setIsSidebarOpen,
}) => {
  const {
    windowChrome,
    setWindowChrome,
    themeMode,
    setThemeMode,
    liquidGlass,
    setLiquidGlass,
    isSyncing,
    lastSyncedAt,
    stats,
    activeFolderId,
    folders,
  } = useNotes();

  const currentFolder = folders.find(f => f.id === activeFolderId);

  return (
    <header className="liquid-glass-bar h-10 bg-[#E8E8EC] dark:bg-[#202022] border-b border-black/10 dark:border-white/10 flex items-center justify-between px-3 select-none app-drag-region shrink-0 text-xs transition-colors">
      {/* Left section: Window Controls or Toggle */}
      <div className="flex items-center gap-3 app-no-drag">
        {windowChrome === 'macos' ? (
          <div className="flex items-center gap-2 pr-2">
            <span
              title="Close"
              className="w-3 h-3 rounded-full bg-[#FF5F56] border border-[#E0443E] inline-block hover:brightness-90 cursor-pointer shadow-xs transition-transform active:scale-90"
              onClick={() => {
                if (window.confirm('Close Apple Notes window?')) {
                  window.close();
                }
              }}
            />
            <span
              title="Minimize"
              className="w-3 h-3 rounded-full bg-[#FFBD2E] border border-[#DEA123] inline-block hover:brightness-90 cursor-pointer shadow-xs transition-transform active:scale-90"
            />
            <span
              title="Maximize"
              className="w-3 h-3 rounded-full bg-[#27C93F] border border-[#1AAB29] inline-block hover:brightness-90 cursor-pointer shadow-xs transition-transform active:scale-90"
              onClick={() => {
                if (!document.fullscreenElement) {
                  document.documentElement.requestFullscreen().catch(() => {});
                } else {
                  document.exitFullscreen().catch(() => {});
                }
              }}
            />
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsSidebarOpen(prev => !prev)}
              title={isSidebarOpen ? 'Hide Sidebar' : 'Show Sidebar'}
              className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 text-slate-700 dark:text-neutral-200 transition-colors"
            >
              <FolderOpen className="w-3.5 h-3.5" />
            </button>
            <span className="font-semibold text-slate-800 dark:text-neutral-200 flex items-center gap-1.5">
              <img
                src="/src/assets/images/open_notes_logo_1794309197081.jpg"
                alt="Open Notes Logo"
                referrerPolicy="no-referrer"
                className="w-5 h-5 rounded-md object-cover shadow-xs border border-black/10 dark:border-white/15"
              />
              Open Notes
            </span>
          </div>
        )}

        {/* Folder breadcrumb */}
        {windowChrome === 'macos' && (
          <button
            onClick={() => setIsSidebarOpen(prev => !prev)}
            title="Toggle Sidebar"
            className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 text-slate-700 dark:text-neutral-300"
          >
            <FolderOpen className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Center section: App title & Current Context */}
      <div className="flex items-center gap-2 text-slate-600 dark:text-neutral-400 font-medium truncate max-w-xs md:max-w-md">
        <img
          src="/src/assets/images/open_notes_logo_1794309197081.jpg"
          alt="Open Notes"
          referrerPolicy="no-referrer"
          className="w-4 h-4 rounded-sm object-cover shadow-2xs border border-black/10 dark:border-white/10 shrink-0"
        />
        <span>{currentFolder?.name || 'All Notes'}</span>
        <span className="text-black/30 dark:text-white/20">·</span>
        <span className="text-[11px] text-slate-500 dark:text-neutral-400">Open Notes</span>
      </div>

      {/* Right section: System Utilities, Sync, Theme, Window controls */}
      <div className="flex items-center gap-1.5 app-no-drag">
        {/* Sync Status Button */}
        <button
          onClick={onOpenSync}
          title={`Cross-Device Sync (${lastSyncedAt ? 'Synced' : 'Ready to pair'})`}
          className="flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium hover:bg-black/5 dark:hover:bg-white/10 text-slate-700 dark:text-neutral-300 transition-colors"
        >
          {isSyncing ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#EAA836]" />
          ) : (
            <Cloud className="w-3.5 h-3.5 text-blue-500" />
          )}
          <span className="hidden sm:inline">Sync</span>
        </button>

        {/* Second Brain Knowledge Graph */}
        <button
          onClick={onOpenGraph}
          title="Second Brain Knowledge Graph (Obsidian-style)"
          className="flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-[#EAA836]/12 hover:bg-[#EAA836]/20 text-[#B87A14] dark:text-[#F3BA59] transition-colors"
        >
          <Network className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Graph</span>
        </button>

        {/* AI MCP One-Liner Connect */}
        <button
          onClick={onOpenMcp}
          title="Connect Any AI Tool via MCP (One-Liner)"
          className="flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-purple-500/12 hover:bg-purple-500/20 text-purple-600 dark:text-purple-400 transition-colors"
        >
          <Plug className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">MCP</span>
        </button>

        {/* Windows .exe / Electron Package Hub */}
        <button
          onClick={onOpenPackager}
          title="Windows Desktop .exe & Install Guide"
          className="flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-[#EAA836]/15 hover:bg-[#EAA836]/25 text-[#B87A14] dark:text-[#F3BA59] transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Windows .exe</span>
        </button>

        {/* Chrome Switcher: Windows 11 vs macOS */}
        <button
          onClick={() => setWindowChrome(windowChrome === 'windows' ? 'macos' : 'windows')}
          title={`Switch window style (Currently: ${windowChrome === 'windows' ? 'Windows 11 Fluent' : 'macOS Sonoma'})`}
          className="p-1.5 rounded-md hover:bg-black/5 dark:hover:bg-white/10 text-slate-700 dark:text-neutral-300 transition-colors"
        >
          {windowChrome === 'windows' ? <Laptop className="w-3.5 h-3.5" /> : <Apple className="w-3.5 h-3.5" />}
        </button>

        {/* Liquid Glass Filter Toggle */}
        <button
          onClick={() => setLiquidGlass(prev => !prev)}
          title={liquidGlass ? 'Liquid Glass Filter: ON' : 'Liquid Glass Filter: OFF'}
          className={`p-1.5 rounded-md transition-colors ${
            liquidGlass
              ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
              : 'hover:bg-black/5 dark:hover:bg-white/10 text-slate-700 dark:text-neutral-300'
          }`}
        >
          <Droplets className="w-3.5 h-3.5" />
        </button>

        {/* Light / Dark Mode Switcher */}
        <button
          onClick={() => setThemeMode(themeMode === 'dark' ? 'light' : 'dark')}
          title="Toggle Dark / Light Theme"
          className="p-1.5 rounded-md hover:bg-black/5 dark:hover:bg-white/10 text-slate-700 dark:text-neutral-300 transition-colors"
        >
          {themeMode === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
        </button>

        {/* Windows 11 Native Frame Buttons */}
        {windowChrome === 'windows' && (
          <div className="flex items-center ml-1 border-l border-black/10 dark:border-white/10 pl-1">
            <button
              title="Minimize"
              className="p-1 px-2 rounded hover:bg-black/5 dark:hover:bg-white/10 text-slate-700 dark:text-neutral-300"
            >
              <Minus className="w-3 h-3" />
            </button>
            <button
              title="Maximize"
              className="p-1 px-2 rounded hover:bg-black/5 dark:hover:bg-white/10 text-slate-700 dark:text-neutral-300"
              onClick={() => {
                if (!document.fullscreenElement) {
                  document.documentElement.requestFullscreen().catch(() => {});
                } else {
                  document.exitFullscreen().catch(() => {});
                }
              }}
            >
              <Square className="w-2.5 h-2.5" />
            </button>
            <button
              title="Close"
              className="p-1 px-2 rounded hover:bg-red-500 hover:text-white text-slate-700 dark:text-neutral-300 transition-colors"
              onClick={() => {
                if (window.confirm('Close Apple Notes?')) {
                  window.close();
                }
              }}
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
