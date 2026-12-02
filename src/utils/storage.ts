/**
 * Where Open Notes keeps its data.
 * - Desktop app: real files on disk via the preload bridge (no ~5-10 MB browser quota).
 *   On first run, data found in old browser storage is copied to disk once.
 * - Web: falls back to localStorage.
 * setItem returns false when saving failed, so the UI can warn instead of losing notes silently.
 */
type Bridge = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): boolean;
  removeItem(key: string): boolean;
  dataDir(): string;
};

const bridge: Bridge | undefined =
  typeof window !== 'undefined' ? (window as unknown as { openNotesStore?: Bridge }).openNotesStore : undefined;

export const isDiskStorage = (): boolean => !!bridge;

export function getItem(key: string): string | null {
  if (bridge) {
    const onDisk = bridge.getItem(key);
    if (onDisk !== null && onDisk !== undefined) return onDisk;
    // One-time migration from older versions that saved in browser storage.
    try {
      const legacy = localStorage.getItem(key);
      if (legacy !== null && bridge.setItem(key, legacy)) return legacy;
    } catch {
      /* ignore */
    }
    return null;
  }
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function setItem(key: string, value: string): boolean {
  if (bridge) return bridge.setItem(key, value) === true;
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function removeItem(key: string): void {
  if (bridge) {
    bridge.removeItem(key);
    return;
  }
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}
