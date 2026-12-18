import React, { useEffect } from 'react';

export default function Modal({
  isOpen,
  onClose,
  title,
  children,
  maxWidth = 'max-w-lg',
  showClose = true
}) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 font-mono animate-fade-in">
      <div
        className={`w-full ${maxWidth} bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#7aa2f7]/60 rounded overflow-hidden flex flex-col`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42]">
          <h3 className="text-sm font-bold text-zinc-900 dark:text-[#c0caf5] flex items-center gap-1.5 min-w-0">
            <span className="text-blue-600 dark:text-[#7aa2f7] shrink-0 select-none">┌─[</span>
            <span className="truncate">{title}</span>
            <span className="text-blue-600 dark:text-[#7aa2f7] shrink-0 select-none">]</span>
          </h3>
          {showClose && (
            <button
              onClick={onClose}
              className="px-2 py-0.5 rounded-sm border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-xs font-bold text-zinc-600 dark:text-[#828bb8] hover:text-rose-600 dark:hover:text-[#f7768e] hover:border-rose-500 dark:hover:border-[#f7768e] transition-colors shrink-0"
              aria-label="Close"
            >
              [x]
            </button>
          )}
        </div>

        {/* Content */}
        <div className="px-5 py-4 overflow-y-auto max-h-[80vh] text-zinc-800 dark:text-[#c0caf5] bg-white dark:bg-[#24283b]">
          {children}
        </div>
      </div>
    </div>
  );
}
