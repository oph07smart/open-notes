import React from 'react';
import { useNotes } from '../context/NotesContext';
import { Sun, Moon, Network, PanelLeft } from 'lucide-react';

interface WindowFrameProps {
  onOpenGraph: () => void;
  isSidebarOpen: boolean;
  setIsSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

export const WindowFrame: React.FC<WindowFrameProps> = ({
  onOpenGraph,
  isSidebarOpen,
  setIsSidebarOpen,
}) => {
  const { themeMode, setThemeMode } = useNotes();

  return (
    <header className="liquid-glass-bar h-10 bg-[#E8E8EC] dark:bg-[#202022] border-b border-black/10 dark:border-white/10 flex items-center justify-between px-3 select-none app-drag-region shrink-0 text-xs transition-colors">
      {/* Left: sidebar toggle + app name */}
      <div className="flex items-center gap-2 app-no-drag">
        <button
          onClick={() => setIsSidebarOpen(prev => !prev)}
          title={isSidebarOpen ? 'Hide Sidebar' : 'Show Sidebar'}
          aria-label={isSidebarOpen ? 'Hide Sidebar' : 'Show Sidebar'}
          className="p-1.5 rounded-md hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-neutral-300 transition-colors"
        >
          <PanelLeft className="w-4 h-4" />
        </button>
        <span className="font-semibold text-slate-800 dark:text-neutral-200">Open Notes</span>
      </div>

      {/* Right section: System Utilities, Sync, Theme, Window controls */}
      <div className="flex items-center gap-1.5 app-no-drag">
        {/* Knowledge Graph */}
        <button
          onClick={onOpenGraph}
          title="Graph"
          aria-label="Graph"
          className="p-1.5 rounded-md hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-neutral-300 transition-colors"
        >
          <Network className="w-4 h-4" />
        </button>

        {/* Light / Dark Mode Switcher */}
        <button
          onClick={() => setThemeMode(themeMode === 'dark' ? 'light' : 'dark')}
          title="Toggle Dark / Light Theme"
          className="p-1.5 rounded-md hover:bg-black/5 dark:hover:bg-white/10 text-slate-700 dark:text-neutral-300 transition-colors"
        >
          {themeMode === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
        </button>

      </div>
    </header>
  );
};
