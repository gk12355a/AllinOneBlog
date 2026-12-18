import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Volume2, Play, Pause, RotateCcw } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

const SPEED_OPTIONS = [1, 1.25, 1.5];

const VIETNAMESE_CHAR_REGEX =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;

const ASCII_WORD_REGEX = /^[a-zA-Z][a-zA-Z0-9._+-]*$/;

/**
 * Strip HTML tags, entities, and Markdown syntax into clean plain text.
 */
function stripHtmlAndMarkdown(raw) {
  if (!raw) return '';
  return raw
    // Remove fenced code blocks
    .replace(/```[\s\S]*?```/g, ' ')
    // Remove inline code
    .replace(/`([^`]*)`/g, '$1')
    // Remove HTML tags
    .replace(/<[^>]+>/g, ' ')
    // Decode common HTML entities
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    // Remove markdown images ![alt](url)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    // Replace markdown links [text](url) with text
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    // Remove markdown headings, blockquotes, list markers
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^[\s]*[-*+]\s+/gm, '')
    .replace(/^[\s]*\d+\.\s+/gm, '')
    // Remove emphasis / strikethrough markers
    .replace(/[*_~]+/g, '')
    // Collapse whitespace
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Segment plain text into TTS chunks with language tags ('en-US' or 'vi-VN').
 * - When baseLang === 'en': split into sentence-sized 'en-US' chunks.
 * - When baseLang === 'vi': split into 'vi-VN' and 'en-US' segments, grouping
 *   consecutive same-language tokens into natural phrases.
 */
export function segmentTextForTTS(text, baseLang = 'vi') {
  const cleaned = (text || '').trim();
  if (!cleaned) return [];

  if (baseLang === 'en') {
    const sentences = cleaned
      .split(/(?<=[.!?])\s+|\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
    return sentences.map((s) => ({ text: s, lang: 'en-US' }));
  }

  // baseLang === 'vi': split into sentences first for natural pauses & progress
  const sentences = cleaned
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const segments = [];

  for (const sentence of sentences) {
    const tokens = sentence.split(/\s+/).filter(Boolean);
    let currentLang = null;
    let buffer = [];

    for (const token of tokens) {
      const bare = token.replace(/^[,;:"'()[\]{}]+|[,;:"'()[\]{}.!?]+$/g, '');
      let tokenLang = currentLang || 'vi-VN';

      if (bare) {
        if (VIETNAMESE_CHAR_REGEX.test(bare)) {
          tokenLang = 'vi-VN';
        } else if (ASCII_WORD_REGEX.test(bare)) {
          tokenLang = 'en-US';
        }
      }

      if (currentLang && tokenLang !== currentLang && buffer.length > 0) {
        segments.push({ text: buffer.join(' '), lang: currentLang });
        buffer = [token];
        currentLang = tokenLang;
      } else {
        currentLang = tokenLang;
        buffer.push(token);
      }
    }

    if (buffer.length > 0 && currentLang) {
      segments.push({ text: buffer.join(' '), lang: currentLang });
    }
  }

  return segments;
}

export default function AudioPlayer({ textContent, title }) {
  const { t, lang } = useApp();
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [speedIndex, setSpeedIndex] = useState(0);

  const isSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const playbackIdRef = useRef(0);
  const rateRef = useRef(SPEED_OPTIONS[0]);

  const playbackRate = SPEED_OPTIONS[speedIndex];
  rateRef.current = playbackRate;

  const segments = useMemo(() => {
    const plainTitle = stripHtmlAndMarkdown(title);
    const plainBody = stripHtmlAndMarkdown(textContent);
    const combined = [plainTitle, plainBody].filter(Boolean).join('. ');
    return segmentTextForTTS(combined, lang === 'en' ? 'en' : 'vi');
  }, [textContent, title, lang]);

  const stopSpeech = useCallback(() => {
    playbackIdRef.current += 1;
    if (isSupported) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
    setIsPaused(false);
  }, [isSupported]);

  // Cleanup on unmount, language change, or content change
  useEffect(() => {
    stopSpeech();
    setCurrentIndex(0);
    return () => {
      playbackIdRef.current += 1;
      if (isSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [segments, isSupported, stopSpeech]);

  const speakFrom = useCallback(
    (startIndex) => {
      if (!isSupported || segments.length === 0) return;

      const clamped = Math.max(0, Math.min(startIndex, segments.length - 1));
      playbackIdRef.current += 1;
      const runId = playbackIdRef.current;

      window.speechSynthesis.cancel();
      setIsPlaying(true);
      setIsPaused(false);

      const speakNext = (idx) => {
        if (playbackIdRef.current !== runId) return;
        if (idx >= segments.length) {
          setIsPlaying(false);
          setIsPaused(false);
          setCurrentIndex(0);
          return;
        }

        setCurrentIndex(idx);
        const seg = segments[idx];
        const utterance = new SpeechSynthesisUtterance(seg.text);
        utterance.lang = seg.lang;
        utterance.rate = rateRef.current;

        utterance.onend = () => {
          if (playbackIdRef.current !== runId) return;
          speakNext(idx + 1);
        };

        utterance.onerror = () => {
          if (playbackIdRef.current !== runId) return;
          setIsPlaying(false);
          setIsPaused(false);
        };

        window.speechSynthesis.speak(utterance);
      };

      speakNext(clamped);
    },
    [isSupported, segments]
  );

  if (!isSupported || segments.length === 0) return null;

  const togglePlay = () => {
    if (isPlaying) {
      window.speechSynthesis.pause();
      setIsPlaying(false);
      setIsPaused(true);
    } else if (isPaused && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setIsPlaying(true);
      setIsPaused(false);
    } else {
      speakFrom(currentIndex);
    }
  };

  const restartAudio = () => {
    setCurrentIndex(0);
    speakFrom(0);
  };

  const cycleSpeed = () => {
    const nextIdx = (speedIndex + 1) % SPEED_OPTIONS.length;
    setSpeedIndex(nextIdx);
    rateRef.current = SPEED_OPTIONS[nextIdx];
    if (isPlaying) {
      speakFrom(currentIndex);
    }
  };

  const handleSeek = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetIndex = Math.min(segments.length - 1, Math.floor(ratio * segments.length));
    setCurrentIndex(targetIndex);
    if (isPlaying || isPaused) {
      speakFrom(targetIndex);
    }
  };

  const progressPercent =
    segments.length > 0
      ? Math.round(((currentIndex + (isPlaying || isPaused ? 1 : 0)) / segments.length) * 100)
      : 0;

  return (
    <div className="flex flex-col gap-2 px-3.5 py-2.5 rounded bg-zinc-50 dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] text-zinc-900 dark:text-[#c0caf5] text-xs font-mono my-4">
      <div className="flex items-center justify-between gap-3">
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
            type="button"
            onClick={cycleSpeed}
            className="px-2 py-1 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-700 dark:text-[#c0caf5] hover:border-blue-600 dark:hover:border-[#7aa2f7] hover:text-blue-600 dark:hover:text-[#7aa2f7] transition-colors text-xs font-bold"
            title="Playback speed"
          >
            {playbackRate}x
          </button>

          <button
            type="button"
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

          {(isPlaying || isPaused) && (
            <button
              type="button"
              onClick={restartAudio}
              className="p-1.5 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-700 dark:text-[#c0caf5] hover:border-blue-600 dark:hover:border-[#7aa2f7] hover:text-blue-600 dark:hover:text-[#7aa2f7] transition-colors"
              title={t('audio.restart')}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Progress bar with click-to-seek */}
      <div className="flex items-center gap-2.5">
        <div
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          onClick={handleSeek}
          className="flex-1 h-2 rounded-full bg-zinc-200 dark:bg-[#1a1b26] overflow-hidden cursor-pointer border border-zinc-300/70 dark:border-[#292e42]"
          title="Click to seek"
        >
          <div
            className="h-full bg-blue-600 dark:bg-[#7aa2f7] transition-all duration-200"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <span className="text-[11px] text-zinc-600 dark:text-[#828bb8] tabular-nums shrink-0">
          {progressPercent}% ({currentIndex + 1}/{segments.length})
        </span>
      </div>
    </div>
  );
}
