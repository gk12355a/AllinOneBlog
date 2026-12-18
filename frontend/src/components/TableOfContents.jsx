import React, { useState, useEffect } from 'react';
import { AlignLeft } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

export default function TableOfContents({ content }) {
  const { t } = useApp();
  const [headings, setHeadings] = useState([]);
  const [activeId, setActiveId] = useState('');

  useEffect(() => {
    // Trích xuất các tiêu đề H2 và H3 từ Markdown content
    if (!content) return;

    const regex = /^(#{2,3})\s+(.+)$/gm;
    const extracted = [];
    let match;

    while ((match = regex.exec(content)) !== null) {
      const level = match[1].length;
      const title = match[2].trim();
      const id = title.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-');
      extracted.push({ level, title, id });
    }

    setHeadings(extracted);
  }, [content]);

  useEffect(() => {
    const handleScroll = () => {
      const headingElements = headings.map(h => document.getElementById(h.id)).filter(Boolean);
      const scrollPosition = window.scrollY + 100;

      for (let i = headingElements.length - 1; i >= 0; i--) {
        const el = headingElements[i];
        if (el.offsetTop <= scrollPosition) {
          setActiveId(el.id);
          break;
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [headings]);

  if (headings.length === 0) return null;

  return (
    <div className="rounded bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] overflow-hidden text-xs font-mono">
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42] font-bold text-zinc-900 dark:text-[#c0caf5] uppercase tracking-wider">
        <span className="flex items-center gap-2">
          <AlignLeft className="w-3.5 h-3.5 text-blue-600 dark:text-[#7aa2f7] shrink-0" />
          <span>{t('blog.table_of_contents')}</span>
        </span>
        <span className="text-[10px] font-normal text-zinc-500 dark:text-[#828bb8] normal-case">
          [toc]
        </span>
      </div>
      <nav className="p-2 space-y-0.5 max-h-[70vh] overflow-y-auto bg-white dark:bg-[#24283b]">
        {headings.map((h, idx) => {
          const isActive = activeId === h.id;
          return (
            <a
              key={idx}
              href={`#${h.id}`}
              onClick={(e) => {
                e.preventDefault();
                document.getElementById(h.id)?.scrollIntoView({ behavior: 'smooth' });
                setActiveId(h.id);
              }}
              className={`flex items-center gap-1.5 py-1.5 pr-2 border-l-2 transition-colors ${
                h.level === 3 ? 'pl-5 text-[11px]' : 'pl-2 text-xs font-medium'
              } ${
                isActive
                  ? 'border-blue-600 dark:border-[#7aa2f7] bg-blue-50 dark:bg-[#1a1b26] text-blue-700 dark:text-[#7aa2f7] font-bold'
                  : 'border-transparent text-zinc-600 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5] hover:bg-zinc-50 dark:hover:bg-[#1e202f]'
              }`}
            >
              <span className={`shrink-0 select-none ${isActive ? 'text-blue-600 dark:text-[#7aa2f7]' : 'text-zinc-400 dark:text-[#828bb8]/70'}`}>
                {isActive ? '>' : h.level === 3 ? '├─' : '#'}
              </span>
              <span className="truncate">{h.title}</span>
            </a>
          );
        })}
      </nav>
    </div>
  );
}
