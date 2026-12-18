import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  FileText,
  Image as ImageIcon,
  FolderGit2,
  Mail,
  RefreshCw,
  UserCheck,
  Layers,
  Camera,
  Video as VideoIcon,
  Users,
  History,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  ExternalLink,
  Award,
  Cpu
} from 'lucide-react';
import { profileApi, postApi, mediaApi, contentApi, seriesApi } from '../../services/api';
import userService from '../../services/userService';
import { useApp } from '../../contexts/AppContext';

// Tab Components
import StatsTab from './components/StatsTab';
import ProfileTab from './components/ProfileTab';
import ProjectsTab from './components/ProjectsTab';
import SeriesTab from './components/SeriesTab';
import AlbumsTab from './components/AlbumsTab';
import PostsTab from './components/PostsTab';
import MediaTab from './components/MediaTab';
import MessagesTab from './components/MessagesTab';
import VideosTab from './components/VideosTab';
import UsersTab from './components/UsersTab';
import AuditLogsTab from './components/AuditLogsTab';
import CycleTrackerTab from './components/CycleTrackerTab';
import CertificatesTab from './components/CertificatesTab';
import McpTokensTab from './components/McpTokensTab';

export default function AdminDashboard() {
  const { user, t, lang } = useApp();
  const navigate = useNavigate();
  const location = useLocation();

  // Xác định activeTab dựa trên search param "?tab=..." (Đồng bộ URL, F5 không mất tab)
  const searchParams = new URLSearchParams(location.search);
  const currentTabParam = searchParams.get('tab') || 'stats';
  const [activeTab, setActiveTab] = useState(currentTabParam);

  // Responsive Sidebar States
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  // Data states
  const [stats, setStats] = useState(null);
  const [posts, setPosts] = useState([]);
  const [seriesList, setSeriesList] = useState([]);
  const [albumsList, setAlbumsList] = useState([]);
  const [videosList, setVideosList] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const [mediaList, setMediaList] = useState([]);
  const [messages, setMessages] = useState([]);
  const [projects, setProjects] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  // Sync tab with URL query parameter
  useEffect(() => {
    const tabFromUrl = searchParams.get('tab') || 'stats';
    if (tabFromUrl !== activeTab) {
      setActiveTab(tabFromUrl);
    }
  }, [location.search]);

  // Phím tắt bí mật: Ctrl + Shift + H (hoặc Cmd + Shift + H) để mở Tab Bí Mật Cycle Tracker
  useEffect(() => {
    const handleSecretShortcut = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'H' || e.key === 'h')) {
        e.preventDefault();
        handleSelectTab('cycle');
      }
    };
    window.addEventListener('keydown', handleSecretShortcut);
    return () => window.removeEventListener('keydown', handleSecretShortcut);
  }, []);

  const handleSelectTab = (tabKey) => {
    setActiveTab(tabKey);
    setIsMobileOpen(false);
    navigate(`/admin?tab=${tabKey}`, { replace: true });
  };

  useEffect(() => {
    const hasAdminAccess = user && (user.role === 'admin' || (Array.isArray(user.permissions) && user.permissions.length > 0));
    if (!hasAdminAccess) {
      navigate('/login?redirect=/admin');
      return;
    }
    fetchAdminData();
  }, [user]);

  const fetchAdminData = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [sRes, pRes, mRes, msgRes, projRes, profRes, seriesRes, albumsRes, vRes, uRes, certRes] = await Promise.all([
        profileApi.getAdminStats(),
        postApi.getAdminPosts(),
        mediaApi.getMediaList(),
        contentApi.getMessages(),
        contentApi.getProjects({ admin: true }),
        profileApi.getProfile(),
        seriesApi.getSeriesList(),
        mediaApi.getAlbums(),
        contentApi.getVideos({ admin: true }),
        userService.getAdminUsers(),
        contentApi.getCertificates()
      ]);

      const sData = sRes?.data || sRes;
      const pData = pRes?.data || pRes;
      const mData = mRes?.data || mRes;
      const msgData = msgRes?.data || msgRes;
      const projData = projRes?.data || projRes;
      const profData = profRes?.data || profRes;
      const seriesData = seriesRes?.data || seriesRes;
      const albumsData = albumsRes?.data || albumsRes;
      const vData = vRes?.data || vRes;
      const uData = uRes?.data || uRes;
      const certData = certRes?.data || certRes;

      if (sData) setStats(sData);
      if (pData?.items) setPosts(pData.items);
      else if (Array.isArray(pData)) setPosts(pData);
      if (Array.isArray(mData)) setMediaList(mData);
      if (Array.isArray(msgData)) setMessages(msgData);
      if (Array.isArray(projData)) setProjects(projData);
      if (profData) setProfile(profData);
      if (Array.isArray(seriesData)) setSeriesList(seriesData);
      if (Array.isArray(albumsData)) setAlbumsList(albumsData);
      if (Array.isArray(vData)) setVideosList(vData);
      if (Array.isArray(uData)) setUsersList(uData);
      if (Array.isArray(certData)) setCertificates(certData);
    } catch (err) {
      console.error('Failed to fetch admin data:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const unreadMessagesCount = messages.filter((m) => !m.is_read).length;
  const lockedUsersCount = usersList.filter((u) => !u.is_active || u.is_locked).length;

  const isFullAdmin = user?.role === 'admin';
  const userPermissions = Array.isArray(user?.permissions) ? user.permissions : [];

  // Cấu hình Menu phân nhóm chuẩn Enterprise (lọc theo quyền nếu không phải Full Admin)
  const RAW_NAV_GROUPS = [
    {
      groupKey: 'overview',
      groupLabelVi: 'TỔNG QUAN',
      groupLabelEn: 'OVERVIEW',
      items: [
        { key: 'stats', label: t('admin.tab_overview') || 'Thống kê tổng quan', icon: BarChart3 }
      ]
    },
    {
      groupKey: 'content',
      groupLabelVi: 'NỘI DUNG',
      groupLabelEn: 'CONTENT',
      items: [
        { key: 'posts', label: t('admin.tab_posts') || 'Quản lý bài viết', icon: FileText, count: posts.length },
        { key: 'series', label: t('admin.tab_series') || 'Chuỗi bài & Lộ trình', icon: Layers, count: seriesList.length },
        { key: 'videos', label: t('admin.tab_videos') || 'Video Showcase', icon: VideoIcon, count: videosList.length },
        { key: 'albums', label: t('admin.tab_albums') || 'Albums Nhiếp ảnh', icon: Camera, count: albumsList.length },
        { key: 'media', label: t('admin.tab_media') || 'Media & Watermark', icon: ImageIcon, count: mediaList.length }
      ]
    },
    {
      groupKey: 'portfolio',
      groupLabelVi: 'PORTFOLIO',
      groupLabelEn: 'PORTFOLIO',
      items: [
        { key: 'profile', label: t('admin.tab_profile') || 'Hồ sơ & Trang chủ', icon: UserCheck },
        { key: 'projects', label: t('admin.tab_projects') || 'Dự án nổi bật', icon: FolderGit2, count: projects.length },
        { key: 'certificates', label: t('admin.tab_certificates') || 'Chứng chỉ & Bằng cấp', icon: Award, count: certificates.length }
      ]
    },
    {
      groupKey: 'community',
      groupLabelVi: 'CỘNG ĐỒNG',
      groupLabelEn: 'COMMUNITY',
      items: [
        { 
          key: 'messages', 
          label: t('admin.tab_messages') || 'Tin nhắn liên hệ', 
          icon: Mail, 
          badge: unreadMessagesCount > 0 ? unreadMessagesCount : null,
          badgeColor: 'bg-amber-100 text-amber-800 border border-amber-300 dark:bg-[#e0af68]/15 dark:text-[#e0af68] dark:border-[#e0af68]/40'
        }
      ]
    },
    {
      groupKey: 'system',
      groupLabelVi: 'HỆ THỐNG',
      groupLabelEn: 'SYSTEM',
      items: [
        { 
          key: 'users', 
          label: t('admin.tab_users') || 'Quản lý Người dùng', 
          icon: Users,
          badge: lockedUsersCount > 0 ? `${lockedUsersCount} khóa` : null,
          badgeColor: 'bg-rose-100 text-rose-700 border border-rose-300 dark:bg-[#f7768e]/15 dark:text-[#f7768e] dark:border-[#f7768e]/40'
        },
        { key: 'audit-logs', label: t('admin.tab_audit_logs') || 'Nhật ký hoạt động', icon: History },
        { key: 'mcp-tokens', label: 'MCP & API Tokens', icon: Cpu }
      ]
    }
  ];

  const NAV_GROUPS = RAW_NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => isFullAdmin || userPermissions.includes(item.key))
  })).filter((group) => group.items.length > 0);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-20 text-center font-mono">
        <div className="inline-block animate-spin w-7 h-7 border-2 border-blue-600 dark:border-[#7aa2f7] border-t-transparent rounded-full mb-4"></div>
        <p className="text-xs text-zinc-600 dark:text-[#828bb8]">$ adminctl --init :: {t('loading') || 'Đang tải dữ liệu...'}</p>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-3.5rem)] flex flex-col md:flex-row bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] font-mono">
      
      {/* Mobile Drawer Backdrop */}
      {isMobileOpen && (
        <div 
          onClick={() => setIsMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/70 md:hidden animate-fade-in"
        />
      )}

      {/* TUI Sidebar Navigation */}
      <aside className={`
        fixed md:sticky top-14 z-40 h-[calc(100vh-3.5rem)] bg-white dark:bg-[#24283b] border-r border-zinc-300 dark:border-[#292e42] transition-all duration-200 flex flex-col font-mono
        ${isMobileOpen ? 'translate-x-0 w-64' : '-translate-x-full md:translate-x-0'}
        ${isCollapsed ? 'md:w-16' : 'md:w-64'}
      `}>
        {/* Sidebar Header & Collapse Toggle */}
        <div className="p-2.5 border-b border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1e202f] flex items-center justify-between">
          {!isCollapsed ? (
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-[#c0caf5] px-1.5 truncate flex items-center gap-1.5">
              <span className="text-emerald-700 dark:text-[#9ece6a]">$</span>
              <span>{lang === 'vi' ? 'adminctl // menu' : 'adminctl // nav'}</span>
            </span>
          ) : (
            <div className="w-full flex justify-center">
              <span className="w-2 h-2 rounded-full bg-emerald-600 dark:bg-[#9ece6a]" />
            </div>
          )}
          
          <button
            type="button"
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="hidden md:flex p-1 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-600 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5] hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors"
            title={isCollapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
          >
            {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => setIsMobileOpen(false)}
            className="md:hidden p-1 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#1a1b26] text-zinc-600 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Scrollable Navigation Groups */}
        <nav className="flex-1 overflow-y-auto p-2.5 space-y-5 [scrollbar-width:thin]">
          {NAV_GROUPS.map((grp) => (
            <div key={grp.groupKey} className="space-y-1">
              {!isCollapsed && (
                <div className="px-2 mb-1 text-[10px] font-bold tracking-widest text-zinc-500 dark:text-[#828bb8] uppercase">
                  // {lang === 'vi' ? grp.groupLabelVi : grp.groupLabelEn}
                </div>
              )}

              {grp.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.key;

                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleSelectTab(item.key)}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded text-xs transition-colors group border ${
                      isActive
                        ? 'bg-blue-50 dark:bg-[#1e202f] text-blue-700 dark:text-[#7aa2f7] font-bold border-blue-600/50 dark:border-[#7aa2f7]/60 border-l-2 border-l-blue-600 dark:border-l-[#7aa2f7]'
                        : 'border-transparent text-zinc-700 dark:text-[#c0caf5] hover:bg-zinc-100 dark:hover:bg-[#1e202f] hover:border-zinc-300 dark:hover:border-[#292e42] font-medium'
                    } ${isCollapsed ? 'justify-center px-0' : ''}`}
                    title={isCollapsed ? item.label : undefined}
                  >
                    <Icon className={`w-4 h-4 flex-shrink-0 ${
                      isActive ? 'text-blue-600 dark:text-[#7aa2f7]' : 'text-zinc-500 dark:text-[#828bb8] group-hover:text-zinc-900 dark:group-hover:text-[#c0caf5]'
                    }`} />
                    
                    {!isCollapsed && (
                      <>
                        <span className="truncate flex-1 text-left">{item.label}</span>
                        {item.badge ? (
                          <span className={`px-1.5 py-0.5 rounded-sm text-[10px] font-bold ${item.badgeColor || 'bg-blue-100 text-blue-700 dark:bg-[#7aa2f7]/15 dark:text-[#7aa2f7]'}`}>
                            {item.badge}
                          </span>
                        ) : item.count !== undefined ? (
                          <span className="text-[11px] text-zinc-500 dark:text-[#828bb8] font-mono">
                            [{item.count}]
                          </span>
                        ) : null}
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>

      {/* Main Workspace Content Area */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
        {/* Top Action Bar (Mobile Menu Trigger + Refresh Data) */}
        <div className="flex items-center justify-between pb-4 mb-6 border-b border-zinc-300 dark:border-[#292e42] gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileOpen(true)}
              className="md:hidden p-2 rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#24283b] text-zinc-700 dark:text-[#c0caf5] hover:border-blue-600 dark:hover:border-[#7aa2f7]"
              title="Mở menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-emerald-700 dark:text-[#9ece6a] truncate">
                $ adminctl --tab={activeTab}
              </div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-zinc-900 dark:text-[#c0caf5] truncate">
                {NAV_GROUPS.flatMap(g => g.items).find(i => i.key === activeTab)?.label || t('admin.dashboard_title')}
              </h1>
            </div>
          </div>

          <button
            onClick={() => fetchAdminData(false)}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded border border-zinc-300 dark:border-[#292e42] bg-white dark:bg-[#24283b] text-zinc-800 dark:text-[#c0caf5] hover:border-blue-600 dark:hover:border-[#7aa2f7] hover:text-blue-600 dark:hover:text-[#7aa2f7] transition-colors shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('admin.refresh_data')}</span>
          </button>
        </div>

        {/* Dynamic Tab Workspace Panels */}
        <div className="space-y-6">
          {activeTab === 'stats' && <StatsTab stats={stats} />}

          {activeTab === 'profile' && (
            <ProfileTab initialProfile={profile} onProfileUpdated={(updated) => setProfile(updated)} />
          )}

          {activeTab === 'projects' && (
            <ProjectsTab projects={projects} onProjectsUpdated={() => fetchAdminData(true)} />
          )}

          {activeTab === 'certificates' && (
            <CertificatesTab certificates={certificates} onCertificatesUpdated={() => fetchAdminData(true)} />
          )}

          {activeTab === 'series' && (
            <SeriesTab 
              allPosts={posts} 
              allVideos={videosList}
              onSeriesUpdated={() => fetchAdminData(true)} 
            />
          )}

          {activeTab === 'albums' && (
            <AlbumsTab albums={albumsList} onAlbumsUpdated={() => fetchAdminData(true)} />
          )}

          {activeTab === 'videos' && (
            <VideosTab 
              videos={videosList} 
              seriesList={seriesList} 
              posts={posts} 
              onRefresh={() => fetchAdminData(true)} 
            />
          )}

          {activeTab === 'users' && (
            <UsersTab 
              users={usersList} 
              currentUser={user} 
              onRefresh={() => fetchAdminData(true)} 
            />
          )}

          {activeTab === 'audit-logs' && (
            <AuditLogsTab />
          )}

          {activeTab === 'mcp-tokens' && (
            <McpTokensTab />
          )}

          {activeTab === 'posts' && (
            <PostsTab posts={posts} onPostsUpdated={() => fetchAdminData(true)} />
          )}

          {activeTab === 'media' && (
            <MediaTab mediaList={mediaList} onMediaUpdated={() => fetchAdminData(true)} />
          )}

          {activeTab === 'messages' && (
            <MessagesTab messages={messages} onMessagesUpdated={() => fetchAdminData(true)} />
          )}

          {activeTab === 'cycle' && (
            <CycleTrackerTab />
          )}
        </div>
      </main>
    </div>
  );
}
