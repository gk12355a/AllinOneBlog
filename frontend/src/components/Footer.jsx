import React from 'react';
import { useLocation } from 'react-router-dom';
import { Rss } from 'lucide-react';
import { GithubIcon, LinkedinIcon, YoutubeIcon } from './SocialIcons';
import { useApp } from '../contexts/AppContext';

export default function Footer({ onOpenShortcuts }) {
  const { t } = useApp();
  const location = useLocation();

  return (
    <footer className="border-t border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#24283b] transition-colors font-mono mt-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="text-center md:text-left">
            <span className="text-sm font-bold text-emerald-700 dark:text-[#9ece6a]">
              kien@allin-one-blog.vercel.app
            </span>
            <span className="text-xs text-zinc-500 dark:text-[#828bb8] ml-2">
              — {t('footer.subtitle')}
            </span>
          </div>

          {/* Social Links */}
          <div className="flex items-center gap-3 text-xs text-zinc-700 dark:text-[#c0caf5] flex-wrap justify-center">
            <a
              href="https://github.com/gk12355a"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] hover:border-blue-600 dark:hover:border-[#7aa2f7] hover:text-blue-600 dark:hover:text-[#7aa2f7] transition-colors"
              title="GitHub"
            >
              <GithubIcon className="w-3.5 h-3.5" />
              <span>GitHub</span>
            </a>
            <a
              href="https://www.linkedin.com/in/ki%C3%AAn-%C4%91%E1%BB%97-tr%C3%AD-05471a2b8/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] hover:border-blue-600 dark:hover:border-[#7aa2f7] hover:text-blue-600 dark:hover:text-[#7aa2f7] transition-colors"
              title="LinkedIn"
            >
              <LinkedinIcon className="w-3.5 h-3.5" />
              <span>LinkedIn</span>
            </a>
            <a
              href="https://www.youtube.com/@kienotri36"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] hover:border-rose-600 dark:hover:border-[#f7768e] hover:text-rose-600 dark:hover:text-[#f7768e] transition-colors"
              title="YouTube"
            >
              <YoutubeIcon className="w-3.5 h-3.5" />
              <span>YouTube</span>
            </a>
            <a
              href="/rss.xml"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] hover:border-amber-600 dark:hover:border-[#e0af68] hover:text-amber-600 dark:hover:text-[#e0af68] transition-colors"
              title="RSS Feed"
            >
              <Rss className="w-3.5 h-3.5" />
              <span>RSS</span>
            </a>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-dashed border-zinc-300 dark:border-[#292e42] flex flex-col sm:flex-row items-center justify-between text-[11px] text-zinc-600 dark:text-[#828bb8] gap-2">
          <p>© {new Date().getFullYear()} AllinOneBlog. {t('footer.built_with')}</p>
          <p>{t('footer.engineered_with')}</p>
        </div>
      </div>

      {/* tmux-style bottom status bar */}
      <div className="border-t border-zinc-300 dark:border-[#292e42] bg-zinc-200/80 dark:bg-[#16161e] text-[11px]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-1.5 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="px-1.5 py-0.2 rounded-sm bg-blue-600 dark:bg-[#7aa2f7] text-white dark:text-[#1a1b26] font-bold">
              NORMAL
            </span>
            <span className="text-emerald-700 dark:text-[#9ece6a] font-semibold">
              ~{location.pathname === '/' ? '/' : location.pathname}
            </span>
            <span className="hidden sm:inline text-zinc-500 dark:text-[#828bb8]">
              git:(feat/terminal-ui)
            </span>
          </div>
          <div className="flex items-center gap-3 text-zinc-600 dark:text-[#828bb8]">
            <span className="hidden sm:inline">/: search</span>
            <span className="hidden sm:inline">g h: home</span>
            {onOpenShortcuts && (
              <button
                type="button"
                onClick={onOpenShortcuts}
                className="text-amber-700 dark:text-[#e0af68] hover:underline font-semibold"
              >
                ?: shortcuts
              </button>
            )}
            <span>utf-8</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
