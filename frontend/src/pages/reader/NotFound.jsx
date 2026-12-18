import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FileQuestion, Home, ArrowLeft, LogIn } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';

export default function NotFound() {
  const { user, lang, t } = useApp();
  const location = useLocation();

  // Lưu đường dẫn hiện tại làm returnTo để sau khi đăng nhập có thể quay lại
  const returnTo = encodeURIComponent(location.pathname + location.search);

  return (
    <div className="min-h-[70vh] flex items-center justify-center py-16 px-4 animate-fade-in font-mono">
      <div className="max-w-md w-full bg-white dark:bg-[#24283b] rounded border border-zinc-300 dark:border-[#292e42] overflow-hidden">
        {/* Terminal Header Bar */}
        <div className="px-4 py-2.5 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42] flex items-center justify-between text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 dark:bg-[#f7768e]" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 dark:bg-[#e0af68]" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 dark:bg-[#9ece6a]" />
            <span className="ml-1 truncate text-zinc-600 dark:text-[#828bb8]">
              $ stat {location.pathname}
            </span>
          </div>
          <span className="text-rose-600 dark:text-[#f7768e] font-bold shrink-0">[404: not found]</span>
        </div>

        <div className="p-7 sm:p-9 text-center space-y-6">
          {/* 404 Illustration Icon */}
          <div className="relative mx-auto w-20 h-20 rounded bg-zinc-100 dark:bg-[#1a1b26] border border-zinc-300 dark:border-[#292e42] flex items-center justify-center text-blue-600 dark:text-[#7aa2f7]">
            <FileQuestion className="w-10 h-10 stroke-[1.5]" />
            <span className="absolute -bottom-2 -right-2 px-2 py-0.5 rounded-sm bg-rose-600 dark:bg-[#f7768e] text-white dark:text-[#1a1b26] font-bold text-[11px]">
              [404]
            </span>
          </div>

          {/* Title & Desc */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-rose-600 dark:text-[#f7768e]">
              [404: not found]
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-zinc-900 dark:text-[#c0caf5] tracking-tight">
              {lang === 'vi' ? 'Không tìm thấy trang' : 'Page Not Found'}
            </h1>
            <p className="text-xs text-zinc-600 dark:text-[#828bb8] leading-relaxed">
              {lang === 'vi'
                ? 'Nội dung hoặc bài viết bạn đang tìm không tồn tại, đã bị gỡ bỏ hoặc bạn chưa được cấp quyền truy cập.'
                : 'The page or article you are looking for does not exist, has been removed, or you do not have permission.'}
            </p>
          </div>

          {/* Helpful Tip for Stealth Mode: Prompt login with returnTo */}
          {!user && (
            <div className="p-3.5 rounded bg-amber-50 dark:bg-[#e0af68]/10 border border-amber-300 dark:border-[#e0af68]/40 text-left space-y-2">
              <p className="text-xs text-amber-800 dark:text-[#e0af68] font-medium leading-relaxed">
                [tip] {lang === 'vi'
                  ? 'Nếu bạn được cấp quyền riêng để đọc nội dung này, vui lòng đăng nhập tài khoản để xác thực.'
                  : 'If you have been granted private access to this content, please log in to authenticate.'}
              </p>
              <Link
                to={`/login?redirect=${returnTo}`}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 dark:text-[#7aa2f7] hover:underline"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>$ ssh {lang === 'vi' ? 'Đăng nhập ngay' : 'Log in now'}</span>
              </Link>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Link
              to="/"
              className="w-full sm:w-auto px-4 py-2 rounded bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:hover:bg-[#7aa2f7]/90 text-white dark:text-[#1a1b26] text-xs font-bold transition-colors inline-flex items-center justify-center gap-2"
            >
              <Home className="w-4 h-4" />
              <span>{lang === 'vi' ? 'Về Trang chủ' : 'Back to Home'}</span>
            </Link>
            <Link
              to="/blog"
              className="w-full sm:w-auto px-4 py-2 rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] hover:border-blue-600 dark:hover:border-[#7aa2f7] text-zinc-700 dark:text-[#c0caf5] text-xs font-bold transition-colors inline-flex items-center justify-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{lang === 'vi' ? 'Xem tất cả bài viết' : 'Explore Articles'}</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
