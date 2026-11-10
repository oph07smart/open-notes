import React, { useMemo, useState } from 'react';
import { useNotes } from '../context/NotesContext';
import { filterNotes, formatAppleDate, extractTitleAndSnippet } from '../utils/notes-logic';
import { Note } from '../types';
import {
  Search,
  X,
  SlidersHorizontal,
  LayoutGrid,
  List,
  Pin,
  Lock,
  Edit,
  Trash2,
  Copy,
  FolderInput,
  Download,
  MoreVertical,
  Plus,
} from 'lucide-react';

export const NotesList: React.FC = () => {
  const {
    notes,
    folders,
    activeFolderId,
    selectedNoteId,
    setSelectedNoteId,
    searchQuery,
    setSearchQuery,
    activeTag,
    setActiveTag,
    sortOrder,
    setSortOrder,
    viewMode,
    setViewMode,
    createNote,
    deleteNote,
    togglePin,
    toggleLock,
    duplicateNote,
    moveNoteToFolder,
    exportNoteMarkdown,
  } = useNotes();

  const [contextMenuNote, setContextMenuNote] = useState<{
    note: Note;
    x: number;
    y: number;
  } | null>(null);

  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const [moveFolderDropdownNoteId, setMoveFolderDropdownNoteId] = useState<string | null>(null);

  // Filter notes
  const { pinned, unpinned } = useMemo(() => {
    return filterNotes(notes, activeFolderId, searchQuery, activeTag, sortOrder);
  }, [notes, activeFolderId, searchQuery, activeTag, sortOrder]);

  const totalCount = pinned.length + unpinned.length;

  const currentFolder = folders.find(f => f.id === activeFolderId);

  const handleContextMenu = (e: React.MouseEvent, note: Note) => {
    e.preventDefault();
    setContextMenuNote({
      note,
      x: Math.min(e.clientX, window.innerWidth - 180),
      y: Math.min(e.clientY, window.innerHeight - 240),
    });
  };

  const renderNoteCard = (note: Note) => {
    const isSelected = selectedNoteId === note.id;
    const { title, snippet } = extractTitleAndSnippet(note.body, note.title);
    const dateStr = formatAppleDate(note.updatedAt);
    const folder = folders.find(f => f.id === note.folderId);

    if (viewMode === 'gallery') {
      return (
        <div
          key={note.id}
          onClick={() => setSelectedNoteId(note.id)}
          onContextMenu={e => handleContextMenu(e, note)}
          className="group cursor-pointer select-none flex flex-col items-center"
        >
          {/* Card Paper Preview */}
          <div
            className={`w-full aspect-[4/3] rounded-xl transition-all border p-3 flex flex-col justify-between overflow-hidden relative ${
              isSelected
                ? 'bg-[#FDF9ED] dark:bg-[#322A17] border-[#EBA83A] shadow-md ring-2 ring-[#EBA83A]/30'
                : 'bg-white dark:bg-[#252528] border-black/10 dark:border-white/10 shadow-xs hover:shadow-md'
            }`}
          >
            {note.isPinned && (
              <div className="absolute top-2 right-2 w-6 h-6 rounded bg-black/5 dark:bg-white/10 flex items-center justify-center text-slate-600 dark:text-neutral-300 shadow-2xs">
                <Pin className="w-3.5 h-3.5 fill-current" />
              </div>
            )}
            {note.isLocked && (
              <div className="absolute top-2 right-2 w-6 h-6 rounded bg-black/5 dark:bg-white/10 flex items-center justify-center text-slate-400 shadow-2xs">
                <Lock className="w-3.5 h-3.5" />
              </div>
            )}

            {note.isLocked ? (
              <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 dark:text-neutral-500 space-y-1.5 py-4">
                <div className="w-9 h-9 rounded-full bg-black/5 dark:bg-white/5 flex items-center justify-center text-[#EBA83A]">
                  <Lock className="w-4 h-4 stroke-[2]" />
                </div>
                <span className="text-[10px] font-semibold text-slate-500 dark:text-neutral-400">Locked Note</span>
              </div>
            ) : note.drawings && note.drawings[0] ? (
              <div className="w-full h-full flex items-center justify-center bg-white rounded overflow-hidden">
                <img
                  src={note.drawings[0].dataUrl}
                  alt={title}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            ) : (
              <div className="space-y-1 overflow-hidden">
                <p className="text-[11px] font-bold text-slate-800 dark:text-neutral-100 truncate">
                  {title}
                </p>
                <p className="text-[10px] text-slate-500 dark:text-neutral-400 line-clamp-4 leading-relaxed font-sans">
                  {snippet}
                </p>
              </div>
            )}

            {note.tags && note.tags.length > 0 && (
              <div className="text-[9px] text-[#EBA83A] font-medium truncate pt-1">
                {note.tags.map(t => `#${t}`).join(' ')}
              </div>
            )}
          </div>

          {/* Card Label & Meta (Below card, exact Apple Notes style) */}
          <div className="mt-2 text-center w-full px-1">
            <h4 className="text-xs font-semibold text-slate-800 dark:text-neutral-100 truncate">
              {title}
            </h4>
            <p className="text-[11px] text-slate-400 dark:text-neutral-400 mt-0.5 tabular-nums">
              {dateStr}
            </p>
            {folder && (
              <p className="text-[10px] text-slate-400 dark:text-neutral-400 flex items-center justify-center gap-1 mt-0.5">
                <span>📁 {folder.name}</span>
              </p>
            )}
          </div>
        </div>
      );
    }

    // List mode (Standard Apple Notes layout matching image_4292cb14.png)
    return (
      <div
        key={note.id}
        onClick={() => setSelectedNoteId(note.id)}
        onContextMenu={e => handleContextMenu(e, note)}
        className={`group relative px-3 py-2.5 rounded-xl cursor-pointer transition-all flex items-center justify-between mb-0.5 border ${
          isSelected
            ? 'bg-[#FDEBB6] dark:bg-[#3D3219] border-[#EBA83A]/40 shadow-xs'
            : 'bg-transparent hover:bg-black/4 dark:hover:bg-white/4 border-transparent border-b-black/5 dark:border-b-white/5'
        }`}
      >
        <div className="flex-1 min-w-0 pr-2">
          <div className="flex items-center gap-1.5 mb-0.5">
            {note.isLocked && <Lock className="w-3 h-3 text-slate-400 shrink-0" />}
            <span className="text-xs font-semibold truncate text-slate-900 dark:text-neutral-100">
              {title}
            </span>
          </div>

          <div className="flex items-center gap-2 text-[11px] leading-tight">
            <span className="shrink-0 font-medium tabular-nums text-slate-600 dark:text-neutral-400">
              {dateStr}
            </span>
            <span className="truncate text-slate-500 dark:text-neutral-400 font-sans">
              {note.isLocked ? 'Locked' : snippet}
            </span>
          </div>

          {note.tags && note.tags.length > 0 && (
            <div className="flex items-center gap-1.5 mt-1 overflow-hidden">
              {note.tags.slice(0, 3).map(tag => (
                <span key={tag} className="text-[10px] text-[#B87A14] dark:text-[#EBA83A] font-medium">
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Thumbnail Preview on Right (If note contains a sketch, matching Apple Notes) */}
        {note.drawings && note.drawings[0] ? (
          <div className="w-10 h-10 rounded-md overflow-hidden shrink-0 border border-black/10 dark:border-white/10 bg-white">
            <img
              src={note.drawings[0].dataUrl}
              alt="Thumbnail"
              className="w-full h-full object-cover"
            />
          </div>
        ) : note.isPinned ? (
          <Pin className="w-3.5 h-3.5 text-[#EBA83A] fill-[#EBA83A] shrink-0 ml-1" />
        ) : null}
      </div>
    );
  };

  return (
    <section className="w-72 md:w-80 bg-white/70 dark:bg-[#1E1E1E]/80 backdrop-blur-md border-r border-black/10 dark:border-white/10 flex flex-col h-full select-none shrink-0 transition-colors">
      {/* Top action header: Search & Controls */}
      <div className="p-3 pb-2 border-b border-black/5 dark:border-white/5 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <h2 className="text-sm font-bold text-slate-800 dark:text-neutral-100">
              {activeTag ? `#${activeTag}` : currentFolder?.name || 'All Notes'}
            </h2>
            <span className="text-[11px] tabular-nums text-slate-400 dark:text-neutral-400">
              ({totalCount})
            </span>
          </div>

          <div className="flex items-center gap-1">
            {/* View Mode Toggle */}
            <button
              onClick={() => setViewMode(viewMode === 'list' ? 'gallery' : 'list')}
              title={viewMode === 'list' ? 'Switch to Gallery view' : 'Switch to List view'}
              className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-neutral-300 transition-colors"
            >
              {viewMode === 'list' ? <LayoutGrid className="w-3.5 h-3.5" /> : <List className="w-3.5 h-3.5" />}
            </button>

            {/* Sort Options */}
            <div className="relative">
              <button
                onClick={() => setSortDropdownOpen(prev => !prev)}
                title="Sort Notes"
                className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-neutral-300 transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </button>

              {sortDropdownOpen && (
                <div
                  className="absolute right-0 top-7 z-30 bg-white dark:bg-[#2C2C2E] border border-black/10 dark:border-white/10 rounded-lg shadow-lg py-1 w-36 text-xs"
                  onMouseLeave={() => setSortDropdownOpen(false)}
                >
                  <button
                    onClick={() => {
                      setSortOrder('dateEdited');
                      setSortDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 hover:bg-black/5 dark:hover:bg-white/10 ${
                      sortOrder === 'dateEdited' ? 'text-[#EAA836] font-semibold' : 'text-slate-700 dark:text-neutral-200'
                    }`}
                  >
                    Date Edited
                  </button>
                  <button
                    onClick={() => {
                      setSortOrder('dateCreated');
                      setSortDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 hover:bg-black/5 dark:hover:bg-white/10 ${
                      sortOrder === 'dateCreated' ? 'text-[#EAA836] font-semibold' : 'text-slate-700 dark:text-neutral-200'
                    }`}
                  >
                    Date Created
                  </button>
                  <button
                    onClick={() => {
                      setSortOrder('title');
                      setSortDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 hover:bg-black/5 dark:hover:bg-white/10 ${
                      sortOrder === 'title' ? 'text-[#EAA836] font-semibold' : 'text-slate-700 dark:text-neutral-200'
                    }`}
                  >
                    Title
                  </button>
                </div>
              )}
            </div>

            {/* New Note Button (Apple Notes iconic square edit) */}
            <button
              onClick={() => createNote()}
              title="New Note (Ctrl+N)"
              className="p-1 px-2 rounded-md bg-[#EAA836] hover:bg-[#D89626] text-white flex items-center gap-1 shadow-xs transition-colors text-xs font-semibold"
            >
              <Edit className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">New</span>
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search all notes (Ctrl+F)..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-7 py-1 text-xs bg-black/5 dark:bg-white/5 rounded-lg border border-transparent focus:border-[#EAA836] focus:bg-white dark:focus:bg-[#2C2C2E] outline-none text-slate-800 dark:text-neutral-100 transition-all placeholder:text-slate-400"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Active Tag indicator */}
        {activeTag && (
          <div className="flex items-center justify-between px-2 py-0.5 bg-[#EAA836]/15 text-[#B87A14] dark:text-[#F3BA59] rounded text-[11px]">
            <span>Filtering by #{activeTag}</span>
            <button onClick={() => setActiveTag(null)} className="hover:text-black dark:hover:text-white">
              <X className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>

      {/* Notes Cards Container */}
      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {totalCount === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-center px-4">
            <p className="text-xs text-slate-400 dark:text-neutral-400">No Notes Found</p>
            <button
              onClick={() => createNote()}
              className="mt-2 text-xs font-medium text-[#EAA836] hover:underline"
            >
              Create a note
            </button>
          </div>
        ) : (
          <>
            {/* Pinned Notes Section */}
            {pinned.length > 0 && (
              <div className="space-y-1">
                <div className="flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-slate-400 dark:text-neutral-400 uppercase tracking-wider">
                  <Pin className="w-2.5 h-2.5 text-[#EAA836] fill-[#EAA836]" />
                  <span>Pinned</span>
                </div>
                <div className={viewMode === 'gallery' ? 'grid grid-cols-2 gap-3' : 'space-y-0.5'}>
                  {pinned.map(renderNoteCard)}
                </div>
              </div>
            )}

            {/* Unpinned Notes Section */}
            {unpinned.length > 0 && (
              <div className="space-y-1">
                {pinned.length > 0 && (
                  <div className="px-2 pt-2 pb-0.5 text-[11px] font-semibold text-slate-400 dark:text-neutral-400 uppercase tracking-wider">
                    <span>Notes</span>
                  </div>
                )}
                <div className={viewMode === 'gallery' ? 'grid grid-cols-2 gap-3' : 'space-y-0.5'}>
                  {unpinned.map(renderNoteCard)}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Authentic Apple Notes List Footer */}
      <div className="h-7 border-t border-black/5 dark:border-white/5 flex items-center justify-center text-[11px] text-slate-400 dark:text-neutral-400 font-medium select-none bg-black/2 dark:bg-white/2">
        <span>{totalCount} {totalCount === 1 ? 'Note' : 'Notes'}</span>
      </div>

      {/* Context Menu Modal / Dropdown */}
      {contextMenuNote && (
        <div
          className="fixed inset-0 z-50"
          onClick={() => setContextMenuNote(null)}
          onContextMenu={e => {
            e.preventDefault();
            setContextMenuNote(null);
          }}
        >
          <div
            style={{ left: contextMenuNote.x, top: contextMenuNote.y }}
            className="absolute z-50 bg-white dark:bg-[#2C2C2E] border border-black/10 dark:border-white/10 rounded-xl shadow-2xl py-1 w-44 text-xs select-none"
            onClick={e => e.stopPropagation()}
          >
            <button
              onClick={() => {
                togglePin(contextMenuNote.note.id);
                setContextMenuNote(null);
              }}
              className="w-full text-left px-3 py-1.5 hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-2 text-slate-700 dark:text-neutral-200"
            >
              <Pin className="w-3.5 h-3.5 text-[#EAA836]" />
              <span>{contextMenuNote.note.isPinned ? 'Unpin Note' : 'Pin Note'}</span>
            </button>

            <button
              onClick={() => {
                toggleLock(contextMenuNote.note.id);
                setContextMenuNote(null);
              }}
              className="w-full text-left px-3 py-1.5 hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-2 text-slate-700 dark:text-neutral-200"
            >
              <Lock className="w-3.5 h-3.5 text-slate-500" />
              <span>{contextMenuNote.note.isLocked ? 'Unlock Note' : 'Lock Note'}</span>
            </button>

            <button
              onClick={() => {
                duplicateNote(contextMenuNote.note.id);
                setContextMenuNote(null);
              }}
              className="w-full text-left px-3 py-1.5 hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-2 text-slate-700 dark:text-neutral-200"
            >
              <Copy className="w-3.5 h-3.5 text-slate-500" />
              <span>Duplicate</span>
            </button>

            <button
              onClick={() => {
                exportNoteMarkdown(contextMenuNote.note.id);
                setContextMenuNote(null);
              }}
              className="w-full text-left px-3 py-1.5 hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-2 text-slate-700 dark:text-neutral-200"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Export as Markdown</span>
            </button>

            {/* Move to folder submenu */}
            <div className="border-t border-black/5 dark:border-white/5 my-1" />

            <div className="px-3 py-1 text-[10px] uppercase font-semibold text-slate-400">
              Move to Folder
            </div>
            {folders
              .filter(f => !f.isSystem || f.id === 'notes' || f.id === 'quick' || f.id === 'archive')
              .map(f => (
                <button
                  key={f.id}
                  onClick={() => {
                    moveNoteToFolder(contextMenuNote.note.id, f.id);
                    setContextMenuNote(null);
                  }}
                  className="w-full text-left px-4 py-1 hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-neutral-300 truncate"
                >
                  {f.name}
                </button>
              ))}

            <div className="border-t border-black/5 dark:border-white/5 my-1" />

            <button
              onClick={() => {
                deleteNote(contextMenuNote.note.id);
                setContextMenuNote(null);
              }}
              className="w-full text-left px-3 py-1.5 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center gap-2 text-red-600 dark:text-red-400"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Note</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
