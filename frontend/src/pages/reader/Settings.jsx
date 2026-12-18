import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  User, Lock, Palette, BookOpen, ShieldAlert,
  Upload, Trash2, Globe, CheckCircle2,
  AlertCircle, Eye, EyeOff, Save, Download, ChevronRight, Moon, Sun, Monitor, Cpu
} from 'lucide-react';
import { GithubIcon, LinkedinIcon } from '../../components/SocialIcons';
import { useApp } from '../../contexts/AppContext';
import authService from '../../services/authService';
import mediaService from '../../services/mediaService';
import userService from '../../services/userService';
import McpTokensTab from '../admin/components/McpTokensTab';

const SECTIONS = [
  { id: 'profile', labelVi: 'Hồ sơ', labelEn: 'Profile', icon: User, descVi: 'Thông tin cá nhân, ảnh đại diện và liên kết mạng xã hội', descEn: 'Personal information, avatar, and social links' },
  { id: 'security', labelVi: 'Tài khoản & Bảo mật', labelEn: 'Account & Security', icon: Lock, descVi: 'Mật khẩu đăng nhập và thông tin phiên làm việc', descEn: 'Login credentials and active sessions' },
  { id: 'mcp', labelVi: 'MCP & API Tokens', labelEn: 'MCP & API Tokens', icon: Cpu, descVi: 'Tạo token kết nối AI Client (kế thừa đúng quyền tài khoản của bạn)', descEn: 'Manage MCP tokens inheriting your account permissions' },
  { id: 'appearance', labelVi: 'Giao diện & Ngôn ngữ', labelEn: 'Appearance & Language', icon: Palette, descVi: 'Tùy chỉnh chủ đề sáng/tối, ngôn ngữ và cỡ chữ đọc bài', descEn: 'Theme preferences, language, and reading font size' },
  { id: 'reading', labelVi: 'Thư viện & Đọc', labelEn: 'Library & Reading', icon: BookOpen, descVi: 'Lịch sử đọc bài, xóa dữ liệu và tab mặc định', descEn: 'Reading history preferences and cleanup' },
  { id: 'privacy', labelVi: 'Quyền riêng tư & Vùng nguy hiểm', labelEn: 'Privacy & Danger Zone', icon: ShieldAlert, descVi: 'Tải về dữ liệu cá nhân hoặc xóa tài khoản vĩnh viễn', descEn: 'Export data bundle or permanently delete account' }
];

export default function Settings() {
  const { section: sectionParam } = useParams();
  const navigate = useNavigate();
  const { user, updateUserData, theme, setTheme, lang, changeLanguage, readingFontSize, setReadingFontSize, t } = useApp();

  // Active section state
  const activeSection = SECTIONS.some(s => s.id === sectionParam) ? sectionParam : 'profile';

  // Notification / Toast state
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast(prev => ({ ...prev, show: false })), 4000);
  };

  // Profile Form state
  const [profileForm, setProfileForm] = useState({
    display_name: '',
    username: '',
    bio: '',
    location: '',
    website: '',
    github_url: '',
    linkedin_url: '',
    avatar_url: ''
  });
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);

  // Security Form state
  const [pwdForm, setPwdForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [showPwd, setShowPwd] = useState({ current: false, new: false, confirm: false });
  const [pwdSaving, setPwdSaving] = useState(false);

  // Appearance / Settings Form state
  const [settingsForm, setSettingsForm] = useState({
    preferred_theme: 'dark',
    ui_language: 'vi',
    content_language: 'all',
    reading_font_size: 'medium',
    reduce_motion: false,
    record_reading_history: true,
    default_library_tab: 'history'
  });
  const [settingsSaving, setSettingsSaving] = useState(false);

  // Danger Zone Form state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Populate data from user
  useEffect(() => {
    if (user) {
      setProfileForm({
        display_name: user.display_name || user.username || '',
        username: user.username || '',
        bio: user.bio || '',
        location: user.location || '',
        website: user.website || '',
        github_url: user.github_url || '',
        linkedin_url: user.linkedin_url || '',
        avatar_url: user.avatar_url || ''
      });

      const userSettings = user.settings || {};
      setSettingsForm({
        preferred_theme: userSettings.preferred_theme || theme || 'dark',
        ui_language: userSettings.ui_language || lang || 'vi',
        content_language: userSettings.content_language || 'all',
        reading_font_size: userSettings.reading_font_size || 'medium',
        reduce_motion: userSettings.reduce_motion || false,
        record_reading_history: userSettings.record_reading_history !== false,
        default_library_tab: userSettings.default_library_tab || 'history'
      });
    }
  }, [user]);

  // Handle section switch
  const handleSelectSection = (id) => {
    navigate(`/settings/${id}`);
  };

  // Avatar Upload Handler
  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      showToast(lang === 'vi' ? 'Dung lượng ảnh tối đa là 2MB.' : 'Maximum image size is 2MB.', 'error');
      return;
    }

    try {
      setAvatarUploading(true);
      const formData = new FormData();
      formData.append('file', file);
      const res = await mediaService.uploadUserImage(formData);
      const dataObj = res?.data?.data || res?.data || res;
      const uploadedUrl = dataObj?.file_url || dataObj?.url;

      if (uploadedUrl) {
        setProfileForm(prev => ({ ...prev, avatar_url: uploadedUrl }));
        showToast(lang === 'vi' ? 'Đã tải ảnh đại diện lên thành công!' : 'Avatar uploaded successfully!');
      } else {
        throw new Error(res?.message || 'Upload failed');
      }
    } catch (err) {
      showToast(err.response?.data?.message || (lang === 'vi' ? 'Tải ảnh thất bại.' : 'Failed to upload avatar.'), 'error');
    } finally {
      setAvatarUploading(false);
    }
  };

  // Remove Avatar Handler
  const handleRemoveAvatar = () => {
    setProfileForm(prev => ({ ...prev, avatar_url: '' }));
  };

  // Save Profile Handler
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!profileForm.display_name.trim()) {
      showToast(lang === 'vi' ? 'Tên hiển thị không được để trống.' : 'Display name cannot be empty.', 'error');
      return;
    }
    if (profileForm.display_name.length < 2 || profileForm.display_name.length > 50) {
      showToast(lang === 'vi' ? 'Tên hiển thị phải từ 2 đến 50 ký tự.' : 'Display name must be between 2 and 50 characters.', 'error');
      return;
    }

    try {
      setProfileSaving(true);
      const res = await authService.updateProfile(profileForm);
      const isSuccess = res?.success || res?.data?.success;
      const userData = res?.data?.data || res?.data || res;

      if (isSuccess) {
        updateUserData(userData);
        showToast(lang === 'vi' ? 'Hồ sơ cá nhân đã được lưu thành công!' : 'Profile updated successfully!');
      } else {
        showToast(res?.message || res?.data?.message || 'Update failed', 'error');
      }
    } catch (err) {
      showToast(err?.message || err?.response?.data?.message || (lang === 'vi' ? 'Lỗi khi cập nhật hồ sơ.' : 'Error updating profile.'), 'error');
    } finally {
      setProfileSaving(false);
    }
  };

  // Change Password Handler
  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!pwdForm.currentPassword) {
      showToast(lang === 'vi' ? 'Vui lòng nhập mật khẩu hiện tại.' : 'Please enter current password.', 'error');
      return;
    }
    if (pwdForm.newPassword.length < 8) {
      showToast(lang === 'vi' ? 'Mật khẩu mới phải có tối thiểu 8 ký tự.' : 'New password must be at least 8 characters.', 'error');
      return;
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      showToast(lang === 'vi' ? 'Mật khẩu xác nhận không khớp.' : 'Confirm password does not match.', 'error');
      return;
    }

    try {
      setPwdSaving(true);
      const res = await authService.changePassword({
        current_password: pwdForm.currentPassword,
        new_password: pwdForm.newPassword
      });
      const isSuccess = res?.success || res?.data?.success;
      if (isSuccess) {
        showToast(lang === 'vi' ? 'Đổi mật khẩu thành công!' : 'Password changed successfully!');
        setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      } else {
        showToast(res?.message || res?.data?.message || 'Error', 'error');
      }
    } catch (err) {
      showToast(err?.message || err?.response?.data?.message || (lang === 'vi' ? 'Lỗi khi đổi mật khẩu.' : 'Failed to change password.'), 'error');
    } finally {
      setPwdSaving(false);
    }
  };

  // Save Settings Handler
  const handleSaveSettings = async (partialSettings) => {
    const updated = { ...settingsForm, ...partialSettings };
    setSettingsForm(updated);

    // Apply immediate UI changes
    if (partialSettings.preferred_theme) {
      setTheme(partialSettings.preferred_theme);
    }
    if (partialSettings.ui_language) {
      changeLanguage(partialSettings.ui_language);
    }
    if (partialSettings.reading_font_size) {
      setReadingFontSize(partialSettings.reading_font_size);
    }

    try {
      setSettingsSaving(true);
      const res = await authService.updateSettings(updated);
      const isSuccess = res?.success || res?.data?.success;
      const userData = res?.data?.data || res?.data || res;
      if (isSuccess) {
        updateUserData(userData);
        showToast(lang === 'vi' ? 'Cài đặt đã được lưu.' : 'Settings saved successfully.');
      }
    } catch (err) {
      showToast(err?.message || err?.response?.data?.message || (lang === 'vi' ? 'Lỗi khi lưu cài đặt.' : 'Error saving settings.'), 'error');
    } finally {
      setSettingsSaving(false);
    }
  };

  // Export Data Handler
  const handleExportData = async () => {
    try {
      setExporting(true);
      const res = await authService.exportData();
      const isSuccess = res?.success || res?.data?.success;
      const exportDataObj = res?.data?.data || res?.data;

      if (isSuccess && exportDataObj) {
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(exportDataObj, null, 2));
        const downloadAnchor = document.createElement('a');
        downloadAnchor.setAttribute("href", dataStr);
        downloadAnchor.setAttribute("download", `allinoneblog_user_data_${user.username || 'export'}.json`);
        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();
        downloadAnchor.remove();
        showToast(lang === 'vi' ? 'Đã tải xuống gói dữ liệu cá nhân!' : 'Personal data package downloaded!');
      }
    } catch (err) {
      showToast(lang === 'vi' ? 'Lỗi khi trích xuất dữ liệu.' : 'Failed to export data.', 'error');
    } finally {
      setExporting(false);
    }
  };

  // Delete Account Handler
  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== 'XÓA' && deleteConfirmText !== 'DELETE') {
      showToast(lang === 'vi' ? 'Vui lòng gõ chữ XÓA để xác nhận.' : 'Please type DELETE to confirm.', 'error');
      return;
    }
    if (!deletePassword) {
      showToast(lang === 'vi' ? 'Vui lòng nhập mật khẩu tài khoản.' : 'Please enter your password.', 'error');
      return;
    }

    try {
      setDeleting(true);
      const res = await authService.deleteAccount({ password: deletePassword });
      const isSuccess = res?.success || res?.data?.success;
      if (isSuccess) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/';
      }
    } catch (err) {
      showToast(err?.message || err?.response?.data?.message || (lang === 'vi' ? 'Không thể xóa tài khoản.' : 'Failed to delete account.'), 'error');
      setDeleting(false);
    }
  };

  // Password strength calculation
  const getPasswordStrength = (pwd) => {
    if (!pwd) return { score: 0, label: '', color: 'bg-zinc-700' };
    let score = 0;
    if (pwd.length >= 8) score += 1;
    if (pwd.length >= 12) score += 1;
    if (/[A-Z]/.test(pwd)) score += 1;
    if (/[0-9]/.test(pwd)) score += 1;
    if (/[^A-Za-z0-9]/.test(pwd)) score += 1;

    if (score <= 2) return { score: 1, label: lang === 'vi' ? 'Yếu' : 'Weak', color: 'bg-rose-600 dark:bg-[#f7768e]' };
    if (score <= 4) return { score: 2, label: lang === 'vi' ? 'Trung bình' : 'Medium', color: 'bg-amber-600 dark:bg-[#e0af68]' };
    return { score: 3, label: lang === 'vi' ? 'Mạnh' : 'Strong', color: 'bg-emerald-600 dark:bg-[#9ece6a]' };
  };

  const pwdStrength = getPasswordStrength(pwdForm.newPassword);

  if (!user) {
    return (
      <div className="py-20 text-center max-w-md mx-auto font-mono">
        <div className="p-8 rounded bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42]">
          <Lock className="w-10 h-10 mx-auto text-amber-600 dark:text-[#e0af68] mb-4" />
          <h2 className="text-lg font-bold text-zinc-900 dark:text-[#c0caf5] mb-2">
            [401] {lang === 'vi' ? 'Vui lòng đăng nhập' : 'Authentication Required'}
          </h2>
          <p className="text-zinc-600 dark:text-[#828bb8] text-xs mb-6">
            {lang === 'vi' ? 'Bạn cần đăng nhập để truy cập và quản lý cài đặt tài khoản.' : 'Please sign in to access and manage your settings.'}
          </p>
          <Link
            to="/login"
            className="inline-flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:text-[#1a1b26] text-white text-xs font-bold rounded transition-colors"
          >
            $ ssh {lang === 'vi' ? 'Đăng nhập ngay' : 'Sign in now'}
          </Link>
        </div>
      </div>
    );
  }

  const currentSectionMeta = SECTIONS.find(s => s.id === activeSection);

  return (
    <div className="py-8 pb-16 max-w-6xl mx-auto font-mono">
      {/* Toast Notification */}
      {toast.show && (
        <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded text-xs font-bold border transition-all ${
          toast.type === 'error'
            ? 'bg-rose-50 dark:bg-[#24283b] border-rose-500 dark:border-[#f7768e] text-rose-700 dark:text-[#f7768e]'
            : 'bg-emerald-50 dark:bg-[#24283b] border-emerald-500 dark:border-[#9ece6a] text-emerald-700 dark:text-[#9ece6a]'
        }`}>
          {toast.type === 'error' ? <AlertCircle className="w-4 h-4 flex-shrink-0" /> : <CheckCircle2 className="w-4 h-4 flex-shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Terminal Header */}
      <div className="mb-8 space-y-2 border-b border-zinc-300 dark:border-[#292e42] pb-6">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-zinc-100 dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] text-xs">
          <span className="text-emerald-700 dark:text-[#9ece6a] font-bold">$</span>
          <span className="text-blue-700 dark:text-[#7aa2f7] font-semibold">cat ~/.config/settings</span>
          <span className="text-zinc-500 dark:text-[#828bb8]">[{activeSection}]</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-[#c0caf5]">
          {lang === 'vi' ? 'Cài đặt hệ thống' : 'Account Settings'}
        </h1>
        <p className="text-xs sm:text-sm text-zinc-600 dark:text-[#828bb8]">
          {lang === 'vi' ? 'Quản lý thông tin tài khoản, tùy chọn giao diện, bảo mật và quyền riêng tư cá nhân.' : 'Manage your profile details, interface preferences, security credentials, and data privacy.'}
        </p>
      </div>

      {/* Main Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

        {/* Left Sidebar Navigation */}
        <div className="lg:col-span-3 space-y-1">
          <nav className="bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#292e42] p-2 space-y-1">
            {SECTIONS.map((sec) => {
              const Icon = sec.icon;
              const isActive = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  onClick={() => handleSelectSection(sec.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded text-left text-xs font-semibold transition-colors border ${
                    isActive
                      ? 'bg-blue-50 dark:bg-[#7aa2f7]/15 text-blue-700 dark:text-[#7aa2f7] border-blue-300 dark:border-[#7aa2f7]/50 font-bold'
                      : 'border-transparent text-zinc-600 dark:text-[#828bb8] hover:text-zinc-900 dark:hover:text-[#c0caf5] hover:bg-zinc-100 dark:hover:bg-[#1a1b26]'
                  }`}
                >
                  <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-blue-600 dark:text-[#7aa2f7]' : 'text-zinc-400 dark:text-[#828bb8]'}`} />
                  <span className="truncate">{lang === 'vi' ? sec.labelVi : sec.labelEn}</span>
                  {isActive && <ChevronRight className="w-3.5 h-3.5 ml-auto text-blue-600 dark:text-[#7aa2f7] shrink-0" />}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right Content Area */}
        <div className="lg:col-span-9 space-y-6">

          {/* 1. PROFILE SECTION */}
          {activeSection === 'profile' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* Form Col */}
              <div className="xl:col-span-7 bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#292e42] overflow-hidden">
                <div className="px-5 py-3.5 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42]">
                  <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-[#c0caf5]">
                    {lang === 'vi' ? 'Hồ sơ cá nhân' : 'Public Profile'}
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-[#828bb8] mt-0.5">
                    {lang === 'vi' ? 'Thông tin này sẽ được hiển thị công khai trên bài viết và bình luận của bạn.' : 'This info will be displayed publicly on your articles and comments.'}
                  </p>
                </div>

                <form onSubmit={handleSaveProfile} className="p-6 space-y-5">
                  {/* Avatar Upload */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-[#828bb8] mb-2">
                      {lang === 'vi' ? 'Ảnh đại diện (Avatar)' : 'Profile Avatar'}
                    </label>
                    <div className="flex items-center gap-4">
                      <div className="relative w-16 h-16 rounded overflow-hidden bg-zinc-100 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] flex items-center justify-center flex-shrink-0">
                        {profileForm.avatar_url ? (
                          <img src={profileForm.avatar_url} alt="Avatar" className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-xl font-bold text-blue-600 dark:text-[#7aa2f7] uppercase">
                            {profileForm.display_name?.charAt(0) || user.username?.charAt(0) || 'U'}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="cursor-pointer inline-flex items-center gap-2 px-3 py-1.5 text-xs font-bold rounded bg-blue-50 hover:bg-blue-100 dark:bg-[#7aa2f7]/15 dark:hover:bg-[#7aa2f7]/25 text-blue-700 dark:text-[#7aa2f7] border border-blue-300 dark:border-[#7aa2f7]/40 transition-colors">
                          <Upload className="w-3.5 h-3.5" />
                          <span>{avatarUploading ? (lang === 'vi' ? 'Đang tải...' : 'Uploading...') : (lang === 'vi' ? 'Tải ảnh mới' : 'Upload photo')}</span>
                          <input
                            type="file"
                            accept="image/png, image/jpeg, image/webp"
                            onChange={handleAvatarChange}
                            disabled={avatarUploading}
                            className="hidden"
                          />
                        </label>
                        {profileForm.avatar_url && (
                          <button
                            type="button"
                            onClick={handleRemoveAvatar}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded bg-zinc-100 hover:bg-rose-50 dark:bg-[#1a1b26] dark:hover:bg-[#f7768e]/15 text-zinc-700 hover:text-rose-600 dark:text-[#c0caf5] dark:hover:text-[#f7768e] border border-zinc-300 dark:border-[#292e42] transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{lang === 'vi' ? 'Xóa ảnh' : 'Remove'}</span>
                          </button>
                        )}
                        <span className="text-[11px] text-zinc-500 dark:text-[#828bb8] block w-full mt-0.5">
                          {lang === 'vi' ? 'Hỗ trợ PNG, JPG, WebP tối đa 2MB.' : 'Supports PNG, JPG, WebP up to 2MB.'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Display Name */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-[#828bb8] mb-1.5">
                      {lang === 'vi' ? 'Tên hiển thị' : 'Display Name'} <span className="text-rose-500 dark:text-[#f7768e]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={profileForm.display_name}
                      onChange={(e) => setProfileForm(p => ({ ...p, display_name: e.target.value }))}
                      placeholder={lang === 'vi' ? 'Ví dụ: Đỗ Trí Kiên' : 'e.g. John Doe'}
                      className="w-full px-3.5 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] text-xs sm:text-sm focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                    />
                  </div>

                  {/* Username */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-[#828bb8] mb-1.5">
                      {lang === 'vi' ? 'Tên đăng nhập (Username)' : 'Username'}
                    </label>
                    <div className="relative flex items-center">
                      <span className="absolute left-3.5 text-zinc-400 dark:text-[#828bb8] text-sm">@</span>
                      <input
                        type="text"
                        value={profileForm.username}
                        onChange={(e) => setProfileForm(p => ({ ...p, username: e.target.value }))}
                        className="w-full pl-8 pr-3.5 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] text-xs sm:text-sm focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                      />
                    </div>
                    <p className="text-[11px] text-amber-700 dark:text-[#e0af68] mt-1">
                      {lang === 'vi' ? '[!] Thay đổi username sẽ làm thay đổi link hồ sơ và định danh đăng nhập của bạn.' : '[!] Changing username affects your public profile link and login credentials.'}
                    </p>
                  </div>

                  {/* Bio */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-[#828bb8]">
                        {lang === 'vi' ? 'Giới thiệu ngắn (Bio)' : 'Short Bio'}
                      </label>
                      <span className={`text-[11px] ${profileForm.bio.length > 160 ? 'text-rose-600 dark:text-[#f7768e] font-bold' : 'text-zinc-500 dark:text-[#828bb8]'}`}>
                        [{profileForm.bio.length}/160]
                      </span>
                    </div>
                    <textarea
                      rows={3}
                      maxLength={160}
                      value={profileForm.bio}
                      onChange={(e) => setProfileForm(p => ({ ...p, bio: e.target.value }))}
                      placeholder={lang === 'vi' ? 'Chia sẻ đôi dòng về bản thân, chuyên môn hoặc định hướng phát triển...' : 'A brief description about your expertise or interests...'}
                      className="w-full px-3.5 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] text-xs sm:text-sm focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7] resize-none"
                    />
                  </div>

                  {/* Location & Occupation */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-[#828bb8] mb-1.5">
                      {lang === 'vi' ? 'Địa điểm / Nghề nghiệp' : 'Location / Role'}
                    </label>
                    <input
                      type="text"
                      value={profileForm.location}
                      onChange={(e) => setProfileForm(p => ({ ...p, location: e.target.value }))}
                      placeholder={lang === 'vi' ? 'Hà Nội, Việt Nam • DevOps / Full-Stack Engineer' : 'San Francisco, CA • Software Engineer'}
                      className="w-full px-3.5 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] text-xs sm:text-sm focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                    />
                  </div>

                  {/* Social Links */}
                  <div className="space-y-3 pt-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-[#828bb8]">
                      {lang === 'vi' ? 'Liên kết mạng xã hội' : 'Social Profiles'}
                    </label>

                    <div className="flex items-center gap-2">
                      <div className="w-9 h-9 rounded bg-zinc-100 dark:bg-[#1a1b26] flex items-center justify-center text-zinc-500 dark:text-[#828bb8] flex-shrink-0 border border-zinc-300 dark:border-[#292e42]">
                        <Globe className="w-4 h-4" />
                      </div>
                      <input
                        type="url"
                        value={profileForm.website}
                        onChange={(e) => setProfileForm(p => ({ ...p, website: e.target.value }))}
                        placeholder="Website / Portfolio URL"
                        className="w-full px-3.5 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] text-xs sm:text-sm focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="w-9 h-9 rounded bg-zinc-100 dark:bg-[#1a1b26] flex items-center justify-center text-zinc-500 dark:text-[#828bb8] flex-shrink-0 border border-zinc-300 dark:border-[#292e42]">
                        <GithubIcon className="w-4 h-4" />
                      </div>
                      <input
                        type="url"
                        value={profileForm.github_url}
                        onChange={(e) => setProfileForm(p => ({ ...p, github_url: e.target.value }))}
                        placeholder="https://github.com/username"
                        className="w-full px-3.5 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] text-xs sm:text-sm focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="w-9 h-9 rounded bg-zinc-100 dark:bg-[#1a1b26] flex items-center justify-center text-zinc-500 dark:text-[#828bb8] flex-shrink-0 border border-zinc-300 dark:border-[#292e42]">
                        <LinkedinIcon className="w-4 h-4" />
                      </div>
                      <input
                        type="url"
                        value={profileForm.linkedin_url}
                        onChange={(e) => setProfileForm(p => ({ ...p, linkedin_url: e.target.value }))}
                        placeholder="https://linkedin.com/in/username"
                        className="w-full px-3.5 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] text-xs sm:text-sm focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                      />
                    </div>
                  </div>

                  {/* Submit Button */}
                  <div className="pt-4 border-t border-dashed border-zinc-300 dark:border-[#292e42] flex justify-end">
                    <button
                      type="submit"
                      disabled={profileSaving}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:hover:bg-[#7aa2f7]/90 text-white dark:text-[#1a1b26] text-xs font-bold transition-colors disabled:opacity-50"
                    >
                      <Save className="w-4 h-4" />
                      <span>{profileSaving ? (lang === 'vi' ? 'Đang lưu...' : 'Saving...') : (lang === 'vi' ? 'Lưu hồ sơ' : 'Save Profile')}</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* Live Preview Card Col */}
              <div className="xl:col-span-5 space-y-4">
                <div className="bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#292e42] overflow-hidden sticky top-20">
                  <div className="flex items-center justify-between px-4 py-2.5 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42]">
                    <span className="text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-[#828bb8]">
                      {lang === 'vi' ? 'Xem trước hồ sơ' : 'Live Profile Card'}
                    </span>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-sm text-[10px] font-bold bg-emerald-50 dark:bg-[#9ece6a]/15 text-emerald-700 dark:text-[#9ece6a] border border-emerald-300 dark:border-[#9ece6a]/40">
                      [Live]
                    </span>
                  </div>

                  <div className="p-6 text-center">
                    <div className="w-20 h-20 rounded mx-auto overflow-hidden bg-zinc-100 dark:bg-[#1a1b26] border border-blue-600/50 dark:border-[#7aa2f7]/60 flex items-center justify-center mb-3">
                      {profileForm.avatar_url ? (
                        <img src={profileForm.avatar_url} alt="Preview" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-2xl font-bold text-blue-600 dark:text-[#7aa2f7] uppercase">
                          {profileForm.display_name?.charAt(0) || user.username?.charAt(0) || 'U'}
                        </span>
                      )}
                    </div>
                    <h3 className="font-bold text-base text-zinc-900 dark:text-[#c0caf5]">
                      {profileForm.display_name || user.username}
                    </h3>
                    <p className="text-xs text-blue-600 dark:text-[#7aa2f7] font-bold">
                      @{profileForm.username || user.username}
                    </p>
                    {profileForm.location && (
                      <p className="text-xs text-zinc-500 dark:text-[#828bb8] mt-1">
                        [{profileForm.location}]
                      </p>
                    )}
                    <p className="text-xs text-zinc-600 dark:text-[#828bb8] mt-3 px-2 line-clamp-3 italic">
                      "{profileForm.bio || (lang === 'vi' ? 'Chưa cập nhật giới thiệu cá nhân.' : 'No bio provided yet.')}"
                    </p>

                    <div className="flex items-center justify-center gap-3 mt-4 pt-4 border-t border-dashed border-zinc-300 dark:border-[#292e42]">
                      {profileForm.website && (
                        <a href={profileForm.website} target="_blank" rel="noreferrer" className="p-2 rounded bg-zinc-100 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-zinc-600 dark:text-[#828bb8] hover:text-blue-600 dark:hover:text-[#7aa2f7] transition-colors">
                          <Globe className="w-4 h-4" />
                        </a>
                      )}
                      {profileForm.github_url && (
                        <a href={profileForm.github_url} target="_blank" rel="noreferrer" className="p-2 rounded bg-zinc-100 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-zinc-600 dark:text-[#828bb8] hover:text-blue-600 dark:hover:text-[#7aa2f7] transition-colors">
                          <GithubIcon className="w-4 h-4" />
                        </a>
                      )}
                      {profileForm.linkedin_url && (
                        <a href={profileForm.linkedin_url} target="_blank" rel="noreferrer" className="p-2 rounded bg-zinc-100 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] text-zinc-600 dark:text-[#828bb8] hover:text-blue-600 dark:hover:text-[#7aa2f7] transition-colors">
                          <LinkedinIcon className="w-4 h-4" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. SECURITY SECTION */}
          {activeSection === 'security' && (
            <div className="space-y-6">
              {/* Account Credentials */}
              <div className="bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#292e42] overflow-hidden">
                <div className="px-5 py-3.5 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42]">
                  <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-[#c0caf5]">
                    {lang === 'vi' ? 'Thông tin đăng nhập & Email' : 'Account Credentials'}
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-[#828bb8] mt-0.5">
                    {lang === 'vi' ? 'Quản lý địa chỉ email nhận thông báo và bảo mật tài khoản.' : 'Manage your email and security status.'}
                  </p>
                </div>

                <div className="p-6 space-y-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-[#828bb8] mb-1.5">
                      Email
                    </label>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                      <input
                        type="email"
                        readOnly
                        value={user.email}
                        className="flex-1 px-3.5 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-100 dark:bg-[#1a1b26] text-zinc-600 dark:text-[#828bb8] text-xs sm:text-sm cursor-not-allowed"
                      />
                      <span className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded text-xs font-bold bg-emerald-50 dark:bg-[#9ece6a]/15 text-emerald-700 dark:text-[#9ece6a] border border-emerald-300 dark:border-[#9ece6a]/40">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>[{lang === 'vi' ? 'Đã xác thực' : 'Verified'}]</span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Change Password */}
              <div className="bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#292e42] overflow-hidden">
                <div className="px-5 py-3.5 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42]">
                  <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-[#c0caf5]">
                    {lang === 'vi' ? 'Đổi mật khẩu' : 'Change Password'}
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-[#828bb8] mt-0.5">
                    {lang === 'vi' ? 'Khuyến khích sử dụng mật khẩu mạnh dài ít nhất 8 ký tự kèm chữ hoa, số và ký tự đặc biệt.' : 'Use a strong password with letters, numbers, and symbols.'}
                  </p>
                </div>

                <form onSubmit={handleChangePassword} className="p-6 space-y-4 max-w-lg">
                  {/* Current Password */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-[#828bb8] mb-1.5">
                      {lang === 'vi' ? 'Mật khẩu hiện tại' : 'Current Password'}
                    </label>
                    <div className="relative">
                      <input
                        type={showPwd.current ? 'text' : 'password'}
                        required
                        value={pwdForm.currentPassword}
                        onChange={(e) => setPwdForm(p => ({ ...p, currentPassword: e.target.value }))}
                        className="w-full pl-3.5 pr-10 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] text-xs sm:text-sm focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPwd(p => ({ ...p, current: !p.current }))}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-[#828bb8] hover:text-zinc-700 dark:hover:text-[#c0caf5]"
                      >
                        {showPwd.current ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* New Password */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-[#828bb8] mb-1.5">
                      {lang === 'vi' ? 'Mật khẩu mới (tối thiểu 8 ký tự)' : 'New Password (min 8 characters)'}
                    </label>
                    <div className="relative">
                      <input
                        type={showPwd.new ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={pwdForm.newPassword}
                        onChange={(e) => setPwdForm(p => ({ ...p, newPassword: e.target.value }))}
                        className="w-full pl-3.5 pr-10 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] text-xs sm:text-sm focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPwd(p => ({ ...p, new: !p.new }))}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-[#828bb8] hover:text-zinc-700 dark:hover:text-[#c0caf5]"
                      >
                        {showPwd.new ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    {/* Password Strength Meter */}
                    {pwdForm.newPassword && (
                      <div className="mt-2 space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-zinc-500 dark:text-[#828bb8]">{lang === 'vi' ? 'Độ mạnh mật khẩu:' : 'Password strength:'}</span>
                          <span className="font-bold text-zinc-800 dark:text-[#c0caf5]">[{pwdStrength.label}]</span>
                        </div>
                        <div className="w-full h-2 bg-zinc-200 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] rounded-sm overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 ${pwdStrength.color}`}
                            style={{ width: `${(pwdStrength.score / 3) * 100}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Confirm Password */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-[#828bb8] mb-1.5">
                      {lang === 'vi' ? 'Xác nhận mật khẩu mới' : 'Confirm New Password'}
                    </label>
                    <div className="relative">
                      <input
                        type={showPwd.confirm ? 'text' : 'password'}
                        required
                        value={pwdForm.confirmPassword}
                        onChange={(e) => setPwdForm(p => ({ ...p, confirmPassword: e.target.value }))}
                        className="w-full pl-3.5 pr-10 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] text-xs sm:text-sm focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPwd(p => ({ ...p, confirm: !p.confirm }))}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-[#828bb8] hover:text-zinc-700 dark:hover:text-[#c0caf5]"
                      >
                        {showPwd.confirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="pt-3">
                    <button
                      type="submit"
                      disabled={pwdSaving}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:hover:bg-[#7aa2f7]/90 text-white dark:text-[#1a1b26] text-xs font-bold transition-colors disabled:opacity-50"
                    >
                      <Lock className="w-4 h-4" />
                      <span>{pwdSaving ? (lang === 'vi' ? 'Đang cập nhật...' : 'Updating...') : (lang === 'vi' ? 'Cập nhật mật khẩu' : 'Update Password')}</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* Active Sessions */}
              <div className="bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#292e42] overflow-hidden">
                <div className="px-5 py-3.5 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42]">
                  <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-[#c0caf5]">
                    {lang === 'vi' ? 'Phiên đăng nhập hiện tại' : 'Active Sessions'}
                  </h2>
                </div>

                <div className="p-5">
                  <div className="flex items-center justify-between p-3.5 rounded bg-zinc-50 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42]">
                    <div className="flex items-center gap-3">
                      <Monitor className="w-5 h-5 text-blue-600 dark:text-[#7aa2f7]" />
                      <div>
                        <p className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-[#c0caf5]">
                          {navigator.userAgent.includes('Windows') ? 'Windows PC' : 'Web Browser'} • Chrome / Edge
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-[#828bb8]">
                          {lang === 'vi' ? 'Đang hoạt động trên thiết bị này' : 'Currently active on this device'}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-sm text-[10px] font-bold bg-emerald-50 dark:bg-[#9ece6a]/15 text-emerald-700 dark:text-[#9ece6a] border border-emerald-300 dark:border-[#9ece6a]/40">
                      [{lang === 'vi' ? 'Trực tuyến' : 'Online'}]
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 3. APPEARANCE SECTION */}
          {activeSection === 'appearance' && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#292e42] overflow-hidden">
                <div className="px-5 py-3.5 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42]">
                  <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-[#c0caf5]">
                    {lang === 'vi' ? 'Chủ đề giao diện' : 'Interface Theme'}
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-[#828bb8] mt-0.5">
                    {lang === 'vi' ? 'Chọn phong cách hiển thị sáng hoặc tối phù hợp với mắt của bạn.' : 'Select light or dark mode for reading comfort.'}
                  </p>
                </div>

                <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Dark Theme Option */}
                  <button
                    type="button"
                    onClick={() => handleSaveSettings({ preferred_theme: 'dark' })}
                    className={`cursor-pointer p-4 rounded border text-left transition-colors ${
                      theme === 'dark'
                        ? 'border-blue-600 dark:border-[#7aa2f7] bg-blue-50/40 dark:bg-[#7aa2f7]/10'
                        : 'border-zinc-300 dark:border-[#292e42] hover:border-zinc-400 dark:hover:border-[#828bb8]'
                    }`}
                  >
                    <div className="h-20 rounded bg-[#1a1b26] p-2.5 flex flex-col justify-between mb-3 border border-[#292e42]">
                      <div className="flex items-center gap-1.5">
                        <div className="w-2 h-2 rounded-full bg-[#f7768e]" />
                        <div className="w-2 h-2 rounded-full bg-[#e0af68]" />
                        <div className="w-2 h-2 rounded-full bg-[#9ece6a]" />
                      </div>
                      <div className="space-y-1">
                        <div className="w-3/4 h-2 bg-[#24283b] rounded-sm" />
                        <div className="w-1/2 h-2 bg-[#292e42] rounded-sm" />
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Moon className="w-4 h-4 text-[#7aa2f7]" />
                        <span className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-[#c0caf5]">
                          {lang === 'vi' ? 'Giao diện Tối (Tokyo Night)' : 'Dark Mode (Tokyo Night)'}
                        </span>
                      </div>
                      {theme === 'dark' && <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-[#7aa2f7]" />}
                    </div>
                  </button>

                  {/* Light Theme Option */}
                  <button
                    type="button"
                    onClick={() => handleSaveSettings({ preferred_theme: 'light' })}
                    className={`cursor-pointer p-4 rounded border text-left transition-colors ${
                      theme === 'light'
                        ? 'border-blue-600 dark:border-[#7aa2f7] bg-blue-50/40 dark:bg-[#7aa2f7]/10'
                        : 'border-zinc-300 dark:border-[#292e42] hover:border-zinc-400 dark:hover:border-[#828bb8]'
                    }`}
                  >
                    <div className="h-20 rounded bg-zinc-50 p-2.5 flex flex-col justify-between mb-3 border border-zinc-300">
                      <div className="flex items-center gap-1.5">
                        <div className="w-2 h-2 rounded-full bg-rose-500" />
                        <div className="w-2 h-2 rounded-full bg-amber-500" />
                        <div className="w-2 h-2 rounded-full bg-emerald-500" />
                      </div>
                      <div className="space-y-1">
                        <div className="w-3/4 h-2 bg-zinc-200 rounded-sm" />
                        <div className="w-1/2 h-2 bg-zinc-300 rounded-sm" />
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Sun className="w-4 h-4 text-amber-600 dark:text-[#e0af68]" />
                        <span className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-[#c0caf5]">
                          {lang === 'vi' ? 'Giao diện Sáng (Paper Terminal)' : 'Light Mode (Paper Terminal)'}
                        </span>
                      </div>
                      {theme === 'light' && <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-[#7aa2f7]" />}
                    </div>
                  </button>
                </div>
              </div>

              {/* Language Settings */}
              <div className="bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#292e42] overflow-hidden">
                <div className="px-5 py-3.5 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42]">
                  <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-[#c0caf5]">
                    {lang === 'vi' ? 'Ngôn ngữ giao diện' : 'Interface Language'}
                  </h2>
                </div>

                <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => handleSaveSettings({ ui_language: 'vi' })}
                    className={`flex items-center justify-between p-3.5 rounded border text-left text-xs sm:text-sm transition-colors ${
                      lang === 'vi'
                        ? 'border-blue-600 dark:border-[#7aa2f7] bg-blue-50/40 dark:bg-[#7aa2f7]/15 text-blue-700 dark:text-[#7aa2f7] font-bold'
                        : 'border-zinc-300 dark:border-[#292e42] text-zinc-700 dark:text-[#c0caf5] hover:border-zinc-400'
                    }`}
                  >
                    <span>Tiếng Việt (VI)</span>
                    {lang === 'vi' && <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-[#7aa2f7]" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSaveSettings({ ui_language: 'en' })}
                    className={`flex items-center justify-between p-3.5 rounded border text-left text-xs sm:text-sm transition-colors ${
                      lang === 'en'
                        ? 'border-blue-600 dark:border-[#7aa2f7] bg-blue-50/40 dark:bg-[#7aa2f7]/15 text-blue-700 dark:text-[#7aa2f7] font-bold'
                        : 'border-zinc-300 dark:border-[#292e42] text-zinc-700 dark:text-[#c0caf5] hover:border-zinc-400'
                    }`}
                  >
                    <span>English (EN)</span>
                    {lang === 'en' && <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-[#7aa2f7]" />}
                  </button>
                </div>
              </div>

              {/* Reading Font Size */}
              <div className="bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#292e42] overflow-hidden">
                <div className="px-5 py-3.5 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42]">
                  <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-[#c0caf5]">
                    {lang === 'vi' ? 'Cỡ chữ đọc bài viết' : 'Reading Font Size'}
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-[#828bb8] mt-0.5">
                    {lang === 'vi' ? 'Áp dụng cho nội dung toàn bộ bài viết trên blog khi bạn đọc.' : 'Applies to article content across all blog posts.'}
                  </p>
                </div>

                <div className="p-6">
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { id: 'small', labelVi: 'Nhỏ (15px)', labelEn: 'Small' },
                      { id: 'medium', labelVi: 'Chuẩn (16px)', labelEn: 'Medium' },
                      { id: 'large', labelVi: 'Lớn (18px)', labelEn: 'Large' }
                    ].map(opt => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSaveSettings({ reading_font_size: opt.id })}
                        className={`py-2.5 rounded border text-center text-xs sm:text-sm font-bold transition-colors ${
                          (settingsForm.reading_font_size || readingFontSize) === opt.id
                            ? 'border-blue-600 dark:border-[#7aa2f7] bg-blue-50/40 dark:bg-[#7aa2f7]/15 text-blue-700 dark:text-[#7aa2f7]'
                            : 'border-zinc-300 dark:border-[#292e42] text-zinc-600 dark:text-[#828bb8] hover:border-zinc-400 dark:hover:border-[#828bb8]'
                        }`}
                      >
                        {lang === 'vi' ? opt.labelVi : opt.labelEn}
                      </button>
                    ))}
                  </div>

                  {/* Live Preview of Reading Font Size - MUST keep .blog-content-preview working */}
                  <div className="mt-4 p-4 rounded bg-zinc-50 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42]">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-[#828bb8] block mb-1.5">
                      {lang === 'vi' ? 'Xem trước nội dung đọc thử' : 'Reading Preview'}
                    </span>
                    <p className="text-zinc-700 dark:text-[#c0caf5] transition-all blog-content-preview">
                      {lang === 'vi'
                        ? 'Đây là kích thước văn bản mẫu khi bạn đọc bài viết trên AllinOneBlog. Cỡ chữ và khoảng cách dòng được tối ưu để mắt luôn thoải mái.'
                        : 'This is sample text demonstrating the font size when reading articles on AllinOneBlog. Typography is optimized for reading comfort.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 4. READING SECTION */}
          {activeSection === 'reading' && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#292e42] overflow-hidden">
                <div className="px-5 py-3.5 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42]">
                  <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-[#c0caf5]">
                    {lang === 'vi' ? 'Tùy chọn Thư viện & Lịch sử đọc' : 'Library & Reading History'}
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-[#828bb8] mt-0.5">
                    {lang === 'vi' ? 'Quản lý việc lưu vết các bài viết bạn đã từng đọc.' : 'Configure automatic history recording for read articles.'}
                  </p>
                </div>

                <div className="p-6 space-y-6">
                  {/* Record History Toggle */}
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h4 className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-[#c0caf5]">
                        {lang === 'vi' ? 'Ghi lại lịch sử đọc bài' : 'Record reading history'}
                      </h4>
                      <p className="text-xs text-zinc-500 dark:text-[#828bb8] mt-0.5">
                        {lang === 'vi' ? 'Tự động lưu bài viết vào Thư viện của tôi khi bạn đọc.' : 'Automatically save posts to your library when you view them.'}
                      </p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={settingsForm.record_reading_history}
                        onChange={(e) => handleSaveSettings({ record_reading_history: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-zinc-300 peer-focus:outline-none rounded border border-zinc-400 dark:border-[#292e42] peer dark:bg-[#1a1b26] peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-white dark:after:bg-[#c0caf5] after:rounded-sm after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600 dark:peer-checked:bg-[#7aa2f7]"></div>
                    </label>
                  </div>

                  {/* Default Tab in Library */}
                  <div className="pt-4 border-t border-dashed border-zinc-300 dark:border-[#292e42]">
                    <label className="block text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-[#828bb8] mb-2">
                      {lang === 'vi' ? 'Tab mặc định khi mở Thư viện' : 'Default tab when opening Library'}
                    </label>
                    <div className="grid grid-cols-3 gap-3">
                      {[
                        { id: 'history', labelVi: 'Lịch sử đọc', labelEn: 'History' },
                        { id: 'liked', labelVi: 'Đã thích', labelEn: 'Liked' },
                        { id: 'saved', labelVi: 'Lưu đọc sau', labelEn: 'Saved' }
                      ].map(tab => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => handleSaveSettings({ default_library_tab: tab.id })}
                          className={`py-2.5 rounded border text-xs font-bold transition-colors ${
                            settingsForm.default_library_tab === tab.id
                              ? 'border-blue-600 dark:border-[#7aa2f7] bg-blue-50/40 dark:bg-[#7aa2f7]/15 text-blue-700 dark:text-[#7aa2f7]'
                              : 'border-zinc-300 dark:border-[#292e42] text-zinc-600 dark:text-[#828bb8] hover:border-zinc-400'
                          }`}
                        >
                          {lang === 'vi' ? tab.labelVi : tab.labelEn}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Clear History Shortcut */}
                  <div className="pt-4 border-t border-dashed border-zinc-300 dark:border-[#292e42] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h4 className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-[#c0caf5]">
                        {lang === 'vi' ? 'Dọn dẹp lịch sử' : 'Clear Reading History'}
                      </h4>
                      <p className="text-xs text-zinc-500 dark:text-[#828bb8]">
                        {lang === 'vi' ? 'Xóa toàn bộ lịch sử các bài viết đã xem khỏi tài khoản của bạn.' : 'Wipe all viewed articles from your account history.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (window.confirm(lang === 'vi' ? 'Bạn có chắc chắn muốn xóa toàn bộ lịch sử đọc bài?' : 'Are you sure you want to clear your reading history?')) {
                          try {
                            await userService.clearHistory();
                            showToast(lang === 'vi' ? 'Đã xóa toàn bộ lịch sử đọc bài.' : 'Reading history cleared.');
                          } catch (err) {
                            showToast(lang === 'vi' ? 'Lỗi khi xóa lịch sử.' : 'Failed to clear history.', 'error');
                          }
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded text-xs font-bold bg-rose-50 hover:bg-rose-100 dark:bg-[#f7768e]/15 dark:hover:bg-[#f7768e]/25 text-rose-700 dark:text-[#f7768e] border border-rose-300 dark:border-[#f7768e]/40 transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{lang === 'vi' ? 'Xóa lịch sử ngay' : 'Clear History'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 5. MCP SECTION */}
          {activeSection === 'mcp' && (
            <McpTokensTab userMode={true} />
          )}

          {/* 6. PRIVACY & DANGER ZONE SECTION */}
          {activeSection === 'privacy' && (
            <div className="space-y-6">
              {/* Data Export Card */}
              <div className="bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#292e42] overflow-hidden">
                <div className="px-5 py-3.5 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42]">
                  <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-[#c0caf5]">
                    {lang === 'vi' ? 'Sao lưu dữ liệu cá nhân' : 'Export Personal Data'}
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-[#828bb8] mt-0.5">
                    {lang === 'vi' ? 'Tải về toàn bộ thông tin hồ sơ, thống kê, bài viết đã thích, đã lưu và lịch sử đọc dạng tệp tin JSON tiêu chuẩn.' : 'Download your profile information, reading history, likes, and bookmarks as a standard JSON bundle.'}
                  </p>
                </div>

                <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="text-xs text-zinc-600 dark:text-[#828bb8]">
                    [bundle.json] {lang === 'vi' ? 'Bao gồm: Hồ sơ, Lịch sử đọc, Đã thích, Lưu đọc sau' : 'Includes: Profile, Reading History, Likes, Bookmarks'}
                  </div>
                  <button
                    type="button"
                    onClick={handleExportData}
                    disabled={exporting}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded bg-zinc-100 hover:bg-zinc-200 dark:bg-[#1a1b26] dark:hover:border-[#7aa2f7] text-zinc-800 dark:text-[#c0caf5] text-xs font-bold border border-zinc-300 dark:border-[#292e42] transition-colors shrink-0"
                  >
                    <Download className="w-4 h-4" />
                    <span>{exporting ? (lang === 'vi' ? 'Đang trích xuất...' : 'Exporting...') : (lang === 'vi' ? 'Tải về gói JSON' : 'Export JSON')}</span>
                  </button>
                </div>
              </div>

              {/* Danger Zone */}
              <div className="rounded border border-rose-500 dark:border-[#f7768e]/60 bg-rose-50/30 dark:bg-[#f7768e]/10 overflow-hidden">
                <div className="px-5 py-3.5 bg-rose-100/60 dark:bg-[#1e202f] border-b border-rose-300 dark:border-[#f7768e]/40">
                  <h2 className="text-sm sm:text-base font-bold text-rose-700 dark:text-[#f7768e] flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4" />
                    <span>{lang === 'vi' ? 'Vùng nguy hiểm (Danger Zone)' : 'Danger Zone'}</span>
                  </h2>
                  <p className="text-xs text-rose-600 dark:text-[#f7768e]/80 mt-0.5">
                    {lang === 'vi' ? 'Các hành động tại đây là vĩnh viễn và không thể đảo ngược.' : 'Actions taken here are irreversible.'}
                  </p>
                </div>

                <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-[#c0caf5]">
                      {lang === 'vi' ? 'Xóa tài khoản của bạn' : 'Delete Account'}
                    </h4>
                    <p className="text-xs text-zinc-600 dark:text-[#828bb8] mt-0.5">
                      {lang === 'vi' ? 'Toàn bộ dữ liệu hồ sơ, lịch sử, bài đã lưu và bình luận sẽ bị hủy bỏ vĩnh viễn.' : 'Permanently remove your personal profile, reading history, bookmarks, and comments.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setDeleteModalOpen(true)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-rose-600 hover:bg-rose-700 dark:bg-[#f7768e] dark:text-[#1a1b26] text-white text-xs font-bold transition-colors flex-shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{lang === 'vi' ? 'Xóa tài khoản' : 'Delete Account'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>

      {/* Account Deletion Modal */}
      {deleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 animate-fade-in">
          <div className="w-full max-w-md bg-white dark:bg-[#24283b] rounded border border-rose-500 dark:border-[#f7768e]/60 overflow-hidden">
            <div className="px-5 py-3 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42] flex items-center gap-2.5 text-rose-700 dark:text-[#f7768e]">
              <ShieldAlert className="w-5 h-5 flex-shrink-0" />
              <h3 className="text-sm sm:text-base font-bold">{lang === 'vi' ? 'Xác nhận xóa tài khoản' : 'Confirm Account Deletion'}</h3>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-zinc-600 dark:text-[#828bb8] leading-relaxed">
                {lang === 'vi'
                  ? 'Hành động này sẽ xóa vĩnh viễn tài khoản của bạn và không thể khôi phục. Để tiếp tục, vui lòng gõ chữ XÓA vào ô dưới đây và nhập mật khẩu của bạn.'
                  : 'This action is irreversible. All your data will be permanently purged. Type DELETE below and enter your password to proceed.'}
              </p>

              <div className="space-y-3 pt-1">
                <div>
                  <label className="block text-xs font-bold text-zinc-600 dark:text-[#828bb8] mb-1">
                    {lang === 'vi' ? 'Gõ "XÓA" để xác nhận' : 'Type "DELETE" to confirm'}
                  </label>
                  <input
                    type="text"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder={lang === 'vi' ? 'XÓA' : 'DELETE'}
                    className="w-full px-3.5 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] text-xs sm:text-sm focus:outline-none focus:border-rose-500 dark:focus:border-[#f7768e]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-600 dark:text-[#828bb8] mb-1">
                    {lang === 'vi' ? 'Mật khẩu tài khoản' : 'Your Password'}
                  </label>
                  <input
                    type="password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] text-xs sm:text-sm focus:outline-none focus:border-rose-500 dark:focus:border-[#f7768e]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-dashed border-zinc-300 dark:border-[#292e42]">
                <button
                  type="button"
                  onClick={() => setDeleteModalOpen(false)}
                  className="px-4 py-2 rounded text-xs font-bold border border-zinc-300 dark:border-[#292e42] text-zinc-700 dark:text-[#c0caf5] hover:bg-zinc-100 dark:hover:bg-[#1a1b26] transition-colors"
                >
                  {lang === 'vi' ? 'Hủy bỏ' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={handleDeleteAccount}
                  disabled={deleting}
                  className="px-4 py-2 rounded text-xs font-bold bg-rose-600 hover:bg-rose-700 dark:bg-[#f7768e] dark:text-[#1a1b26] text-white transition-colors disabled:opacity-50"
                >
                  {deleting ? (lang === 'vi' ? 'Đang xóa...' : 'Deleting...') : (lang === 'vi' ? 'Tôi hiểu, hãy xóa tài khoản' : 'Confirm Delete')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
