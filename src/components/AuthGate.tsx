import React, { useState } from 'react';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ArrowLeftRight,
  ShieldCheck,
  Truck,
  MapPin,
} from 'lucide-react';
import { IMAGE_ASSETS } from '../data/seed';

interface AuthGateProps {
  isConfigured: boolean;
  isSubmitting: boolean;
  authError: string | null;
  signUpNotice: string | null;
  onSignUp: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; needsEmailConfirmation?: boolean; error?: string }>;
  onSignIn: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; isAdmin?: boolean; error?: string }>;
  onClearMessages: () => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  isConfigured,
  isSubmitting,
  authError,
  signUpNotice,
  onSignUp,
  onSignIn,
  onClearMessages,
}) => {
  const [tab, setTab] = useState<'signup' | 'signin'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const switchTab = (next: 'signup' | 'signin') => {
    setTab(next);
    onClearMessages();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (tab === 'signup') {
      const res = await onSignUp(email, password);
      if (res.ok && res.needsEmailConfirmation) {
        setPassword('');
      }
    } else {
      await onSignIn(email, password);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:grid lg:grid-cols-12">
      {/* Left Brand / Market Showcase Panel (Desktop) */}
      <div className="hidden lg:flex lg:col-span-6 relative bg-slate-900 overflow-hidden flex-col justify-between p-10 xl:p-14 text-white">
        <img
          src={IMAGE_ASSETS.hero}
          alt="Suuqa Hada Dalbo ee Somaliland"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-900/75 to-slate-900/55" />

        <div className="relative z-10 flex items-center justify-between">
          <div className="font-display text-2xl font-extrabold tracking-tight">
            Hada <span className="text-emerald-400">Dalbo</span>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200">
            <MapPin className="w-3.5 h-3.5 text-emerald-400" />
            <span>Hargeisa · Borama · Burco</span>
          </div>
        </div>

        <div className="relative z-10 max-w-lg space-y-6">
          <h1 className="font-display text-4xl xl:text-[44px] font-bold leading-[1.12] tracking-tight [text-wrap:balance]">
            Suuqa jumlada iyo tafaariiqda ee Somaliland
          </h1>
          <p className="text-base text-slate-200 leading-relaxed">
            Ku soo biir kumannaan macmiil iyo ganacsato ah. Ka dukaamayso qiimo jumlo iyo tafaariiq ah, isbarbardhig dukaamada, kuna bixi si ammaan ah adigoo adeegsanaya Zaad, eDahab ama Cash on Delivery.
          </p>

          <div className="grid grid-cols-1 gap-3 pt-2 border-t border-white/15">
            <div className="flex items-center gap-3 text-sm text-slate-100">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0">
                <ArrowLeftRight className="w-4 h-4 text-emerald-300" />
              </div>
              <span>Isbarbardhigga qiimaha dukaamada kala duwan</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-slate-100">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4 text-emerald-300" />
              </div>
              <span>Lacagta Escrow waa ammaan ilaa alaabtu ku soo gaadho</span>
            </div>
            <div className="flex items-center gap-3 text-sm text-slate-100">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0">
                <Truck className="w-4 h-4 text-emerald-300" />
              </div>
              <span>Gaarsiin degdeg ah gudaha Hargeisa, Borama iyo Burco</span>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-400">
          © {new Date().getFullYear()} Hada Dalbo · Dhammaan xuquuqdu way dhowran tahay.
        </div>
      </div>

      {/* Right Auth Column */}
      <div className="flex-1 lg:col-span-6 flex flex-col justify-center items-center px-4 sm:px-8 py-10 sm:py-12">
        <div className="w-full max-w-md space-y-6">
          {/* Mobile Brand Header */}
          <div className="lg:hidden text-center space-y-2">
            <div className="font-display text-3xl font-extrabold tracking-tight text-slate-900">
              Hada <span className="text-emerald-600">Dalbo</span>
            </div>
            <p className="text-xs font-medium text-slate-500 flex items-center justify-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-emerald-600" />
              <span>Hargeisa · Borama · Burco</span>
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
            {/* Welcome Headline */}
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
                {tab === 'signup' ? 'Ku soo dhawow Hada Dalbo' : 'Ku soo laabo akoonkaaga'}
              </h2>
              <p className="text-sm text-slate-600">
                {tab === 'signup'
                  ? 'Abuur akoon bilaash ah si aad u bilowdo dukaamaysiga jumlada iyo tafaariiqda.'
                  : 'Geli iimaylkaaga iyo furaha sirta ah si aad u gasho suuqa.'}
              </p>
            </div>

            {/* Primary Default Tab Switcher: Is-diiwaangeli | Gal */}
            <div
              role="tablist"
              aria-label="Dooro Is-diiwaangeli ama Gal"
              className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'signup'}
                onClick={() => switchTab('signup')}
                className={`py-2.5 px-3 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                  tab === 'signup'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Is-diiwaangeli
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'signin'}
                onClick={() => switchTab('signin')}
                className={`py-2.5 px-3 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                  tab === 'signin'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Gal
              </button>
            </div>

            {!isConfigured && (
              <div
                role="alert"
                className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-amber-950"
              >
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Adeeggu diyaar ma aha</div>
                  <p className="mt-0.5 text-amber-900">
                    Fadlan hubi habaynta Supabase ee mashruucan.
                  </p>
                </div>
              </div>
            )}

            {signUpNotice && (
              <div
                role="status"
                className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-start gap-2.5 text-xs text-emerald-950 space-y-1"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div className="space-y-2">
                  <p className="leading-relaxed font-medium">{signUpNotice}</p>
                  <button
                    type="button"
                    onClick={() => switchTab('signin')}
                    className="text-xs font-bold text-emerald-700 hover:text-emerald-800 underline cursor-pointer"
                  >
                    U gudub qaybta &quot;Gal&quot;
                  </button>
                </div>
              </div>
            )}

            {authError && (
              <div
                role="alert"
                className="bg-rose-50 border border-rose-200 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-rose-900"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <p className="leading-relaxed break-words">{authError}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Iimaylka (Email)
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (authError || signUpNotice) onClearMessages();
                    }}
                    placeholder="magacaaga@email.com"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Furaha Sirta (Password)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={tab === 'signup' ? 'new-password' : 'current-password'}
                    required
                    minLength={tab === 'signup' ? 6 : undefined}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (authError || signUpNotice) onClearMessages();
                    }}
                    placeholder={
                      tab === 'signup'
                        ? 'Ugu yaraan 6 xaraf ama lambar'
                        : 'Geli furaha sirta ah'
                    }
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
                disabled={isSubmitting || !isConfigured}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>
                      {tab === 'signup'
                        ? 'Waa lagu diiwaangelinayaa...'
                        : 'Waa la xaqiijinayaa...'}
                    </span>
                  </>
                ) : (
                  <span>{tab === 'signup' ? 'Is-diiwaangeli' : 'Gal'}</span>
                )}
              </button>
            </form>

            <div className="pt-2 border-t border-slate-100 text-center text-xs text-slate-600">
              {tab === 'signup' ? (
                <>
                  <span>Hore ma u lahayd akoon? </span>
                  <button
                    type="button"
                    onClick={() => switchTab('signin')}
                    className="font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
                  >
                    Gal
                  </button>
                </>
              ) : (
                <>
                  <span>Weli ma lihid akoon? </span>
                  <button
                    type="button"
                    onClick={() => switchTab('signup')}
                    className="font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
                  >
                    Is-diiwaangeli
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Mobile trust points */}
          <div className="lg:hidden grid grid-cols-3 gap-2 text-center text-[11px] text-slate-600">
            <div className="bg-white border border-slate-200 rounded-lg py-2.5 px-2 space-y-1">
              <ArrowLeftRight className="w-4 h-4 text-emerald-600 mx-auto" />
              <div className="font-medium leading-tight">Isbarbardhig Qiime</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg py-2.5 px-2 space-y-1">
              <ShieldCheck className="w-4 h-4 text-emerald-600 mx-auto" />
              <div className="font-medium leading-tight">Escrow Ammaan</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg py-2.5 px-2 space-y-1">
              <Truck className="w-4 h-4 text-emerald-600 mx-auto" />
              <div className="font-medium leading-tight">Gaarsiin Degdeg</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
