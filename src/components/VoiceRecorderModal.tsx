import React, { useState, useRef, useEffect } from 'react';
import { Mic, Square, Check, X, Play, Pause, AlertCircle } from 'lucide-react';

interface VoiceRecorderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (audioUrl: string, duration: number) => void;
}

export const VoiceRecorderModal: React.FC<VoiceRecorderModalProps> = ({
  isOpen,
  onClose,
  onSave,
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [audioBlobUrl, setAudioBlobUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!isOpen) {
      if (isRecording) {
        mediaRecorderRef.current?.stop();
      }
      setIsRecording(false);
      setRecordingTime(0);
      setAudioBlobUrl(null);
      setErrorMsg(null);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  }, [isOpen, isRecording]);

  if (!isOpen) return null;

  const startRecording = async () => {
    setErrorMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];

      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = e => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          setAudioBlobUrl(reader.result as string);
        };
        reader.readAsDataURL(audioBlob);

        // Stop all audio tracks
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingTime(0);

      timerRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    } catch (err: any) {
      console.warn('Microphone permission error', err);
      setErrorMsg('Microphone access was denied or is unavailable on this device.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  const formatSeconds = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const remaining = sec % 60;
    return `${mins}:${remaining < 10 ? '0' : ''}${remaining}`;
  };

  const handleSave = () => {
    if (audioBlobUrl) {
      onSave(audioBlobUrl, recordingTime || 1);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 select-none">
      <div
        className="bg-white dark:bg-[#252528] rounded-2xl shadow-2xl border border-black/10 dark:border-white/10 w-full max-w-sm overflow-hidden flex flex-col text-slate-800 dark:text-neutral-100 animate-in fade-in zoom-in-95 duration-150 p-5 text-center"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-black/10 dark:border-white/10 mb-4">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
            <h3 className="text-xs font-bold">Apple Notes Voice Memo</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMsg ? (
          <div className="py-6 space-y-2 text-xs text-red-500 flex flex-col items-center">
            <AlertCircle className="w-8 h-8" />
            <p>{errorMsg}</p>
          </div>
        ) : (
          <div className="py-4 space-y-4 flex flex-col items-center">
            {/* Timer Display */}
            <div className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-neutral-100">
              {formatSeconds(recordingTime)}
            </div>

            {/* Pulsing visualizer / mic button */}
            {!audioBlobUrl ? (
              <div className="relative flex items-center justify-center">
                {isRecording && (
                  <div className="absolute w-20 h-20 rounded-full bg-red-500/20 animate-ping pointer-events-none" />
                )}
                <button
                  onClick={isRecording ? stopRecording : startRecording}
                  className={`w-16 h-16 rounded-full flex items-center justify-center shadow-md transition-all ${
                    isRecording
                      ? 'bg-red-600 hover:bg-red-700 text-white'
                      : 'bg-[#EAA836] hover:bg-[#D89626] text-white'
                  }`}
                >
                  {isRecording ? <Square className="w-6 h-6 fill-current" /> : <Mic className="w-6 h-6" />}
                </button>
              </div>
            ) : (
              <div className="w-full space-y-3">
                <audio controls src={audioBlobUrl} className="w-full h-10" />
                <button
                  onClick={() => {
                    setAudioBlobUrl(null);
                    setRecordingTime(0);
                  }}
                  className="text-xs text-slate-400 hover:underline"
                >
                  Re-record memo
                </button>
              </div>
            )}

            <p className="text-xs text-slate-500 dark:text-neutral-400">
              {isRecording
                ? 'Recording voice note...'
                : audioBlobUrl
                ? 'Audio recorded and ready to insert'
                : 'Click microphone to record voice memo'}
            </p>
          </div>
        )}

        <div className="pt-3 border-t border-black/10 dark:border-white/10 flex items-center justify-end gap-2">
          <button
            onClick={onClose}
            className="px-3 py-1.5 text-xs text-slate-500 hover:text-slate-700 dark:hover:text-neutral-200"
          >
            Cancel
          </button>
          {audioBlobUrl && (
            <button
              onClick={handleSave}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#EAA836] text-white text-xs font-semibold hover:bg-[#D89626]"
            >
              <Check className="w-3.5 h-3.5 stroke-[3]" />
              <span>Attach Memo</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
