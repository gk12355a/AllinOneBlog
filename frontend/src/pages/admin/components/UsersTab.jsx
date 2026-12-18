import React, { useState, useEffect } from 'react';
import {
  Users,
  Shield,
  UserCheck,
  UserX,
  Search,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Sparkles,
  Copy,
  Check,
  Eye,
  EyeOff,
  UserPlus,
  SlidersHorizontal,
  X,
  Trash2
} from 'lucide-react';
import userService from '../../../services/userService';
import { useApp } from '../../../contexts/AppContext';
import { getSocket } from '../../../services/socketService';
import PaginationControl from './PaginationControl';

const ALL_ADMIN_PERMISSIONS = [
  { key: 'stats', labelVi: 'Thống kê tổng quan', labelEn: 'Overview Stats' },
  { key: 'posts', labelVi: 'Quản lý bài viết', labelEn: 'Posts Manager' },
  { key: 'series', labelVi: 'Chuỗi bài / Series', labelEn: 'Series & Roadmaps' },
  { key: 'videos', labelVi: 'Video Showcase', labelEn: 'Videos' },
  { key: 'albums', labelVi: 'Albums Nhiếp ảnh', labelEn: 'Albums & Photos' },
  { key: 'media', labelVi: 'Media & Watermark', labelEn: 'Media & Watermark' },
  { key: 'profile', labelVi: 'Hồ sơ & Trang chủ', labelEn: 'Profile & Home' },
  { key: 'projects', labelVi: 'Dự án nổi bật', labelEn: 'Projects' },
  { key: 'certificates', labelVi: 'Chứng chỉ & Bằng cấp', labelEn: 'Certificates' },
  { key: 'messages', labelVi: 'Tin nhắn liên hệ', labelEn: 'Messages' },
  { key: 'users', labelVi: 'Quản lý Người dùng', labelEn: 'User Management' },
  { key: 'audit-logs', labelVi: 'Nhật ký hoạt động', labelEn: 'Audit Logs' }
];

export default function UsersTab({ users = [], currentUser, onRefresh }) {
  const { lang, showToast } = useApp();
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [onlineFilter, setOnlineFilter] = useState('all'); // 'all' | 'online' | 'offline'

  // Create User Modal State
  const [createModal, setCreateModal] = useState({
    isOpen: false,
    username: '',
    email: '',
    display_name: '',
    password: '',
    showPassword: true,
    role: 'user',
    permissions: [],
    loading: false,
    error: ''
  });

  // Permissions Modal State
  const [permModal, setPermModal] = useState({
    isOpen: false,
    user: null,
    role: 'user',
    permissions: [],
    loading: false,
    error: ''
  });

  // Phân trang & Tùy chỉnh số dòng hiển thị
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10); // 5, 10, 20, 50

  // Danh sách ID các User đang online (nhận realtime từ WebSocket và từ API)
  const [onlineUserIds, setOnlineUserIds] = useState(() => {
    return users.filter((u) => u.is_online).map((u) => u.id);
  });

  // Lắng nghe WebSocket sự kiện users:online
  useEffect(() => {
    const socket = getSocket();
    const handleUsersOnline = (payload) => {
      if (payload && Array.isArray(payload.online_user_ids)) {
        setOnlineUserIds(payload.online_user_ids);
      }
    };

    socket.on('users:online', handleUsersOnline);

    // Chủ động request danh sách online ngay khi mở tab
    const token = localStorage.getItem('token');
    socket.emit('admin:get_online_users', { token });

    return () => {
      socket.off('users:online', handleUsersOnline);
    };
  }, []);

  // Cập nhật onlineUserIds nếu users prop thay đổi
  useEffect(() => {
    const idsFromProps = users.filter((u) => u.is_online).map((u) => u.id);
    if (idsFromProps.length > 0) {
      setOnlineUserIds((prev) => Array.from(new Set([...prev, ...idsFromProps])));
    }
  }, [users]);

  // Modal State cho Khóa / Mở khóa
  const [statusModal, setStatusModal] = useState({
    isOpen: false,
    user: null,
    targetActive: false,
    reason: '',
    loading: false
  });

  // Modal State cho Đổi vai trò
  const [roleModal, setRoleModal] = useState({
    isOpen: false,
    user: null,
    targetRole: 'user',
    loading: false
  });

  // Modal State cho Reset Mật khẩu
  const [resetModal, setResetModal] = useState({
    isOpen: false,
    user: null,
    password: '',
    showPassword: true,
    copied: false,
    loading: false,
    error: '',
    successMessage: ''
  });

  // Reset về trang 1 khi thay đổi điều kiện lọc hoặc đổi pageSize
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, roleFilter, statusFilter, onlineFilter, pageSize]);

  // Lọc người dùng
  const filteredUsers = users.filter((u) => {
    const isOnline = onlineUserIds.includes(u.id);

    const matchSearch =
      u.username?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.display_name?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchRole = roleFilter === 'all' || u.role === roleFilter;
    const matchStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' && u.is_active && !u.is_locked) ||
      (statusFilter === 'disabled' && (!u.is_active || u.is_locked));
    const matchOnline =
      onlineFilter === 'all' ||
      (onlineFilter === 'online' && isOnline) ||
      (onlineFilter === 'offline' && !isOnline);

    return matchSearch && matchRole && matchStatus && matchOnline;
  });

  // Tính toán dữ liệu theo phân trang
  const totalItems = filteredUsers.length;
  const totalPages = Math.ceil(totalItems / pageSize) || 1;
  const validCurrentPage = Math.min(Math.max(currentPage, 1), totalPages);
  const startIndex = (validCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  const paginatedUsers = filteredUsers.slice(startIndex, endIndex);

  const onlineCount = users.filter((u) => onlineUserIds.includes(u.id)).length;

  // Mở modal khóa/mở khóa
  const handleOpenStatusModal = (u, targetActive) => {
    setStatusModal({
      isOpen: true,
      user: u,
      targetActive,
      reason: targetActive ? '' : 'Vi phạm quy định diễn đàn / bảo mật',
      loading: false
    });
  };

  // Xác nhận khóa/mở khóa
  const handleConfirmStatus = async () => {
    if (!statusModal.user) return;
    try {
      setStatusModal((prev) => ({ ...prev, loading: true }));
      await userService.updateUserStatus(statusModal.user.id, {
        active: statusModal.targetActive,
        reason: statusModal.reason
      });
      setStatusModal({ isOpen: false, user: null, targetActive: false, reason: '', loading: false });
      if (onRefresh) onRefresh();
    } catch (err) {
      alert(err.message || 'Thao tác cập nhật trạng thái thất bại.');
      setStatusModal((prev) => ({ ...prev, loading: false }));
    }
  };

  // Mở modal đổi vai trò
  const handleOpenRoleModal = (u, targetRole) => {
    setRoleModal({
      isOpen: true,
      user: u,
      targetRole,
      loading: false
    });
  };

  // Xác nhận đổi vai trò
  const handleConfirmRole = async () => {
    if (!roleModal.user) return;
    try {
      setRoleModal((prev) => ({ ...prev, loading: true }));
      await userService.updateUserRole(roleModal.user.id, {
        role: roleModal.targetRole
      });
      setRoleModal({ isOpen: false, user: null, targetRole: 'user', loading: false });
      if (onRefresh) onRefresh();
    } catch (err) {
      alert(err.message || 'Thao tác đổi vai trò thất bại.');
      setRoleModal((prev) => ({ ...prev, loading: false }));
    }
  };

  // Sinh mật khẩu ngẫu nhiên an toàn (10 ký tự: Hoa, thường, số, ký tự đặc biệt)
  const generateRandomPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
    let res = '';
    for (let i = 0; i < 10; i++) {
      res += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return res;
  };

  // Mở modal Reset Password
  const handleOpenResetModal = (u) => {
    const generated = generateRandomPassword();
    setResetModal({
      isOpen: true,
      user: u,
      password: generated,
      showPassword: true,
      copied: false,
      loading: false,
      error: '',
      successMessage: ''
    });
  };

  // Copy mật khẩu vào Clipboard
  const handleCopyPassword = () => {
    if (!resetModal.password) return;
    navigator.clipboard.writeText(resetModal.password);
    setResetModal((prev) => ({ ...prev, copied: true }));
    setTimeout(() => {
      setResetModal((prev) => ({ ...prev, copied: false }));
    }, 2000);
  };

  // Xác nhận Reset Password
  const handleConfirmResetPassword = async () => {
    if (!resetModal.user) return;
    if (!resetModal.password || resetModal.password.length < 6) {
      setResetModal((prev) => ({ ...prev, error: 'Mật khẩu phải có ít nhất 6 ký tự.' }));
      return;
    }
    try {
      setResetModal((prev) => ({ ...prev, loading: true, error: '' }));
      const res = await userService.resetUserPassword(resetModal.user.id, {
        password: resetModal.password
      });
      setResetModal((prev) => ({
        ...prev,
        loading: false,
        successMessage: res.message || 'Đặt lại mật khẩu thành công!'
      }));
      setTimeout(() => {
        setResetModal({
          isOpen: false,
          user: null,
          password: '',
          showPassword: true,
          copied: false,
          loading: false,
          error: '',
          successMessage: ''
        });
        if (onRefresh) onRefresh();
      }, 1500);
    } catch (err) {
      setResetModal((prev) => ({
        ...prev,
        loading: false,
        error: err.response?.data?.message || err.message || 'Đặt lại mật khẩu thất bại.'
      }));
    }
  };

  return (
    <div className="space-y-5 font-mono text-zinc-900 dark:text-[#c0caf5]">
      {/* Header Info */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] rounded">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="text-sm sm:text-base font-bold tracking-wider uppercase text-zinc-900 dark:text-[#c0caf5] flex items-center gap-2">
              <span className="text-blue-600 dark:text-[#7aa2f7]">$</span>
              <Users className="w-4 h-4 text-blue-600 dark:text-[#7aa2f7]" />
              <span>{lang === 'vi' ? 'Quản Lý Người Dùng & Phân Quyền' : 'User Management & Roles'}</span>
            </h2>
            {onlineCount > 0 && (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm text-[11px] font-bold bg-emerald-50 dark:bg-[#9ece6a]/10 text-emerald-700 dark:text-[#9ece6a] border border-emerald-300 dark:border-[#9ece6a]/40">
                <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-[#9ece6a] animate-pulse"></span>
                <span>
                  {onlineCount} {lang === 'vi' ? 'đang online' : 'online'}
                </span>
              </span>
            )}
          </div>
          <p className="text-[11px] text-zinc-500 dark:text-[#828bb8] mt-1">
            //{' '}
            {lang === 'vi'
              ? 'Kiểm soát danh sách thành viên, phân quyền Admin/User, khóa và thu hồi phiên truy cập tức thì.'
              : 'Manage registered users, assign roles, lock accounts and revoke active sessions instantly.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            setCreateModal({
              isOpen: true,
              username: '',
              email: '',
              display_name: '',
              password: '',
              showPassword: true,
              role: 'user',
              permissions: [],
              loading: false,
              error: ''
            })
          }
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:text-[#1a1b26] dark:hover:opacity-90 text-white text-xs font-bold transition-colors shrink-0"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>{lang === 'vi' ? 'Thêm người dùng' : 'Add User'}</span>
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-[#24283b] p-3 rounded border border-zinc-300 dark:border-[#292e42]">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-zinc-400 dark:text-[#828bb8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={lang === 'vi' ? 'Tìm theo tên, username, email...' : 'Search users...'}
            className="w-full pl-9 pr-3 py-1.5 rounded text-xs bg-zinc-50 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-zinc-900 dark:text-[#c0caf5] placeholder:text-zinc-400 dark:placeholder:text-[#828bb8]/60 focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Lọc Trạng thái Online */}
          <select
            value={onlineFilter}
            onChange={(e) => setOnlineFilter(e.target.value)}
            className="px-3 py-1.5 rounded text-xs bg-zinc-50 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
          >
            <option value="all">{lang === 'vi' ? 'Tất cả kết nối' : 'All Connection'}</option>
            <option value="online">🟢 {lang === 'vi' ? 'Đang Online' : 'Online'}</option>
            <option value="offline">⚪ {lang === 'vi' ? 'Ngoại tuyến (Offline)' : 'Offline'}</option>
          </select>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-1.5 rounded text-xs bg-zinc-50 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
          >
            <option value="all">{lang === 'vi' ? 'Tất cả vai trò' : 'All Roles'}</option>
            <option value="admin">Quản trị viên (Admin)</option>
            <option value="user">Người dùng (User)</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 rounded text-xs bg-zinc-50 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
          >
            <option value="all">{lang === 'vi' ? 'Tất cả trạng thái' : 'All Status'}</option>
            <option value="active">{lang === 'vi' ? 'Đang hoạt động' : 'Active'}</option>
            <option value="disabled">{lang === 'vi' ? 'Đã khóa / Tạm dừng' : 'Disabled / Locked'}</option>
          </select>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#292e42] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1e202f] text-zinc-600 dark:text-[#828bb8] text-[11px] font-bold uppercase tracking-wider">
                <th className="py-3 px-4">{lang === 'en' ? 'Member' : 'Thành viên'}</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">{lang === 'en' ? 'Role' : 'Vai trò'}</th>
                <th className="py-3 px-4">{lang === 'en' ? 'Status' : 'Trạng thái'}</th>
                <th className="py-3 px-4">{lang === 'en' ? 'Last Login' : 'Đăng nhập gần nhất'}</th>
                <th className="py-3 px-4 text-right">{lang === 'en' ? 'Actions' : 'Hành động'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-[#292e42]">
              {paginatedUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-zinc-500 dark:text-[#828bb8]">
                    <Users className="w-8 h-8 mx-auto stroke-1 mb-2 text-zinc-400 dark:text-[#828bb8]" />
                    <span>Không tìm thấy người dùng nào phù hợp.</span>
                  </td>
                </tr>
              ) : (
                paginatedUsers.map((u) => {
                  const isCurrent = currentUser?.id === u.id;
                  const isLocked = !u.is_active || u.is_locked;
                  const isOnline = onlineUserIds.includes(u.id);

                  return (
                    <tr key={u.id} className="hover:bg-zinc-50 dark:hover:bg-[#1e202f] transition-colors">
                      {/* Thành viên + Avatar có Tín hiệu Online */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="relative flex-shrink-0">
                            <div className="w-9 h-9 rounded overflow-hidden bg-zinc-100 dark:bg-[#1a1b26] flex items-center justify-center font-bold text-blue-600 dark:text-[#7aa2f7] border border-zinc-300 dark:border-[#292e42]">
                              {u.avatar_url ? (
                                <img src={u.avatar_url} alt={u.username} className="w-full h-full object-cover" />
                              ) : (
                                u.username?.charAt(0).toUpperCase()
                              )}
                            </div>
                            {/* Chấm tín hiệu Online/Offline */}
                            <span
                              className={`absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 border-white dark:border-[#24283b] flex items-center justify-center ${
                                isOnline ? 'bg-emerald-500 dark:bg-[#9ece6a]' : 'bg-zinc-400 dark:bg-[#828bb8]/50'
                              }`}
                              title={isOnline ? 'Đang Online' : 'Ngoại tuyến (Offline)'}
                            >
                              {isOnline && (
                                <span className="w-1.5 h-1.5 rounded-full bg-white dark:bg-[#1a1b26] animate-ping opacity-75"></span>
                              )}
                            </span>
                          </div>

                          <div className="min-w-0">
                            <div className="font-bold text-zinc-900 dark:text-[#c0caf5] truncate flex items-center gap-1.5">
                              <span>{u.display_name || u.username}</span>
                              {isCurrent && (
                                <span className="px-1.5 py-0.5 rounded-sm text-[10px] bg-blue-50 dark:bg-[#7aa2f7]/15 text-blue-700 dark:text-[#7aa2f7] font-bold border border-blue-300 dark:border-[#7aa2f7]/40">
                                  Bạn
                                </span>
                              )}
                              {isOnline && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-[#9ece6a]">
                                  • online
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-zinc-500 dark:text-[#828bb8] truncate">@{u.username}</p>
                          </div>
                        </div>
                      </td>

                      {/* Email */}
                      <td className="py-3.5 px-4 text-zinc-700 dark:text-[#c0caf5]">
                        {u.email}
                      </td>

                      {/* Vai trò */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider border ${
                            u.role === 'admin'
                              ? 'bg-purple-50 dark:bg-[#bb9af7]/10 text-purple-700 dark:text-[#bb9af7] border-purple-300 dark:border-[#bb9af7]/40'
                              : 'bg-zinc-100 dark:bg-[#1a1b26] text-zinc-600 dark:text-[#828bb8] border-zinc-300 dark:border-[#292e42]'
                          }`}
                        >
                          <Shield className="w-3 h-3" />
                          <span>{u.role === 'admin' ? 'Quản trị' : 'Thành viên'}</span>
                        </span>
                      </td>

                      {/* Trạng thái */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col gap-0.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-bold w-max border ${
                              !isLocked
                                ? 'bg-emerald-50 dark:bg-[#9ece6a]/10 text-emerald-700 dark:text-[#9ece6a] border-emerald-300 dark:border-[#9ece6a]/40'
                                : 'bg-rose-50 dark:bg-[#f7768e]/10 text-rose-700 dark:text-[#f7768e] border-rose-300 dark:border-[#f7768e]/40'
                            }`}
                          >
                            {!isLocked ? <CheckCircle2 className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                            <span>{!isLocked ? 'Hoạt động' : 'Đã vô hiệu hóa'}</span>
                          </span>
                          {u.disabled_reason && (
                            <span className="text-[10px] text-zinc-500 dark:text-[#828bb8] max-w-xs truncate" title={u.disabled_reason}>
                              Lý do: {u.disabled_reason}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Đăng nhập gần nhất (IP & Thiết bị) */}
                      <td className="py-3.5 px-4 text-zinc-500 dark:text-[#828bb8]">
                        <div className="flex flex-col gap-0.5">
                          <span className="font-mono text-[11px] text-zinc-800 dark:text-[#7aa2f7]">
                            {u.last_login_ip || 'Chưa có'}
                          </span>
                          <span className="text-[10px] text-zinc-500 dark:text-[#828bb8]">
                            {u.last_login_at ? new Date(u.last_login_at).toLocaleString('vi-VN') : 'Chưa đăng nhập'}
                          </span>
                        </div>
                      </td>

                      {/* Hành động */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Đổi vai trò & Phân quyền chi tiết */}
                          {!isCurrent && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setPermModal({
                                    isOpen: true,
                                    user: u,
                                    role: u.role || 'user',
                                    permissions: Array.isArray(u.permissions) ? u.permissions : [],
                                    loading: false,
                                    error: ''
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold border border-blue-300 dark:border-[#7aa2f7]/40 bg-blue-50 dark:bg-[#7aa2f7]/10 text-blue-700 dark:text-[#7aa2f7] hover:bg-blue-100 dark:hover:bg-[#7aa2f7]/20 transition-colors"
                                title={lang === 'vi' ? 'Phân quyền chi tiết (Admin / User / Từng mục)' : 'Manage Permissions'}
                              >
                                <SlidersHorizontal className="w-3.5 h-3.5" />
                                <span>{lang === 'vi' ? 'Phân quyền' : 'Permissions'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenRoleModal(u, u.role === 'admin' ? 'user' : 'admin')}
                                className="px-2.5 py-1 rounded text-xs font-bold border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-700 dark:text-[#c0caf5] hover:border-purple-500 dark:hover:border-[#bb9af7] hover:text-purple-700 dark:hover:text-[#bb9af7] transition-colors"
                                title={u.role === 'admin' ? 'Hạ quyền xuống User' : 'Thăng cấp lên Admin'}
                              >
                                {u.role === 'admin' ? 'Hạ quyền' : 'Lên Admin'}
                              </button>
                            </>
                          )}

                          {/* Reset Mật khẩu */}
                          <button
                            type="button"
                            onClick={() => handleOpenResetModal(u)}
                            className="p-1.5 rounded border border-amber-300 dark:border-[#e0af68]/40 bg-amber-50 dark:bg-[#e0af68]/10 text-amber-700 dark:text-[#e0af68] hover:bg-amber-100 dark:hover:bg-[#e0af68]/20 transition-colors"
                            title="Đặt lại mật khẩu cho tài khoản này"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                          </button>

                          {/* Xóa mềm tài khoản */}
                          {!isCurrent && (
                            <button
                              type="button"
                              onClick={async () => {
                                const msg =
                                  lang === 'vi'
                                    ? `Bạn có chắc muốn xóa tài khoản @${u.username}? (Tài khoản sẽ bị ẩn và thu hồi quyền truy cập ngay lập tức)`
                                    : `Delete account @${u.username}?`;
                                if (!window.confirm(msg)) return;
                                try {
                                  await userService.deleteAdminUser(u.id);
                                  showToast?.(lang === 'vi' ? `Đã xóa tài khoản @${u.username}` : 'Account deleted');
                                  onRefresh?.();
                                } catch (err) {
                                  showToast?.(err.response?.data?.message || err.message || 'Lỗi xóa tài khoản', 'error');
                                }
                              }}
                              className="p-1.5 rounded border border-rose-300 dark:border-[#f7768e]/40 bg-rose-50 dark:bg-[#f7768e]/10 text-rose-700 dark:text-[#f7768e] hover:bg-rose-100 dark:hover:bg-[#f7768e]/20 transition-colors"
                              title={lang === 'vi' ? 'Xóa tài khoản' : 'Delete user'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Khóa / Mở khóa */}
                          {!isCurrent && (
                            <button
                              type="button"
                              onClick={() => handleOpenStatusModal(u, isLocked)}
                              className={`p-1.5 rounded border transition-colors ${
                                !isLocked
                                  ? 'border-rose-300 dark:border-[#f7768e]/40 bg-rose-50 dark:bg-[#f7768e]/10 text-rose-700 dark:text-[#f7768e] hover:bg-rose-100 dark:hover:bg-[#f7768e]/20'
                                  : 'border-emerald-300 dark:border-[#9ece6a]/40 bg-emerald-50 dark:bg-[#9ece6a]/10 text-emerald-700 dark:text-[#9ece6a] hover:bg-emerald-100 dark:hover:bg-[#9ece6a]/20'
                              }`}
                              title={!isLocked ? 'Vô hiệu hóa tài khoản' : 'Mở khóa tài khoản'}
                            >
                              {!isLocked ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Thanh Điều Hướng Phân Trang & Tùy chỉnh số lượng dòng (Rows per page) */}
        <PaginationControl
          currentPage={validCurrentPage}
          pageSize={pageSize}
          totalItems={totalItems}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          itemLabel="thành viên"
          itemLabelEn="users"
        />
      </div>

      {/* 1. Modal Khóa / Mở khóa tài khoản */}
      {statusModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <div className="bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#f7768e]/60 max-w-md w-full overflow-hidden font-mono">
            <div className="px-5 py-3.5 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42] flex items-center gap-3">
              <div
                className={`p-1.5 rounded border ${
                  statusModal.targetActive
                    ? 'bg-emerald-50 dark:bg-[#9ece6a]/10 border-emerald-300 dark:border-[#9ece6a]/40 text-emerald-700 dark:text-[#9ece6a]'
                    : 'bg-rose-50 dark:bg-[#f7768e]/10 border-rose-300 dark:border-[#f7768e]/40 text-rose-700 dark:text-[#f7768e]'
                }`}
              >
                {statusModal.targetActive ? <UserCheck className="w-4 h-4" /> : <UserX className="w-4 h-4" />}
              </div>
              <div>
                <h4 className="text-sm font-bold text-zinc-900 dark:text-[#c0caf5]">
                  {statusModal.targetActive ? 'Xác nhận mở khóa tài khoản' : 'Xác nhận vô hiệu hóa tài khoản'}
                </h4>
                <p className="text-[11px] text-zinc-500 dark:text-[#828bb8]">@{statusModal.user?.username}</p>
              </div>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-zinc-600 dark:text-[#c0caf5] leading-relaxed">
                {statusModal.targetActive
                  ? 'Tài khoản này sẽ được khôi phục quyền đăng nhập và tham gia các tính năng bình thường.'
                  : 'Người dùng này sẽ bị thu hồi toàn bộ phiên đăng nhập lập tức và không thể truy cập lại hệ thống cho đến khi được mở khóa.'}
              </p>

              {!statusModal.targetActive && (
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-[#828bb8] mb-1.5">
                    Lý do vô hiệu hóa <span className="text-rose-600 dark:text-[#f7768e]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={statusModal.reason}
                    onChange={(e) => setStatusModal((p) => ({ ...p, reason: e.target.value }))}
                    placeholder={lang === 'en' ? 'Enter ban reason...' : 'Nhập lý do khóa...'}
                    className="w-full px-3 py-2 rounded text-xs bg-zinc-50 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-rose-600 dark:focus:border-[#f7768e]"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-[#292e42]">
                <button
                  type="button"
                  onClick={() => setStatusModal({ isOpen: false, user: null, targetActive: false, reason: '', loading: false })}
                  className="px-3.5 py-1.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-xs font-semibold text-zinc-700 dark:text-[#c0caf5] hover:bg-zinc-100 dark:hover:bg-[#1e202f]"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  disabled={statusModal.loading || (!statusModal.targetActive && !statusModal.reason.trim())}
                  onClick={handleConfirmStatus}
                  className={`px-4 py-1.5 rounded text-xs font-bold text-white transition-colors disabled:opacity-50 ${
                    statusModal.targetActive
                      ? 'bg-emerald-600 hover:bg-emerald-700 dark:bg-[#9ece6a] dark:text-[#1a1b26]'
                      : 'bg-rose-600 hover:bg-rose-700 dark:bg-[#f7768e] dark:text-[#1a1b26]'
                  }`}
                >
                  {statusModal.loading ? 'Đang xử lý...' : statusModal.targetActive ? 'Mở khóa ngay' : 'Vô hiệu hóa'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. Modal Đổi vai trò */}
      {roleModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <div className="bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#bb9af7]/60 max-w-sm w-full overflow-hidden font-mono">
            <div className="px-5 py-3.5 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42] flex items-center gap-2.5 text-purple-700 dark:text-[#bb9af7]">
              <Shield className="w-4 h-4 flex-shrink-0" />
              <h4 className="text-sm font-bold text-zinc-900 dark:text-[#c0caf5]">
                Thay đổi vai trò người dùng
              </h4>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-zinc-700 dark:text-[#c0caf5] leading-relaxed">
                Chuyển đổi vai trò của <strong className="text-zinc-900 dark:text-[#7aa2f7]">@{roleModal.user?.username}</strong> thành{' '}
                <strong className="text-purple-700 dark:text-[#bb9af7] uppercase">[{roleModal.targetRole}]</strong>?
              </p>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-[#292e42]">
                <button
                  type="button"
                  onClick={() => setRoleModal({ isOpen: false, user: null, targetRole: 'user', loading: false })}
                  className="px-3.5 py-1.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-xs font-semibold text-zinc-700 dark:text-[#c0caf5] hover:bg-zinc-100 dark:hover:bg-[#1e202f]"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  disabled={roleModal.loading}
                  onClick={handleConfirmRole}
                  className="px-4 py-1.5 rounded text-xs font-bold bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:text-[#1a1b26] text-white"
                >
                  {roleModal.loading ? 'Đang cập nhật...' : 'Xác nhận đổi'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Modal Đặt lại Mật khẩu (Reset Password) */}
      {resetModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <div className="bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#e0af68]/60 max-w-md w-full overflow-hidden font-mono">
            <div className="px-5 py-3.5 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42] flex items-center gap-3">
              <div className="p-1.5 rounded border border-amber-300 dark:border-[#e0af68]/40 bg-amber-50 dark:bg-[#e0af68]/10 text-amber-700 dark:text-[#e0af68]">
                <KeyRound className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-zinc-900 dark:text-[#c0caf5]">
                  Đặt lại mật khẩu cho thành viên
                </h4>
                <p className="text-[11px] text-zinc-500 dark:text-[#828bb8]">
                  @{resetModal.user?.username} ({resetModal.user?.email})
                </p>
              </div>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-zinc-600 dark:text-[#c0caf5] leading-relaxed">
                Bạn có thể tự nhập mật khẩu mới hoặc sử dụng mật khẩu được tạo ngẫu nhiên bên dưới. Khi hoàn tất,{' '}
                <strong className="text-rose-600 dark:text-[#f7768e]">
                  toàn bộ phiên đăng nhập hiện tại của người dùng này sẽ bị thu hồi ngay lập tức
                </strong>{' '}
                trên mọi thiết bị.
              </p>

              {resetModal.error && (
                <div className="p-3 rounded bg-rose-50 dark:bg-[#f7768e]/10 border border-rose-300 dark:border-[#f7768e]/40 text-rose-700 dark:text-[#f7768e] text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{resetModal.error}</span>
                </div>
              )}

              {resetModal.successMessage && (
                <div className="p-3 rounded bg-emerald-50 dark:bg-[#9ece6a]/10 border border-emerald-300 dark:border-[#9ece6a]/40 text-emerald-700 dark:text-[#9ece6a] text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{resetModal.successMessage}</span>
                </div>
              )}

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-[#828bb8]">
                    Mật khẩu mới <span className="text-rose-600 dark:text-[#f7768e]">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setResetModal((p) => ({ ...p, password: generateRandomPassword() }))}
                    className="text-xs font-bold text-amber-700 dark:text-[#e0af68] hover:underline flex items-center gap-1"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Tạo ngẫu nhiên khác</span>
                  </button>
                </div>

                <div className="relative">
                  <input
                    type={resetModal.showPassword ? 'text' : 'password'}
                    required
                    value={resetModal.password}
                    onChange={(e) => setResetModal((p) => ({ ...p, password: e.target.value, error: '' }))}
                    placeholder={lang === 'en' ? 'Minimum 6 characters...' : 'Nhập ít nhất 6 ký tự...'}
                    className="w-full pl-3 pr-20 py-2.5 rounded text-xs font-mono bg-zinc-50 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-amber-600 dark:focus:border-[#e0af68]"
                  />
                  <div className="absolute right-2 top-1.5 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleCopyPassword}
                      className="p-1.5 text-zinc-500 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5] rounded-sm hover:bg-zinc-200 dark:hover:bg-[#1e202f] transition-colors"
                      title="Sao chép mật khẩu"
                    >
                      {resetModal.copied ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-[#9ece6a]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setResetModal((p) => ({ ...p, showPassword: !p.showPassword }))}
                      className="p-1.5 text-zinc-500 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5] rounded-sm hover:bg-zinc-200 dark:hover:bg-[#1e202f] transition-colors"
                      title={resetModal.showPassword ? 'Ẩn' : 'Hiện'}
                    >
                      {resetModal.showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                {resetModal.copied && (
                  <p className="text-[11px] text-emerald-700 dark:text-[#9ece6a] flex items-center gap-1">
                    <Check className="w-3 h-3" />
                    <span>Đã sao chép mật khẩu vào clipboard! Hãy gửi cho thành viên.</span>
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-[#292e42]">
                <button
                  type="button"
                  onClick={() =>
                    setResetModal({
                      isOpen: false,
                      user: null,
                      password: '',
                      showPassword: true,
                      copied: false,
                      loading: false,
                      error: '',
                      successMessage: ''
                    })
                  }
                  className="px-3.5 py-1.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-xs font-semibold text-zinc-700 dark:text-[#c0caf5] hover:bg-zinc-100 dark:hover:bg-[#1e202f]"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  disabled={resetModal.loading || !!resetModal.successMessage}
                  onClick={handleConfirmResetPassword}
                  className="px-4 py-1.5 rounded text-xs font-bold bg-amber-600 hover:bg-amber-700 dark:bg-[#e0af68] dark:text-[#1a1b26] text-white disabled:opacity-50"
                >
                  {resetModal.loading ? 'Đang đặt lại...' : 'Xác nhận đặt lại'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. Modal Tạo Người Dùng Mới + Phân Quyền */}
      {createModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <div className="bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#7aa2f7]/60 w-full max-w-xl max-h-[90vh] overflow-y-auto font-mono">
            <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-3.5 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42]">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-[#c0caf5] flex items-center gap-2 uppercase tracking-wider">
                <span className="text-blue-600 dark:text-[#7aa2f7]">$</span>
                <UserPlus className="w-4 h-4 text-blue-600 dark:text-[#7aa2f7]" />
                <span>{lang === 'vi' ? 'Thêm Người Dùng Mới' : 'Create New User'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setCreateModal((prev) => ({ ...prev, isOpen: false }))}
                className="p-1 rounded text-zinc-500 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5] hover:bg-white dark:hover:bg-[#1a1b26]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {createModal.error && (
                <div className="p-3 rounded bg-rose-50 dark:bg-[#f7768e]/10 border border-rose-300 dark:border-[#f7768e]/40 text-xs text-rose-700 dark:text-[#f7768e]">
                  {createModal.error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-[#828bb8] mb-1">
                    Tên đăng nhập *
                  </label>
                  <input
                    type="text"
                    value={createModal.username}
                    onChange={(e) => setCreateModal({ ...createModal, username: e.target.value })}
                    placeholder="vd: editor_kien"
                    className="w-full px-3 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-[#828bb8] mb-1">
                    Email *
                  </label>
                  <input
                    type="email"
                    value={createModal.email}
                    onChange={(e) => setCreateModal({ ...createModal, email: e.target.value })}
                    placeholder="user@domain.com"
                    className="w-full px-3 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-[#828bb8] mb-1">
                    Tên hiển thị
                  </label>
                  <input
                    type="text"
                    value={createModal.display_name}
                    onChange={(e) => setCreateModal({ ...createModal, display_name: e.target.value })}
                    placeholder="Nguyễn Văn A"
                    className="w-full px-3 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-[#828bb8] mb-1">
                    Mật khẩu *
                  </label>
                  <div className="relative">
                    <input
                      type={createModal.showPassword ? 'text' : 'password'}
                      value={createModal.password}
                      onChange={(e) => setCreateModal({ ...createModal, password: e.target.value })}
                      placeholder={lang === 'en' ? 'Minimum 6 characters' : 'Tối thiểu 6 ký tự'}
                      className="w-full pl-3 pr-9 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                    />
                    <button
                      type="button"
                      onClick={() => setCreateModal((p) => ({ ...p, showPassword: !p.showPassword }))}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-[#828bb8]"
                    >
                      {createModal.showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Chọn nhanh vai trò */}
              <div className="space-y-2.5 pt-3 border-t border-zinc-200 dark:border-[#292e42] text-xs">
                <div className="font-bold text-zinc-700 dark:text-[#c0caf5]">Vai trò &amp; Mẫu phân quyền nhanh:</div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setCreateModal((p) => ({
                        ...p,
                        role: 'admin',
                        permissions: ALL_ADMIN_PERMISSIONS.map((x) => x.key)
                      }))
                    }
                    className={`px-3 py-1.5 rounded font-bold border transition-colors ${
                      createModal.role === 'admin'
                        ? 'bg-blue-600 text-white border-blue-600 dark:bg-[#7aa2f7] dark:text-[#1a1b26] dark:border-[#7aa2f7]'
                        : 'border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-700 dark:text-[#c0caf5]'
                    }`}
                  >
                    Admin (Toàn quyền)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateModal((p) => ({ ...p, role: 'user', permissions: [] }))}
                    className={`px-3 py-1.5 rounded font-bold border transition-colors ${
                      createModal.role === 'user' && createModal.permissions.length === 0
                        ? 'bg-zinc-900 text-white dark:bg-[#c0caf5] dark:text-[#1a1b26] border-zinc-900 dark:border-[#c0caf5]'
                        : 'border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-700 dark:text-[#c0caf5]'
                    }`}
                  >
                    User thường (Không có quyền Admin)
                  </button>
                </div>

                <div className="font-bold text-zinc-700 dark:text-[#c0caf5] pt-2">
                  Hoặc tích chọn từng quyền riêng lẻ:
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {ALL_ADMIN_PERMISSIONS.map((perm) => {
                    const checked = createModal.role === 'admin' || createModal.permissions.includes(perm.key);
                    return (
                      <label
                        key={perm.key}
                        className="flex items-center gap-2 p-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] cursor-pointer hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={createModal.role === 'admin'}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...createModal.permissions, perm.key]
                              : createModal.permissions.filter((k) => k !== perm.key);
                            setCreateModal((p) => ({ ...p, role: 'user', permissions: next }));
                          }}
                          className="accent-blue-600 dark:accent-[#7aa2f7] rounded-sm"
                        />
                        <span className="truncate">{lang === 'vi' ? perm.labelVi : perm.labelEn}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-[#292e42]">
                <button
                  type="button"
                  onClick={() => setCreateModal((p) => ({ ...p, isOpen: false }))}
                  className="px-3.5 py-1.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-xs font-semibold text-zinc-700 dark:text-[#c0caf5] hover:bg-zinc-100 dark:hover:bg-[#1e202f]"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  disabled={createModal.loading}
                  onClick={async () => {
                    setCreateModal((p) => ({ ...p, loading: true, error: '' }));
                    try {
                      await userService.createAdminUser({
                        username: createModal.username,
                        email: createModal.email,
                        display_name: createModal.display_name,
                        password: createModal.password,
                        role: createModal.role,
                        permissions: createModal.permissions
                      });
                      showToast?.(lang === 'vi' ? 'Đã tạo tài khoản thành công!' : 'User created!');
                      setCreateModal((p) => ({ ...p, isOpen: false, loading: false }));
                      onRefresh?.();
                    } catch (err) {
                      setCreateModal((p) => ({
                        ...p,
                        loading: false,
                        error: err.response?.data?.message || err.message || 'Lỗi tạo tài khoản'
                      }));
                    }
                  }}
                  className="px-4 py-1.5 rounded text-xs font-bold bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:text-[#1a1b26] text-white disabled:opacity-50"
                >
                  {createModal.loading ? 'Đang tạo...' : 'Tạo tài khoản'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. Modal Phân Quyền Chi Tiết Cho Tài Khoản Hiện Có */}
      {permModal.isOpen && permModal.user && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75">
          <div className="bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#7aa2f7]/60 w-full max-w-xl max-h-[90vh] overflow-y-auto font-mono">
            <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-3.5 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42]">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-[#c0caf5] flex items-center gap-2 uppercase tracking-wider">
                <span className="text-blue-600 dark:text-[#7aa2f7]">$</span>
                <SlidersHorizontal className="w-4 h-4 text-blue-600 dark:text-[#7aa2f7]" />
                <span>Phân quyền cho @{permModal.user.username}</span>
              </h3>
              <button
                type="button"
                onClick={() => setPermModal((p) => ({ ...p, isOpen: false }))}
                className="p-1 rounded text-zinc-500 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5] hover:bg-white dark:hover:bg-[#1a1b26]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {permModal.error && (
                <div className="p-3 rounded bg-rose-50 dark:bg-[#f7768e]/10 border border-rose-300 dark:border-[#f7768e]/40 text-xs text-rose-700 dark:text-[#f7768e]">
                  {permModal.error}
                </div>
              )}

              <div className="space-y-3 text-xs">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setPermModal((p) => ({
                        ...p,
                        role: 'admin',
                        permissions: ALL_ADMIN_PERMISSIONS.map((x) => x.key)
                      }))
                    }
                    className={`px-3 py-1.5 rounded font-bold border transition-colors ${
                      permModal.role === 'admin'
                        ? 'bg-blue-600 text-white border-blue-600 dark:bg-[#7aa2f7] dark:text-[#1a1b26] dark:border-[#7aa2f7]'
                        : 'border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-700 dark:text-[#c0caf5]'
                    }`}
                  >
                    Admin (Toàn quyền)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPermModal((p) => ({ ...p, role: 'user', permissions: [] }))}
                    className={`px-3 py-1.5 rounded font-bold border transition-colors ${
                      permModal.role === 'user' && permModal.permissions.length === 0
                        ? 'bg-zinc-900 text-white dark:bg-[#c0caf5] dark:text-[#1a1b26] border-zinc-900 dark:border-[#c0caf5]'
                        : 'border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-700 dark:text-[#c0caf5]'
                    }`}
                  >
                    User thường (Thu hồi quyền Admin)
                  </button>
                </div>

                <div className="font-bold text-zinc-700 dark:text-[#c0caf5] pt-1">
                  Tích chọn từng quyền riêng lẻ:
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {ALL_ADMIN_PERMISSIONS.map((perm) => {
                    const checked = permModal.role === 'admin' || permModal.permissions.includes(perm.key);
                    return (
                      <label
                        key={perm.key}
                        className="flex items-center gap-2 p-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] cursor-pointer hover:border-blue-600 dark:hover:border-[#7aa2f7] transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={permModal.role === 'admin'}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...permModal.permissions, perm.key]
                              : permModal.permissions.filter((k) => k !== perm.key);
                            setPermModal((p) => ({ ...p, role: 'user', permissions: next }));
                          }}
                          className="accent-blue-600 dark:accent-[#7aa2f7] rounded-sm"
                        />
                        <span className="truncate">{lang === 'vi' ? perm.labelVi : perm.labelEn}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-[#292e42]">
                <button
                  type="button"
                  onClick={() => setPermModal((p) => ({ ...p, isOpen: false }))}
                  className="px-3.5 py-1.5 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-xs font-semibold text-zinc-700 dark:text-[#c0caf5] hover:bg-zinc-100 dark:hover:bg-[#1e202f]"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  disabled={permModal.loading}
                  onClick={async () => {
                    setPermModal((p) => ({ ...p, loading: true, error: '' }));
                    try {
                      await userService.updateUserPermissions(permModal.user.id, {
                        role: permModal.role,
                        permissions: permModal.permissions
                      });
                      showToast?.(lang === 'vi' ? 'Đã cập nhật phân quyền!' : 'Permissions updated!');
                      setPermModal((p) => ({ ...p, isOpen: false, loading: false }));
                      onRefresh?.();
                    } catch (err) {
                      setPermModal((p) => ({
                        ...p,
                        loading: false,
                        error: err.response?.data?.message || err.message || 'Lỗi cập nhật phân quyền'
                      }));
                    }
                  }}
                  className="px-4 py-1.5 rounded text-xs font-bold bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:text-[#1a1b26] text-white disabled:opacity-50"
                >
                  {permModal.loading ? 'Đang lưu...' : 'Lưu phân quyền'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
