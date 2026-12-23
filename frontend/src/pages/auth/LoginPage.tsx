import React, { useState, useEffect } from 'react';
import { Lock, User, Eye, EyeOff } from 'lucide-react';
import { showToast } from '../../components/Toast';
import { Button } from '../../components/button';
import { api } from '../../api';
import { AuthUser, saveAuthUser, getSavedUsername } from '../../utils/authUtils';

interface LoginPageProps {
  onLogin: (user: AuthUser) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLogin }) => {
  const [username, setUsername] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const saved = getSavedUsername();
    if (saved) {
      setUsername(saved);
    }
  }, []);

  const handleFormSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanUser = username.trim();
    const cleanPass = password.trim();

    if (!cleanUser) {
      showToast('Vui lòng nhập tên đăng nhập', 'warning');
      return;
    }
    if (!cleanPass) {
      showToast('Vui lòng nhập mật khẩu', 'warning');
      return;
    }

    try {
      setLoading(true);
      const res = await api.login(cleanUser, cleanPass);
      if (res && res.success && res.user) {
        const authUser: AuthUser = {
          ...res.user,
          token: res.token,
        };
        saveAuthUser(authUser, rememberMe);
        showToast(`Đăng nhập thành công: ${authUser.name}`, 'success');
        onLogin(authUser);
      } else {
        showToast('Đăng nhập không thành công', 'error');
      }
    } catch (err: any) {
      const errMsg = err?.message || String(err);
      if (errMsg.includes('<') && errMsg.includes('>')) {
        showToast('Máy chủ đang khởi động lại hoặc tạm thời gián đoạn. Vui lòng thử lại sau giây lát.', 'error');
      } else {
        try {
          const parsed = JSON.parse(errMsg);
          showToast(parsed.detail || 'Tên đăng nhập hoặc mật khẩu không chính xác', 'error');
        } catch {
          showToast(errMsg.replace(/^Error:\s*/i, '') || 'Tên đăng nhập hoặc mật khẩu không chính xác', 'error');
        }
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-screen bg-[#f1f5f9] flex items-center justify-center p-4 sm:p-6 select-none relative overflow-hidden font-sans">
      <div className="w-full max-w-md bg-white border-0 rounded-2xl p-7 sm:p-8 shadow-[0_12px_36px_-8px_rgba(15,23,42,0.10)] space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-13 h-13 rounded-2xl bg-blue-50 p-2 overflow-hidden mb-1">
            <img
              src="/logo.png"
              alt="Center Manager Logo"
              width={48}
              height={48}
              decoding="async"
              className="h-full w-full object-contain rounded-lg"
            />
          </div>
          <h1 className="text-xl font-black text-slate-900 tracking-tight uppercase">
            Hệ Thống Quản Lý Trung Tâm
          </h1>
          <p className="text-xs text-slate-500">
            Đăng nhập tài khoản để tiếp tục
          </p>
        </div>

        <form onSubmit={handleFormSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="login-username" className="text-xs font-bold text-slate-700 block">
              Tên đăng nhập
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <User size={15} />
              </div>
              <input
                id="login-username"
                name="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Nhập tên đăng nhập..."
                disabled={loading}
                autoFocus={!username}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                inputMode="text"
                className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 rounded-xl text-slate-900 text-xs font-semibold placeholder-slate-400 outline-none transition"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="login-password" className="text-xs font-bold text-slate-700 block">
              Mật khẩu
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Lock size={15} />
              </div>
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu..."
                disabled={loading}
                autoFocus={!!username}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 rounded-xl text-slate-900 text-xs font-semibold placeholder-slate-400 outline-none transition"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-700 transition cursor-pointer border-0 bg-transparent"
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-0.5">
            <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-600 font-semibold select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 bg-slate-50 text-blue-600 cursor-pointer accent-blue-600"
              />
              <span>Ghi nhớ đăng nhập</span>
            </label>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={loading}
            className="w-full !rounded-xl mt-2"
          >
            Đăng Nhập
          </Button>
        </form>
      </div>
    </div>
  );
};
