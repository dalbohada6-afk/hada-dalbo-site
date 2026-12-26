import React, { useState } from 'react';
import { ShieldCheck, Lock, Eye, EyeOff, AlertCircle, ArrowLeft, LogOut, Loader2 } from 'lucide-react';

interface AdminReauthProps {
  adminEmail: string;
  isSubmitting: boolean;
  reauthError: string | null;
  onReauthenticate: (password: string) => Promise<{ ok: boolean; error?: string }>;
  onSignOut: () => Promise<void>;
  onClearError: () => void;
  onBackToStore: () => void;
}

export const AdminLogin: React.FC<AdminReauthProps> = ({
  adminEmail,
  isSubmitting,
  reauthError,
  onReauthenticate,
  onSignOut,
  onClearError,
  onBackToStore,
}) => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const res = await onReauthenticate(password);
    if (res.ok) {
      setPassword('');
    }
  };

  return (
    <div className="min-h-[calc(100vh-44px)] bg-slate-50 flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-sm">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Xaqiiji Gelitaanka Maamulka
          </h1>
          <p className="text-sm text-slate-600">
            Ammaan dartii, fadlan dib u geli furahaaga sirta ah si aad u furto qaybta Maamulka.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
          <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs">
            <div className="text-slate-500">Akoonka xaqiijisan</div>
            <div className="font-mono font-semibold text-slate-900 truncate mt-0.5">
              {adminEmail}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {reauthError && (
              <div
                role="alert"
                className="bg-rose-50 border border-rose-200 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-rose-900"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <p className="leading-relaxed break-words">{reauthError}</p>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="admin-reauth-password"
                className="block text-xs font-semibold text-slate-700"
              >
                Furaha Sirta (Password)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-reauth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  autoFocus
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (reauthError) onClearError();
                  }}
                  placeholder="Dib u geli furaha sirta ah"
                  className="w-full pl-10 pr-10 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label={showPassword ? 'Qari furaha sirta' : 'Muuji furaha sirta'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Waa la xaqiijinayaa...</span>
                </>
              ) : (
                <span>Fur Maamulka</span>
              )}
            </button>
          </form>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onBackToStore}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Ku noqo Macmiil</span>
            </button>
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-rose-700 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Ka bax</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
