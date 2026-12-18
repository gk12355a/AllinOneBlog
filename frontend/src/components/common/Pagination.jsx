import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  className = ''
}) {
  if (totalPages <= 1) return null;

  const getPages = () => {
    const pages = [];
    const delta = 2;
    const left = currentPage - delta;
    const right = currentPage + delta + 1;
    let l;

    for (let i = 1; i <= totalPages; i++) {
      if (i === 1 || i === totalPages || (i >= left && i < right)) {
        pages.push(i);
      }
    }

    const rangeWithDots = [];
    for (const i of pages) {
      if (l) {
        if (i - l === 2) {
          rangeWithDots.push(l + 1);
        } else if (i - l !== 1) {
          rangeWithDots.push('...');
        }
      }
      rangeWithDots.push(i);
      l = i;
    }
    return rangeWithDots;
  };

  return (
    <nav className={`flex items-center justify-center gap-1.5 font-mono ${className}`} aria-label="Pagination">
      <button
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
        className="p-2 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#24283b] text-zinc-700 dark:text-[#c0caf5] hover:border-blue-600 dark:hover:border-[#7aa2f7] hover:text-blue-600 dark:hover:text-[#7aa2f7] disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
        aria-label="Previous Page"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      {getPages().map((page, index) => {
        if (page === '...') {
          return (
            <span key={`dots-${index}`} className="px-2.5 py-1.5 text-xs text-zinc-500 dark:text-[#828bb8] select-none">
              ...
            </span>
          );
        }

        const isCurrent = page === currentPage;
        return (
          <button
            key={page}
            onClick={() => onPageChange(page)}
            className={`min-w-9 h-9 px-3 rounded border text-xs transition-colors ${
              isCurrent
                ? 'bg-blue-600 border-blue-600 text-white dark:bg-[#7aa2f7] dark:border-[#7aa2f7] dark:text-[#1a1b26] font-bold'
                : 'bg-white dark:bg-[#1a1b26] border-zinc-300 dark:border-[#292e42] text-zinc-700 dark:text-[#c0caf5] hover:border-blue-600 dark:hover:border-[#7aa2f7] hover:text-blue-600 dark:hover:text-[#7aa2f7] font-semibold'
            }`}
          >
            {page}
          </button>
        );
      })}

      <button
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages}
        className="p-2 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#24283b] text-zinc-700 dark:text-[#c0caf5] hover:border-blue-600 dark:hover:border-[#7aa2f7] hover:text-blue-600 dark:hover:text-[#7aa2f7] disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
        aria-label="Next Page"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </nav>
  );
}
