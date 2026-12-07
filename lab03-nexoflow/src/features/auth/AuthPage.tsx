import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { authApi, type AuthUser } from '../../api/auth';

interface AuthPageProps {
  onAuthenticated: (user: AuthUser) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Vui lòng nhập đầy đủ email và mật khẩu.');
      return;
    }
    if (mode === 'register') {
      if (name.trim().length < 2) {
        setError('Họ tên phải có ít nhất 2 ký tự.');
        return;
      }
      if (password.length < 8) {
        setError('Mật khẩu phải có ít nhất 8 ký tự.');
        return;
      }
    }

    setError('');
    setSubmitting(true);
    try {
      const res =
        mode === 'login'
          ? await authApi.login({ email: trimmedEmail, password })
          : await authApi.register({ name: name.trim(), email: trimmedEmail, password });
      setPassword('');
      onAuthenticated(res.user);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Xác thực thất bại. Vui lòng thử lại.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-ledger-canvas text-ledger-ink flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-ledger-surface rounded-lg border border-ledger-hairline p-6 sm:p-8 space-y-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-brand-600 flex items-center justify-center text-white font-semibold text-sm">
              N
            </div>
            <span translate="no" className="font-semibold text-lg text-ledger-ink">
              NexoFlow
            </span>
          </div>
          <h1 className="text-2xl font-semibold text-ledger-ink tracking-[-0.02em]">
            {mode === 'login' ? 'Đăng nhập không gian làm việc' : 'Tạo tài khoản NexoFlow'}
          </h1>
          <p className="text-sm text-ledger-muted">
            {mode === 'login'
              ? 'Xác thực tài khoản để truy cập dự án và công việc của bạn.'
              : 'Đăng ký tài khoản mới với mật khẩu tối thiểu 8 ký tự.'}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Chế độ xác thực"
          className="grid grid-cols-2 bg-ledger-subtle p-0.5 rounded-md border border-ledger-hairline"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`py-1.5 text-[13px] font-medium rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${
              mode === 'login'
                ? 'bg-ledger-surface text-brand-700 font-semibold border border-ledger-hairline/80'
                : 'text-ledger-muted hover:text-ledger-ink'
            }`}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`py-1.5 text-[13px] font-medium rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 ${
              mode === 'register'
                ? 'bg-ledger-surface text-brand-700 font-semibold border border-ledger-hairline/80'
                : 'text-ledger-muted hover:text-ledger-ink'
            }`}
          >
            Đăng ký
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {mode === 'register' && (
            <div>
              <label
                htmlFor="auth-name"
                className="block text-xs font-semibold text-ledger-ink mb-1.5"
              >
                Họ và tên
              </label>
              <input
                id="auth-name"
                name="name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={submitting}
                placeholder="Nguyễn Văn A…"
                className="w-full px-3 py-2 text-sm rounded-md border border-ledger-hairline bg-white text-ledger-ink placeholder:text-ledger-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:border-brand-600"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-xs font-semibold text-ledger-ink mb-1.5"
            >
              Email
            </label>
            <input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="email"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={submitting}
              placeholder="name@company.com…"
              className="w-full px-3 py-2 text-sm rounded-md border border-ledger-hairline bg-white text-ledger-ink placeholder:text-ledger-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:border-brand-600"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block text-xs font-semibold text-ledger-ink mb-1.5"
            >
              Mật khẩu
            </label>
            <input
              id="auth-password"
              name="password"
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={submitting}
              placeholder={mode === 'register' ? 'Tối thiểu 8 ký tự…' : 'Nhập mật khẩu…'}
              className="w-full px-3 py-2 text-sm rounded-md border border-ledger-hairline bg-white text-ledger-ink placeholder:text-ledger-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:border-brand-600"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="px-3 py-2 rounded-md bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-md bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
          >
            <Lock className="w-4 h-4" aria-hidden="true" />
            <span>
              {submitting
                ? mode === 'login'
                  ? 'Đang đăng nhập…'
                  : 'Đang tạo tài khoản…'
                : mode === 'login'
                ? 'Đăng nhập'
                : 'Tạo tài khoản'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
};
