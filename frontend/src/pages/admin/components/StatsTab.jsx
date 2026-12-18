import React from 'react';
import { useApp } from '../../../contexts/AppContext';

export default function StatsTab({ stats }) {
  const { t } = useApp();

  if (!stats) return null;

  return (
    <div className="space-y-6 font-mono animate-fade-in">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 sm:gap-4">
        <div className="p-4 rounded bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42]">
          <span className="text-[11px] font-bold text-zinc-500 dark:text-[#828bb8] uppercase tracking-wider block">
            {t('admin.total_views')}
          </span>
          <p className="text-2xl sm:text-3xl font-extrabold mt-2 text-blue-600 dark:text-[#7aa2f7]">
            {stats.total_views}
          </p>
        </div>
        <div className="p-4 rounded bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42]">
          <span className="text-[11px] font-bold text-zinc-500 dark:text-[#828bb8] uppercase tracking-wider block">
            {t('admin.published_posts')}
          </span>
          <p className="text-2xl sm:text-3xl font-extrabold mt-2 text-zinc-900 dark:text-[#c0caf5]">
            {stats.total_posts}
          </p>
        </div>
        <div className="p-4 rounded bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42]">
          <span className="text-[11px] font-bold text-zinc-500 dark:text-[#828bb8] uppercase tracking-wider block">
            {t('admin.projects_count') || 'Dự án nổi bật'}
          </span>
          <p className="text-2xl sm:text-3xl font-extrabold mt-2 text-emerald-700 dark:text-[#9ece6a]">
            {stats.total_projects ?? 0}
          </p>
        </div>
        <div className="p-4 rounded bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42]">
          <span className="text-[11px] font-bold text-zinc-500 dark:text-[#828bb8] uppercase tracking-wider block">
            {t('admin.videos_count') || 'Video Showcase'}
          </span>
          <p className="text-2xl sm:text-3xl font-extrabold mt-2 text-purple-700 dark:text-[#bb9af7]">
            {stats.total_videos ?? 0}
          </p>
        </div>
        <div className="p-4 rounded bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42]">
          <span className="text-[11px] font-bold text-zinc-500 dark:text-[#828bb8] uppercase tracking-wider block">
            {t('admin.unread_messages')}
          </span>
          <p className="text-2xl sm:text-3xl font-extrabold mt-2 text-amber-700 dark:text-[#e0af68]">
            {stats.unread_messages}
          </p>
        </div>
      </div>

      <div className="bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] rounded overflow-hidden">
        <div className="px-4 py-3 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42] flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-900 dark:text-[#c0caf5] flex items-center gap-2">
            <span className="text-emerald-700 dark:text-[#9ece6a]">$</span>
            <span>{t('admin.top_posts')}</span>
          </h3>
          <span className="text-[11px] text-zinc-500 dark:text-[#828bb8]">
            --sort=views
          </span>
        </div>
        <div className="divide-y divide-zinc-200 dark:divide-[#292e42]">
          {stats.top_posts?.map((p) => (
            <div key={p.id} className="px-4 py-3 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-[#1e202f]/60 transition-colors">
              <span className="text-xs sm:text-sm font-medium text-zinc-900 dark:text-[#c0caf5] truncate pr-4">
                {p.title}
              </span>
              <span className="text-xs font-bold px-2 py-0.5 bg-zinc-50 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] rounded-sm text-blue-600 dark:text-[#7aa2f7] shrink-0">
                {p.views} views
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
