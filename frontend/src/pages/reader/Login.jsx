import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { LogIn, UserPlus, Lock, Mail, User, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { authApi } from '../../services/api';
import { useApp } from '../../contexts/AppContext';

export default function Login() {
  const { loginUser, t, lang } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const queryParams = new URLSearchParams(location.search);
  const redirectPath = queryParams.get('redirect') || '/';

  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isRegister) {
        const res = await authApi.register({ username, email, password });
        if (res.data?.success || res.success) {
          // auto login after register
          const loginRes = await authApi.login({ username, password });
          const loginData = loginRes.data?.data || loginRes.data;
          const token = loginData?.access_token || loginData?.token;
          const userData = loginData?.user;
          if (token && userData) {
            loginUser(userData, token);
            navigate(redirectPath);
          }
        }
      } else {
        const res = await authApi.login({ username, password });
        // Axios interceptor returns response.data
        const responseData = res.data?.data || res.data;
        const token = responseData?.access_token || responseData?.token;
        const userData = responseData?.user;

        if (token && userData) {
          loginUser(userData, token);
          navigate(redirectPath);
        } else if (res.success && res.data) {
          loginUser(res.data.user, res.data.access_token);
          navigate(redirectPath);
        } else {
          setError('Invalid login response format');
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-2 sm:px-4 py-16 font-mono">
      <div className="bg-white dark:bg-[#24283b] border border-zinc-300 dark:border-[#292e42] rounded overflow-hidden">
        {/* Terminal Title Bar */}
        <div className="px-4 py-2.5 bg-zinc-100 dark:bg-[#1e202f] border-b border-zinc-300 dark:border-[#292e42] flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 dark:bg-[#f7768e]" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 dark:bg-[#e0af68]" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 dark:bg-[#9ece6a]" />
            <span className="ml-1 font-bold text-blue-700 dark:text-[#7aa2f7]">
              {isRegister ? '$ ssh register' : '$ ssh login'}
            </span>
          </div>
          <span className="text-[11px] text-zinc-500 dark:text-[#828bb8]">[auth]</span>
        </div>

        <div className="p-6 sm:p-8">
          <div className="text-center mb-7">
            <div className="w-12 h-12 bg-blue-50 dark:bg-[#1a1b26] text-blue-600 dark:text-[#7aa2f7] border border-blue-300 dark:border-[#7aa2f7]/40 rounded flex items-center justify-center mx-auto mb-3">
              {isRegister ? <UserPlus className="w-5 h-5" /> : <LogIn className="w-5 h-5" />}
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-[#c0caf5] capitalize">
              {isRegister ? (lang === 'vi' ? 'Đăng ký' : 'Sign Up') : (lang === 'vi' ? 'Đăng nhập' : 'Sign In')}
            </h1>
            <p className="text-xs text-zinc-500 dark:text-[#828bb8] mt-1">
              {isRegister
                ? (lang === 'vi' ? 'Gia nhập cộng đồng lập trình & công nghệ' : 'Join our dev community')
                : (lang === 'vi' ? 'Đăng nhập để xem thư viện cá nhân & quản trị' : 'Sign in to access your library & admin features')}
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3 rounded bg-rose-50 dark:bg-[#f7768e]/15 border border-rose-300 dark:border-[#f7768e]/40 text-rose-700 dark:text-[#f7768e] text-xs flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-zinc-700 dark:text-[#c0caf5] mb-1">
                {lang === 'vi' ? 'Tên đăng nhập hoặc Email' : 'Username or Email'}
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-zinc-400 dark:text-[#828bb8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={lang === 'vi' ? 'Nhập username hoặc email...' : 'e.g. johndoe'}
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] placeholder:text-zinc-400 dark:placeholder:text-[#828bb8]/70 focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                />
              </div>
            </div>

            {isRegister && (
              <div>
                <label className="block text-xs font-bold text-zinc-700 dark:text-[#c0caf5] mb-1">
                  Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-400 dark:text-[#828bb8] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] placeholder:text-zinc-400 dark:placeholder:text-[#828bb8]/70 focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-zinc-700 dark:text-[#c0caf5] mb-1">
                {lang === 'vi' ? 'Mật khẩu' : 'Password'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-zinc-400 dark:text-[#828bb8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-10 py-2 text-xs sm:text-sm rounded border border-zinc-300 dark:border-[#292e42] bg-zinc-50 dark:bg-[#1a1b26] text-zinc-900 dark:text-[#c0caf5] placeholder:text-zinc-400 dark:placeholder:text-[#828bb8]/70 focus:outline-none focus:border-blue-600 dark:focus:border-[#7aa2f7]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-[#828bb8] hover:text-zinc-700 dark:hover:text-[#c0caf5] transition-colors"
                  title={showPassword ? (lang === 'vi' ? 'Ẩn mật khẩu' : 'Hide password') : (lang === 'vi' ? 'Hiện mật khẩu' : 'Show password')}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded bg-blue-600 hover:bg-blue-700 dark:bg-[#7aa2f7] dark:hover:bg-[#7aa2f7]/90 text-white dark:text-[#1a1b26] text-xs sm:text-sm font-bold transition-colors disabled:opacity-50 mt-2"
            >
              {loading ? (lang === 'vi' ? 'Đang xử lý...' : t('loading')) : (isRegister ? (lang === 'vi' ? 'Đăng ký tài khoản' : t('register')) : (lang === 'vi' ? 'Đăng nhập' : t('login')))}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-dashed border-zinc-300 dark:border-[#292e42] text-center text-xs text-zinc-500 dark:text-[#828bb8]">
            {isRegister ? (
              <p>
                {lang === 'vi' ? 'Đã có tài khoản? ' : 'Already have an account? '}
                <button
                  type="button"
                  onClick={() => { setIsRegister(false); setError(''); }}
                  className="text-blue-600 dark:text-[#7aa2f7] font-bold hover:underline"
                >
                  {lang === 'vi' ? 'Đăng nhập ngay' : 'Sign in'}
                </button>
              </p>
            ) : (
              <p>
                {lang === 'vi' ? 'Chưa có tài khoản? ' : "Don't have an account? "}
                <button
                  type="button"
                  onClick={() => { setIsRegister(true); setError(''); }}
                  className="text-blue-600 dark:text-[#7aa2f7] font-bold hover:underline"
                >
                  {lang === 'vi' ? 'Đăng ký tài khoản' : 'Sign up'}
                </button>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
