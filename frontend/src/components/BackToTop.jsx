import React, { useState, useEffect } from 'react';
import { ArrowUp } from 'lucide-react';

export default function BackToTop() {
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const totalHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      if (totalHeight > 0) {
        const progress = (window.scrollY / totalHeight) * 100;
        setScrollProgress(Math.min(100, Math.max(0, progress)));
        setIsVisible(window.scrollY > 300);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!isVisible) return null;

  const radius = 18;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (scrollProgress / 100) * circumference;

  return (
    <button
      onClick={scrollToTop}
      className="fixed bottom-6 right-6 z-40 px-2.5 py-1.5 rounded bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#7aa2f7]/60 text-zinc-800 dark:text-[#c0caf5] hover:border-blue-600 dark:hover:border-[#7aa2f7] hover:text-blue-600 dark:hover:text-[#7aa2f7] transition-colors flex items-center gap-1.5 font-mono text-xs group"
      title="Cuộn lên đầu trang"
    >
      {/* Vòng tròn phần trăm cuộn */}
      <span className="relative flex items-center justify-center w-7 h-7">
        <svg className="w-7 h-7 -rotate-90 pointer-events-none" viewBox="0 0 44 44">
          <circle
            cx="22"
            cy="22"
            r={radius}
            className="text-zinc-200 dark:text-[#292e42]"
            strokeWidth="3.5"
            stroke="currentColor"
            fill="transparent"
          />
          <circle
            cx="22"
            cy="22"
            r={radius}
            className="text-blue-600 dark:text-[#7aa2f7] transition-all duration-150"
            strokeWidth="3.5"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="butt"
            stroke="currentColor"
            fill="transparent"
          />
        </svg>
        <ArrowUp className="w-3.5 h-3.5 absolute group-hover:-translate-y-0.5 transition-transform" />
      </span>
      <span className="font-bold text-[11px] tabular-nums text-blue-600 dark:text-[#7aa2f7]">
        {Math.round(scrollProgress)}%
      </span>
    </button>
  );
}
