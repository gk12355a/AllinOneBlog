import React from 'react';
import { Outlet, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, LogOut, ShieldCheck, Globe, Sun, Moon, Terminal } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

export default function AdminLayout() {
  const { user, logoutUser, lang, changeLanguage, theme, toggleTheme, t } = useApp();
  const navigate = useNavigate();

  const handleLogout = () => {
    logoutUser();
    navigate('/');
  };

  return (
    <div className="terminal-root min-h-screen flex flex-col bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] font-mono">
      {/* Admin Top Header */}
      <header className="sticky top-0 z-40 border-b border-zinc-300 dark:border-[#292e42] bg-zinc-100/95 dark:bg-[#24283b]/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 sm:gap-4">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-xs font-semibold text-zinc-700 dark:text-[#7aa2f7] hover:bg-zinc-200 dark:hover:bg-[#7aa2f7] dark:hover:text-[#1a1b26] transition-colors"
              title={t('admin.back_to_blog')}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>cd ~/</span>
              <span className="hidden md:inline text-zinc-500 dark:text-current/80">({t('admin.back_to_blog')})</span>
            </Link>
            <div className="h-4 w-px bg-zinc-300 dark:bg-[#292e42] hidden sm:block"></div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-[#9ece6a]"></span>
              <Terminal className="w-3.5 h-3.5 text-emerald-700 dark:text-[#9ece6a]" />
              <span className="text-xs font-bold tracking-wider text-emerald-700 dark:text-[#9ece6a] uppercase">
                {t('admin.admin_workspace')} [tty0]
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Language Switcher (VI / EN) */}
            <button
              onClick={() => changeLanguage(lang === 'vi' ? 'en' : 'vi')}
              className="px-2.5 py-1 text-zinc-700 dark:text-[#c0caf5] hover:text-zinc-900 dark:hover:text-white rounded bg-white dark:bg-[#1a1b26] hover:bg-zinc-200 dark:hover:bg-[#292e42] border border-zinc-300 dark:border-[#292e42] transition-colors flex items-center gap-1.5 text-xs font-semibold"
              title={lang === 'vi' ? 'Chuyển sang Tiếng Anh' : 'Switch to Vietnamese'}
            >
              <Globe className="w-3.5 h-3.5 text-blue-600 dark:text-[#7aa2f7]" />
              <span>[{lang.toUpperCase()}]</span>
            </button>

            {/* Theme Toggle (Dark / Light) */}
            <button
              onClick={toggleTheme}
              className="px-2 py-1 text-zinc-700 dark:text-[#e0af68] hover:text-zinc-900 dark:hover:text-white rounded bg-white dark:bg-[#1a1b26] hover:bg-zinc-200 dark:hover:bg-[#292e42] border border-zinc-300 dark:border-[#292e42] transition-colors flex items-center gap-1 text-xs"
              title={theme === 'dark' ? 'Chuyển sang giao diện Sáng (Paper)' : 'Chuyển sang giao diện Tối (Tokyo Night)'}
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>

            {/* Admin User Info Badge */}
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded bg-white dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-xs font-semibold text-indigo-700 dark:text-[#bb9af7]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{user?.username}</span>
              <span className="text-[10px] uppercase font-bold text-emerald-700 dark:text-[#9ece6a]">
                [{user?.role}]
              </span>
            </div>

            {/* Logout Button */}
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-red-300 dark:border-[#f7768e]/40 bg-red-50 dark:bg-[#f7768e]/10 hover:bg-red-100 dark:hover:bg-[#f7768e]/20 text-red-700 dark:text-[#f7768e] text-xs font-semibold transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('nav.logout')}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Admin Main Body */}
      <main className="flex-1 w-full">
        <Outlet />
      </main>
    </div>
  );
}
