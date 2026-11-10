import React, { useState } from 'react';
import { Lock, X, ShieldAlert, KeyRound, ShieldCheck, ShieldOff } from 'lucide-react';

export type LockModalMode = 'lock' | 'unlock' | 'unprotect';

interface LockNoteModalProps {
  isOpen: boolean;
  isCurrentlyLocked: boolean;
  mode?: LockModalMode;
  onClose: () => void;
  onConfirmLock: (password: string) => Promise<void>;
  onUnlockAttempt: (password: string) => Promise<boolean>;
  onUnprotectAttempt?: (password: string) => Promise<boolean>;
}

export const LockNoteModal: React.FC<LockNoteModalProps> = ({
  isOpen,
  isCurrentlyLocked,
  mode,
  onClose,
  onConfirmLock,
  onUnlockAttempt,
  onUnprotectAttempt,
}) => {
  const [passwordInput, setPasswordInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen) return null;

  const effectiveMode: LockModalMode = mode ?? (isCurrentlyLocked ? 'unlock' : 'lock');

  const handleClose = () => {
    setPasswordInput('');
    setErrorMsg('');
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setIsProcessing(true);

    try {
      if (effectiveMode === 'unprotect') {
        if (!onUnprotectAttempt) {
          handleClose();
          return;
        }
        const ok = await onUnprotectAttempt(passwordInput);
        if (ok) {
          handleClose();
        } else {
          setErrorMsg('Incorrect password. Cannot remove AES-256-GCM lock.');
        }
      } else if (effectiveMode === 'unlock') {
        const ok = await onUnlockAttempt(passwordInput);
        if (ok) {
          handleClose();
        } else {
          setErrorMsg('Incorrect password. AES-256-GCM decryption failed.');
        }
      } else {
        const chosenPassword = passwordInput.trim() || '1234';
        await onConfirmLock(chosenPassword);
        handleClose();
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const title =
    effectiveMode === 'unprotect'
      ? 'Remove Note Protection'
      : effectiveMode === 'unlock'
      ? 'Unlock Encrypted Note'
      : 'Encrypt & Lock Note';

  const description =
    effectiveMode === 'unprotect'
      ? 'Enter your note password to verify ownership and permanently remove AES-256-GCM encryption.'
      : effectiveMode === 'unlock'
      ? 'Enter your password to decrypt this note in memory. Encrypted notes cannot be read by AI agents or disk scanners.'
      : 'Set a password to encrypt this note with AES-256-GCM. Plaintext is removed from local storage.';

  const submitLabel = isProcessing
    ? effectiveMode === 'lock'
      ? 'Encrypting...'
      : 'Verifying...'
    : effectiveMode === 'unprotect'
    ? 'Remove Protection'
    : effectiveMode === 'unlock'
    ? 'Decrypt & Unlock'
    : 'Encrypt & Lock';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 select-none">
      <div
        className="liquid-glass-panel bg-white/90 dark:bg-[#252528]/90 rounded-2xl shadow-2xl border border-black/10 dark:border-white/10 w-full max-w-sm overflow-hidden flex flex-col text-slate-800 dark:text-neutral-100 animate-in fade-in zoom-in-95 duration-150 p-5 text-center"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-black/10 dark:border-white/10 mb-4">
          <div className="flex items-center gap-2">
            <div
              className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                effectiveMode === 'unprotect'
                  ? 'bg-red-500/15 text-red-500'
                  : 'bg-amber-500/15 text-[#EAA836]'
              }`}
            >
              {effectiveMode === 'unprotect' ? (
                <ShieldOff className="w-4 h-4" />
              ) : effectiveMode === 'unlock' ? (
                <Lock className="w-4 h-4" />
              ) : (
                <KeyRound className="w-4 h-4" />
              )}
            </div>
            <div className="text-left">
              <h3 className="text-xs font-bold">{title}</h3>
              <div className="flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                <ShieldCheck className="w-3 h-3" />
                <span>AES-256-GCM · PBKDF2-SHA256</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={handleClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-neutral-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <p className="text-xs text-slate-500 dark:text-neutral-400 leading-relaxed">
            {description}
          </p>

          <input
            type="password"
            autoFocus
            aria-label="Note password"
            placeholder={
              effectiveMode === 'lock' ? 'Password (leave blank for 1234)' : 'Enter Password'
            }
            value={passwordInput}
            onChange={e => setPasswordInput(e.target.value)}
            className="w-full px-3 py-2 text-center text-sm font-mono tracking-widest rounded-lg border border-black/15 dark:border-white/15 bg-black/5 dark:bg-white/5 outline-none focus:border-[#EAA836]"
          />

          {errorMsg && (
            <div className="flex items-center justify-center gap-1.5 text-xs text-red-500">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-3 py-1.5 text-xs text-slate-500 hover:text-slate-700 dark:hover:text-neutral-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isProcessing}
              className={`px-4 py-1.5 rounded-lg disabled:opacity-50 text-white text-xs font-semibold shadow-xs transition-colors ${
                effectiveMode === 'unprotect'
                  ? 'bg-red-500 hover:bg-red-600'
                  : 'bg-[#EAA836] hover:bg-[#D89626]'
              }`}
            >
              {submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
