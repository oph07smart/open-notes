export interface Attachment {
  id: string;
  name: string;
  type: string;
  url: string;
  size: number;
}

export interface Drawing {
  id: string;
  dataUrl: string;
  createdAt: number;
  title?: string;
}

export interface VoiceMemo {
  id: string;
  audioUrl: string;
  duration: number;
  createdAt: number;
  title?: string;
}

export type PaperStyle = 'plain' | 'ruled' | 'grid' | 'dots';
export type NoteFontFamily = 'sans' | 'serif' | 'rounded' | 'mono';

import type { EncryptedPayload } from './utils/crypto-lock';

export interface Note {
  id: string;
  title: string;
  body: string;
  folderId: string;
  tags: string[];
  isPinned: boolean;
  isLocked: boolean;
  lockPassword?: string;
  encryptedPayload?: EncryptedPayload;
  paperStyle?: PaperStyle;
  fontFamily?: NoteFontFamily;
  isDeleted: boolean;
  createdAt: number;
  updatedAt: number;
  attachments?: Attachment[];
  drawings?: Drawing[];
  voiceMemos?: VoiceMemo[];
}

export interface Folder {
  id: string;
  name: string;
  icon?: string;
  parentId?: string | null;
  isSystem?: boolean;
}

export type ViewMode = 'list' | 'gallery';
export type EditorMode = 'split' | 'rich' | 'raw';
export type ThemeMode = 'light' | 'dark' | 'system';
export type WindowChrome = 'windows' | 'macos';
export type SortOrder = 'dateEdited' | 'dateCreated' | 'title';

export interface SyncPayload {
  roomId: string;
  lastUpdated: number;
  notes: Note[];
  folders: Folder[];
}

export interface PerformanceStats {
  estimatedHeapMb: number;
  storageKb: number;
  totalNotes: number;
  totalWords: number;
  activeDomNodes: number;
}
