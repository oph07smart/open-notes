import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { Note, Folder, ViewMode, EditorMode, ThemeMode, WindowChrome, SortOrder, PerformanceStats } from '../types';
import {
  extractTitleAndSnippet,
  extractTags,
  resolveSyncConflicts,
  estimateMemoryUsage,
} from '../utils/notes-logic';
import { encryptNoteBody, decryptNoteBody } from '../utils/crypto-lock';

interface NotesContextType {
  notes: Note[];
  folders: Folder[];
  activeFolderId: string;
  setActiveFolderId: (id: string) => void;
  selectedNoteId: string | null;
  setSelectedNoteId: (id: string | null) => void;
  selectedNote: Note | null;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  activeTag: string | null;
  setActiveTag: (tag: string | null) => void;
  sortOrder: SortOrder;
  setSortOrder: (order: SortOrder) => void;
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  editorMode: EditorMode;
  setEditorMode: (mode: EditorMode) => void;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  liquidGlass: boolean;
  setLiquidGlass: React.Dispatch<React.SetStateAction<boolean>>;
  windowChrome: WindowChrome;
  setWindowChrome: (chrome: WindowChrome) => void;
  
  // Note actions
  createNote: (folderId?: string) => string;
  updateNote: (id: string, updates: Partial<Note>) => void;
  deleteNote: (id: string, permanent?: boolean) => void;
  restoreNote: (id: string) => void;
  togglePin: (id: string) => void;
  toggleLock: (id: string) => void;
  moveNoteToFolder: (noteId: string, targetFolderId: string) => void;
  duplicateNote: (id: string) => void;
  addDrawingToNote: (noteId: string, dataUrl: string) => void;
  deleteDrawingFromNote: (noteId: string, drawingId: string) => void;
  addVoiceMemoToNote: (noteId: string, audioUrl: string, duration: number) => void;
  deleteVoiceMemoFromNote: (noteId: string, memoId: string) => void;
  typewriterMode: boolean;
  setTypewriterMode: React.Dispatch<React.SetStateAction<boolean>>;
  setNotePaperStyle: (noteId: string, style: 'plain' | 'ruled' | 'grid' | 'dots') => void;
  setNoteFontFamily: (noteId: string, font: 'sans' | 'serif' | 'rounded' | 'mono') => void;
  setNotePassword: (noteId: string, password?: string) => void;
  lockNoteWithPassword: (noteId: string, password: string) => Promise<void>;
  unlockNoteWithPassword: (noteId: string, password: string) => Promise<boolean>;
  removeNoteLock: (noteId: string, password: string) => Promise<boolean>;
  relockNote: (noteId: string) => void;
  isNoteUnlocked: (noteId: string) => boolean;
  navigateToNoteByTitle: (title: string) => boolean;
  
  // Tag management (persistent & reorderable)
  customTags: string[];
  addCustomTag: (tag: string) => void;
  deleteCustomTag: (tag: string) => void;
  reorderCustomTags: (fromIndex: number, toIndex: number) => void;

  // Folder actions
  createFolder: (name: string, parentId?: string | null) => string;
  renameFolder: (id: string, name: string) => void;
  deleteFolder: (id: string) => void;
  reorderFolders: (fromId: string, toId: string) => void;
  
  // Sync & Cloud
  roomId: string;
  setRoomId: (id: string) => void;
  roomSecret: string;
  setRoomSecret: (secret: string) => void;
  isSyncing: boolean;
  lastSyncedAt: number | null;
  syncNow: () => Promise<void>;
  
  // Backup / Import / Export
  exportAllBackup: () => void;
  importBackup: (jsonData: string) => boolean;
  exportNoteMarkdown: (noteId: string) => void;
  exportAiPrompt: (noteId: string) => void;
  
  // Metrics & stats
  stats: PerformanceStats;
}

const NotesContext = createContext<NotesContextType | undefined>(undefined);

const INITIAL_FOLDERS: Folder[] = [
  { id: 'all', name: 'All iCloud', isSystem: true, icon: 'folders' },
  { id: 'notes', name: 'Notes', isSystem: true, icon: 'folder' },
  { id: 'quick', name: 'Quick Notes', isSystem: true, icon: 'edit-3' },
  { id: 'sketches', name: 'Sketches', isSystem: true, icon: 'edit' },
  { id: 'archive', name: 'Archive', isSystem: true, icon: 'archive' },
  { id: 'trash', name: 'Recently Deleted', isSystem: true, icon: 'trash' },
  // Custom user folders (exact folders from user screenshots)
  { id: 'folder-gift', name: 'Gift Ideas', isSystem: false },
  { id: 'folder-grocery', name: 'Grocery List', isSystem: false },
  { id: 'folder-home', name: 'Home Renovation 🛠️', isSystem: false },
  { id: 'folder-work', name: 'Work & Projects', isSystem: false },
];

const INITIAL_NOTES: Note[] = [
  {
    id: 'note-welcome',
    title: 'Welcome to Apple Notes for Windows',
    body: `# Welcome to Apple Notes for Windows

A native-feeling, ultra-lightweight clone of macOS Apple Notes designed specifically for Windows users seeking a clean, distraction-free note-taking experience with **Markdown support**, **Lenovo ThinkPad stylus drawing**, and **seamless cross-device sync**.

## Collapsible Sections & Headings
Click any heading above or on the small chevron to fold or expand sections, just like macOS Sonoma & Sequoia Apple Notes!

## Apple Notes Sequoia 5-Color Highlights
Organize your thoughts with the authentic Apple color palette:
- ==Yellow Amber== (Classic Apple warm accent)
- ==mint:Mint Green== (Fresh, completed tasks)
- ==pink:Rose Pink== (High priority, urgent items)
- ==purple:Violet Purple== (Creative inspiration & design)
- ==blue:Sky Blue== (Technical notes & specifications)

## Math Notes (iOS 18)
Write any math calculation ending with an equals sign \`=\` and press **Math** in the toolbar:
- Budget: 250 * 1.08 = 270
- Calculation: (45 + 15) / 2 = 30
- Monthly split: 1800 / 3 = 600

## Bi-directional Note Linking
Click directly on linked notes to navigate instantly:
- >>Markdown & Interactive Checklists Guide
- [[Windows Desktop & Electron (.exe) Integration]]

## Lenovo ThinkPad Stylus Drawing
Tap **Draw** in the toolbar to launch the Apple PencilKit-inspired canvas. Features full active stylus pressure sensitivity (\`e.pressure\`), smooth ballpoint pen, sketch pencil, and highlighter markup tools!

> "Simplicity is the ultimate sophistication." — Leonardo da Vinci`,
    folderId: 'notes',
    tags: ['apple', 'windows', 'productivity', 'math'],
    paperStyle: 'ruled',
    isPinned: true,
    isLocked: false,
    isDeleted: false,
    createdAt: Date.now() - 3600000 * 24 * 2,
    updatedAt: Date.now() - 3600000 * 2,
  },
  {
    id: 'note-markdown-guide',
    title: 'Markdown & Interactive Checklists Guide',
    body: `# Markdown & Formatting Guide

This notes app gives you full markdown power alongside the Apple Notes aesthetic.

### Interactive Checklists
Checklists here are interactive! Click them in preview mode to toggle them:
- [x] Create project structure
- [x] Configure Apple warm amber theme (#EAA836)
- [x] Add real-time cross-device sync
- [x] Add Lenovo ThinkPad stylus pressure drawing
- [x] Implement Math Notes (iOS 18)
- [ ] Export as Windows desktop .exe
- [ ] Star on GitHub

### Note Navigation
Navigate back to >>Welcome to Apple Notes for Windows or read about [[Quick Thoughts & Brainstorming]].

### Code Blocks
\`\`\`typescript
function calculateEfficiency(ramMb: number): string {
  if (ramMb <= 150) return "🚀 Peak Low-RAM Performance";
  return "Standard Desktop";
}
\`\`\`

### Data Tables
| Feature | Apple Notes Windows | Standard Notepad | Heavy Note Apps |
| :--- | :--- | :--- | :--- |
| RAM Usage | **~120 MB** | ~35 MB | 650 MB - 1.2 GB |
| Markdown | Yes (Rich & Live) | No | Yes |
| Device Sync | Instant Room QR | None | Cloud Account |
| Folder Tree | Full Hierarchy | None | Complex |`,
    folderId: 'folder-work',
    tags: ['markdown', 'guide', 'shortcuts'],
    paperStyle: 'grid',
    isPinned: false,
    isLocked: false,
    isDeleted: false,
    createdAt: Date.now() - 3600000 * 24,
    updatedAt: Date.now() - 3600000 * 4,
  },
  {
    id: 'note-windows-electron',
    title: 'Windows Desktop & Electron (.exe) Integration',
    body: `# Windows Desktop (.exe) & Low-RAM Architecture

Designed from the ground up for minimal resource usage on Windows machines:

### Memory Target: 100MB – 250MB
1. **Lightweight V8 Heap**: Zero heavy frameworks or memory leaks. Uses pure optimized DOM rendering and state caches.
2. **Flag Optimization**: When compiled via Electron, utilizes:
   \`--js-flags="--max-old-space-size=256" --disable-gpu-memory-buffer-compositor-resources\`
3. **PWA Standalone Mode**: Can be installed directly into Windows 11 as a native standalone desktop app via the top-bar button!

### Keyboard Shortcuts for Windows
- \`Ctrl + N\`: New note in current folder
- \`Ctrl + F\`: Focus note search bar
- \`Ctrl + B\`: Bold selection
- \`Ctrl + I\`: Italic selection
- \`Ctrl + Shift + P\`: Toggle Pin status
- \`Ctrl + Shift + M\`: Toggle Markdown Split Preview

#windows #electron #performance`,
    folderId: 'folder-ideas',
    tags: ['windows', 'electron', 'performance'],
    isPinned: false,
    isLocked: false,
    isDeleted: false,
    createdAt: Date.now() - 3600000 * 48,
    updatedAt: Date.now() - 3600000 * 6,
  },
  {
    id: 'note-locked-sample',
    title: 'Retirement Celebration & Private Vault',
    body: `# Retirement Celebration & Private Vault

This is a password-protected note. Your secret credentials, WiFi passwords, and private plans are locked here:

### Private Event Details
- Secret Venue: Skylight Rooftop Gardens
- Gift contribution pool code: #7829-VIP
- Master Safe PIN: 8492

### Password Security in Open Apple Notes
- Notes locked with a password hide their preview snippet in both List and Gallery views.
- Content is protected behind client-side password verification.
- AI Agent prompt export and markdown export are blocked unless the note is actively unlocked with your password.
- Default password for this sample note is \`1234\`.`,
    folderId: 'notes',
    tags: ['private', 'security', 'vault'],
    isPinned: true,
    isLocked: true,
    lockPassword: '1234',
    isDeleted: false,
    createdAt: Date.now() - 3600000 * 20,
    updatedAt: Date.now() - 3600000 * 5,
  },
  {
    id: 'note-grocery-list',
    title: 'Grocery List',
    body: `# Grocery List
#Grocery #Home

Weekly farmers market & grocery essentials:

- [ ] 🥚 Organic Eggs (2 dozen)
- [ ] 🍞 Sourdough Bread
- [ ] 🥛 Whole Milk & Oat Milk
- [ ] 🎂 Celebration Cake
- [ ] 🍅 Roma Tomatoes
- [ ] 🥔 Russet Potatoes
- [ ] 🍆 Japanese Eggplant
- [ ] 🧻 Paper Towels`,
    folderId: 'folder-grocery',
    tags: ['grocery', 'home'],
    isPinned: false,
    isLocked: false,
    isDeleted: false,
    createdAt: Date.now() - 3600000 * 8,
    updatedAt: Date.now() - 3600000 * 1,
  },
  {
    id: 'note-quick-capture',
    title: 'Quick Thoughts & Brainstorming',
    body: `# Quick Thoughts & Brainstorming

Jot down fleeting ideas instantly into the Quick Notes repository:

- Remember to sync with the mobile device via QR Code #sync
- Test folder hierarchy drag and drop #ideas
- Add custom color tags for priority categorization`,
    folderId: 'quick',
    tags: ['sync', 'ideas'],
    isPinned: false,
    isLocked: false,
    isDeleted: false,
    createdAt: Date.now() - 3600000 * 12,
    updatedAt: Date.now() - 3600000 * 12,
  },
];

export const NotesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Load initial notes & folders from localStorage if available
  const [notes, setNotes] = useState<Note[]>(() => {
    try {
      const saved = localStorage.getItem('apple_notes_data');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.warn('Failed to load notes from storage', e);
    }
    return INITIAL_NOTES;
  });

  const [folders, setFolders] = useState<Folder[]>(() => {
    try {
      const saved = localStorage.getItem('apple_notes_folders');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.warn('Failed to load folders from storage', e);
    }
    return INITIAL_FOLDERS;
  });

  const [activeFolderId, setActiveFolderId] = useState<string>('all');
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(notes[0]?.id || null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<SortOrder>('dateEdited');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [editorMode, setEditorMode] = useState<EditorMode>('rich');
  const [typewriterMode, setTypewriterMode] = useState<boolean>(false);
  const [themeMode, setThemeMode] = useState<ThemeMode>('light');
  const [liquidGlass, setLiquidGlass] = useState<boolean>(true);
  const [windowChrome, setWindowChrome] = useState<WindowChrome>('windows');
  // Persistent tag list (never auto-deletes tags when text is edited; supports user add/delete/reorder)
  const [customTags, setCustomTags] = useState<string[]>(() => {
    const tagSet = new Set<string>();
    try {
      const saved = localStorage.getItem('apple_notes_tags');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          parsed.forEach(t => {
            if (typeof t === 'string' && t.trim()) tagSet.add(t.trim().toLowerCase());
          });
        }
      }
    } catch {}
    notes.forEach(n => {
      if (!n.isDeleted && n.tags) {
        n.tags.forEach(t => tagSet.add(t.toLowerCase()));
      }
    });
    return Array.from(tagSet);
  });

  useEffect(() => {
    try {
      localStorage.setItem('apple_notes_tags', JSON.stringify(customTags));
    } catch {}
  }, [customTags]);

  // In-memory only vault for currently unlocked AES-256-GCM notes (never persisted to localStorage)
  const [unlockedVault, setUnlockedVault] = useState<Record<string, { body: string; password: string }>>({});

  // Auto-relock: when switching to another note, immediately wipe other unlocked notes from memory
  useEffect(() => {
    setUnlockedVault(prev => {
      const keys = Object.keys(prev);
      if (keys.length === 0) return prev;
      if (selectedNoteId && prev[selectedNoteId] && keys.length === 1) return prev;
      const next: Record<string, { body: string; password: string }> = {};
      if (selectedNoteId && prev[selectedNoteId]) {
        next[selectedNoteId] = prev[selectedNoteId];
      }
      return next;
    });
  }, [selectedNoteId]);

  // Auto-relock on tab hide / window exit
  useEffect(() => {
    const handleClearVault = () => {
      if (document.visibilityState === 'hidden') {
        setUnlockedVault({});
      }
    };
    const handlePageHide = () => setUnlockedVault({});
    document.addEventListener('visibilitychange', handleClearVault);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleClearVault);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, []);

  // Sync state
  const [roomId, setRoomId] = useState<string>(() => {
    return localStorage.getItem('apple_notes_room_id') || 'my-personal-notes';
  });
  const [roomSecret, setRoomSecret] = useState<string>(() => {
    return localStorage.getItem('apple_notes_room_secret') || '';
  });
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);

  // Broadcast channel for cross-tab sync
  const broadcastChannel = useMemo(() => {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      return new BroadcastChannel('apple_notes_channel');
    }
    return null;
  }, []);

  // Save to localStorage on change & broadcast
  useEffect(() => {
    try {
      localStorage.setItem('apple_notes_data', JSON.stringify(notes));
      broadcastChannel?.postMessage({ type: 'NOTES_UPDATE', notes });
    } catch (e) {
      console.error('Storage quota error', e);
    }
  }, [notes, broadcastChannel]);

  useEffect(() => {
    try {
      localStorage.setItem('apple_notes_folders', JSON.stringify(folders));
      broadcastChannel?.postMessage({ type: 'FOLDERS_UPDATE', folders });
    } catch (e) {
      console.error('Storage quota error', e);
    }
  }, [folders, broadcastChannel]);

  useEffect(() => {
    localStorage.setItem('apple_notes_room_id', roomId);
  }, [roomId]);

  useEffect(() => {
    localStorage.setItem('apple_notes_room_secret', roomSecret);
  }, [roomSecret]);

  // Handle incoming broadcast messages from other tabs / windows
  useEffect(() => {
    if (!broadcastChannel) return;
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'NOTES_UPDATE' && Array.isArray(event.data.notes)) {
        setNotes(prev => resolveSyncConflicts(prev, event.data.notes));
      } else if (event.data?.type === 'FOLDERS_UPDATE' && Array.isArray(event.data.folders)) {
        setFolders(event.data.folders);
      }
    };
    broadcastChannel.addEventListener('message', handleMessage);
    return () => broadcastChannel.removeEventListener('message', handleMessage);
  }, [broadcastChannel]);

  // Apply dark theme class to document
  useEffect(() => {
    const root = document.documentElement;
    if (themeMode === 'dark') {
      root.classList.add('dark');
    } else if (themeMode === 'light') {
      root.classList.remove('dark');
    } else {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      if (prefersDark) {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
    }
  }, [themeMode]);

  // Auto-encrypt any locked notes that still have plaintext body (e.g. initial sample locked note)
  useEffect(() => {
    const needsEncryption = notes.filter(n => n.isLocked && !n.encryptedPayload && n.body);
    if (needsEncryption.length === 0) return;

    let cancelled = false;
    (async () => {
      const updatesMap = new Map<string, Note>();
      for (const n of needsEncryption) {
        try {
          const payload = await encryptNoteBody(n.body, n.lockPassword || '1234');
          updatesMap.set(n.id, {
            ...n,
            body: '',
            lockPassword: undefined,
            encryptedPayload: payload,
          });
        } catch (err) {
          console.error('Failed to encrypt locked note', err);
        }
      }
      if (!cancelled && updatesMap.size > 0) {
        setNotes(prev => prev.map(n => updatesMap.get(n.id) || n));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [notes]);

  // Apply liquid-glass class to document root
  useEffect(() => {
    const root = document.documentElement;
    if (liquidGlass) {
      root.classList.add('liquid-glass-enabled');
    } else {
      root.classList.remove('liquid-glass-enabled');
    }
  }, [liquidGlass]);

  // Get active selected note object (injecting decrypted body from in-memory vault if unlocked)
  const selectedNote = useMemo(() => {
    if (!selectedNoteId) return null;
    const found = notes.find(n => n.id === selectedNoteId) || null;
    if (!found) return null;
    if (found.isLocked && unlockedVault[found.id]) {
      return { ...found, body: unlockedVault[found.id].body };
    }
    return found;
  }, [notes, selectedNoteId, unlockedVault]);

  // Note CRUD operations
  const createNote = useCallback((folderId?: string) => {
    const targetFolder = folderId || (activeFolderId === 'trash' || activeFolderId === 'archive' ? 'notes' : activeFolderId === 'all' ? 'notes' : activeFolderId);
    const newId = `note-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const newNote: Note = {
      id: newId,
      title: 'New Note',
      body: '',
      folderId: targetFolder,
      tags: [],
      isPinned: false,
      isLocked: false,
      isDeleted: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    setNotes(prev => [newNote, ...prev]);
    setSelectedNoteId(newId);
    return newId;
  }, [activeFolderId]);

  const updateNote = useCallback((id: string, updates: Partial<Note>) => {
    const vaultEntry = unlockedVault[id];

    // If this is a locked note currently unlocked in memory, keep plaintext out of localStorage!
    if (vaultEntry && updates.body !== undefined) {
      const newPlaintext = updates.body;
      setUnlockedVault(prev => ({
        ...prev,
        [id]: { ...vaultEntry, body: newPlaintext },
      }));

      // Update metadata immediately, then encrypt body asynchronously
      setNotes(prev =>
        prev.map(note => {
          if (note.id !== id) return note;
          const currentTitle = updates.title !== undefined ? updates.title : note.title;
          const { title } = extractTitleAndSnippet(newPlaintext, currentTitle);
          const tags = extractTags(newPlaintext);
          return {
            ...note,
            ...updates,
            body: '',
            lockPassword: undefined,
            title,
            tags: updates.tags || tags,
            updatedAt: Date.now(),
          };
        })
      );

      encryptNoteBody(newPlaintext, vaultEntry.password)
        .then(payload => {
          setNotes(prev =>
            prev.map(n => (n.id === id ? { ...n, encryptedPayload: payload, body: '', lockPassword: undefined } : n))
          );
        })
        .catch(err => console.error('Failed to re-encrypt note on edit', err));
      return;
    }

    setNotes(prev =>
      prev.map(note => {
        if (note.id !== id) return note;
        const newBody = updates.body !== undefined ? updates.body : note.body;
        const currentTitle = updates.title !== undefined ? updates.title : note.title;
        const { title } = extractTitleAndSnippet(newBody, currentTitle);
        const tags = extractTags(newBody);

        return {
          ...note,
          ...updates,
          title,
          tags: updates.tags || tags,
          updatedAt: Date.now(),
        };
      })
    );

    if (updates.body !== undefined) {
      const discovered = extractTags(updates.body);
      if (discovered.length > 0) {
        setCustomTags(prev => {
          const existing = new Set(prev.map(t => t.toLowerCase()));
          const additions = discovered.filter(t => !existing.has(t.toLowerCase()));
          return additions.length > 0 ? [...prev, ...additions] : prev;
        });
      }
    }
  }, [unlockedVault]);

  const deleteNote = useCallback((id: string, permanent: boolean = false) => {
    setNotes(prev => {
      if (permanent) {
        return prev.filter(n => n.id !== id);
      }
      return prev.map(n => (n.id === id ? { ...n, isDeleted: true, updatedAt: Date.now() } : n));
    });

    // If currently selected note is deleted, select next available
    setSelectedNoteId(prevId => {
      if (prevId === id) {
        const remaining = notes.filter(n => n.id !== id && !n.isDeleted);
        return remaining[0]?.id || null;
      }
      return prevId;
    });
  }, [notes]);

  const restoreNote = useCallback((id: string) => {
    setNotes(prev =>
      prev.map(n => (n.id === id ? { ...n, isDeleted: false, updatedAt: Date.now() } : n))
    );
  }, []);

  const togglePin = useCallback((id: string) => {
    setNotes(prev =>
      prev.map(n => (n.id === id ? { ...n, isPinned: !n.isPinned, updatedAt: Date.now() } : n))
    );
  }, []);

  const toggleLock = useCallback((id: string) => {
    setNotes(prev =>
      prev.map(n => (n.id === id ? { ...n, isLocked: !n.isLocked, updatedAt: Date.now() } : n))
    );
  }, []);

  const moveNoteToFolder = useCallback((noteId: string, targetFolderId: string) => {
    setNotes(prev =>
      prev.map(n => (n.id === noteId ? { ...n, folderId: targetFolderId, updatedAt: Date.now() } : n))
    );
  }, []);

  const duplicateNote = useCallback((id: string) => {
    const existing = notes.find(n => n.id === id);
    if (!existing) return;
    const newId = `note-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const copy: Note = {
      ...existing,
      id: newId,
      title: `${existing.title} (Copy)`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setNotes(prev => [copy, ...prev]);
    setSelectedNoteId(newId);
  }, [notes]);

  const addDrawingToNote = useCallback((noteId: string, dataUrl: string) => {
    const newDrawingId = `drawing-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    setNotes(prev =>
      prev.map(note => {
        if (note.id !== noteId) return note;
        const currentDrawings = note.drawings || [];
        return {
          ...note,
          drawings: [...currentDrawings, { id: newDrawingId, dataUrl, createdAt: Date.now() }],
          updatedAt: Date.now(),
        };
      })
    );
  }, []);

  const deleteDrawingFromNote = useCallback((noteId: string, drawingId: string) => {
    setNotes(prev =>
      prev.map(note => {
        if (note.id !== noteId) return note;
        return {
          ...note,
          drawings: (note.drawings || []).filter(d => d.id !== drawingId),
          updatedAt: Date.now(),
        };
      })
    );
  }, []);

  const addVoiceMemoToNote = useCallback((noteId: string, audioUrl: string, duration: number) => {
    const newMemoId = `memo-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    setNotes(prev =>
      prev.map(note => {
        if (note.id !== noteId) return note;
        const currentMemos = note.voiceMemos || [];
        return {
          ...note,
          voiceMemos: [...currentMemos, { id: newMemoId, audioUrl, duration, createdAt: Date.now() }],
          updatedAt: Date.now(),
        };
      })
    );
  }, []);

  const deleteVoiceMemoFromNote = useCallback((noteId: string, memoId: string) => {
    setNotes(prev =>
      prev.map(note => {
        if (note.id !== noteId) return note;
        return {
          ...note,
          voiceMemos: (note.voiceMemos || []).filter(m => m.id !== memoId),
          updatedAt: Date.now(),
        };
      })
    );
  }, []);

  const setNotePaperStyle = useCallback((noteId: string, style: 'plain' | 'ruled' | 'grid' | 'dots') => {
    setNotes(prev =>
      prev.map(n => (n.id === noteId ? { ...n, paperStyle: style, updatedAt: Date.now() } : n))
    );
  }, []);

  const setNoteFontFamily = useCallback((noteId: string, font: 'sans' | 'serif' | 'rounded' | 'mono') => {
    setNotes(prev =>
      prev.map(n => (n.id === noteId ? { ...n, fontFamily: font, updatedAt: Date.now() } : n))
    );
  }, []);

  const setNotePassword = useCallback((noteId: string, password?: string) => {
    setNotes(prev =>
      prev.map(n =>
        n.id === noteId
          ? { ...n, isLocked: !!password, lockPassword: password, updatedAt: Date.now() }
          : n
      )
    );
  }, []);

  const lockNoteWithPassword = useCallback(async (noteId: string, password: string) => {
    const target = notes.find(n => n.id === noteId);
    if (!target) return;
    const plaintext = unlockedVault[noteId]?.body ?? target.body ?? '';
    const payload = await encryptNoteBody(plaintext, password);

    setNotes(prev =>
      prev.map(n =>
        n.id === noteId
          ? {
              ...n,
              isLocked: true,
              body: '',
              lockPassword: undefined,
              encryptedPayload: payload,
              updatedAt: Date.now(),
            }
          : n
      )
    );
    // Immediately lock the note and clear it from memory so the lock screen appears right away
    setUnlockedVault(prev => {
      const next = { ...prev };
      delete next[noteId];
      return next;
    });
  }, [notes, unlockedVault]);

  const unlockNoteWithPassword = useCallback(async (noteId: string, password: string): Promise<boolean> => {
    const target = notes.find(n => n.id === noteId);
    if (!target) return false;

    if (target.encryptedPayload) {
      try {
        const decrypted = await decryptNoteBody(target.encryptedPayload, password);
        setUnlockedVault(prev => ({
          ...prev,
          [noteId]: { body: decrypted, password },
        }));
        return true;
      } catch {
        return false;
      }
    }

    // Legacy fallback if unencrypted
    const expected = target.lockPassword;
    if (expected && password === expected) {
      const plaintext = target.body || '';
      const payload = await encryptNoteBody(plaintext, password);
      setNotes(prev =>
        prev.map(n =>
          n.id === noteId
            ? { ...n, body: '', lockPassword: undefined, encryptedPayload: payload }
            : n
        )
      );
      setUnlockedVault(prev => ({
        ...prev,
        [noteId]: { body: plaintext, password },
      }));
      return true;
    }
    return false;
  }, [notes]);

  const removeNoteLock = useCallback(async (noteId: string, password: string): Promise<boolean> => {
    const target = notes.find(n => n.id === noteId);
    if (!target) return false;

    let decryptedBody = target.body || '';
    if (target.encryptedPayload) {
      try {
        decryptedBody = await decryptNoteBody(target.encryptedPayload, password);
      } catch {
        return false;
      }
    } else if (target.lockPassword && password !== target.lockPassword) {
      return false;
    }

    setNotes(prev =>
      prev.map(n =>
        n.id === noteId
          ? {
              ...n,
              isLocked: false,
              body: decryptedBody,
              encryptedPayload: undefined,
              lockPassword: undefined,
              updatedAt: Date.now(),
            }
          : n
      )
    );
    setUnlockedVault(prev => {
      const next = { ...prev };
      delete next[noteId];
      return next;
    });
    return true;
  }, [notes]);

  const relockNote = useCallback((noteId: string) => {
    setUnlockedVault(prev => {
      const next = { ...prev };
      delete next[noteId];
      return next;
    });
  }, []);

  const isNoteUnlocked = useCallback((noteId: string) => {
    return !!unlockedVault[noteId];
  }, [unlockedVault]);

  const addCustomTag = useCallback((tag: string) => {
    const clean = tag.trim().replace(/^#+/, '').toLowerCase();
    if (!clean) return;
    setCustomTags(prev => (prev.includes(clean) ? prev : [...prev, clean]));
  }, []);

  const deleteCustomTag = useCallback((tag: string) => {
    const lower = tag.toLowerCase();
    setCustomTags(prev => prev.filter(t => t.toLowerCase() !== lower));
    setActiveTag(prev => (prev?.toLowerCase() === lower ? null : prev));
    setNotes(prev =>
      prev.map(n => ({
        ...n,
        tags: (n.tags || []).filter(t => t.toLowerCase() !== lower),
      }))
    );
  }, []);

  const reorderCustomTags = useCallback((fromIndex: number, toIndex: number) => {
    setCustomTags(prev => {
      if (fromIndex < 0 || toIndex < 0 || fromIndex >= prev.length || toIndex >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, moved);
      return copy;
    });
  }, []);

  const reorderFolders = useCallback((fromId: string, toId: string) => {
    setFolders(prev => {
      const fromIndex = prev.findIndex(f => f.id === fromId);
      const toIndex = prev.findIndex(f => f.id === toId);
      if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, moved);
      return copy;
    });
  }, []);

  const navigateToNoteByTitle = useCallback((targetTitle: string): boolean => {
    const clean = targetTitle.trim().toLowerCase();
    const found = notes.find(n => !n.isDeleted && n.title.toLowerCase() === clean);
    if (found) {
      setSelectedNoteId(found.id);
      return true;
    }
    // Partial match fallback
    const partial = notes.find(n => !n.isDeleted && n.title.toLowerCase().includes(clean));
    if (partial) {
      setSelectedNoteId(partial.id);
      return true;
    }
    return false;
  }, [notes]);

  // Folder CRUD
  const createFolder = useCallback((name: string, parentId?: string | null) => {
    const newId = `folder-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const newFolder: Folder = {
      id: newId,
      name: name.trim() || 'New Folder',
      parentId: parentId || null,
      isSystem: false,
    };
    setFolders(prev => [...prev, newFolder]);
    setActiveFolderId(newId);
    return newId;
  }, []);

  const renameFolder = useCallback((id: string, name: string) => {
    setFolders(prev =>
      prev.map(f => (f.id === id && !f.isSystem ? { ...f, name: name.trim() || f.name } : f))
    );
  }, []);

  const deleteFolder = useCallback((id: string) => {
    // Move all notes inside this folder to 'notes'
    setNotes(prev =>
      prev.map(n => (n.folderId === id ? { ...n, folderId: 'notes', updatedAt: Date.now() } : n))
    );
    // Delete folder
    setFolders(prev => prev.filter(f => f.id !== id || f.isSystem));
    setActiveFolderId('all');
  }, []);

  // Sync with Express backend
  const syncNow = useCallback(async () => {
    if (!roomId) return;
    setIsSyncing(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (roomSecret) {
        headers['x-sync-secret'] = roomSecret;
      }

      // Push local state and receive merged state
      const res = await fetch(`/api/sync/${encodeURIComponent(roomId)}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          notes,
          folders,
          secret: roomSecret,
          lastUpdated: Date.now(),
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.notes) {
          setNotes(prev => resolveSyncConflicts(prev, data.notes));
        }
        setLastSyncedAt(Date.now());
      } else if (res.status === 401) {
        console.warn('Sync rejected: Room secret required or incorrect.');
      }
    } catch (err) {
      console.warn('Sync server offline or unreachable', err);
    } finally {
      setIsSyncing(false);
    }
  }, [roomId, roomSecret, notes, folders]);

  // Auto-sync polling every 20 seconds if room is configured
  useEffect(() => {
    if (!roomId) return;
    const timer = setInterval(() => {
      syncNow();
    }, 20000);
    return () => clearInterval(timer);
  }, [roomId, syncNow]);

  // Export / Import
  const exportAllBackup = useCallback(() => {
    const payload = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      notes,
      folders,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AppleNotes_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [notes, folders]);

  const importBackup = useCallback((jsonData: string): boolean => {
    try {
      const parsed = JSON.parse(jsonData);
      if (Array.isArray(parsed.notes)) {
        setNotes(prev => resolveSyncConflicts(prev, parsed.notes));
        if (Array.isArray(parsed.folders)) {
          // Merge custom folders
          setFolders(prev => {
            const system = prev.filter(f => f.isSystem);
            const custom = parsed.folders.filter((f: Folder) => !f.isSystem);
            return [...system, ...custom];
          });
        }
        return true;
      }
    } catch (e) {
      console.error('Failed to parse backup', e);
    }
    return false;
  }, []);

  const exportNoteMarkdown = useCallback((noteId: string) => {
    const note = notes.find(n => n.id === noteId);
    if (!note) return;
    const blob = new Blob([note.body], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${note.title.replace(/[^a-zA-Z0-9_-]/g, '_') || 'Note'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }, [notes]);

  const exportAiPrompt = useCallback((noteId: string) => {
    const note = notes.find(n => n.id === noteId);
    if (!note) return;
    const folder = folders.find(f => f.id === note.folderId);
    const content = `---
title: "${note.title}"
date: "${new Date(note.updatedAt).toISOString()}"
folder: "${folder?.name || 'Notes'}"
tags: [${note.tags.map(t => `"${t}"`).join(', ')}]
---

# ${note.title}

${note.body}
`;
    navigator.clipboard.writeText(content);
    const blob = new Blob([content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${note.title.replace(/[^a-zA-Z0-9_-]/g, '_') || 'Note'}_AI_Prompt.md`;
    a.click();
    URL.revokeObjectURL(url);
  }, [notes, folders]);

  // Performance stats calculation
  const stats = useMemo(() => estimateMemoryUsage(notes, folders), [notes, folders]);

  return (
    <NotesContext.Provider
      value={{
        notes,
        folders,
        activeFolderId,
        setActiveFolderId,
        selectedNoteId,
        setSelectedNoteId,
        selectedNote,
        searchQuery,
        setSearchQuery,
        activeTag,
        setActiveTag,
        sortOrder,
        setSortOrder,
        viewMode,
        setViewMode,
        editorMode,
        setEditorMode,
        typewriterMode,
        setTypewriterMode,
        themeMode,
        setThemeMode,
        liquidGlass,
        setLiquidGlass,
        windowChrome,
        setWindowChrome,
        createNote,
        updateNote,
        deleteNote,
        restoreNote,
        togglePin,
        toggleLock,
        moveNoteToFolder,
        duplicateNote,
        addDrawingToNote,
        deleteDrawingFromNote,
        addVoiceMemoToNote,
        deleteVoiceMemoFromNote,
        setNotePaperStyle,
        setNoteFontFamily,
        setNotePassword,
        lockNoteWithPassword,
        unlockNoteWithPassword,
        removeNoteLock,
        relockNote,
        isNoteUnlocked,
        navigateToNoteByTitle,
        customTags,
        addCustomTag,
        deleteCustomTag,
        reorderCustomTags,
        createFolder,
        renameFolder,
        deleteFolder,
        reorderFolders,
        roomId,
        setRoomId,
        roomSecret,
        setRoomSecret,
        isSyncing,
        lastSyncedAt,
        syncNow,
        exportAllBackup,
        importBackup,
        exportNoteMarkdown,
        exportAiPrompt,
        stats,
      }}
    >
      {children}
    </NotesContext.Provider>
  );
};

export const useNotes = () => {
  const context = useContext(NotesContext);
  if (!context) {
    throw new Error('useNotes must be used within a NotesProvider');
  }
  return context;
};
