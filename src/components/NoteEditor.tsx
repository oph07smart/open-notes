import React, { useRef, useState, useEffect } from 'react';
import { useNotes } from '../context/NotesContext';
import { toggleChecklistInMarkdown, formatAppleDate, evaluateMathNotes, extractNoteLinks } from '../utils/notes-logic';
import {
  markdownToHtml,
  htmlToMarkdown,
  CHECKBOX_STYLE_UNCHECKED,
  CHECKBOX_STYLE_CHECKED,
} from '../utils/richtext';
import { DrawingCanvasModal } from './DrawingCanvasModal';
import { VoiceRecorderModal } from './VoiceRecorderModal';
import { LockNoteModal, LockModalMode } from './LockNoteModal';
import { AudioMessageCard } from './AudioMessageCard';
import { PaperStyle } from '../types';
import {
  Bold,
  Italic,
  Strikethrough,
  Highlighter,
  CheckSquare,
  Table as TableIcon,
  Code,
  Quote,
  List,
  ListOrdered,
  Pin,
  Lock,
  Unlock,
  Trash2,
  Download,
  Share2,
  Columns,
  Eye,
  FileCode,
  Image as ImageIcon,
  Copy,
  Check,
  PenTool,
  Pencil,
  ChevronDown,
  ChevronRight,
  Hash,
  ExternalLink,
  Mic,
  Calculator,
  Grid3X3,
  FileText,
  Volume2,
  Printer,
  Sparkles,
  Focus,
  Type,
  ShieldOff,
  MoreHorizontal,
} from 'lucide-react';

export const NoteEditor: React.FC = () => {
  const {
    notes,
    selectedNote,
    setSelectedNoteId,
    updateNote,
    deleteNote,
    togglePin,
    editorMode,
    setEditorMode,
    exportNoteMarkdown,
    folders,
    addDrawingToNote,
    deleteDrawingFromNote,
    addVoiceMemoToNote,
    deleteVoiceMemoFromNote,
    setNotePaperStyle,
    setNoteFontFamily,
    lockNoteWithPassword,
    unlockNoteWithPassword,
    removeNoteLock,
    relockNote,
    isNoteUnlocked,
    navigateToNoteByTitle,
    setActiveTag,
    typewriterMode,
    setTypewriterMode,
    exportAiPrompt,
  } = useNotes();

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const richEditorRef = useRef<HTMLDivElement>(null);
  const saveTimerRef = useRef<number | null>(null);
  const currentNoteIdRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [copiedCodeIndex, setCopiedCodeIndex] = useState<number | null>(null);
  const [isDrawingModalOpen, setIsDrawingModalOpen] = useState(false);
  const [editingDrawingDataUrl, setEditingDrawingDataUrl] = useState<string | undefined>(undefined);
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);
  const [isLockModalOpen, setIsLockModalOpen] = useState(false);
  const [lockModalMode, setLockModalMode] = useState<LockModalMode>('lock');
  const [formatMenuOpen, setFormatMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [copiedNoteLink, setCopiedNoteLink] = useState(false);
  const [copiedAiPrompt, setCopiedAiPrompt] = useState(false);
  const [richSubMode, setRichSubMode] = useState<'write' | 'preview'>('write');
  const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set());
  const [richVersion, setRichVersion] = useState(0);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(460, el.scrollHeight + 24)}px`;
  }, [selectedNote?.body, selectedNote?.id, editorMode, richSubMode]);

  useEffect(() => {
    currentNoteIdRef.current = selectedNote?.id ?? null;
  }, [selectedNote?.id]);

  // Load Markdown into the rich editor only when the note (or mode) changes,
  // so the caret does not jump on every keystroke.
  useEffect(() => {
    const el = richEditorRef.current;
    if (!el) return;
    if (editorMode !== 'rich' || richSubMode !== 'write') return;
    if (!selectedNote) return;
    el.innerHTML = markdownToHtml(selectedNote.body) || '<p><br></p>';
  }, [selectedNote?.id, editorMode, richSubMode, richVersion]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  // Put the cursor in the editor immediately when a brand-new note is created
  useEffect(() => {
    if (!selectedNote) return;
    if (selectedNote.title !== 'New Note' || selectedNote.body) return;
    setRichSubMode('write');
    const timer = setTimeout(() => {
      const el = richEditorRef.current ?? textareaRef.current;
      if (el) {
        el.focus();
        if (el instanceof HTMLTextAreaElement) {
          el.setSelectionRange(0, 0);
        }
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [selectedNote?.id]);

  // Clicking empty background outside the editor exits typing focus
  const handleBackgroundMouseDown = (e: React.MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, textarea, select, [contenteditable="true"], .note-link, .tag-chip')) {
      return;
    }
    const active = document.activeElement as HTMLElement | null;
    if (active && (active.tagName === 'TEXTAREA' || active.tagName === 'INPUT' || active.isContentEditable)) {
      active.blur();
    }
  };

  const backlinks = selectedNote
    ? notes.filter(n => {
        if (n.isDeleted || n.isLocked || n.id === selectedNote.id) return false;
        const links = extractNoteLinks(n.body || '');
        return links.some(l => l.toLowerCase() === selectedNote.title.toLowerCase());
      })
    : [];

  const fontFamilyClass =
    selectedNote?.fontFamily === 'serif'
      ? 'font-apple-serif'
      : selectedNote?.fontFamily === 'rounded'
      ? 'font-apple-rounded'
      : selectedNote?.fontFamily === 'mono'
      ? 'font-apple-mono'
      : 'font-apple-sans';

  const toggleSectionCollapse = (sectionId: string) => {
    setCollapsedSections(prev => {
      const next = new Set(prev);
      if (next.has(sectionId)) {
        next.delete(sectionId);
      } else {
        next.add(sectionId);
      }
      return next;
    });
  };

  const handleCopyNoteLink = () => {
    if (!selectedNote) return;
    const linkText = `>>"${selectedNote.title}"`;
    navigator.clipboard.writeText(linkText);
    setCopiedNoteLink(true);
    setTimeout(() => setCopiedNoteLink(false), 2000);
  };

  // Resolve the block element that contains the caret, wrapping a bare text
  // node in the editor root so shortcuts and math always have a block to edit.
  const getCaretBlock = (editor: HTMLElement, range: Range): HTMLElement | null => {
    let node: Node | null = range.startContainer;
    while (node && node.nodeType !== Node.ELEMENT_NODE) {
      node = node.parentNode;
    }
    let block = node as HTMLElement | null;
    while (block && block !== editor && !/^(P|DIV|H1|H2|H3|LI)$/.test(block.tagName)) {
      block = block.parentElement;
    }
    if (!block) return null;
    if (block !== editor) return block;

    let child: Node | null = range.startContainer;
    while (child && child.parentNode !== editor) child = child.parentNode;
    if (!child) return null;
    if (child.nodeType === Node.TEXT_NODE) {
      const paragraph = document.createElement('p');
      editor.replaceChild(paragraph, child);
      paragraph.appendChild(child);
      return paragraph;
    }
    if (/^(P|DIV|H1|H2|H3)$/.test((child as HTMLElement).tagName)) {
      return child as HTMLElement;
    }
    return null;
  };

  // Convert "# ", "- ", "* ", "1. ", "[] " and "[ ] " typed at the start of a
  // block into the matching rich block element, in place and immediately.
  const applyTypingShortcut = (): boolean => {
    const editor = richEditorRef.current;
    if (!editor) return false;
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return false;
    const range = selection.getRangeAt(0);
    if (!range.collapsed) return false;

    const block = getCaretBlock(editor, range);
    if (!block) return false;
    // Never rewrite an existing list item in place; the browser owns list nesting.
    if (block.tagName === 'LI') return false;

    const text = block.textContent ?? '';
    const match = text.match(/^(#{1,3}|[-*]|\[\]|\[ \]|\d+\.)\s([\s\S]*)$/);
    if (!match) return false;

    const marker = match[1];
    const rest = match[2];
    const markerLength = marker.length + 1;

    // Remember where the caret was so it can be restored after the rewrite.
    const preRange = range.cloneRange();
    preRange.selectNodeContents(block);
    preRange.setEnd(range.startContainer, range.startOffset);
    const caretOffset = preRange.toString().length;

    let replacement: HTMLElement;

    if (marker.startsWith('#')) {
      const level = marker.length;
      replacement = document.createElement(`h${level}`);
      replacement.textContent = rest;
    } else if (marker === '-' || marker === '*') {
      const list = document.createElement('ul');
      const item = document.createElement('li');
      item.textContent = rest;
      list.appendChild(item);
      replacement = list;
    } else if (marker === '[]' || marker === '[ ]') {
      const list = document.createElement('ul');
      list.className = 'checklist';
      const item = document.createElement('li');
      item.setAttribute('data-checked', 'false');
      const box = document.createElement('span');
      box.className = 'rt-checkbox';
      box.setAttribute('contenteditable', 'false');
      box.setAttribute('style', CHECKBOX_STYLE_UNCHECKED);
      item.appendChild(box);
      item.appendChild(document.createTextNode(rest));
      list.appendChild(item);
      replacement = list;
    } else {
      const list = document.createElement('ol');
      const item = document.createElement('li');
      item.setAttribute('data-num', '1');
      item.textContent = rest;
      list.appendChild(item);
      replacement = list;
    }

    block.replaceWith(replacement);

    const target =
      replacement.tagName === 'UL' || replacement.tagName === 'OL'
        ? replacement.querySelector('li') ?? replacement
        : replacement;

    // Restore the caret just after the removed marker.
    const nextOffset = Math.max(0, Math.min(rest.length, caretOffset - markerLength));
    const nextRange = document.createRange();
    const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
    let remaining = nextOffset;
    let textNode: Text | null = null;
    while (walker.nextNode()) {
      const current = walker.currentNode as Text;
      if (remaining <= current.length) {
        textNode = current;
        break;
      }
      remaining -= current.length;
    }
    if (textNode) {
      nextRange.setStart(textNode, remaining);
      nextRange.collapse(true);
    } else {
      nextRange.selectNodeContents(target);
      nextRange.collapse(false);
    }
    selection.removeAllRanges();
    selection.addRange(nextRange);
    return true;
  };

  // Solve "expr =" at the end of the current block and append the answer.
  const solveMathInCurrentBlock = (): boolean => {
    const editor = richEditorRef.current;
    if (!editor) return false;
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return false;
    const range = selection.getRangeAt(0);

    const block = getCaretBlock(editor, range);
    if (!block) return false;
    // Never touch checklist items (the checkbox span would be wiped out).
    if (block.querySelector('.rt-checkbox')) return false;

    const text = block.textContent ?? '';
    if (!text.trimEnd().endsWith('=')) return false;

    const solved = evaluateMathNotes(text);
    if (solved === text) return false;

    block.textContent = solved;
    const nextRange = document.createRange();
    nextRange.selectNodeContents(block);
    nextRange.collapse(false);
    selection.removeAllRanges();
    selection.addRange(nextRange);
    return true;
  };

  const handleRichInput = () => {
    const el = richEditorRef.current;
    if (!el || !selectedNote) return;
    applyTypingShortcut();
    solveMathInCurrentBlock();
    const noteId = selectedNote.id;
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      if (currentNoteIdRef.current !== noteId) return;
      updateNote(noteId, { body: htmlToMarkdown(el.innerHTML) });
    }, 300);
  };

  const wrapSelection = (tagName: string, attrs?: Record<string, string>) => {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;
    const range = selection.getRangeAt(0);
    if (range.collapsed) return;
    const wrapper = document.createElement(tagName);
    if (attrs) {
      for (const [key, value] of Object.entries(attrs)) {
        wrapper.setAttribute(key, value);
      }
    }
    try {
      range.surroundContents(wrapper);
    } catch {
      const fragment = range.extractContents();
      wrapper.appendChild(fragment);
      range.insertNode(wrapper);
    }
    selection.removeAllRanges();
    const nextRange = document.createRange();
    nextRange.selectNodeContents(wrapper);
    selection.addRange(nextRange);
    handleRichInput();
  };

  const insertChecklistBlock = () => {
    const el = richEditorRef.current;
    if (!el) return;
    el.focus();
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;
    const range = selection.getRangeAt(0);
    const list = document.createElement('ul');
    list.className = 'checklist';
    const item = document.createElement('li');
    item.setAttribute('data-checked', 'false');
    const box = document.createElement('span');
    box.className = 'rt-checkbox';
    box.setAttribute('contenteditable', 'false');
    box.setAttribute('style', CHECKBOX_STYLE_UNCHECKED);
    item.appendChild(box);
    list.appendChild(item);
    range.deleteContents();
    range.insertNode(list);
    const nextRange = document.createRange();
    nextRange.setStart(item, item.childNodes.length);
    nextRange.collapse(true);
    selection.removeAllRanges();
    selection.addRange(nextRange);
    handleRichInput();
  };

  // Pressing Enter on an empty list item leaves the list.
  const handleListExitOnEnter = (): boolean => {
    const editor = richEditorRef.current;
    if (!editor) return false;
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return false;
    const range = selection.getRangeAt(0);
    if (!range.collapsed) return false;

    let node: Node | null = range.startContainer;
    while (node && node.nodeType !== Node.ELEMENT_NODE) {
      node = node.parentNode;
    }
    const li = (node as HTMLElement | null)?.closest('li');
    if (!li) return false;
    const list = li.parentElement;
    if (!list || (list.tagName !== 'UL' && list.tagName !== 'OL')) return false;

    const text = (li.textContent ?? '').replace(/\u200b/g, '').trim();
    if (text) return false;

    const paragraph = document.createElement('p');
    paragraph.appendChild(document.createElement('br'));

    if (list.children.length > 1) {
      li.remove();
      list.after(paragraph);
    } else {
      list.replaceWith(paragraph);
    }

    const nextRange = document.createRange();
    nextRange.setStart(paragraph, 0);
    nextRange.collapse(true);
    selection.removeAllRanges();
    selection.addRange(nextRange);
    handleRichInput();
    return true;
  };

  const handleRichKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if ((event.ctrlKey || event.metaKey) && !event.altKey) {
      const key = event.key.toLowerCase();
      if (key === 'b') {
        event.preventDefault();
        document.execCommand('bold');
        handleRichInput();
        return;
      }
      if (key === 'i') {
        event.preventDefault();
        document.execCommand('italic');
        handleRichInput();
        return;
      }
    }

    if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const solved = solveMathInCurrentBlock();
      if (handleListExitOnEnter()) {
        event.preventDefault();
        return;
      }
      if (solved) handleRichInput();
    }
  };

  const handleRichPaste = (event: React.ClipboardEvent<HTMLDivElement>) => {
    event.preventDefault();
    const text = event.clipboardData.getData('text/plain');
    document.execCommand('insertText', false, text);
    handleRichInput();
  };

  const handleRichClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    const box = target.closest('.rt-checkbox') as HTMLElement | null;
    if (!box) return;
    const item = box.closest('li');
    if (!item) return;
    const checked = item.getAttribute('data-checked') === 'true';
    item.setAttribute('data-checked', checked ? 'false' : 'true');
    box.setAttribute('style', checked ? CHECKBOX_STYLE_UNCHECKED : CHECKBOX_STYLE_CHECKED);
    box.textContent = checked ? '' : '✓';
    handleRichInput();
  };

  if (!selectedNote) {
    return (
      <main className="flex-1 bg-[#FAFAFA] dark:bg-[#1E1E1E] flex flex-col items-center justify-center p-6 text-center select-none">
        <div className="w-16 h-16 rounded-2xl bg-[#EBA83A]/15 flex items-center justify-center mb-3">
          <FileText className="w-8 h-8 text-[#EBA83A]" />
        </div>
        <h3 className="text-sm font-semibold text-slate-800 dark:text-neutral-200">No Note Selected</h3>
        <p className="text-xs text-slate-500 dark:text-neutral-400 mt-1 max-w-xs">
          Select a note from the list on the left, or create a new note in Open Notes.
        </p>
      </main>
    );
  }

  const folder = folders.find(f => f.id === selectedNote.folderId);

  const isRichWrite = editorMode === 'rich' && richSubMode === 'write';

  // Helper to insert markdown format at cursor
  const insertFormatting = (prefix: string, suffix: string = '') => {
    if (isRichWrite) {
      if (prefix === '**') {
        document.execCommand('bold');
        handleRichInput();
        return;
      }
      if (prefix === '*') {
        document.execCommand('italic');
        handleRichInput();
        return;
      }
      if (prefix === '==') {
        wrapSelection('mark');
        return;
      }
      if (prefix.startsWith('==') && prefix.endsWith(':')) {
        wrapSelection('mark', { 'data-color': prefix.slice(2, -1) });
        return;
      }
      if (prefix === '```\n') {
        wrapSelection('code');
        return;
      }
    }

    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = selectedNote.body;
    const selected = text.substring(start, end);

    const replacement = `${prefix}${selected || 'text'}${suffix}`;
    const newBody = text.substring(0, start) + replacement + text.substring(end);

    updateNote(selectedNote.id, { body: newBody });

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + prefix.length, start + prefix.length + (selected.length || 4));
    }, 10);
  };

  const insertBlockPrefix = (prefix: string) => {
    if (isRichWrite) {
      if (prefix === '# ') {
        document.execCommand('formatBlock', false, 'h1');
        handleRichInput();
        return;
      }
      if (prefix === '## ') {
        document.execCommand('formatBlock', false, 'h2');
        handleRichInput();
        return;
      }
      if (prefix === '### ') {
        document.execCommand('formatBlock', false, 'h3');
        handleRichInput();
        return;
      }
      if (prefix === '- ') {
        document.execCommand('insertUnorderedList');
        handleRichInput();
        return;
      }
      if (prefix === '1. ') {
        document.execCommand('insertOrderedList');
        handleRichInput();
        return;
      }
      if (prefix === '- [ ] ') {
        insertChecklistBlock();
        return;
      }
      if (prefix === '') {
        document.execCommand('formatBlock', false, 'p');
        handleRichInput();
        return;
      }
    }

    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const text = selectedNote.body;
    const lineStart = text.lastIndexOf('\n', start - 1) + 1;

    const newBody = text.substring(0, lineStart) + prefix + text.substring(lineStart);
    updateNote(selectedNote.id, { body: newBody });

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + prefix.length, start + prefix.length);
    }, 10);
  };

  const insertTable = () => {
    const tableTemplate = `\n| Column 1 | Column 2 | Column 3 |\n| :--- | :--- | :--- |\n| Item A | Data 1 | $10.00 |\n| Item B | Data 2 | $20.00 |\n`;
    insertFormatting(tableTemplate);
  };

  const handleInteractiveChecklistToggle = (itemIndex: number) => {
    const updated = toggleChecklistInMarkdown(selectedNote.body, itemIndex);
    updateNote(selectedNote.id, { body: updated });
  };

  const handleCopyCode = (codeText: string, index: number) => {
    navigator.clipboard.writeText(codeText);
    setCopiedCodeIndex(index);
    setTimeout(() => setCopiedCodeIndex(null), 2000);
  };

  // Word & character stats
  const words = selectedNote.body.trim() ? selectedNote.body.trim().split(/\s+/).length : 0;
  const chars = selectedNote.body.length;
  const readMinutes = Math.max(1, Math.ceil(words / 200));

  // Helper to parse inline markdown (bold, italic, 5-color highlights, code, tags, note links)
  const parseInlineMarkdown = (rawText: string) => {
    let parsed = rawText;
    // Sequoia Multi-color highlights: ==mint:text==, ==pink:text==, ==purple:text==, ==blue:text==, ==yellow:text== or ==text==
    parsed = parsed.replace(
      /==(mint|green):([^=]+)==/gi,
      '<mark class="bg-emerald-500/25 text-emerald-900 dark:text-emerald-200 px-1 rounded font-medium">$2</mark>'
    );
    parsed = parsed.replace(
      /==(pink|rose):([^=]+)==/gi,
      '<mark class="bg-rose-500/25 text-rose-900 dark:text-rose-200 px-1 rounded font-medium">$2</mark>'
    );
    parsed = parsed.replace(
      /==(purple|violet):([^=]+)==/gi,
      '<mark class="bg-purple-500/25 text-purple-900 dark:text-purple-200 px-1 rounded font-medium">$2</mark>'
    );
    parsed = parsed.replace(
      /==(blue|sky):([^=]+)==/gi,
      '<mark class="bg-sky-500/25 text-sky-900 dark:text-sky-200 px-1 rounded font-medium">$2</mark>'
    );
    parsed = parsed.replace(
      /==(yellow):([^=]+)==/gi,
      '<mark class="bg-[#EAA836]/30 text-amber-950 dark:text-amber-200 px-1 rounded font-medium">$2</mark>'
    );
    // Standard Yellow highlight ==text==
    parsed = parsed.replace(
      /==([^=]+)==/g,
      '<mark class="bg-[#EAA836]/30 text-inherit px-1 rounded font-medium">$1</mark>'
    );
    // Bold **text**
    parsed = parsed.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-bold text-slate-900 dark:text-neutral-100">$1</strong>');
    // Italic *text*
    parsed = parsed.replace(/\*([^*]+)\*/g, '<em class="italic">$1</em>');
    // Strikethrough ~~text~~
    parsed = parsed.replace(/~~([^~]+)~~/g, '<del class="opacity-60">$1</del>');
    // Inline code `code`
    parsed = parsed.replace(
      /`([^`]+)`/g,
      '<code class="px-1.5 py-0.5 bg-black/5 dark:bg-white/10 rounded font-mono text-[11px] text-[#B87A14] dark:text-[#F3BA59]">$1</code>'
    );
    // Note links [[Note Title]]
    parsed = parsed.replace(
      /\[\[([^\]\n]+)\]\]/g,
      '<span class="note-link inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#EAA836]/15 text-[#B87A14] dark:text-[#F3BA59] font-medium cursor-pointer hover:underline text-[11px]" data-title="$1">📄 $1</span>'
    );
    // Note links >>"Note Title"
    parsed = parsed.replace(
      />>(?:"([^"\n]+)"|([a-zA-Z0-9_ -]+?)(?=[,.;\n]| and | or |$))/g,
      '<span class="note-link inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#EAA836]/15 text-[#B87A14] dark:text-[#F3BA59] font-medium cursor-pointer hover:underline text-[11px]" data-title="$1$2">📄 $1$2</span>'
    );
    // External URLs https://...
    parsed = parsed.replace(
      /(https?:\/\/[^\s<]+)/g,
      '<a href="$1" target="_blank" rel="noopener noreferrer" class="text-sky-600 dark:text-sky-400 underline decoration-sky-500/40 hover:decoration-sky-500 font-medium">$1</a>'
    );
    // File mentions (@filename.ext or standalone common file extensions)
    parsed = parsed.replace(
      /(?:^|\s)(@?[a-zA-Z0-9_.\-]+\.(?:png|jpg|jpeg|gif|webp|svg|pdf|md|txt|json|csv|ts|tsx|js|jsx|py|docx?))(?=$|\s|[,.;)!?])/gi,
      ' <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-500/12 text-sky-700 dark:text-sky-300 font-mono text-[11px] font-medium border border-sky-500/20">📎 $1</span>'
    );
    // Hashtags #tag
    parsed = parsed.replace(
      /(?:^|\s)#([a-zA-Z0-9_\-]+)/g,
      ' <span class="tag-chip px-1.5 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-[#EAA836] font-medium cursor-pointer hover:bg-[#EAA836]/20 transition-colors" data-tag="$1">#$1</span>'
    );
    return parsed;
  };

  // Markdown renderer to HTML nodes
  const renderMarkdownPreview = (content: string) => {
    const lines = content.split('\n');
    const elements: React.ReactNode[] = [];
    let inCodeBlock = false;
    let codeBuffer: string[] = [];
    let codeIndex = 0;
    let checklistIndex = 0;
    let inTable = false;
    let tableRows: string[][] = [];

    const flushTable = (key: string) => {
      if (tableRows.length > 0) {
        const headerRow = tableRows[0];
        const bodyRows = tableRows.slice(2); // row 1 is separator | :--- |

        elements.push(
          <div key={key} className="my-4 overflow-x-auto border border-black/10 dark:border-white/10 rounded-lg shadow-2xs">
            <table className="w-full text-xs text-left">
              <thead className="bg-black/5 dark:bg-white/5 border-b border-black/10 dark:border-white/10">
                <tr>
                  {headerRow.map((cell, idx) => (
                    <th
                      key={idx}
                      className="px-3.5 py-2.5 font-semibold text-slate-800 dark:text-neutral-200"
                      dangerouslySetInnerHTML={{ __html: parseInlineMarkdown(cell.trim()) }}
                    />
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5 dark:divide-white/5">
                {bodyRows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-black/2 dark:hover:bg-white/2">
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className="px-3.5 py-2.5 text-slate-600 dark:text-neutral-300"
                        dangerouslySetInnerHTML={{ __html: parseInlineMarkdown(cell.trim()) }}
                      />
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        tableRows = [];
        inTable = false;
      }
    };

    let activeCollapseLevel: number | null = null;

    lines.forEach((line, idx) => {
      // Code blocks
      if (line.startsWith('```')) {
        if (activeCollapseLevel !== null) return;
        if (inCodeBlock) {
          const currentCode = codeBuffer.join('\n');
          const thisIndex = codeIndex++;
          elements.push(
            <div key={`code-${idx}`} className="relative my-3 rounded-lg overflow-hidden bg-slate-900 text-slate-100 p-3 text-xs font-mono shadow-xs">
              <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-slate-700/60 text-[10px] text-slate-400">
                <span>Code snippet</span>
                <button
                  onClick={() => handleCopyCode(currentCode, thisIndex)}
                  className="flex items-center gap-1 hover:text-white transition-colors"
                >
                  {copiedCodeIndex === thisIndex ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedCodeIndex === thisIndex ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre className="overflow-x-auto">
                <code>{currentCode}</code>
              </pre>
            </div>
          );
          codeBuffer = [];
          inCodeBlock = false;
        } else {
          inCodeBlock = true;
        }
        return;
      }

      if (inCodeBlock) {
        if (activeCollapseLevel === null) codeBuffer.push(line);
        return;
      }

      // Headers (Collapsible / Foldable - Apple Notes Sonoma & Sequoia)
      let headingLevel: number | null = null;
      let headingText = '';

      if (line.startsWith('# ')) {
        headingLevel = 1;
        headingText = line.replace('# ', '');
      } else if (line.startsWith('## ')) {
        headingLevel = 2;
        headingText = line.replace('## ', '');
      } else if (line.startsWith('### ')) {
        headingLevel = 3;
        headingText = line.replace('### ', '');
      }

      if (headingLevel !== null) {
        if (inTable) flushTable(`table-${idx}`);
        // If currently in a collapsed section, check if this heading terminates it
        if (activeCollapseLevel !== null) {
          if (headingLevel <= activeCollapseLevel) {
            activeCollapseLevel = null;
          } else {
            // Child heading inside folded section
            return;
          }
        }

        const sectionKey = `sec-${idx}-${headingText.slice(0, 15).replace(/\s+/g, '_')}`;
        const isCollapsed = collapsedSections.has(sectionKey);
        if (isCollapsed) {
          activeCollapseLevel = headingLevel;
        }

        const chevron = (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleSectionCollapse(sectionKey);
            }}
            title={isCollapsed ? 'Expand section' : 'Collapse section'}
            className="p-1 -ml-1 rounded opacity-70 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10 transition-opacity text-slate-400 hover:text-[#EAA836]"
          >
            {isCollapsed ? (
              <ChevronRight className="w-4 h-4 text-[#EAA836]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            )}
          </button>
        );

        if (headingLevel === 1) {
          elements.push(
            <div
              key={idx}
              onClick={() => toggleSectionCollapse(sectionKey)}
              className="flex items-center gap-1.5 mt-5 mb-2 pb-1 border-b border-black/5 dark:border-white/5 cursor-pointer group"
            >
              {chevron}
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-neutral-100 flex-1">
                {headingText}
              </h1>
              {isCollapsed && (
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-slate-400">
                  collapsed
                </span>
              )}
            </div>
          );
          return;
        }

        if (headingLevel === 2) {
          elements.push(
            <div
              key={idx}
              onClick={() => toggleSectionCollapse(sectionKey)}
              className="flex items-center gap-1 mt-4 mb-1.5 cursor-pointer group"
            >
              {chevron}
              <h2 className="text-lg font-bold text-slate-900 dark:text-neutral-100 flex-1">
                {headingText}
              </h2>
              {isCollapsed && (
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-slate-400">
                  collapsed
                </span>
              )}
            </div>
          );
          return;
        }

        if (headingLevel === 3) {
          elements.push(
            <div
              key={idx}
              onClick={() => toggleSectionCollapse(sectionKey)}
              className="flex items-center gap-1 mt-3 mb-1 cursor-pointer group"
            >
              {chevron}
              <h3 className="text-sm font-semibold text-slate-800 dark:text-neutral-200 flex-1">
                {headingText}
              </h3>
              {isCollapsed && (
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-slate-400">
                  collapsed
                </span>
              )}
            </div>
          );
          return;
        }
      }

      // If activeCollapseLevel is set, hide lines under folded section
      if (activeCollapseLevel !== null) {
        return;
      }

      // Markdown Tables
      if (line.trim().startsWith('|') && line.trim().endsWith('|')) {
        inTable = true;
        const cells = line.split('|').slice(1, -1);
        tableRows.push(cells);
        return;
      } else if (inTable) {
        flushTable(`table-${idx}`);
      }

      // Checklists (Interactive)
      const checklistMatch = line.match(/^\s*[-*+]\s+\[([ xX])\]\s+(.*)$/);
      if (checklistMatch) {
        const isChecked = checklistMatch[1].toLowerCase() === 'x';
        const text = checklistMatch[2];
        const thisCheckIndex = checklistIndex++;

        elements.push(
          <div
            key={idx}
            onClick={() => handleInteractiveChecklistToggle(thisCheckIndex)}
            className="flex items-start gap-2.5 my-1.5 cursor-pointer group"
          >
            <button
              type="button"
              className={`w-4 h-4 rounded-full mt-0.5 flex items-center justify-center border transition-all ${
                isChecked
                  ? 'bg-[#EAA836] border-[#EAA836] text-white shadow-xs'
                  : 'border-slate-400 group-hover:border-[#EAA836] bg-transparent'
              }`}
            >
              {isChecked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
            </button>
            <span
              className={`text-xs select-text ${
                isChecked
                  ? 'line-through text-slate-400 dark:text-neutral-400'
                  : 'text-slate-800 dark:text-neutral-200'
              }`}
              dangerouslySetInnerHTML={{ __html: parseInlineMarkdown(text) }}
            />
          </div>
        );
        return;
      }

      // Blockquotes
      if (line.startsWith('> ')) {
        elements.push(
          <blockquote
            key={idx}
            className="my-2.5 pl-3 border-l-2 border-[#EAA836] italic text-xs text-slate-600 dark:text-neutral-400"
            dangerouslySetInnerHTML={{ __html: parseInlineMarkdown(line.replace('> ', '')) }}
          />
        );
        return;
      }

      // Bullet lists
      if (line.startsWith('- ') || line.startsWith('* ')) {
        elements.push(
          <div key={idx} className="flex items-start gap-2 my-1 text-xs text-slate-800 dark:text-neutral-200">
            <span className="text-[#EAA836] font-bold text-sm leading-none mt-0.5">•</span>
            <span dangerouslySetInnerHTML={{ __html: parseInlineMarkdown(line.replace(/^[-*]\s+/, '')) }} />
          </div>
        );
        return;
      }

      // Numbered lists
      const numberedMatch = line.match(/^(\d+)\.\s+(.*)$/);
      if (numberedMatch) {
        elements.push(
          <div key={idx} className="flex items-start gap-2 my-1 text-xs text-slate-800 dark:text-neutral-200">
            <span className="text-slate-500 font-mono text-[11px] tabular-nums mt-0.5">{numberedMatch[1]}.</span>
            <span dangerouslySetInnerHTML={{ __html: parseInlineMarkdown(numberedMatch[2]) }} />
          </div>
        );
        return;
      }

      // Empty line spacer
      if (!line.trim()) {
        elements.push(<div key={idx} className="h-3" />);
        return;
      }

      // Normal paragraph
      elements.push(
        <p
          key={idx}
          className="text-xs text-slate-800 dark:text-neutral-200 leading-relaxed"
          dangerouslySetInnerHTML={{ __html: parseInlineMarkdown(line) }}
        />
      );
    });

    if (inTable) {
      flushTable('table-end');
    }

    return elements;
  };

  const handleFilesUpload = (fileList: FileList | File[]) => {
    if (!selectedNote) return;
    const files = Array.from(fileList);
    if (files.length === 0) return;

    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        const newAtt = {
          id: `att-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          name: file.name,
          type: file.type || 'application/octet-stream',
          url: dataUrl,
          size: file.size,
        };
        updateNote(selectedNote.id, {
          attachments: [...(selectedNote.attachments || []), newAtt],
        });
      };
      reader.readAsDataURL(file);
    });
  };

  return (
    <main
      onMouseDown={handleBackgroundMouseDown}
      onDragOver={e => {
        e.preventDefault();
        setIsDraggingFile(true);
      }}
      onDragLeave={() => setIsDraggingFile(false)}
      onDrop={e => {
        e.preventDefault();
        setIsDraggingFile(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          handleFilesUpload(e.dataTransfer.files);
        }
      }}
      className="relative flex-1 bg-[#FAFAFA] dark:bg-[#1E1E1E] flex flex-col h-full overflow-hidden transition-colors"
    >
      {isDraggingFile && (
        <div className="absolute inset-0 z-50 bg-[#EAA836]/15 backdrop-blur-xs border-2 border-dashed border-[#EAA836] m-3 rounded-2xl flex flex-col items-center justify-center pointer-events-none">
          <ImageIcon className="w-10 h-10 text-[#EAA836] mb-2" />
          <p className="text-sm font-bold text-slate-900 dark:text-white">
            Drop images or files to attach to this note
          </p>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*,.pdf,.md,.txt,.json,.csv,.ts,.tsx,.js"
        className="hidden"
        onChange={e => {
          if (e.target.files) {
            handleFilesUpload(e.target.files);
            e.target.value = '';
          }
        }}
      />
      {/* Top Action Toolbar (Floats as Liquid Glass pill when enabled) */}
      <div className="h-11 flex items-center justify-between px-4 select-none shrink-0 text-xs bg-white/70 dark:bg-[#252528]/80 border-b border-black/10 dark:border-white/10 z-20">
        {/* Left: Folder Context & Last Edited */}
        <div className="flex items-center gap-2 text-slate-500 dark:text-neutral-400">
          <span className="font-medium text-slate-700 dark:text-neutral-300 truncate max-w-[120px]">
            {folder?.name || 'Notes'}
          </span>
          <span className="text-black/20 dark:text-white/20">·</span>
          <span className="text-[11px] tabular-nums">
            Edited {formatAppleDate(selectedNote.updatedAt)}
          </span>
        </div>

        {/* Center: Formatting Toolbar */}
        <div className="flex items-center gap-1">
          {/* Apple Notes Iconic Aa Formatting Popover */}
          <div className="relative">
            <button
              onClick={() => setFormatMenuOpen(prev => !prev)}
              title="Style text (Title, Heading, Lists)"
              className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-xs font-bold text-slate-700 dark:text-neutral-200 transition-colors"
            >
              <span>Aa</span>
              <ChevronDown className="w-3 h-3 opacity-60" />
            </button>

            {formatMenuOpen && (
              <div
                className="absolute left-0 top-8 z-40 bg-white dark:bg-[#2C2C2E] border border-black/10 dark:border-white/10 rounded-xl shadow-xl py-1.5 w-44 text-xs select-none"
                onMouseLeave={() => setFormatMenuOpen(false)}
              >
                <button
                  onClick={() => {
                    insertBlockPrefix('# ');
                    setFormatMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-black/5 dark:hover:bg-white/10 text-base font-bold text-slate-800 dark:text-neutral-100"
                >
                  Title
                </button>
                <button
                  onClick={() => {
                    insertBlockPrefix('## ');
                    setFormatMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-black/5 dark:hover:bg-white/10 text-sm font-semibold text-slate-800 dark:text-neutral-100"
                >
                  Heading
                </button>
                <button
                  onClick={() => {
                    insertBlockPrefix('### ');
                    setFormatMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-black/5 dark:hover:bg-white/10 text-xs font-medium text-slate-700 dark:text-neutral-200"
                >
                  Subheading
                </button>
                <button
                  onClick={() => {
                    insertBlockPrefix('');
                    setFormatMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-black/5 dark:hover:bg-white/10 text-xs text-slate-700 dark:text-neutral-200"
                >
                  Body
                </button>
                <button
                  onClick={() => {
                    insertFormatting('```\n', '\n```');
                    setFormatMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-black/5 dark:hover:bg-white/10 font-mono text-xs text-slate-700 dark:text-neutral-200"
                >
                  Monospaced
                </button>

                <div className="border-t border-black/5 dark:border-white/5 my-1" />

                <button
                  onClick={() => {
                    insertBlockPrefix('- ');
                    setFormatMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-2 text-slate-700 dark:text-neutral-200"
                >
                  <List className="w-3.5 h-3.5 text-[#EBA83A]" />
                  <span>Bulleted List</span>
                </button>
                <button
                  onClick={() => {
                    insertBlockPrefix('1. ');
                    setFormatMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-2 text-slate-700 dark:text-neutral-200"
                >
                  <ListOrdered className="w-3.5 h-3.5 text-[#EBA83A]" />
                  <span>Numbered List</span>
                </button>
                <button
                  onClick={() => {
                    insertBlockPrefix('- [ ] ');
                    setFormatMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-1.5 hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-2 text-slate-700 dark:text-neutral-200"
                >
                  <CheckSquare className="w-3.5 h-3.5 text-[#EBA83A]" />
                  <span>Checklist</span>
                </button>

                <div className="border-t border-black/5 dark:border-white/5 my-1" />

                <div className="px-3 py-1 text-[10px] uppercase font-semibold text-slate-400">
                  Font Family
                </div>
                <div className="px-1.5 space-y-0.5">
                  <button
                    onClick={() => {
                      setNoteFontFamily(selectedNote.id, 'sans');
                      setFormatMenuOpen(false);
                    }}
                    className={`w-full text-left px-2.5 py-1 rounded-md text-xs flex items-center justify-between ${
                      (selectedNote.fontFamily || 'sans') === 'sans'
                        ? 'bg-[#EBA83A] text-white font-medium'
                        : 'hover:bg-black/5 dark:hover:bg-white/10 text-slate-700 dark:text-neutral-200'
                    }`}
                  >
                    <span>Sans</span>
                    {(selectedNote.fontFamily || 'sans') === 'sans' && <Check className="w-3 h-3 text-white" />}
                  </button>
                  <button
                    onClick={() => {
                      setNoteFontFamily(selectedNote.id, 'serif');
                      setFormatMenuOpen(false);
                    }}
                    className={`w-full text-left px-2.5 py-1 rounded-md text-xs font-serif flex items-center justify-between ${
                      selectedNote.fontFamily === 'serif'
                        ? 'bg-[#EBA83A] text-white font-medium'
                        : 'hover:bg-black/5 dark:hover:bg-white/10 text-slate-700 dark:text-neutral-200'
                    }`}
                  >
                    <span>Serif</span>
                    {selectedNote.fontFamily === 'serif' && <Check className="w-3 h-3 text-white" />}
                  </button>
                  <button
                    onClick={() => {
                      setNoteFontFamily(selectedNote.id, 'rounded');
                      setFormatMenuOpen(false);
                    }}
                    className={`w-full text-left px-2.5 py-1 rounded-md text-xs flex items-center justify-between ${
                      selectedNote.fontFamily === 'rounded'
                        ? 'bg-[#EBA83A] text-white font-medium'
                        : 'hover:bg-black/5 dark:hover:bg-white/10 text-slate-700 dark:text-neutral-200'
                    }`}
                  >
                    <span>Rounded</span>
                    {selectedNote.fontFamily === 'rounded' && <Check className="w-3 h-3 text-white" />}
                  </button>
                  <button
                    onClick={() => {
                      setNoteFontFamily(selectedNote.id, 'mono');
                      setFormatMenuOpen(false);
                    }}
                    className={`w-full text-left px-2.5 py-1 rounded-md text-xs font-mono flex items-center justify-between ${
                      selectedNote.fontFamily === 'mono'
                        ? 'bg-[#EBA83A] text-white font-medium'
                        : 'hover:bg-black/5 dark:hover:bg-white/10 text-slate-700 dark:text-neutral-200'
                    }`}
                  >
                    <span>Monospace</span>
                    {selectedNote.fontFamily === 'mono' && <Check className="w-3 h-3 text-white" />}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="hidden sm:flex items-center gap-0.5 bg-black/5 dark:bg-white/5 p-1 rounded-lg">
            <button
              onClick={() => insertFormatting('**', '**')}
              title="Bold (**text**)"
              className="p-1 rounded hover:bg-white dark:hover:bg-[#343437] text-slate-700 dark:text-neutral-200 transition-colors"
            >
              <Bold className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => insertFormatting('*', '*')}
              title="Italic (*text*)"
              className="p-1 rounded hover:bg-white dark:hover:bg-[#343437] text-slate-700 dark:text-neutral-200 transition-colors"
            >
              <Italic className="w-3.5 h-3.5" />
            </button>
            <div className="w-[1px] h-3.5 bg-black/10 dark:bg-white/10 mx-1" />

            <button
              onClick={() => insertBlockPrefix('- [ ] ')}
              title="Interactive Checklist"
              className="p-1 rounded hover:bg-white dark:hover:bg-[#343437] text-slate-700 dark:text-neutral-200 transition-colors"
            >
              <CheckSquare className="w-3.5 h-3.5 text-[#EAA836]" />
            </button>
            <button
              onClick={insertTable}
              title="Insert Table"
              className="p-1 rounded hover:bg-white dark:hover:bg-[#343437] text-slate-700 dark:text-neutral-200 transition-colors"
            >
              <TableIcon className="w-3.5 h-3.5" />
            </button>

            {/* Stylus / Pen Drawing Tool (Lenovo ThinkPad Stylus support) */}
            <button
              onClick={() => {
                setEditingDrawingDataUrl(undefined);
                setIsDrawingModalOpen(true);
              }}
              title="Markup &amp; Stylus Drawing Canvas (Pen/Stylus support)"
              className="flex items-center gap-1 px-2 py-0.5 rounded hover:bg-white dark:hover:bg-[#343437] text-[#EAA836] font-medium transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span className="text-[11px] font-semibold">Draw</span>
            </button>

            {/* Attach Image / File */}
            <button
              onClick={() => fileInputRef.current?.click()}
              title="Attach Image or File (or Drag & Drop / Paste)"
              className="flex items-center gap-1 px-2 py-0.5 rounded hover:bg-white dark:hover:bg-[#343437] text-slate-700 dark:text-neutral-200 transition-colors"
            >
              <ImageIcon className="w-3.5 h-3.5 text-sky-500" />
              <span className="text-[11px] font-medium hidden md:inline">Image</span>
            </button>

            {/* More: highlight, voice, math, paper, preview */}
            <div className="relative">
              <button
                onClick={() => setMoreMenuOpen(prev => !prev)}
                title="More"
                aria-label="More"
                className="p-1 rounded hover:bg-white dark:hover:bg-[#343437] text-slate-700 dark:text-neutral-200 transition-colors"
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>

              {moreMenuOpen && (
                <div
                  className="absolute right-0 top-7 z-40 bg-white dark:bg-[#2C2C2E] border border-black/10 dark:border-white/10 rounded-xl shadow-xl py-1.5 w-52 text-xs select-none"
                  onMouseLeave={() => setMoreMenuOpen(false)}
                >
                  <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                    <Highlighter className="w-3 h-3" />
                    <span>Highlight</span>
                  </div>
                  <div className="flex items-center gap-1.5 px-3 pb-2">
                    <button
                      onClick={() => {
                        insertFormatting('==', '==');
                        setMoreMenuOpen(false);
                      }}
                      title="Yellow"
                      aria-label="Yellow highlight"
                      className="w-5 h-5 rounded-full bg-[#EAA836] hover:scale-110 transition-transform border border-black/10"
                    />
                    <button
                      onClick={() => {
                        insertFormatting('==mint:', '==');
                        setMoreMenuOpen(false);
                      }}
                      title="Mint"
                      aria-label="Mint highlight"
                      className="w-5 h-5 rounded-full bg-emerald-400 hover:scale-110 transition-transform border border-black/10"
                    />
                    <button
                      onClick={() => {
                        insertFormatting('==pink:', '==');
                        setMoreMenuOpen(false);
                      }}
                      title="Pink"
                      aria-label="Pink highlight"
                      className="w-5 h-5 rounded-full bg-rose-400 hover:scale-110 transition-transform border border-black/10"
                    />
                    <button
                      onClick={() => {
                        insertFormatting('==purple:', '==');
                        setMoreMenuOpen(false);
                      }}
                      title="Purple"
                      aria-label="Purple highlight"
                      className="w-5 h-5 rounded-full bg-purple-400 hover:scale-110 transition-transform border border-black/10"
                    />
                    <button
                      onClick={() => {
                        insertFormatting('==blue:', '==');
                        setMoreMenuOpen(false);
                      }}
                      title="Blue"
                      aria-label="Blue highlight"
                      className="w-5 h-5 rounded-full bg-sky-400 hover:scale-110 transition-transform border border-black/10"
                    />
                  </div>

                  <div className="border-t border-black/5 dark:border-white/5 my-1" />

                  <button
                    onClick={() => {
                      setIsVoiceModalOpen(true);
                      setMoreMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-2 text-slate-700 dark:text-neutral-200"
                  >
                    <Mic className="w-3.5 h-3.5 text-red-500" />
                    <span>Voice Memo</span>
                  </button>
                  <button
                    onClick={() => {
                      const el = richEditorRef.current;
                      const source =
                        editorMode === 'rich' && richSubMode === 'write' && el
                          ? htmlToMarkdown(el.innerHTML)
                          : selectedNote.body;
                      const solved = evaluateMathNotes(source);
                      if (solved !== source) {
                        updateNote(selectedNote.id, { body: solved });
                        setRichVersion(v => v + 1);
                      }
                      setMoreMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-2 text-slate-700 dark:text-neutral-200"
                  >
                    <Calculator className="w-3.5 h-3.5 text-blue-500" />
                    <span>Math Notes</span>
                  </button>

                  <div className="border-t border-black/5 dark:border-white/5 my-1" />

                  <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Paper
                  </div>
                  <div className="grid grid-cols-2 gap-1 px-2 pb-1">
                    {(['plain', 'ruled', 'grid', 'dots'] as PaperStyle[]).map(style => (
                      <button
                        key={style}
                        onClick={() => {
                          setNotePaperStyle(selectedNote.id, style);
                          setMoreMenuOpen(false);
                        }}
                        className={`px-2 py-1 rounded-md capitalize text-left flex items-center justify-between ${
                          (selectedNote.paperStyle || 'plain') === style
                            ? 'bg-[#EAA836] text-white font-medium'
                            : 'hover:bg-black/5 dark:hover:bg-white/10 text-slate-700 dark:text-neutral-200'
                        }`}
                      >
                        <span>{style === 'plain' ? 'Blank' : style}</span>
                        {(selectedNote.paperStyle || 'plain') === style && <Check className="w-3 h-3" />}
                      </button>
                    ))}
                  </div>

                  <div className="border-t border-black/5 dark:border-white/5 my-1" />

                  <button
                    onClick={() => {
                      setEditorMode('rich');
                      setRichSubMode('preview');
                      setMoreMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-1.5 hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-2 text-slate-700 dark:text-neutral-200"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: View mode & Note management */}
        <div className="flex items-center gap-1.5">
          {/* Editor Mode Buttons */}
          <div className="flex items-center bg-black/5 dark:bg-white/5 p-0.5 rounded-md">
            <button
              onClick={() => setEditorMode('rich')}
              title="Formatted view (normal)"
              className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                editorMode === 'rich'
                  ? 'bg-white dark:bg-[#343437] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-neutral-400'
              }`}
            >
              Formatted
            </button>
            <button
              onClick={() => setEditorMode(editorMode === 'split' ? 'rich' : 'split')}
              title="Split view: codes + preview (click again for formatted view)"
              className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                editorMode === 'split'
                  ? 'bg-white dark:bg-[#343437] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-neutral-400'
              }`}
            >
              <Columns className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setEditorMode(editorMode === 'raw' ? 'rich' : 'raw')}
              title="Raw Markdown codes (click again for formatted view)"
              className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                editorMode === 'raw'
                  ? 'bg-white dark:bg-[#343437] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-neutral-400'
              }`}
            >
              <FileCode className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="w-[1px] h-3.5 bg-black/10 dark:bg-white/10 mx-0.5" />

          {/* Pin toggle */}
          <button
            onClick={() => togglePin(selectedNote.id)}
            title={selectedNote.isPinned ? 'Unpin Note' : 'Pin Note'}
            className={`p-1.5 rounded transition-colors ${
              selectedNote.isPinned
                ? 'bg-[#EAA836]/20 text-[#B87A14] dark:text-[#F3BA59]'
                : 'hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-neutral-400'
            }`}
          >
            <Pin className={`w-3.5 h-3.5 ${selectedNote.isPinned ? 'fill-current' : ''}`} />
          </button>

          {/* Lock / Re-lock toggle button */}
          <button
            onClick={() => {
              if (selectedNote.isLocked && isNoteUnlocked(selectedNote.id)) {
                relockNote(selectedNote.id);
              } else {
                setLockModalMode(selectedNote.isLocked ? 'unlock' : 'lock');
                setIsLockModalOpen(true);
              }
            }}
            title={
              selectedNote.isLocked
                ? isNoteUnlocked(selectedNote.id)
                  ? 'Re-lock Note Now (Clear from memory)'
                  : 'Unlock Encrypted Note'
                : 'Encrypt & Lock Note (AES-256-GCM)'
            }
            className={`p-1.5 rounded transition-colors ${
              selectedNote.isLocked
                ? 'bg-amber-100 dark:bg-amber-950/40 text-[#EAA836]'
                : 'hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-neutral-400'
            }`}
          >
            {selectedNote.isLocked && !isNoteUnlocked(selectedNote.id) ? (
              <Lock className="w-3.5 h-3.5" />
            ) : (
              <Unlock className="w-3.5 h-3.5" />
            )}
          </button>

          {selectedNote.isLocked && isNoteUnlocked(selectedNote.id) && (
            <button
              onClick={() => {
                setLockModalMode('unprotect');
                setIsLockModalOpen(true);
              }}
              aria-label="Remove Password Protection"
              title="Remove Password Protection (Requires Password)"
              className="p-1.5 rounded bg-black/5 dark:bg-white/10 text-slate-600 dark:text-neutral-300 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-500 transition-colors"
            >
              <ShieldOff className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Copy Link to Note (>>Title) */}
          <button
            onClick={handleCopyNoteLink}
            title={copiedNoteLink ? 'Copied note link!' : 'Copy Link to Note (>>Title)'}
            className={`p-1.5 rounded transition-colors ${
              copiedNoteLink
                ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600'
                : 'hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-neutral-400'
            }`}
          >
            {copiedNoteLink ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Share2 className="w-3.5 h-3.5" />}
          </button>

          {/* Export Markdown button */}
          <button
            onClick={() => {
              if (selectedNote.isLocked && !isNoteUnlocked(selectedNote.id)) {
                setLockModalMode('unlock');
                setIsLockModalOpen(true);
                return;
              }
              exportNoteMarkdown(selectedNote.id);
            }}
            title="Export as Markdown (.md)"
            className="p-1.5 rounded hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-neutral-400 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
          </button>

          {/* Typewriter Focus Mode */}
          <button
            onClick={() => setTypewriterMode(prev => !prev)}
            title={typewriterMode ? 'Disable Typewriter Mode' : 'Enable Typewriter Focus Mode'}
            className={`p-1.5 rounded transition-colors ${
              typewriterMode
                ? 'bg-[#EBA83A]/20 text-[#B87A14] dark:text-[#EBA83A]'
                : 'hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-neutral-400'
            }`}
          >
            <Focus className="w-3.5 h-3.5" />
          </button>

          {/* Export for AI Agent (LLM Prompt .md) */}
          <button
            onClick={() => {
              if (selectedNote.isLocked && !isNoteUnlocked(selectedNote.id)) {
                setLockModalMode('unlock');
                setIsLockModalOpen(true);
                return;
              }
              exportAiPrompt(selectedNote.id);
              setCopiedAiPrompt(true);
              setTimeout(() => setCopiedAiPrompt(false), 2000);
            }}
            title={copiedAiPrompt ? 'Copied AI prompt to clipboard!' : 'Copy for AI Agent / Prompt (.md)'}
            className={`p-1.5 rounded transition-colors ${
              copiedAiPrompt
                ? 'bg-purple-100 dark:bg-purple-950/40 text-purple-600'
                : 'hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-neutral-400'
            }`}
          >
            {copiedAiPrompt ? <Check className="w-3.5 h-3.5 text-purple-600" /> : <Sparkles className="w-3.5 h-3.5 text-purple-500" />}
          </button>

          {/* Print / Save as PDF */}
          <button
            onClick={() => window.print()}
            title="Print Note / Save as PDF"
            className="p-1.5 rounded hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-neutral-400 transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>

          {/* Delete button */}
          <button
            onClick={() => deleteNote(selectedNote.id)}
            title="Delete Note"
            className="p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-950/40 text-red-500 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Editor Main Surface (or Locked Note Screen) */}
      {selectedNote.isLocked && !isNoteUnlocked(selectedNote.id) ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center select-none bg-white/50 dark:bg-[#1E1E1E]/50">
          <div className="w-16 h-16 rounded-full bg-[#EAA836]/15 flex items-center justify-center text-[#EAA836] mb-4 shadow-xs">
            <Lock className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-slate-800 dark:text-neutral-100">
            This note is AES-256-GCM encrypted
          </h3>
          <p className="text-xs text-slate-500 dark:text-neutral-400 mt-1 max-w-xs mb-5 leading-relaxed">
            Your secrets are encrypted with PBKDF2-SHA256 &amp; AES-256-GCM. AI agents and disk scanners cannot read this note until unlocked.
          </p>
          <button
            onClick={() => {
              setLockModalMode('unlock');
              setIsLockModalOpen(true);
            }}
            className="px-5 py-2 rounded-xl bg-[#EAA836] hover:bg-[#D89626] text-white text-xs font-semibold shadow-xs transition-colors"
          >
            Decrypt &amp; Unlock Note
          </button>
        </div>
      ) : (
        <div
          className={`flex-1 overflow-hidden flex flex-row ${
            selectedNote.paperStyle === 'grid'
              ? 'paper-grid'
              : selectedNote.paperStyle === 'dots'
              ? 'paper-dots'
              : ''
          }`}
        >
          {/* Markdown Source Textarea (Shown in Split or Raw mode) */}
          {(editorMode === 'split' || editorMode === 'raw') && (
            <div
              className={`h-full flex flex-col p-6 overflow-y-auto ${
                editorMode === 'split'
                  ? 'w-1/2 border-r border-black/10 dark:border-white/10'
                  : 'w-full max-w-4xl mx-auto'
              }`}
            >
              {/* Note Title Input */}
              <input
                type="text"
                value={selectedNote.title}
                onChange={e => updateNote(selectedNote.id, { title: e.target.value })}
                placeholder="Title"
                className={`text-3xl font-bold bg-transparent text-slate-900 dark:text-neutral-100 outline-none placeholder:text-slate-300 dark:placeholder:text-neutral-600 mb-3 ${fontFamilyClass}`}
              />

              {/* Proportional Note Textarea (Not monospace) */}
              <textarea
                ref={textareaRef}
                value={selectedNote.body}
                onChange={e => updateNote(selectedNote.id, { body: e.target.value })}
                placeholder="Start typing your note... Try >>Note Link, #tags, or 25 * 4 = for Math Notes"
                className={`flex-1 w-full bg-transparent text-[15px] sm:text-[16px] leading-[1.75] text-[#1D1D1F] dark:text-[#E5E5E7] outline-none resize-none placeholder:text-slate-400 ${fontFamilyClass}`}
              />
            </div>
          )}

          {/* Rendered Preview / Document Canvas (Shown in Split or Rich mode) */}
          {(editorMode === 'split' || editorMode === 'rich') && (
            <div
              onClick={e => {
                const target = e.target as HTMLElement;
                const linkEl = target.closest('.note-link') as HTMLElement;
                if (linkEl && linkEl.dataset.title) {
                  navigateToNoteByTitle(linkEl.dataset.title);
                  return;
                }
                const tagEl = target.closest('.tag-chip') as HTMLElement;
                if (tagEl && tagEl.dataset.tag) {
                  setActiveTag(tagEl.dataset.tag);
                  return;
                }
              }}
              className={`h-full overflow-y-auto p-6 select-text ${
                editorMode === 'split'
                  ? 'w-1/2 bg-white/40 dark:bg-[#1E1E1E]/50'
                  : typewriterMode
                  ? 'w-full max-w-2xl mx-auto py-24 transition-all'
                  : 'w-full max-w-3xl mx-auto'
              }`}
            >
              {/* Centered Date Header (Exact Apple Notes format as seen in user screenshots) */}
              <div className="text-center text-xs text-slate-400 dark:text-neutral-400 py-2.5 font-medium select-none">
                {new Date(selectedNote.updatedAt).toLocaleDateString('en-US', {
                  month: 'long',
                  day: 'numeric',
                  year: 'numeric',
                })} at {new Date(selectedNote.updatedAt).toLocaleTimeString('en-US', {
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </div>

              {/* Note Title */}
              <input
                type="text"
                value={selectedNote.title}
                onChange={e => updateNote(selectedNote.id, { title: e.target.value })}
                placeholder="Title"
                className={`text-3xl font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7] mb-3 bg-transparent outline-none w-full placeholder:text-slate-300 dark:placeholder:text-neutral-600 ${fontFamilyClass}`}
              />

              {/* Sub-mode Switcher in Rich Mode */}
              {editorMode === 'rich' && (
                <div className="flex items-center justify-between mb-4 pb-2 border-b border-black/5 dark:border-white/5 select-none">
                  <div className="flex items-center gap-1 bg-black/5 dark:bg-white/5 p-0.5 rounded-lg">
                    <button
                      onClick={() => setRichSubMode('write')}
                      className={`px-3 py-1 rounded-md text-xs font-medium transition-all ${
                        richSubMode === 'write'
                          ? 'bg-white dark:bg-[#343437] text-slate-900 dark:text-white shadow-xs font-semibold'
                          : 'text-slate-600 dark:text-neutral-400 hover:text-black dark:hover:text-white'
                      }`}
                    >
                      Write Note
                    </button>
                    <button
                      onClick={() => setRichSubMode('preview')}
                      className={`px-3 py-1 rounded-md text-xs font-medium transition-all ${
                        richSubMode === 'preview'
                          ? 'bg-white dark:bg-[#343437] text-slate-900 dark:text-white shadow-xs font-semibold'
                          : 'text-slate-600 dark:text-neutral-400 hover:text-black dark:hover:text-white'
                      }`}
                    >
                      Interactive Checklists &amp; View
                    </button>
                  </div>

                  <span className="text-[11px] text-slate-400 dark:text-neutral-400 font-medium capitalize">
                    {selectedNote.fontFamily === 'serif'
                      ? 'Serif'
                      : selectedNote.fontFamily === 'rounded'
                      ? 'Rounded'
                      : selectedNote.fontFamily === 'mono'
                      ? 'Monospace'
                      : 'Sans'}
                  </span>
                </div>
              )}

              {/* Render any Uploaded Images & File Attachments */}
              {selectedNote.attachments && selectedNote.attachments.length > 0 && (
                <div className="my-4 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-neutral-300">
                    <ImageIcon className="w-3.5 h-3.5 text-sky-500" />
                    <span>Images &amp; Attachments ({selectedNote.attachments.length})</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {selectedNote.attachments.map(att => {
                      const isImg = att.type.startsWith('image/');
                      return (
                        <div
                          key={att.id}
                          className="group relative rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#252528] overflow-hidden shadow-xs"
                        >
                          {isImg ? (
                            <div className="bg-black/2 dark:bg-black/20 flex items-center justify-center max-h-56 overflow-hidden">
                              <img src={att.url} alt={att.name} className="max-h-56 object-contain" />
                            </div>
                          ) : (
                            <div className="p-3 flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                                <FileText className="w-4 h-4" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold truncate text-slate-800 dark:text-neutral-100">
                                  {att.name}
                                </p>
                                <p className="text-[10px] text-slate-400">
                                  {(att.size / 1024).toFixed(1)} KB
                                </p>
                              </div>
                            </div>
                          )}
                          <div className="px-2.5 py-1.5 bg-black/2 dark:bg-white/2 border-t border-black/5 dark:border-white/5 flex items-center justify-between text-[11px]">
                            <span className="truncate text-slate-500 dark:text-neutral-400 max-w-[160px]">
                              {att.name}
                            </span>
                            <div className="flex items-center gap-1">
                              <a
                                href={att.url}
                                download={att.name}
                                title="Download file"
                                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-neutral-200"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </a>
                              <button
                                onClick={() =>
                                  updateNote(selectedNote.id, {
                                    attachments: (selectedNote.attachments || []).filter(a => a.id !== att.id),
                                  })
                                }
                                title="Remove attachment"
                                className="p-1 text-red-400 hover:text-red-600"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Render any Voice Memos attached to this note */}
              {selectedNote.voiceMemos && selectedNote.voiceMemos.length > 0 && (
                <div className="my-5 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-neutral-300">
                    <Mic className="w-3.5 h-3.5 text-red-500" />
                    <span>Audio Messages ({selectedNote.voiceMemos.length})</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {selectedNote.voiceMemos.map(memo => (
                      <AudioMessageCard
                        key={memo.id}
                        memo={memo}
                        onDelete={id => deleteVoiceMemoFromNote(selectedNote.id, id)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Render any Stylus Drawings attached to this note */}
              {selectedNote.drawings && selectedNote.drawings.length > 0 && (
                <div className="my-6 space-y-3 pt-4 border-t border-black/10 dark:border-white/10">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-neutral-300">
                    <span className="flex items-center gap-1.5">
                      <Pencil className="w-3.5 h-3.5 text-[#EAA836]" />
                      <span>Stylus Drawings &amp; Sketches ({selectedNote.drawings.length})</span>
                    </span>
                    <button
                      onClick={() => {
                        setEditingDrawingDataUrl(undefined);
                        setIsDrawingModalOpen(true);
                      }}
                      className="text-xs text-[#EAA836] hover:underline font-medium"
                    >
                      + New Sketch
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {selectedNote.drawings.map((drawing, dIdx) => (
                      <div
                        key={drawing.id || dIdx}
                        className="group relative rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#252528] overflow-hidden shadow-xs hover:shadow-md transition-all"
                      >
                        <div
                          className="p-2 bg-white flex items-center justify-center min-h-[160px] max-h-[240px] overflow-hidden cursor-pointer"
                          onClick={() => {
                            setEditingDrawingDataUrl(drawing.dataUrl);
                            setIsDrawingModalOpen(true);
                          }}
                        >
                          <img
                            src={drawing.dataUrl}
                            alt="Apple Notes Sketch"
                            className="max-h-[220px] object-contain rounded"
                          />
                        </div>

                        <div className="p-2.5 bg-black/2 dark:bg-white/2 border-t border-black/5 dark:border-white/5 flex items-center justify-between text-xs">
                          <span className="text-[11px] text-slate-400">
                            {formatAppleDate(drawing.createdAt || selectedNote.updatedAt)}
                          </span>

                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => {
                                setEditingDrawingDataUrl(drawing.dataUrl);
                                setIsDrawingModalOpen(true);
                              }}
                              title="Continue drawing with stylus"
                              className="px-2 py-0.5 rounded text-[11px] font-medium text-slate-600 dark:text-neutral-300 hover:bg-black/5 dark:hover:bg-white/10"
                            >
                              Edit
                            </button>
                            <a
                              href={drawing.dataUrl}
                              download={`Sketch_${dIdx + 1}.png`}
                              title="Download PNG"
                              className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-neutral-200"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </a>
                            <button
                              onClick={() => deleteDrawingFromNote(selectedNote.id, drawing.id)}
                              title="Delete sketch"
                              className="p-1 rounded text-red-400 hover:text-red-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* If in Rich mode and write submode, render the WYSIWYG contentEditable canvas */}
              {editorMode === 'rich' && richSubMode === 'write' ? (
                <div className="mt-2 min-h-[460px] relative">
                  <div
                    ref={richEditorRef}
                    contentEditable
                    suppressContentEditableWarning
                    onInput={handleRichInput}
                    onKeyDown={handleRichKeyDown}
                    onPaste={handleRichPaste}
                    onClick={handleRichClick}
                    className={`rich-editor w-full bg-transparent text-[16px] leading-[28px] text-[#1D1D1F] dark:text-[#E5E5E7] outline-none min-h-[460px] ${
                      selectedNote.paperStyle === 'ruled' ? 'paper-ruled' : ''
                    } ${fontFamilyClass}`}
                  />
                </div>
              ) : (
                <div className={fontFamilyClass}>
                  {renderMarkdownPreview(selectedNote.body)}
                </div>
              )}

              {/* Backlinks / Linked Mentions (Second Brain Connections) */}
              {backlinks.length > 0 && (
                <div className="mt-8 pt-4 border-t border-black/10 dark:border-white/10 select-none">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-neutral-400 mb-2">
                    Linked Mentions ({backlinks.length})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {backlinks.map(b => (
                      <button
                        key={b.id}
                        onClick={() => setSelectedNoteId(b.id)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/5 dark:bg-white/5 hover:bg-[#EAA836]/15 hover:text-[#B87A14] dark:hover:text-[#F3BA59] text-xs font-medium text-slate-700 dark:text-neutral-300 transition-colors"
                      >
                        <ExternalLink className="w-3 h-3 text-[#EAA836]" />
                        <span>{b.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Bottom Status bar — Clean Open Apple Notes style */}
      <footer className="h-7 bg-black/2 dark:bg-white/2 border-t border-black/5 dark:border-white/5 flex items-center justify-between px-4 text-[11px] text-slate-400 dark:text-neutral-400 select-none shrink-0 font-medium">
        <div className="flex items-center gap-3">
          <span>{words} words</span>
          <span>·</span>
          <span>{chars} characters</span>
          <span>·</span>
          <span>~{readMinutes} min read</span>
        </div>

        <div className="flex items-center gap-2">
          <span>Open Notes</span>
          <span>·</span>
          <span className="capitalize">{selectedNote.paperStyle || 'Plain'} Paper</span>
        </div>
      </footer>

      {/* Stylus & Pen Drawing Canvas Modal */}
      <DrawingCanvasModal
        isOpen={isDrawingModalOpen}
        initialDataUrl={editingDrawingDataUrl}
        onClose={() => setIsDrawingModalOpen(false)}
        onSave={dataUrl => {
          addDrawingToNote(selectedNote.id, dataUrl);
        }}
      />

      {/* Voice Recorder Modal */}
      <VoiceRecorderModal
        isOpen={isVoiceModalOpen}
        onClose={() => setIsVoiceModalOpen(false)}
        onSave={(audioUrl, duration) => {
          addVoiceMemoToNote(selectedNote.id, audioUrl, duration);
        }}
      />

      {/* Lock Note Modal (AES-256-GCM) */}
      <LockNoteModal
        isOpen={isLockModalOpen}
        isCurrentlyLocked={selectedNote.isLocked}
        mode={lockModalMode}
        onClose={() => setIsLockModalOpen(false)}
        onConfirmLock={password => lockNoteWithPassword(selectedNote.id, password)}
        onUnlockAttempt={password => unlockNoteWithPassword(selectedNote.id, password)}
        onUnprotectAttempt={password => removeNoteLock(selectedNote.id, password)}
      />
    </main>
  );
};
