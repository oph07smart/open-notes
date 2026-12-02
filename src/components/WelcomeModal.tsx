import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Lock, Moon, ShieldCheck, Sparkles, Sun } from 'lucide-react';
import { useNotes } from '../context/NotesContext';

const ONBOARDED_KEY = 'open_notes_onboarded';
const TOTAL_STEPS = 4;

const Kbd: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <kbd className="inline-block px-1.5 py-0.5 rounded-md border border-black/10 dark:border-white/15 bg-black/5 dark:bg-white/10 font-mono text-[11px] text-slate-700 dark:text-neutral-200">
    {children}
  </kbd>
);

interface WelcomeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const WelcomeModal: React.FC<WelcomeModalProps> = ({ isOpen, onClose }) => {
  const { notes, createNote, updateNote, lockNoteWithPassword, themeMode, setThemeMode } = useNotes();

  const [step, setStep] = useState(0);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [vaultError, setVaultError] = useState<string | null>(null);
  const [vaultCreated, setVaultCreated] = useState(false);

  // Holds the password only until the freshly created note exists in state, then it is cleared.
  const pendingLockRef = useRef<{ noteId: string; password: string } | null>(null);

  const finish = useCallback(() => {
    try {
      localStorage.setItem(ONBOARDED_KEY, '1');
    } catch {}
    pendingLockRef.current = null;
    setPassword('');
    setConfirmPassword('');
    setVaultError(null);
    setVaultCreated(false);
    setStep(0);
    onClose();
  }, [onClose]);

  const goNext = useCallback(() => {
    if (step >= TOTAL_STEPS - 1) {
      finish();
      return;
    }
    setStep(step + 1);
  }, [step, finish]);

  const goBack = useCallback(() => {
    setStep(prev => Math.max(0, prev - 1));
  }, []);

  // lockNoteWithPassword() reads the note from the `notes` closure, so it can only run
  // once the note created by createNote() has landed in state.
  useEffect(() => {
    const pending = pendingLockRef.current;
    if (!pending) return;
    if (!notes.some(n => n.id === pending.noteId)) return;
    pendingLockRef.current = null;
    void lockNoteWithPassword(pending.noteId, pending.password).catch(err => {
      console.error('Failed to lock the new private note', err);
    });
  }, [notes, lockNoteWithPassword]);

  // Enter advances, Esc skips. Leave Enter alone inside inputs/buttons so forms still work.
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        finish();
        return;
      }
      if (e.key === 'Enter') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
        e.preventDefault();
        goNext();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, finish, goNext]);

  const handleCreateVaultNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      setVaultError('Use at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setVaultError('The two passwords do not match.');
      return;
    }
    setVaultError(null);

    const noteId = createNote('notes');
    updateNote(noteId, { title: 'Private', body: '# Private\n\n' });
    pendingLockRef.current = { noteId, password };

    // Never keep the password around after it has been handed to the lock helper.
    setPassword('');
    setConfirmPassword('');
    setVaultCreated(true);
    setStep(3);
  };

  if (!isOpen) return null;

  const isLast = step === TOTAL_STEPS - 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Welcome to Open Notes"
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#252528] border border-black/10 dark:border-white/10 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
      >
        {/* Step dots + Skip */}
        <div className="flex items-center justify-between px-6 pt-5">
          <div className="flex items-center gap-1.5">
            {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all ${
                  i === step ? 'w-6 bg-[#E8A33A]' : 'w-1.5 bg-black/15 dark:bg-white/20'
                }`}
              />
            ))}
          </div>
          <button
            onClick={finish}
            className="text-xs font-medium text-slate-400 hover:text-slate-600 dark:text-neutral-500 dark:hover:text-neutral-300 transition-colors"
          >
            Skip
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 min-h-[260px]">
          {step === 0 && (
            <div className="space-y-5">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 shrink-0 rounded-xl bg-[#E8A33A]/15 flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-[#E8A33A]" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-slate-900 dark:text-neutral-50">Open Notes</h2>
                  <p className="mt-1 text-sm text-slate-500 dark:text-neutral-400">
                    Calm, private notes. Everything stays on this PC.
                  </p>
                </div>
              </div>

              <ul className="space-y-2.5 text-sm text-slate-600 dark:text-neutral-300">
                <li className="flex gap-2.5">
                  <Check className="w-4 h-4 mt-0.5 shrink-0 text-[#E8A33A]" />
                  <span>
                    Type <Kbd># </Kbd> for a heading, <Kbd>- </Kbd> for a list, <Kbd>[] </Kbd> for a checklist.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <Check className="w-4 h-4 mt-0.5 shrink-0 text-[#E8A33A]" />
                  <span>
                    Type <Kbd>250 * 1.08 =</Kbd> for instant maths.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <Check className="w-4 h-4 mt-0.5 shrink-0 text-[#E8A33A]" />
                  <span>
                    Press <Kbd>Ctrl</Kbd> + <Kbd>N</Kbd> for a new note.
                  </span>
                </li>
              </ul>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-neutral-50">Pick your look</h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-neutral-400">
                  You can change this any time from the top bar.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setThemeMode('light')}
                  className={`rounded-xl border p-4 text-left transition-all ${
                    themeMode === 'light'
                      ? 'border-[#E8A33A] ring-2 ring-[#E8A33A]/25 bg-[#E8A33A]/5'
                      : 'border-black/10 dark:border-white/10 hover:border-[#E8A33A]/50'
                  }`}
                >
                  <div className="w-full h-16 rounded-lg bg-[#F5F5F7] border border-black/5 flex items-center justify-center mb-3">
                    <Sun className="w-6 h-6 text-[#E8A33A]" />
                  </div>
                  <span className="text-sm font-semibold text-slate-800 dark:text-neutral-100">Light</span>
                </button>

                <button
                  onClick={() => setThemeMode('dark')}
                  className={`rounded-xl border p-4 text-left transition-all ${
                    themeMode === 'dark'
                      ? 'border-[#E8A33A] ring-2 ring-[#E8A33A]/25 bg-[#E8A33A]/5'
                      : 'border-black/10 dark:border-white/10 hover:border-[#E8A33A]/50'
                  }`}
                >
                  <div className="w-full h-16 rounded-lg bg-[#1E1E1E] border border-white/5 flex items-center justify-center mb-3">
                    <Moon className="w-6 h-6 text-[#E8A33A]" />
                  </div>
                  <span className="text-sm font-semibold text-slate-800 dark:text-neutral-100">Dark</span>
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 shrink-0 rounded-xl bg-[#E8A33A]/15 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5 text-[#E8A33A]" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-neutral-50">Your private vault</h2>
                  <p className="mt-1 text-sm text-slate-500 dark:text-neutral-400 leading-relaxed">
                    Lock any note with a password. It's encrypted (AES-256) on this PC, and nobody can read it
                    without the password, not even us. If you forget it, it can't be recovered.
                  </p>
                </div>
              </div>

              <form onSubmit={handleCreateVaultNote} className="space-y-2.5">
                <input
                  type="password"
                  value={password}
                  onChange={e => {
                    setPassword(e.target.value);
                    setVaultError(null);
                  }}
                  placeholder="Password (min 6 characters)"
                  autoComplete="new-password"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 outline-none focus:border-[#E8A33A] text-slate-800 dark:text-neutral-100"
                />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={e => {
                    setConfirmPassword(e.target.value);
                    setVaultError(null);
                  }}
                  placeholder="Confirm password"
                  autoComplete="new-password"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 outline-none focus:border-[#E8A33A] text-slate-800 dark:text-neutral-100"
                />

                {vaultError && <p className="text-xs text-red-500">{vaultError}</p>}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#E8A33A] hover:bg-[#D8962F] text-white shadow-xs transition-colors"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    Create my private note
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    className="px-3 py-2 text-xs font-medium rounded-lg text-slate-500 dark:text-neutral-400 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                  >
                    Not now
                  </button>
                </div>
              </form>
            </div>
          )}

          {step === 3 && (
            <div className="flex flex-col items-center justify-center text-center py-6 space-y-3">
              <div className="w-12 h-12 rounded-full bg-[#E8A33A]/15 flex items-center justify-center">
                <Check className="w-6 h-6 text-[#E8A33A] stroke-[3]" />
              </div>
              <h2 className="text-xl font-semibold text-slate-900 dark:text-neutral-50">You're all set</h2>
              <p className="text-sm text-slate-500 dark:text-neutral-400 max-w-xs">
                {vaultCreated
                  ? 'Your private note is locked and waiting in Notes.'
                  : 'Everything is ready. Your notes stay on this PC.'}
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-black/5 dark:border-white/5">
          <button
            onClick={goBack}
            disabled={step === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-slate-600 dark:text-neutral-300 hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-0 disabled:pointer-events-none transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>

          <button
            onClick={goNext}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#E8A33A] hover:bg-[#D8962F] text-white shadow-xs transition-colors"
          >
            {isLast ? 'Start writing' : 'Next'}
            {!isLast && <ArrowRight className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
};
