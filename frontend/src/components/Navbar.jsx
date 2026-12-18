import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Sun, Moon, Search, Globe, User, LogOut, Bookmark,
  ShieldCheck, Menu, X, Settings, Bell, Check, Trash2,
  ExternalLink, Mail, AlertTriangle, Info, Sparkles, Inbox
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { notificationService } from '../services/notificationService';

export default function Navbar() {
  const { theme, toggleTheme, lang, changeLanguage, t, user, logoutUser, setIsSpotlightOpen } = useApp();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const userMenuRef = useRef(null);
  const notifMenuRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  const navLinks = [
    { name: t('nav.home'), cmd: '~/', path: '/' },
    { name: t('nav.blog'), cmd: 'posts/', path: '/blog' },
    { name: t('nav.series'), cmd: 'series/', path: '/series' },
    { name: t('nav.certificates'), cmd: 'certs/', path: '/certificates' },
    { name: t('nav.videos'), cmd: 'videos/', path: '/videos' },
    { name: t('nav.albums'), cmd: 'albums/', path: '/album' },
  ];

  // Tải danh sách thông báo khi người dùng đã đăng nhập
  const fetchNotifications = async () => {
    if (!user) return;
    try {
      const res = await notificationService.getNotifications();
      const data = res?.data || res;
      if (data) {
        setNotifications(Array.isArray(data.items) ? data.items : []);
        setUnreadCount(typeof data.unread_count === 'number' ? data.unread_count : 0);
      }
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
    }
  };

  useEffect(() => {
    if (user) {
      fetchNotifications();
      const interval = setInterval(fetchNotifications, 45000);
      return () => clearInterval(interval);
    } else {
      setNotifications([]);
      setUnreadCount(0);
    }
  }, [user]);

  const handleMarkNotifRead = async (id, link, e) => {
    if (e) e.stopPropagation();
    try {
      await notificationService.markRead(id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
      if (link) {
        setIsNotifOpen(false);
        navigate(link);
      }
    } catch (err) {
      console.error('Failed to mark notification read:', err);
    }
  };

  const handleMarkAllNotifsRead = async () => {
    try {
      await notificationService.markAllRead();
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error('Failed to mark all notifications read:', err);
    }
  };

  const handleDeleteNotif = async (id, e) => {
    if (e) e.stopPropagation();
    try {
      await notificationService.deleteNotification(id);
      const target = notifications.find(n => n.id === id);
      if (target && !target.is_read) {
        setUnreadCount(prev => Math.max(0, prev - 1));
      }
      setNotifications(prev => prev.filter(n => n.id !== id));
    } catch (err) {
      console.error('Failed to delete notification:', err);
    }
  };

  // Close dropdowns on outside click or Escape key
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setIsUserMenuOpen(false);
      }
      if (notifMenuRef.current && !notifMenuRef.current.contains(e.target)) {
        setIsNotifOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsUserMenuOpen(false);
        setIsNotifOpen(false);
      }
    };
    if (isUserMenuOpen || isNotifOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isUserMenuOpen, isNotifOpen]);

  // Close menu on route navigation
  useEffect(() => {
    setIsUserMenuOpen(false);
    setIsMobileMenuOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    logoutUser();
    setIsUserMenuOpen(false);
    navigate('/');
  };

  return (
    <nav className="sticky top-0 z-40 w-full border-b border-zinc-300 dark:border-[#292e42] bg-zinc-100/95 dark:bg-[#24283b]/95 backdrop-blur-sm transition-colors font-mono">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-2">
        {/* Brand Logo & Terminal Prompt */}
        <Link to="/" className="flex items-center gap-2 font-bold text-sm sm:text-base tracking-tight text-zinc-900 dark:text-[#c0caf5] group shrink-0">
          <img
            src="/Logo_AllinOneBlog.png"
            alt="AllInOneBlog Logo"
            className="h-7 w-7 object-contain rounded border border-zinc-300 dark:border-[#292e42]"
          />
          <span className="hidden sm:inline text-emerald-700 dark:text-[#9ece6a]">dtkien5@arch</span>
          <span className="hidden sm:inline text-zinc-400 dark:text-[#828bb8]">:</span>
          <span className="hidden lg:inline text-blue-700 dark:text-[#7aa2f7]">~$</span>
        </Link>

        {/* Desktop Nav Links (File-system path style) */}
        <div className="hidden md:flex items-center gap-1">
          {navLinks.map((link) => {
            const isActive = location.pathname === link.path || (link.path !== '/' && location.pathname.startsWith(link.path));
            return (
              <Link
                key={link.path}
                to={link.path}
                title={link.name}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors border ${
                  isActive
                    ? 'border-blue-600 dark:border-[#7aa2f7] bg-blue-600 text-white dark:bg-[#7aa2f7] dark:text-[#1a1b26] font-bold'
                    : 'border-transparent text-zinc-700 dark:text-[#c0caf5] hover:border-zinc-300 dark:hover:border-[#292e42] hover:bg-white dark:hover:bg-[#1a1b26]'
                }`}
              >
                {link.cmd}
              </Link>
            );
          })}
        </div>

        {/* Right Tools: Spotlight, Language, Theme, User Auth */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Spotlight Search Button */}
          <button
            onClick={() => setIsSpotlightOpen(true)}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs text-zinc-600 dark:text-[#828bb8] bg-white dark:bg-[#1a1b26] hover:border-blue-500 dark:hover:border-[#7aa2f7] border border-zinc-300 dark:border-[#292e42] rounded transition-colors cursor-pointer"
            title={t('nav.search')}
          >
            <Search className="w-3.5 h-3.5 text-blue-600 dark:text-[#7aa2f7]" />
            <span className="hidden sm:inline">/ {lang === 'en' ? 'search' : 'tìm'}</span>
            <kbd className="hidden sm:inline px-1 py-0.2 text-[10px] bg-zinc-100 dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] rounded font-mono text-amber-700 dark:text-[#e0af68]">
              ⌘K
            </kbd>
          </button>

          {/* Language Switcher (VI / EN) */}
          <button
            onClick={() => changeLanguage(lang === 'vi' ? 'en' : 'vi')}
            className="px-2 py-1 text-zinc-700 dark:text-[#c0caf5] hover:border-blue-500 dark:hover:border-[#7aa2f7] bg-white dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] rounded transition-colors flex items-center gap-1 text-xs font-semibold"
            title="Đổi ngôn ngữ"
          >
            <Globe className="w-3.5 h-3.5 text-blue-600 dark:text-[#7aa2f7]" />
            <span>{lang.toUpperCase()}</span>
          </button>

          {/* Theme Toggle (Dark / Light) */}
          <button
            onClick={toggleTheme}
            className="p-1.5 text-amber-700 dark:text-[#e0af68] hover:border-amber-500 dark:hover:border-[#e0af68] bg-white dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] rounded transition-colors"
            title={theme === 'dark' ? 'Paper Terminal (Light)' : 'Tokyo Night (Dark)'}
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>

          {/* Notification Bell Dropdown (Chỉ hiện khi đã đăng nhập) */}
          {user && (
            <div className="relative" ref={notifMenuRef}>
              <button
                type="button"
                onClick={() => setIsNotifOpen(!isNotifOpen)}
                className="relative p-1.5 text-zinc-700 dark:text-[#c0caf5] bg-white dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] hover:border-blue-500 dark:hover:border-[#7aa2f7] rounded transition-colors focus:outline-none"
                title="Thông báo"
              >
                <Bell className="w-3.5 h-3.5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 dark:bg-[#f7768e] text-white dark:text-[#1a1b26] text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {/* Notification Dropdown Panel */}
              {isNotifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#7aa2f7]/60 rounded shadow-2xl overflow-hidden z-50 text-xs">
                  {/* Panel Header */}
                  <div className="p-3 px-4 border-b border-zinc-200 dark:border-[#292e42] flex items-center justify-between bg-zinc-100 dark:bg-[#1e202f]">
                    <div className="flex items-center gap-2">
                      <Bell className="w-3.5 h-3.5 text-blue-600 dark:text-[#7aa2f7]" />
                      <span className="font-bold text-zinc-900 dark:text-[#c0caf5]">$ tail -f notifications</span>
                      {unreadCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700 dark:bg-[#f7768e]/20 dark:text-[#f7768e]">
                          [{unreadCount} mới]
                        </span>
                      )}
                    </div>

                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllNotifsRead}
                        className="text-[11px] font-semibold text-blue-600 dark:text-[#7aa2f7] hover:underline flex items-center gap-1"
                      >
                        <Check className="w-3 h-3" />
                        <span>Đọc tất cả</span>
                      </button>
                    )}
                  </div>

                  {/* Notification List */}
                  <div className="max-h-80 overflow-y-auto divide-y divide-zinc-200 dark:divide-[#292e42]">
                    {notifications.length === 0 ? (
                      <div className="p-8 text-center text-zinc-400 dark:text-[#828bb8] space-y-1">
                        <Bell className="w-7 h-7 mx-auto stroke-1 opacity-60 mb-1" />
                        <p className="font-medium">[empty] Chưa có thông báo nào.</p>
                        <p className="text-[11px]">Các hoạt động và tin nhắn mới sẽ hiển thị tại đây.</p>
                      </div>
                    ) : (
                      notifications.map((n) => {
                        const isContact = n.type === 'contact';
                        const isSecurity = n.type === 'security';
                        const isSystem = n.type === 'system';

                        return (
                          <div
                            key={n.id}
                            onClick={(e) => handleMarkNotifRead(n.id, n.link, e)}
                            className={`p-3 px-4 flex items-start justify-between gap-3 cursor-pointer transition group hover:bg-zinc-50 dark:hover:bg-[#1a1b26] ${
                              !n.is_read ? 'bg-blue-50/40 dark:bg-[#7aa2f7]/10' : ''
                            }`}
                          >
                            <div className="flex items-start gap-2.5 min-w-0 flex-1">
                              <div
                                className={`w-6 h-6 rounded border flex items-center justify-center shrink-0 mt-0.5 ${
                                  isContact
                                    ? 'border-blue-500/40 text-blue-600 dark:text-[#7aa2f7]'
                                    : isSecurity
                                    ? 'border-rose-500/40 text-rose-600 dark:text-[#f7768e]'
                                    : isSystem
                                    ? 'border-purple-500/40 text-purple-600 dark:text-[#bb9af7]'
                                    : 'border-emerald-500/40 text-emerald-600 dark:text-[#9ece6a]'
                                }`}
                              >
                                {isContact && <Mail className="w-3.5 h-3.5" />}
                                {isSecurity && <AlertTriangle className="w-3.5 h-3.5" />}
                                {isSystem && <Sparkles className="w-3.5 h-3.5" />}
                                {!isContact && !isSecurity && !isSystem && <Info className="w-3.5 h-3.5" />}
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 mb-0.5">
                                  {!n.is_read && (
                                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 dark:bg-[#f7768e] shrink-0" />
                                  )}
                                  <h4 className="font-bold text-zinc-900 dark:text-[#c0caf5] truncate">
                                    {n.title}
                                  </h4>
                                </div>
                                <p className="text-zinc-600 dark:text-[#828bb8] text-[11px] line-clamp-2 leading-relaxed">
                                  {n.message}
                                </p>
                                <span className="text-[10px] text-zinc-400 dark:text-[#828bb8] mt-1 block font-mono">
                                  {n.created_at
                                    ? new Date(n.created_at).toLocaleString('vi-VN', {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                        day: '2-digit',
                                        month: '2-digit'
                                      })
                                    : ''}
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => handleDeleteNotif(n.id, e)}
                              className="opacity-0 group-hover:opacity-100 p-1 text-zinc-400 hover:text-rose-500 dark:hover:text-[#f7768e] transition rounded"
                              title="Xóa thông báo"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {user.role === 'admin' && (
                    <div className="p-2.5 border-t border-zinc-200 dark:border-[#292e42] text-center bg-zinc-50 dark:bg-[#1e202f]">
                      <Link
                        to="/admin?tab=messages"
                        onClick={() => setIsNotifOpen(false)}
                        className="text-[11px] font-semibold text-blue-600 dark:text-[#7aa2f7] hover:underline inline-flex items-center gap-1"
                      >
                        <span>cd /admin?tab=messages (Quản lý tin nhắn)</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* User Account Menu / Login */}
          {user ? (
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                className="flex items-center gap-1.5 px-2 py-1 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] hover:border-blue-500 dark:hover:border-[#7aa2f7] transition-all focus:outline-none text-xs"
                title={user.username}
              >
                {user.avatar_url ? (
                  <img
                    src={user.avatar_url}
                    alt={user.username}
                    className="w-5 h-5 rounded-full object-cover border border-zinc-300 dark:border-[#292e42]"
                  />
                ) : (
                  <div className="w-5 h-5 rounded bg-blue-600 dark:bg-[#7aa2f7] text-white dark:text-[#1a1b26] flex items-center justify-center font-bold text-[10px] uppercase">
                    {user.username.charAt(0)}
                  </div>
                )}
                <span className="hidden lg:inline font-semibold text-zinc-800 dark:text-[#c0caf5]">@{user.username}</span>
              </button>

              {/* User Dropdown */}
              {isUserMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#7aa2f7]/60 rounded shadow-2xl py-1.5 z-50 text-xs">
                  <div className="px-3.5 py-2.5 border-b border-zinc-200 dark:border-[#292e42] flex items-center gap-2.5 bg-zinc-50 dark:bg-[#1e202f]">
                    {user.avatar_url ? (
                      <img
                        src={user.avatar_url}
                        alt={user.username}
                        className="w-8 h-8 rounded object-cover border border-zinc-300 dark:border-[#292e42] shrink-0"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded bg-blue-600 dark:bg-[#7aa2f7] text-white dark:text-[#1a1b26] flex items-center justify-center font-bold text-xs uppercase shrink-0">
                        {user.username.charAt(0)}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <p className="font-bold text-zinc-900 dark:text-[#c0caf5] truncate">@{user.username}</p>
                        <span className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded font-bold shrink-0 ${
                          user.role === 'admin'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-[#9ece6a]/20 dark:text-[#9ece6a]'
                            : 'bg-zinc-200 text-zinc-700 dark:bg-[#292e42] dark:text-[#828bb8]'
                        }`}>
                          [{user.role}]
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-500 dark:text-[#828bb8] truncate mt-0.5">{user.email}</p>
                    </div>
                  </div>

                  <div className="p-1.5 space-y-0.5">
                    <Link
                      to="/inbox"
                      onClick={() => setIsUserMenuOpen(false)}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded transition ${
                        location.pathname === '/inbox' || location.pathname === '/messages'
                          ? 'bg-blue-600 text-white dark:bg-[#7aa2f7] dark:text-[#1a1b26] font-bold'
                          : 'text-zinc-700 dark:text-[#c0caf5] hover:bg-zinc-100 dark:hover:bg-[#1a1b26]'
                      }`}
                    >
                      <Inbox className="w-3.5 h-3.5" />
                      <span>~/inbox/ (Hộp thư)</span>
                    </Link>

                    <Link
                      to="/my-library"
                      onClick={() => setIsUserMenuOpen(false)}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded transition ${
                        location.pathname === '/library' || location.pathname === '/my-library'
                          ? 'bg-blue-600 text-white dark:bg-[#7aa2f7] dark:text-[#1a1b26] font-bold'
                          : 'text-zinc-700 dark:text-[#c0caf5] hover:bg-zinc-100 dark:hover:bg-[#1a1b26]'
                      }`}
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>~/library/ ({t('nav.library')})</span>
                    </Link>

                    <Link
                      to="/settings"
                      onClick={() => setIsUserMenuOpen(false)}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded transition ${
                        location.pathname.startsWith('/settings')
                          ? 'bg-blue-600 text-white dark:bg-[#7aa2f7] dark:text-[#1a1b26] font-bold'
                          : 'text-zinc-700 dark:text-[#c0caf5] hover:bg-zinc-100 dark:hover:bg-[#1a1b26]'
                      }`}
                    >
                      <Settings className="w-3.5 h-3.5" />
                      <span>~/.config ({t('nav.settings') || 'Cài đặt'})</span>
                    </Link>

                    {user.role === 'admin' && (
                      <Link
                        to="/admin"
                        onClick={() => setIsUserMenuOpen(false)}
                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded transition ${
                          location.pathname.startsWith('/admin')
                            ? 'bg-emerald-600 text-white dark:bg-[#9ece6a] dark:text-[#1a1b26] font-bold'
                            : 'text-emerald-700 dark:text-[#9ece6a] hover:bg-zinc-100 dark:hover:bg-[#1a1b26]'
                        }`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>/admin ({t('nav.admin')})</span>
                      </Link>
                    )}
                  </div>

                  <div className="pt-1 border-t border-zinc-200 dark:border-[#292e42] p-1.5">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-rose-600 dark:text-[#f7768e] hover:bg-rose-50 dark:hover:bg-[#f7768e]/10 text-left font-medium transition"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>exit ({t('nav.logout')})</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link
              to="/login"
              className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold text-white bg-blue-600 dark:bg-[#7aa2f7] dark:text-[#1a1b26] hover:opacity-90 rounded transition-colors"
            >
              <User className="w-3.5 h-3.5" />
              <span>ssh {t('nav.login')}</span>
            </Link>
          )}

          {/* Mobile Menu Toggle */}
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="md:hidden p-1.5 text-zinc-700 dark:text-[#c0caf5] border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] rounded"
            aria-label="Toggle Menu"
          >
            {isMobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {isMobileMenuOpen && (
        <div className="md:hidden border-t border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] px-4 py-3 space-y-1">
          {navLinks.map((link) => (
            <Link
              key={link.path}
              to={link.path}
              onClick={() => setIsMobileMenuOpen(false)}
              className="flex items-center justify-between px-3 py-2 rounded text-xs font-medium text-zinc-800 dark:text-[#c0caf5] hover:bg-zinc-100 dark:hover:bg-[#24283b] border border-transparent hover:border-zinc-300 dark:hover:border-[#292e42]"
            >
              <span className="text-blue-600 dark:text-[#7aa2f7] font-bold">{link.cmd}</span>
              <span className="text-zinc-500 dark:text-[#828bb8]">{link.name}</span>
            </Link>
          ))}
          {user && (
            <Link
              to="/my-library"
              onClick={() => setIsMobileMenuOpen(false)}
              className="flex items-center justify-between px-3 py-2 rounded text-xs font-medium text-blue-600 dark:text-[#7aa2f7] hover:bg-zinc-100 dark:hover:bg-[#24283b]"
            >
              <span>~/library/</span>
              <span>{t('nav.library')}</span>
            </Link>
          )}
        </div>
      )}
    </nav>
  );
}
