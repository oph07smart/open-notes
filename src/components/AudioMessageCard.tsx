import React, { useState, useRef, useEffect } from 'react';
import { Play, Pause, RotateCcw, RotateCw, Trash2, ChevronDown, ChevronUp, FileText } from 'lucide-react';
import { VoiceMemo } from '../types';
import { formatAppleDate } from '../utils/notes-logic';

interface AudioMessageCardProps {
  memo: VoiceMemo;
  onDelete: (id: string) => void;
}

export const AudioMessageCard: React.FC<AudioMessageCardProps> = ({ memo, onDelete }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(memo.duration || 0);
  const [showTranscript, setShowTranscript] = useState(false);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleLoadedMetadata = () => {
      if (audio.duration && !isNaN(audio.duration)) {
        setDuration(audio.duration);
      }
    };

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
    };

    const handleEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
    };

    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('ended', handleEnded);
    };
  }, []);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().catch(e => console.warn('Audio playback error', e));
      setIsPlaying(true);
    }
  };

  const skipSeconds = (seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const target = Math.max(0, Math.min(audio.currentTime + seconds, duration));
    audio.currentTime = target;
    setCurrentTime(target);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const audio = audioRef.current;
    if (!audio) return;
    const seekTime = Number(e.target.value);
    audio.currentTime = seekTime;
    setCurrentTime(seekTime);
  };

  const formatTime = (secs: number) => {
    if (isNaN(secs) || secs < 0) return '00:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const formattedDate = new Date(memo.createdAt || Date.now()).toLocaleDateString([], {
    month: 'numeric',
    day: 'numeric',
    year: '2-digit',
  });
  const formattedTime = new Date(memo.createdAt || Date.now()).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });

  return (
    <div className="bg-[#EAEAEF] dark:bg-[#2C2C2E] rounded-2xl p-4 border border-black/5 dark:border-white/5 max-w-md shadow-xs select-none transition-all">
      <audio ref={audioRef} src={memo.audioUrl} preload="metadata" />

      {/* Top Header matching Apple Notes */}
      <div className="flex items-start justify-between">
        <div>
          <h4 className="text-xs font-bold text-slate-900 dark:text-neutral-100 tracking-tight">
            Audio Message
          </h4>
          <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5">
            {formattedDate}, {formattedTime} &nbsp;·&nbsp; {formatTime(duration)}
          </p>
        </div>

        <button
          onClick={() => onDelete(memo.id)}
          title="Delete audio message"
          className="p-1 rounded-md text-slate-400 hover:text-red-500 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Playback Scrubber & Timer */}
      <div className="mt-3">
        <div className="flex items-center justify-between text-[11px] font-mono text-slate-600 dark:text-neutral-300 tabular-nums mb-1.5 font-medium">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(duration)}</span>
        </div>

        {/* Progress Bar */}
        <input
          type="range"
          min={0}
          max={duration || 1}
          step={0.1}
          value={currentTime}
          onChange={handleSeek}
          className="w-full h-1.5 bg-black/10 dark:bg-white/10 rounded-lg appearance-none cursor-pointer accent-[#EAA836]"
        />
      </div>

      {/* Apple Notes Playback Controls (15s back, Play/Pause, 15s forward) */}
      <div className="flex items-center justify-center gap-6 mt-3 pt-2 border-t border-black/5 dark:border-white/5">
        <button
          onClick={() => skipSeconds(-15)}
          title="Skip back 15 seconds"
          className="flex flex-col items-center justify-center text-slate-700 dark:text-neutral-200 hover:text-black dark:hover:text-white transition-colors"
        >
          <div className="relative flex items-center justify-center">
            <RotateCcw className="w-5 h-5" />
            <span className="text-[8px] font-bold absolute text-center leading-none mt-0.5">15</span>
          </div>
        </button>

        <button
          onClick={togglePlay}
          title={isPlaying ? 'Pause' : 'Play'}
          className="w-10 h-10 rounded-full bg-[#1C1C1E] dark:bg-white text-white dark:text-[#1C1C1E] flex items-center justify-center shadow-md hover:scale-105 active:scale-95 transition-transform"
        >
          {isPlaying ? (
            <Pause className="w-4 h-4 fill-current" />
          ) : (
            <Play className="w-4 h-4 fill-current ml-0.5" />
          )}
        </button>

        <button
          onClick={() => skipSeconds(15)}
          title="Skip forward 15 seconds"
          className="flex flex-col items-center justify-center text-slate-700 dark:text-neutral-200 hover:text-black dark:hover:text-white transition-colors"
        >
          <div className="relative flex items-center justify-center">
            <RotateCw className="w-5 h-5" />
            <span className="text-[8px] font-bold absolute text-center leading-none mt-0.5">15</span>
          </div>
        </button>
      </div>

      {/* Transcript toggle */}
      <div className="mt-3 pt-2.5 border-t border-black/5 dark:border-white/5 text-[11px]">
        <button
          onClick={() => setShowTranscript(prev => !prev)}
          className="flex items-center gap-1.5 text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-neutral-200 w-full"
        >
          <FileText className="w-3 h-3 text-[#EAA836]" />
          <span className="font-medium">Transcript Preview</span>
          {showTranscript ? (
            <ChevronUp className="w-3 h-3 ml-auto opacity-70" />
          ) : (
            <ChevronDown className="w-3 h-3 ml-auto opacity-70" />
          )}
        </button>

        {showTranscript && (
          <div className="mt-2 p-2.5 rounded-xl bg-white/70 dark:bg-black/20 text-slate-700 dark:text-neutral-300 leading-relaxed font-sans text-xs">
            {memo.title || 'Audio recording transcribed note from Open Apple Notes.'}
          </div>
        )}
      </div>
    </div>
  );
};
