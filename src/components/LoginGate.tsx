import React, { useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  HelpCircle,
  LockKeyhole,
  Mail,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { ADMIN_NAME, OWNER_ADMIN_EMAIL } from '../data/defaultCatalog';

interface LoginGateProps {
  loading: boolean;
  errorMessage: string | null;
  onLogin: (username: string, password: string, entrantName: string) => Promise<void>;
  onAdminGoogleLogin: () => Promise<void>;
}

export const LoginGate: React.FC<LoginGateProps> = ({
  loading,
  errorMessage,
  onLogin,
  onAdminGoogleLogin,
}) => {
  const [mode, setMode] = useState<'user' | 'admin'>('user');
  const [entrantName, setEntrantName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (!username.trim()) {
      setLocalError('অনুগ্রহ করে সঠিক User name লিখুন।');
      return;
    }
    if (!password) {
      setLocalError('অনুগ্রহ করে Password লিখুন।');
      return;
    }

    await onLogin(username.trim(), password, entrantName.trim());
  };

  const handleCopySupportEmail = async () => {
    try {
      await navigator.clipboard.writeText(OWNER_ADMIN_EMAIL);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      setCopiedEmail(false);
    }
  };

  const activeError = localError || errorMessage;

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
        {/* Header */}
        <div className="space-y-1.5 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>সুরক্ষিত লগইন প্রবেশদ্বার</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            PRAN UHT ও ডেইরি ডিলার পয়েন্ট
          </h1>
          <p className="text-sm text-slate-600">
            DSR হিসাব খাতা · অ্যাডমিন: <strong className="text-slate-900">{ADMIN_NAME}</strong>
          </p>
        </div>

        {/* Access Mode Tabs */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => {
              setMode('user');
              setLocalError(null);
            }}
            className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 ${
              mode === 'user'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserIcon className="w-3.5 h-3.5" />
            সাধারণ লগইন
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('admin');
              setLocalError(null);
            }}
            className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 ${
              mode === 'admin'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            অ্যাডমিন (Gmail)
          </button>
        </div>

        {activeError && (
          <div
            role="alert"
            className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700 leading-relaxed"
          >
            {activeError}
          </div>
        )}

        {mode === 'user' ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-xs text-slate-600 leading-relaxed">
              নির্ধারিত <strong className="text-slate-900">User name</strong> ও{' '}
              <strong className="text-slate-900">Password</strong> দিয়ে প্রবেশ করুন। পণ্যের নাম ও দর শুধুমাত্র অ্যাডমিন ({OWNER_ADMIN_EMAIL}) পরিবর্তন করতে পারবেন।
            </p>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                প্রবেশকারীর নাম (ঐচ্ছিক)
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  maxLength={80}
                  value={entrantName}
                  onChange={(e) => setEntrantName(e.target.value)}
                  placeholder="আপনার নাম লিখুন"
                  className="w-full h-11 pl-9 pr-3 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                User name
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="User name লিখুন"
                  className="w-full h-11 pl-9 pr-3 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <LockKeyhole className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password লিখুন"
                  className="w-full h-11 pl-9 pr-10 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-700"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 inline-flex items-center justify-center gap-2 px-4 text-sm font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors"
            >
              <LockKeyhole className="w-4 h-4" />
              {loading ? 'যাচাই হচ্ছে...' : 'লগইন ও প্রবেশ করুন'}
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-slate-600 leading-relaxed">
              পণ্যের নাম ও TP দর নির্ধারণ এবং সব অ্যাডমিন কন্ট্রোলের জন্য শুধুমাত্র{' '}
              <strong className="text-slate-900">{OWNER_ADMIN_EMAIL}</strong> অ্যাকাউন্ট দিয়ে Google যাচাই করে প্রবেশ করুন।
            </p>

            <button
              type="button"
              disabled={loading}
              onClick={onAdminGoogleLogin}
              className="w-full h-11 inline-flex items-center justify-center gap-2 px-4 text-sm font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 disabled:opacity-60 transition-colors"
            >
              <Mail className="w-4 h-4" />
              {loading ? 'যাচাই হচ্ছে...' : `${OWNER_ADMIN_EMAIL} দিয়ে লগইন করুন`}
            </button>
          </div>
        )}

        {/* Admin Help & Support Contact */}
        <div className="pt-4 border-t border-slate-100 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <HelpCircle className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span>সাহায্যের জন্য অ্যাডমিন ({ADMIN_NAME})-এর সাথে যোগাযোগ</span>
          </div>
          <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
            <a
              href={`mailto:${OWNER_ADMIN_EMAIL}?subject=${encodeURIComponent(
                'PRAN DSR অ্যাপ্লিকেশন সহায়তা'
              )}`}
              className="text-xs font-medium text-emerald-700 hover:underline truncate"
            >
              {OWNER_ADMIN_EMAIL}
            </a>
            <button
              type="button"
              onClick={handleCopySupportEmail}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium border border-slate-200 bg-white text-slate-700 rounded hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              {copiedEmail ? (
                <>
                  <Check className="w-3 h-3 text-emerald-700" />
                  কপি হয়েছে
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  কপি
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
