import React, { useState, useEffect } from 'react';
import { NotesProvider, useNotes } from './context/NotesContext';
import { WindowFrame } from './components/WindowFrame';
import { FolderSidebar } from './components/FolderSidebar';
import { NotesList } from './components/NotesList';
import { NoteEditor } from './components/NoteEditor';
import { KnowledgeGraphModal } from './components/KnowledgeGraphModal';
import { WelcomeModal } from './components/WelcomeModal';

const NotesAppContent: React.FC = () => {
  const {
    createNote,
    deleteNote,
    togglePin,
    selectedNoteId,
    editorMode,
    setEditorMode,
    setRoomId,
    syncNow,
  } = useNotes();

  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isGraphModalOpen, setIsGraphModalOpen] = useState(false);
  const [isWelcomeOpen, setIsWelcomeOpen] = useState(false);

  // Check URL params for room sync
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const roomParam = params.get('room');
      if (roomParam) {
        setRoomId(roomParam);
        setTimeout(() => syncNow(), 200);
      }
    }
  }, [setRoomId, syncNow]);

  // First-run welcome: shown once, then remembered in localStorage
  useEffect(() => {
    try {
      if (localStorage.getItem('open_notes_onboarded') !== '1') {
        setIsWelcomeOpen(true);
      }
    } catch {}
  }, []);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+N or Cmd+N: New Note
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n' && !e.shiftKey) {
        e.preventDefault();
        createNote();
        return;
      }

      // Ctrl+F or Cmd+F: Search Focus
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && !e.shiftKey) {
        e.preventDefault();
        const searchInput = document.querySelector('input[placeholder*="Search"]') as HTMLInputElement;
        if (searchInput) {
          searchInput.focus();
          searchInput.select();
        }
        return;
      }

      // Ctrl+Shift+P: Toggle Pin
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        if (selectedNoteId) {
          togglePin(selectedNoteId);
        }
        return;
      }

      // Ctrl+Shift+D: Delete Note
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        if (selectedNoteId) {
          deleteNote(selectedNoteId);
        }
        return;
      }

      // Ctrl+Shift+M: Cycle Markdown Mode
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setEditorMode(editorMode === 'split' ? 'rich' : editorMode === 'rich' ? 'raw' : 'split');
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [createNote, selectedNoteId, togglePin, deleteNote, editorMode, setEditorMode]);

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#F5F5F7] dark:bg-[#1E1E1E] text-slate-800 dark:text-neutral-100 font-sans">
      {/* Top Window Chrome */}
      <WindowFrame
        onOpenGraph={() => setIsGraphModalOpen(true)}
        isSidebarOpen={isSidebarOpen}
        setIsSidebarOpen={setIsSidebarOpen}
      />

      {/* 3-Pane Apple Notes Layout */}
      <div className="flex-1 flex flex-row overflow-hidden relative">
        {/* Pane 1: Folders Tree */}
        {isSidebarOpen && <FolderSidebar />}

        {/* Pane 2: Notes List & Search */}
        <NotesList />

        {/* Pane 3: Rich Markdown Note Editor */}
        <NoteEditor />
      </div>

      {/* Modals */}
      <KnowledgeGraphModal
        isOpen={isGraphModalOpen}
        onClose={() => setIsGraphModalOpen(false)}
      />

      <WelcomeModal
        isOpen={isWelcomeOpen}
        onClose={() => setIsWelcomeOpen(false)}
      />
    </div>
  );
};

export default function App() {
  return (
    <NotesProvider>
      <NotesAppContent />
    </NotesProvider>
  );
}
