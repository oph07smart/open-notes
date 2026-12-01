import { Note, Folder, SortOrder, PerformanceStats } from '../types';

/**
 * Extracts title from markdown if user didn't specify one or extracts first heading
 */
export function extractTitleAndSnippet(rawBody: string, currentTitle?: string): { title: string; snippet: string } {
  if (!rawBody || rawBody.trim() === '') {
    return {
      title: currentTitle && currentTitle.trim() ? currentTitle.trim() : 'New Note',
      snippet: 'No additional text',
    };
  }

  const lines = rawBody.split('\n').map(l => l.trim()).filter(Boolean);
  if (lines.length === 0) {
    return {
      title: currentTitle && currentTitle.trim() ? currentTitle.trim() : 'New Note',
      snippet: 'No additional text',
    };
  }

  // If currentTitle is provided and not default, keep it
  let title = currentTitle && currentTitle.trim() && currentTitle !== 'New Note' ? currentTitle.trim() : '';

  let startIndex = 0;
  if (!title) {
    // Strip markdown headers from first line for title
    const firstLine = lines[0].replace(/^#+\s*/, '').replace(/[*_~`]/g, '').trim();
    title = firstLine || 'New Note';
    startIndex = 1;
  }

  // Collect snippet from subsequent lines
  const snippetLines: string[] = [];
  for (let i = startIndex; i < lines.length; i++) {
    const clean = lines[i]
      .replace(/^#+\s*/, '')
      .replace(/^[-*+]\s+\[[ xX]\]\s*/, '')
      .replace(/^[-*+]\s*/, '')
      .replace(/^>\s*/, '')
      .replace(/[*_~`]/g, '')
      .trim();
    if (clean) {
      snippetLines.push(clean);
      if (snippetLines.length >= 2) break;
    }
  }

  const snippet = snippetLines.join(' · ') || 'No additional text';
  return { title, snippet };
}

/**
 * Extracts hashtag identifiers like #project, #notes from content
 */
export function extractTags(content: string): string[] {
  if (!content) return [];
  const regex = /(?:^|\s)#([a-zA-Z0-9_\-]+)/g;
  const tags = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = regex.exec(content)) !== null) {
    const tag = match[1].toLowerCase();
    // Exclude markdown headings where '#' is followed by space or numeric list
    if (tag && !/^[0-9]+$/.test(tag)) {
      tags.add(tag);
    }
  }
  return Array.from(tags);
}

/**
 * Formats note date in authentic Apple Notes style
 */
export function formatAppleDate(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();

  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  if (isToday) {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear();

  if (isYesterday) {
    return 'Yesterday';
  }

  const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 7 && diffDays >= 0) {
    return date.toLocaleDateString([], { weekday: 'long' });
  }

  return date.toLocaleDateString([], { month: 'numeric', day: 'numeric', year: '2-digit' });
}

/**
 * Filters and sorts notes based on folder, search query, tag, and sort order
 */
export function filterNotes(
  notes: Note[],
  folderId: string,
  searchQuery: string = '',
  activeTag: string | null = null,
  sortOrder: SortOrder = 'dateEdited'
): { pinned: Note[]; unpinned: Note[] } {
  const query = searchQuery.trim().toLowerCase();

  const filtered = notes.filter(note => {
    // Trash check
    if (folderId === 'trash') {
      return note.isDeleted;
    }
    // For any other view, ignore deleted
    if (note.isDeleted) return false;

    // Folder check
    if (folderId === 'all') {
      // include all non-deleted
    } else if (folderId === 'quick') {
      if (note.folderId !== 'quick') return false;
    } else if (folderId === 'archive') {
      if (note.folderId !== 'archive') return false;
    } else {
      if (note.folderId !== folderId) return false;
    }

    // Tag check
    if (activeTag) {
      const lowerTag = activeTag.toLowerCase();
      if (!note.tags || !note.tags.some(t => t.toLowerCase() === lowerTag)) {
        return false;
      }
    }

    // Search query check
    if (query) {
      const matchTitle = note.title.toLowerCase().includes(query);
      const matchBody = note.body.toLowerCase().includes(query);
      const matchTag = note.tags?.some(t => t.toLowerCase().includes(query));
      if (!matchTitle && !matchBody && !matchTag) return false;
    }

    return true;
  });

  // Sort
  filtered.sort((a, b) => {
    if (sortOrder === 'dateEdited') {
      return b.updatedAt - a.updatedAt;
    }
    if (sortOrder === 'dateCreated') {
      return b.createdAt - a.createdAt;
    }
    if (sortOrder === 'title') {
      return a.title.localeCompare(b.title);
    }
    return 0;
  });

  return {
    pinned: filtered.filter(n => n.isPinned),
    unpinned: filtered.filter(n => !n.isPinned),
  };
}

/**
 * Toggles a markdown checklist item at a specific index
 */
export function toggleChecklistInMarkdown(body: string, itemIndex: number): string {
  const lines = body.split('\n');
  let currentChecklistIndex = 0;

  const updatedLines = lines.map(line => {
    const match = line.match(/^(\s*[-*+]\s+\[)([ xX])(\]\s+.*)$/);
    if (match) {
      if (currentChecklistIndex === itemIndex) {
        const isChecked = match[2].toLowerCase() === 'x';
        currentChecklistIndex++;
        return `${match[1]}${isChecked ? ' ' : 'x'}${match[3]}`;
      }
      currentChecklistIndex++;
    }
    return line;
  });

  return updatedLines.join('\n');
}

/**
 * Merge two sets of notes resolving conflicts via timestamp (last write wins)
 */
export function resolveSyncConflicts(localNotes: Note[], remoteNotes: Note[]): Note[] {
  const map = new Map<string, Note>();

  for (const n of localNotes) {
    map.set(n.id, n);
  }

  for (const r of remoteNotes) {
    const local = map.get(r.id);
    if (!local) {
      map.set(r.id, r);
    } else {
      // Compare updatedAt
      if (r.updatedAt > local.updatedAt) {
        map.set(r.id, r);
      }
    }
  }

  return Array.from(map.values());
}

/**
 * Estimate memory and storage footprint in bytes & MB
 */
export function estimateMemoryUsage(notes: Note[], folders: Folder[]): PerformanceStats {
  const notesJson = JSON.stringify(notes);
  const foldersJson = JSON.stringify(folders);
  const storageBytes = new Blob([notesJson, foldersJson]).size;

  let totalWords = 0;
  for (const n of notes) {
    totalWords += n.body.split(/\s+/).filter(Boolean).length;
  }

  // Base app V8 runtime memory baseline in Electron / Chrome:
  // React + DOM footprint is usually ~25-45 MB in lightweight mode
  const baseRuntimeMb = 32.5;
  const dataOverheadMb = (storageBytes * 4) / (1024 * 1024); // in-memory object graph multiplier
  const estimatedHeapMb = Number((baseRuntimeMb + dataOverheadMb).toFixed(1));

  return {
    estimatedHeapMb,
    storageKb: Number((storageBytes / 1024).toFixed(1)),
    totalNotes: notes.length,
    totalWords,
    activeDomNodes: Math.min(250 + notes.length * 4, 1200),
  };
}

/**
 * Safely evaluates basic mathematical arithmetic expressions (iOS 18 / Sequoia Math Notes)
 * Supports +, -, *, /, %, ^, parentheses without unsafe eval
 */
export function solveMathExpression(expr: string): number | null {
  try {
    // Sanitize input: only numbers, operators, parens, decimal
    const clean = expr
      .replace(/×/g, '*')
      .replace(/÷/g, '/')
      .replace(/,/g, '')
      .replace(/=/g, '')
      .replace(/(\d+)%/g, '($1/100)')
      .trim();

    if (!clean || !/^[\d\s+\-*/().^]+$/.test(clean)) {
      return null;
    }

    // Replace power operator
    const sanitized = clean.replace(/\^/g, '**');

    // Safe execution of mathematical arithmetic only (restricted character set)
    // eslint-disable-next-line no-new-func
    const result = Function(`"use strict"; return (${sanitized});`)();
    if (typeof result === 'number' && !isNaN(result) && isFinite(result)) {
      // Round to 4 decimal places if needed to avoid floating point anomalies (e.g. 0.1 + 0.2)
      return Math.round(result * 10000) / 10000;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Replaces arithmetic statements ending with '=' with their solved value.
 * Works line by line so an already solved line is never solved twice.
 */
export function evaluateMathNotes(content: string): string {
  if (!content) return '';
  return content
    .split('\n')
    .map(line => {
      const trimmed = line.trimEnd();
      if (!trimmed.endsWith('=')) return line;
      const eqIndex = trimmed.lastIndexOf('=');
      const before = trimmed.slice(0, eqIndex);
      // Only solve when there is exactly one '=' on the line.
      if (before.includes('=')) return line;
      const match = before.match(/([\d(][\d\s+\-*/().%^]*)$/);
      if (!match) return line;
      const expr = match[1];
      // Require a real operator so "Chapter 3 =" is left alone.
      if (!/[+\-*/%^()]/.test(expr)) return line;
      const prefix = before.slice(0, before.length - expr.length);
      const solution = solveMathExpression(expr);
      if (solution === null) return line;
      return `${prefix}${expr.trim()} = ${solution}`;
    })
    .join('\n');
}

/**
 * Extracts note links in format: [[Note Title]] or >>"Note Title" or >>Note Title
 */
export function extractNoteLinks(content: string): string[] {
  if (!content) return [];
  const links = new Set<string>();

  // Match [[Note Title]]
  const bracketRegex = /\[\[([^\]\n]+)\]\]/g;
  let match: RegExpExecArray | null;
  while ((match = bracketRegex.exec(content)) !== null) {
    const title = match[1].trim();
    if (title) links.add(title);
  }

  // Match >>"Note Title" or >>Note Title (up to next comma, dot, newline, or link)
  const arrowRegex = />>(?:"([^"\n]+)"|([a-zA-Z0-9_ -]+?)(?=[,.;\n]| and | or |$))/g;
  while ((match = arrowRegex.exec(content)) !== null) {
    const title = (match[1] || match[2] || '').trim();
    if (title && title.length >= 2) links.add(title);
  }

  return Array.from(links);
}

/**
 * Legacy label mapping for data saved by older builds.
 */
const LEGACY_LABEL_MAP: Record<string, string> = {
  'all icloud': 'All Notes',
  icloud: 'Folders',
};

/**
 * Maps a single legacy label ("All iCloud" / "iCloud") to its new name.
 * Any other value is returned unchanged.
 */
export function migrateLegacyLabel(value: string): string {
  const mapped = LEGACY_LABEL_MAP[String(value).trim().toLowerCase()];
  return mapped ?? value;
}

export interface LegacyLabelFields {
  name?: string;
  title?: string;
  tags?: string[];
}

/**
 * Applies the legacy label migration to every note/folder field that can
 * store a user-visible label (name, title, tags).
 */
export function migrateLegacyLabels<T extends LegacyLabelFields>(items: T[]): T[] {
  return items.map(item => {
    const next: LegacyLabelFields = { ...item };
    if (typeof next.name === 'string') next.name = migrateLegacyLabel(next.name);
    if (typeof next.title === 'string') next.title = migrateLegacyLabel(next.title);
    if (Array.isArray(next.tags)) next.tags = next.tags.map(t => migrateLegacyLabel(t));
    return next as unknown as T;
  });
}
