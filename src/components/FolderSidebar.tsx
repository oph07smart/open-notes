import React, { useState, useMemo } from 'react';
import { useNotes } from '../context/NotesContext';
import {
  Folder,
  FolderPlus,
  Edit3,
  Archive,
  Trash2,
  Tag,
  Hash,
  ChevronRight,
  ChevronDown,
  MoreVertical,
  Layers,
  Check,
  X,
  Plus,
  GripVertical,
} from 'lucide-react';

export const FolderSidebar: React.FC = () => {
  const {
    folders,
    notes,
    activeFolderId,
    setActiveFolderId,
    activeTag,
    setActiveTag,
    createFolder,
    renameFolder,
    deleteFolder,
    reorderFolders,
    customTags,
    addCustomTag,
    deleteCustomTag,
    reorderCustomTags,
  } = useNotes();

  const [isCreatingFolder, setIsCreatingFolder] = useState<boolean>(false);
  const [newFolderName, setNewFolderName] = useState<string>('');
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
  const [editingFolderName, setEditingFolderName] = useState<string>('');
  const [menuOpenFolderId, setMenuOpenFolderId] = useState<string | null>(null);

  const [isAddingTag, setIsAddingTag] = useState<boolean>(false);
  const [newTagName, setNewTagName] = useState<string>('');
  const [isEditingTags, setIsEditingTags] = useState<boolean>(false);
  const [draggedTagIndex, setDraggedTagIndex] = useState<number | null>(null);
  const [dragOverTagIndex, setDragOverTagIndex] = useState<number | null>(null);
  const [draggedFolderId, setDraggedFolderId] = useState<string | null>(null);
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null);

  // Calculate note counts per folder
  const folderCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: 0,
      quick: 0,
      notes: 0,
      archive: 0,
      trash: 0,
    };

    for (const note of notes) {
      if (note.isDeleted) {
        counts.trash = (counts.trash || 0) + 1;
      } else {
        counts.all = (counts.all || 0) + 1;
        counts[note.folderId] = (counts[note.folderId] || 0) + 1;
      }
    }
    return counts;
  }, [notes]);

  // Ordered tags list: customTags first, followed by any tags from notes not yet in customTags
  const orderedTags = useMemo(() => {
    const tagSet = new Set(customTags.map(t => t.toLowerCase()));
    const result = [...customTags];
    for (const note of notes) {
      if (note.isDeleted) continue;
      if (note.tags && Array.isArray(note.tags)) {
        for (const t of note.tags) {
          if (!tagSet.has(t.toLowerCase())) {
            tagSet.add(t.toLowerCase());
            result.push(t);
          }
        }
      }
    }
    return result;
  }, [customTags, notes]);

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newTagName.trim().replace(/^#+/, '').replace(/\s+/g, '-');
    if (cleaned) {
      addCustomTag(cleaned);
      setNewTagName('');
      setIsAddingTag(false);
    }
  };

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    if (newFolderName.trim()) {
      createFolder(newFolderName.trim());
      setNewFolderName('');
      setIsCreatingFolder(false);
    }
  };

  const handleSaveRename = (id: string) => {
    if (editingFolderName.trim()) {
      renameFolder(id, editingFolderName.trim());
    }
    setEditingFolderId(null);
  };

  const systemFolders = folders.filter(f => f.isSystem);
  const customFolders = folders.filter(f => !f.isSystem);

  const renderFolderIcon = (id: string) => {
    switch (id) {
      case 'all':
        return <Layers className="w-4 h-4 text-[#EAA836]" />;
      case 'quick':
        return <Edit3 className="w-4 h-4 text-amber-500" />;
      case 'notes':
        return <Folder className="w-4 h-4 text-[#EAA836]" />;
      case 'archive':
        return <Archive className="w-4 h-4 text-slate-500 dark:text-neutral-400" />;
      case 'trash':
        return <Trash2 className="w-4 h-4 text-red-500" />;
      default:
        return <Folder className="w-4 h-4 text-[#EAA836]" />;
    }
  };

  return (
    <aside className="w-60 bg-[#F5F5F7] dark:bg-[#202022] border-r border-black/10 dark:border-white/10 flex flex-col h-full select-none shrink-0 transition-colors">
      {/* Sidebar Top: Account Grouping (Matching macOS Apple Notes) */}
      <div className="p-3 pb-2 flex items-center justify-between">
        <span className="text-[11px] font-semibold tracking-wider text-slate-500 dark:text-neutral-400">
          Folders
        </span>
        <button
          onClick={() => setIsCreatingFolder(true)}
          title="New Folder"
          className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-neutral-300 transition-colors"
        >
          <FolderPlus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Folders List */}
      <div className="flex-1 overflow-y-auto px-2 space-y-0.5">
        {/* Folders */}
        <div className="space-y-0.5 mb-2">
          {systemFolders.map(folder => {
            const isActive = activeFolderId === folder.id && !activeTag;
            const count = folderCounts[folder.id] || 0;

            return (
              <button
                key={folder.id}
                onClick={() => {
                  setActiveFolderId(folder.id);
                  setActiveTag(null);
                }}
                className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs transition-colors ${
                  isActive
                    ? 'bg-[#EBA83A] text-white shadow-xs font-semibold'
                    : 'text-slate-800 dark:text-neutral-200 hover:bg-black/5 dark:hover:bg-white/5 font-medium'
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  <span className={isActive ? 'text-white' : 'text-[#EBA83A]'}>{renderFolderIcon(folder.id)}</span>
                  <span className="truncate">{folder.name}</span>
                </div>
                <span
                  className={`text-[11px] tabular-nums font-normal ${
                    isActive ? 'text-white' : 'text-slate-400 dark:text-neutral-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Custom Folders Section */}
        {customFolders.length > 0 && (
          <div className="pt-2 border-t border-black/5 dark:border-white/5 space-y-0.5">
            {customFolders.map(folder => {
              const isActive = activeFolderId === folder.id && !activeTag;
              const count = folderCounts[folder.id] || 0;
              const isEditing = editingFolderId === folder.id;

              return (
                <div key={folder.id} className="relative group">
                  {isEditing ? (
                    <div className="flex items-center gap-1 px-2 py-1 bg-white dark:bg-[#1E1E1E] rounded-md shadow-xs border border-[#EBA83A]">
                      <input
                        type="text"
                        value={editingFolderName}
                        onChange={e => setEditingFolderName(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') handleSaveRename(folder.id);
                          if (e.key === 'Escape') setEditingFolderId(null);
                        }}
                        autoFocus
                        className="w-full bg-transparent text-xs text-slate-800 dark:text-neutral-100 outline-none"
                      />
                      <button
                        onClick={() => handleSaveRename(folder.id)}
                        className="text-emerald-600 hover:text-emerald-700"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setEditingFolderId(null)}
                        className="text-slate-400 hover:text-slate-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div
                      draggable={!isEditing}
                      onDragStart={() => setDraggedFolderId(folder.id)}
                      onDragOver={e => {
                        e.preventDefault();
                        if (draggedFolderId && draggedFolderId !== folder.id) {
                          setDragOverFolderId(folder.id);
                        }
                      }}
                      onDragLeave={() => {
                        if (dragOverFolderId === folder.id) setDragOverFolderId(null);
                      }}
                      onDrop={e => {
                        e.preventDefault();
                        if (draggedFolderId && draggedFolderId !== folder.id) {
                          reorderFolders(draggedFolderId, folder.id);
                        }
                        setDraggedFolderId(null);
                        setDragOverFolderId(null);
                      }}
                      onDragEnd={() => {
                        setDraggedFolderId(null);
                        setDragOverFolderId(null);
                      }}
                      onClick={() => {
                        setActiveFolderId(folder.id);
                        setActiveTag(null);
                      }}
                      className={`flex items-center justify-between px-3 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                        dragOverFolderId === folder.id
                          ? 'ring-1 ring-[#EBA83A] bg-[#EBA83A]/10'
                          : ''
                      } ${
                        isActive
                          ? 'bg-[#EBA83A] text-white shadow-xs font-semibold'
                          : 'text-slate-800 dark:text-neutral-200 hover:bg-black/5 dark:hover:bg-white/5 font-medium'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <GripVertical className="w-3 h-3 opacity-0 group-hover:opacity-40 shrink-0 cursor-grab" />
                        <span className={isActive ? 'text-white' : 'text-[#EBA83A]'}>{renderFolderIcon(folder.id)}</span>
                        <span className="truncate">{folder.name}</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-[11px] tabular-nums font-normal ${
                            isActive ? 'text-white' : 'text-slate-400 dark:text-neutral-400'
                          }`}
                        >
                          {count}
                        </span>
                        <button
                          onClick={e => {
                            e.stopPropagation();
                            setMenuOpenFolderId(menuOpenFolderId === folder.id ? null : folder.id);
                          }}
                          className={`p-0.5 rounded opacity-0 group-hover:opacity-100 hover:bg-black/10 dark:hover:bg-white/10 transition-opacity ${
                            isActive ? 'text-white' : 'text-slate-500'
                          }`}
                        >
                          <MoreVertical className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Dropdown Menu for Custom Folder */}
                  {menuOpenFolderId === folder.id && (
                    <div
                      className="absolute right-0 top-8 z-30 bg-white dark:bg-[#2C2C2E] border border-black/10 dark:border-white/10 rounded-lg shadow-lg py-1 w-32 text-xs"
                      onMouseLeave={() => setMenuOpenFolderId(null)}
                    >
                      <button
                        onClick={() => {
                          setEditingFolderId(folder.id);
                          setEditingFolderName(folder.name);
                          setMenuOpenFolderId(null);
                        }}
                        className="w-full text-left px-3 py-1.5 hover:bg-black/5 dark:hover:bg-white/10 text-slate-700 dark:text-neutral-200"
                      >
                        Rename
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm(`Delete folder "${folder.name}"? Notes will be moved to Notes.`)) {
                            deleteFolder(folder.id);
                          }
                          setMenuOpenFolderId(null);
                        }}
                        className="w-full text-left px-3 py-1.5 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Inline Create Folder form */}
        {isCreatingFolder && (
          <form onSubmit={handleCreateFolder} className="mt-1 px-1">
            <div className="flex items-center gap-1 px-2 py-1 bg-white dark:bg-[#1E1E1E] rounded-md border border-[#EBA83A]">
              <input
                type="text"
                placeholder="Folder Name"
                value={newFolderName}
                onChange={e => setNewFolderName(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Escape') setIsCreatingFolder(false);
                }}
                autoFocus
                className="w-full bg-transparent text-xs text-slate-800 dark:text-neutral-100 outline-none"
              />
              <button type="submit" className="text-[#EBA83A] font-semibold text-xs">
                Add
              </button>
              <button
                type="button"
                onClick={() => setIsCreatingFolder(false)}
                className="text-slate-400 hover:text-slate-600 text-xs"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        )}

        {/* Tags Section (Authentic Apple Notes Pill Badges + Custom Add / Edit / Reorder) */}
        <div className="pt-3 border-t border-black/5 dark:border-white/5 mt-3">
          <div className="px-2 pb-2 flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wider text-slate-400 dark:text-neutral-400">
              Tags
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setIsAddingTag(prev => !prev)}
                title="Add Tag"
                className="flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium text-slate-500 dark:text-neutral-400 hover:bg-black/5 dark:hover:bg-white/10 hover:text-[#EAA836] transition-colors"
              >
                <Plus className="w-3 h-3" />
                <span>Add</span>
              </button>
              <button
                type="button"
                onClick={() => setIsEditingTags(prev => !prev)}
                className={`px-1.5 py-0.5 rounded text-[10px] font-medium transition-colors ${
                  isEditingTags
                    ? 'bg-[#EBA83A] text-white'
                    : 'text-slate-500 dark:text-neutral-400 hover:bg-black/5 dark:hover:bg-white/10'
                }`}
              >
                {isEditingTags ? 'Done' : 'Edit'}
              </button>
            </div>
          </div>

          {isAddingTag && (
            <form onSubmit={handleAddTag} className="mb-2 px-1">
              <div className="flex items-center gap-1 px-2 py-1 bg-white dark:bg-[#1E1E1E] rounded-md border border-[#EBA83A]">
                <span className="text-xs text-[#EAA836] font-semibold">#</span>
                <input
                  type="text"
                  aria-label="New tag name"
                  placeholder="tag-name"
                  value={newTagName}
                  onChange={e => setNewTagName(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Escape') {
                      setIsAddingTag(false);
                      setNewTagName('');
                    }
                  }}
                  autoFocus
                  className="w-full bg-transparent text-xs text-slate-800 dark:text-neutral-100 outline-none"
                />
                <button type="submit" className="text-[#EBA83A] font-semibold text-xs">
                  Add
                </button>
                <button
                  type="button"
                  aria-label="Cancel add tag"
                  onClick={() => {
                    setIsAddingTag(false);
                    setNewTagName('');
                  }}
                  className="text-slate-400 hover:text-slate-600 text-xs"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          )}

          <div className="flex flex-wrap gap-1.5 px-1 pb-2">
            {/* All Tags chip */}
            <button
              onClick={() => setActiveTag(null)}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                activeTag === null
                  ? 'bg-black/10 dark:bg-white/15 text-slate-800 dark:text-neutral-100 font-semibold'
                  : 'bg-black/5 dark:bg-white/8 text-slate-600 dark:text-neutral-400 hover:bg-black/10'
              }`}
            >
              All Tags
            </button>

            {orderedTags.map((tag, index) => {
              const isTagActive = activeTag?.toLowerCase() === tag.toLowerCase();

              return (
                <div
                  key={tag}
                  draggable={isEditingTags}
                  onDragStart={() => setDraggedTagIndex(index)}
                  onDragOver={e => {
                    if (!isEditingTags) return;
                    e.preventDefault();
                    if (draggedTagIndex !== null && draggedTagIndex !== index) {
                      setDragOverTagIndex(index);
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverTagIndex === index) setDragOverTagIndex(null);
                  }}
                  onDrop={e => {
                    if (!isEditingTags) return;
                    e.preventDefault();
                    if (draggedTagIndex !== null && draggedTagIndex !== index) {
                      reorderCustomTags(draggedTagIndex, index);
                    }
                    setDraggedTagIndex(null);
                    setDragOverTagIndex(null);
                  }}
                  onDragEnd={() => {
                    setDraggedTagIndex(null);
                    setDragOverTagIndex(null);
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg text-xs font-medium transition-all ${
                    isEditingTags ? 'cursor-grab' : ''
                  } ${
                    dragOverTagIndex === index ? 'ring-2 ring-[#EBA83A] scale-105' : ''
                  } ${
                    isTagActive
                      ? 'bg-[#EBA83A] text-white font-semibold shadow-xs'
                      : 'bg-black/5 dark:bg-white/8 text-slate-700 dark:text-neutral-300 hover:bg-black/10 dark:hover:bg-white/15'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (isEditingTags) return;
                      if (isTagActive) {
                        setActiveTag(null);
                      } else {
                        setActiveTag(tag);
                      }
                    }}
                    className={`py-1 ${isEditingTags ? 'pl-2 pr-1 cursor-grab' : 'px-3 cursor-pointer'} flex items-center gap-1`}
                  >
                    {isEditingTags && <GripVertical className="w-3 h-3 opacity-50" />}
                    <span>#{tag}</span>
                  </button>
                  {isEditingTags && (
                    <button
                      type="button"
                      aria-label={`Delete tag ${tag}`}
                      onClick={e => {
                        e.stopPropagation();
                        deleteCustomTag(tag);
                      }}
                      className={`pr-1.5 py-1 hover:text-red-500 transition-colors ${
                        isTagActive ? 'text-white/90 hover:text-white' : 'text-slate-400'
                      }`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Bar: Quick New Folder */}
      <div className="p-2.5 border-t border-black/10 dark:border-white/10 flex items-center justify-between bg-black/2 dark:bg-white/2">
        <button
          onClick={() => setIsCreatingFolder(true)}
          className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-neutral-300 hover:text-[#EAA836] dark:hover:text-[#EAA836] transition-colors"
        >
          <FolderPlus className="w-3.5 h-3.5" />
          <span>New Folder</span>
        </button>
      </div>
    </aside>
  );
};
