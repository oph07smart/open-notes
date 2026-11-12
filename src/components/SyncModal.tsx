import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { useNotes } from '../context/NotesContext';
import {
  Cloud,
  QrCode,
  Copy,
  Check,
  RefreshCw,
  X,
  Upload,
  Download,
  Smartphone,
  Laptop,
} from 'lucide-react';

interface SyncModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SyncModal: React.FC<SyncModalProps> = ({ isOpen, onClose }) => {
  const {
    roomId,
    setRoomId,
    roomSecret,
    setRoomSecret,
    isSyncing,
    lastSyncedAt,
    syncNow,
    exportAllBackup,
    importBackup,
    notes,
  } = useNotes();

  const [inputRoom, setInputRoom] = useState(roomId);
  const [inputSecret, setInputSecret] = useState(roomSecret);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const pairingUrl = typeof window !== 'undefined'
    ? `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(inputRoom)}${inputSecret ? `&secret=${encodeURIComponent(inputSecret)}` : ''}`
    : '';

  // Generate QR code when room changes
  useEffect(() => {
    if (pairingUrl) {
      QRCode.toDataURL(pairingUrl, {
        width: 180,
        margin: 1,
        color: {
          dark: '#1E1E1E',
          light: '#FFFFFF',
        },
      })
        .then(url => setQrDataUrl(url))
        .catch(err => console.error('QR code error', err));
    }
  }, [pairingUrl]);

  if (!isOpen) return null;

  const handleApplyRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputRoom.trim()) {
      setRoomId(inputRoom.trim());
      setRoomSecret(inputSecret.trim());
      syncNow();
    }
  };

  const generateRandomKey = () => {
    const key = `apple-notes-${Math.random().toString(36).substring(2, 8)}`;
    setInputRoom(key);
    setRoomId(key);
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(pairingUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopyKey = () => {
    navigator.clipboard.writeText(inputRoom);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = event => {
      const content = event.target?.result as string;
      if (content) {
        const success = importBackup(content);
        if (success) {
          alert('Notes backup imported successfully!');
        } else {
          alert('Failed to parse notes backup file.');
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 select-none">
      <div
        className="bg-white dark:bg-[#252528] rounded-2xl shadow-2xl border border-black/10 dark:border-white/10 w-full max-w-lg overflow-hidden flex flex-col text-slate-800 dark:text-neutral-100 animate-in fade-in zoom-in-95 duration-150"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 border-b border-black/10 dark:border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#EAA836]/15 flex items-center justify-center text-[#EAA836]">
              <Cloud className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold">Sync Across Devices</h3>
              <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                Pair your phone, iPad, or another computer with real-time sync
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-slate-400 hover:text-slate-600 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5 overflow-y-auto max-h-[80vh]">
          {/* QR Pairing Section */}
          <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-xl bg-black/2 dark:bg-white/2 border border-black/5 dark:border-white/5">
            {qrDataUrl ? (
              <div className="p-2 bg-white rounded-xl shadow-xs shrink-0">
                <img src={qrDataUrl} alt="Device Sync QR Code" className="w-32 h-32" />
              </div>
            ) : (
              <div className="w-32 h-32 bg-slate-100 rounded-xl flex items-center justify-center">
                <QrCode className="w-12 h-12 text-slate-300" />
              </div>
            )}

            <div className="flex-1 space-y-2 text-center sm:text-left">
              <div className="flex items-center justify-center sm:justify-start gap-2 text-xs font-semibold text-[#EAA836]">
                <Smartphone className="w-4 h-4" />
                <span>Instant Mobile Pairing</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-neutral-300">
                Scan this QR code with your mobile camera to instantly access and edit these exact notes on your phone.
              </p>
              <button
                onClick={handleCopyLink}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 transition-colors"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'Link Copied!' : 'Copy Pairing Link'}</span>
              </button>
            </div>
          </div>

          {/* Sync Room Key Configuration */}
          <form onSubmit={handleApplyRoom} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-neutral-300 mb-1">
                Sync Room ID (Vault Name)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={inputRoom}
                  onChange={e => setInputRoom(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs font-mono rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-[#1E1E1E] text-slate-800 dark:text-neutral-100 outline-none focus:border-[#EAA836]"
                />
                <button
                  type="submit"
                  className="px-3 py-2 text-xs font-semibold bg-[#EAA836] hover:bg-[#D89626] text-white rounded-lg transition-colors"
                >
                  Connect
                </button>
                <button
                  type="button"
                  onClick={generateRandomKey}
                  className="px-2.5 py-2 text-xs font-medium bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 rounded-lg transition-colors"
                  title="Generate new unique key"
                >
                  New Room
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-neutral-300 mb-1">
                Room Password / Sync Secret (Optional Authentication)
              </label>
              <input
                type="password"
                placeholder="Leave blank for open room, or set password to lock room"
                value={inputSecret}
                onChange={e => setInputSecret(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-[#1E1E1E] text-slate-800 dark:text-neutral-100 outline-none focus:border-[#EAA836]"
              />
              <p className="text-[10px] text-slate-400 dark:text-neutral-500 mt-1">
                When set, devices connecting to this room must supply this secret.
              </p>
            </div>
          </form>

          {/* Sync Action & Status */}
          <div className="flex items-center justify-between p-3 rounded-lg bg-black/2 dark:bg-white/2 text-xs">
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${isSyncing ? 'bg-amber-400 animate-ping' : 'bg-emerald-500'}`} />
              <span className="text-slate-600 dark:text-neutral-300">
                {isSyncing
                  ? 'Syncing with room...'
                  : lastSyncedAt
                  ? `Last synced at ${new Date(lastSyncedAt).toLocaleTimeString()}`
                  : 'Ready to sync with room'}
              </span>
            </div>

            <button
              onClick={() => syncNow()}
              disabled={isSyncing}
              className="flex items-center gap-1.5 px-3 py-1 rounded bg-[#EAA836]/15 hover:bg-[#EAA836]/25 text-[#B87A14] dark:text-[#F3BA59] font-medium transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>Sync Now</span>
            </button>
          </div>

          {/* Vault Backup & Restore */}
          <div className="border-t border-black/10 dark:border-white/10 pt-4 space-y-2">
            <div className="text-xs font-medium text-slate-700 dark:text-neutral-200">
              Local Vault Backup &amp; Transfer
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={exportAllBackup}
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5 text-xs font-medium transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-slate-500" />
                <span>Export Vault (JSON)</span>
              </button>

              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5 text-xs font-medium transition-colors"
              >
                <Upload className="w-3.5 h-3.5 text-slate-500" />
                <span>Import Backup</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 bg-black/2 dark:bg-white/2 border-t border-black/10 dark:border-white/10 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold bg-slate-900 dark:bg-neutral-100 text-white dark:text-slate-900 rounded-lg hover:opacity-90 transition-opacity"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
