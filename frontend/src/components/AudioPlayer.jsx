import React, { useState, useEffect } from 'react';
import { Volume2, Play, Pause, RotateCcw } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

export default function AudioPlayer({ textContent, title }) {
  const { t } = useApp();
  const [isPlaying, setIsPlaying] = useState(false);
  const [isSupported, setIsSupported] = useState(false);
  const [utterance, setUtterance] = useState(null);

  useEffect(() => {
    if ('speechSynthesis' in window) {
      setIsSupported(true);
      // Loại bỏ các cú pháp Markdown cơ bản trước khi đọc
      const cleanText = textContent
        ?.replace(/#+\s/g, '')
        ?.replace(/[*_`]/g, '')
        ?.replace(/\[(.*?)\]\(.*?\)/g, '$1') || '';

      const u = new SpeechSynthesisUtterance(cleanText);
      u.lang = 'vi-VN';
      u.rate = 1.0;

      u.onend = () => setIsPlaying(false);
      u.onerror = () => setIsPlaying(false);

      setUtterance(u);
    }

    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [textContent]);

  if (!isSupported) return null;

  const togglePlay = () => {
    if (!utterance) return;

    if (isPlaying) {
      window.speechSynthesis.pause();
      setIsPlaying(false);
    } else {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      } else {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utterance);
      }
      setIsPlaying(true);
    }
  };

  const restartAudio = () => {
    if (!utterance) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    setIsPlaying(true);
  };

  return (
    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded bg-zinc-50 dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] text-zinc-900 dark:text-[#c0caf5] text-xs font-mono my-4">
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm bg-white dark:bg-[#1e202f] border border-zinc-300 dark:border-[#292e42] text-blue-600 dark:text-[#7aa2f7] font-bold shrink-0">
          <Volume2 className="w-3.5 h-3.5 shrink-0" />
          <span>[🔊 audio-tts]</span>
        </span>
        <span className="font-medium text-xs text-zinc-700 dark:text-[#828bb8] truncate">
          {t('audio.listen_label')}
        </span>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          onClick={togglePlay}
          className={`px-2.5 py-1 rounded border transition-colors flex items-center gap-1.5 text-xs font-bold ${
            isPlaying
              ? 'bg-amber-600 border-amber-600 text-white dark:bg-[#e0af68] dark:border-[#e0af68] dark:text-[#1a1b26]'
              : 'bg-blue-600 border-blue-600 text-white dark:bg-[#7aa2f7] dark:border-[#7aa2f7] dark:text-[#1a1b26] hover:opacity-90'
          }`}
          title={isPlaying ? t('audio.pause') : t('audio.play')}
        >
          {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{isPlaying ? `[⏸ pause] ${t('audio.pause')}` : `[▶ play] ${t('audio.play')}`}</span>
        </button>
        {isPlaying && (
          <button
            onClick={restartAudio}
            className="p-1.5 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-700 dark:text-[#c0caf5] hover:border-blue-600 dark:hover:border-[#7aa2f7] hover:text-blue-600 dark:hover:text-[#7aa2f7] transition-colors"
            title={t('audio.restart')}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
