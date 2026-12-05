import React, { useState } from 'react';
import { User } from '../types/cargotrace';
import { DndAtlasBrandMark, LanguageSwitcher } from './CargoTraceUI';
import { Language } from '../i18n/translations';
import {
  Eye,
  EyeOff,
  AlertCircle,
  Ship,
  Calendar,
  MapPin,
  ChevronDown,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import loginHeroTerminal from '../assets/images/login_hero_terminal_1794057885520.jpg';
import { setStoredAuth } from '../services/apiClient';

interface LoginPageProps {
  users: User[];
  onLoginSuccess: (user: User, token?: string) => void;
  lang?: Language;
  onChangeLang?: (lang: Language) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  users,
  onLoginSuccess,
  lang = 'id',
  onChangeLang,
}) => {
  const [email, setEmail] = useState('admin@cargotrace.id');
  const [password, setPassword] = useState('password123');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<'SEA' | 'AIR' | 'ROAD'>('SEA');

  const isId = lang === 'id';

  const previewModeLabel =
    previewMode === 'SEA'
      ? isId
        ? 'Kargo Laut'
        : 'Sea Freight'
      : previewMode === 'AIR'
      ? isId
        ? 'Kargo Udara'
        : 'Air Freight'
      : isId
      ? 'Kargo Darat'
      : 'Road Freight';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setErrorMessage(
        isId ? 'Silakan masukkan alamat email Anda.' : 'Please enter your email address.'
      );
      return;
    }

    if (!password || password.length < 4) {
      setErrorMessage(
        isId ? 'Silakan masukkan kata sandi yang valid.' : 'Please enter a valid password.'
      );
      return;
    }

    // Primary path: the Laravel API (Sanctum). Works for any registered user,
    // not just the demo accounts in the local list.
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedEmail, password }),
      });
      if (res.status === 401) {
        setErrorMessage(
          isId
            ? 'Email atau kata sandi tidak valid (sandi demo: password123).'
            : 'Invalid email or password (demo password: password123).'
        );
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as { token?: string; access_token?: string; user?: User };
        const user =
          data.user || users.find((u) => u.email.toLowerCase() === normalizedEmail);
        const token = data.token || data.access_token;
        if (user) {
          if (rememberMe && token) setStoredAuth(user, token);
          onLoginSuccess(user, token);
          return;
        }
      }
      // Any other non-OK status falls through to the local demo check below.
    } catch {
      // No backend listener: fall back to the local demo check below.
    }

    const matchedUser = users.find(
      (u) => u.email.toLowerCase() === normalizedEmail
    );

    if (!matchedUser) {
      setErrorMessage(
        isId
          ? 'Akun tidak ditemukan. Gunakan tombol Masuk Instan di bawah atau periksa README.md.'
          : 'Account not found. Please check README.md for registered Admin, Operator, and Customer emails.'
      );
      return;
    }

    if (password !== 'password123') {
      setErrorMessage(
        isId
          ? 'Email atau kata sandi tidak valid (sandi demo: password123).'
          : 'Invalid email or password (demo password: password123).'
      );
      return;
    }

    onLoginSuccess(matchedUser);
  };

  const handleInstantLogin = async (targetEmail: string) => {
    setEmail(targetEmail);
    setPassword('password123');
    setErrorMessage(null);
    const matched = users.find((u) => u.email.toLowerCase() === targetEmail.toLowerCase());
    if (!matched) return;
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetEmail, password: 'password123' }),
      });
      if (res.ok) {
        const data = (await res.json()) as { token?: string; access_token?: string; user?: User };
        const token = data.token || data.access_token;
        if (rememberMe && token) setStoredAuth(data.user || matched, token);
        onLoginSuccess(data.user || matched, token);
        return;
      }
    } catch {
      // Fallback to matched user in memory
    }
    onLoginSuccess(matched);
  };

  return (
    <div className="min-h-screen w-full bg-[#EBF1FA] flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-[1180px] min-h-[670px] bg-white rounded-[28px] shadow-[0_20px_60px_rgba(7,45,89,0.10)] border border-[#D8E3F4] grid grid-cols-1 md:grid-cols-2 overflow-hidden">
        {/* LEFT COLUMN: Visual Showcase */}
        <div className="bg-[#F6F9FD] p-7 sm:p-10 flex flex-col justify-between relative border-b md:border-b-0 md:border-r border-[#E6EEF8]">
          {/* Top-Left Bespoke Maritime & Multimodal Brand Mark */}
          <div>
            <DndAtlasBrandMark
              size="lg"
              subtitle={isId ? 'LOGISTIK SELURUH DUNIA' : 'WORLDWIDE LOGISTICS'}
            />
          </div>

          {/* Center Visual Photo + Overlapping Floating Card */}
          <div className="relative my-6 flex items-center">
            <div className="w-[66%] h-[290px] sm:h-[325px] rounded-t-2xl rounded-bl-2xl rounded-br-[64px] overflow-hidden shadow-md border border-white">
              <img
                src={loginHeroTerminal}
                alt="DND Atlas Worldwide Port & Terminal"
                className="w-full h-full object-cover object-center"
              />
            </div>

            {/* Overlapping Floating Corridor Card */}
            <div className="absolute right-0 sm:right-2 bottom-4 w-[235px] sm:w-[252px] bg-white rounded-2xl shadow-[0_14px_34px_rgba(7,45,89,0.12)] border border-[#E8EEF7] p-4 space-y-2.5">
              <button
                type="button"
                onClick={() =>
                  setPreviewMode((m) =>
                    m === 'SEA' ? 'AIR' : m === 'AIR' ? 'ROAD' : 'SEA'
                  )
                }
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-[#E8EEF7] bg-[#F8FAFD] hover:border-[#072D59] text-left transition-colors"
              >
                <span className="inline-flex items-center gap-2 text-[12px] font-bold text-[#072D59]">
                  <Ship className="w-3.5 h-3.5 text-[#0284C7]" />
                  <span>{previewModeLabel}</span>
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#64748B]" />
              </button>

              <div className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-[#E8EEF7] bg-[#F8FAFD] text-[12px] text-[#64748B]">
                <span className="inline-flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5 text-[#072D59]" />
                  <span>{isId ? 'Jadwal Nov 2026' : 'Nov 2026 Schedule'}</span>
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8]" />
              </div>

              <div className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-[#E8EEF7] bg-[#F8FAFD] text-[12px] text-[#64748B]">
                <span className="inline-flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-[#072D59]" />
                  <span>{isId ? 'Jaringan Seluruh Dunia' : 'Worldwide Network'}</span>
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#94A3B8]" />
              </div>

              <div className="w-full py-2 rounded-lg bg-[#072D59] text-white text-center text-[12.5px] font-semibold shadow-2xs">
                {isId ? '56 Pengiriman Global' : '56 Global Shipments'}
              </div>
            </div>
          </div>

          {/* Bottom-Left Headline & Indicator Dots */}
          <div className="space-y-3">
            <h1 className="font-brand-display text-[28px] lg:text-[33px] font-extrabold text-[#072D59] tracking-tight leading-tight">
              {isId ? 'Lacak kargo global Anda' : 'Track your global cargo'}
            </h1>
            <p className="text-[14px] text-[#64748B] leading-relaxed max-w-sm">
              {isId
                ? 'Pantau kapal laut, pesawat kargo, dan armada truk darat lintas benua dalam beberapa klik.'
                : 'Monitor sea vessels, air freighters, and overland trucks in just a few clicks.'}
            </p>
            <div className="flex items-center gap-2 pt-2">
              <span className="w-8 h-1.5 rounded-full bg-[#072D59]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#93C5FD]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#93C5FD]" />
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Sign-In Form */}
        <div className="bg-white p-7 sm:p-12 flex flex-col justify-between">
          {/* Top-Right Language Switcher + Label */}
          <div className="flex items-center justify-between gap-2">
            <span className="font-brand-sub text-[11.5px] font-bold uppercase tracking-[0.18em] text-[#475569]">
              {isId ? 'Portal Resmi' : 'Authorized Portal'}
            </span>
            {onChangeLang && <LanguageSwitcher lang={lang} onChange={onChangeLang} />}
          </div>

          {/* Center Form Container */}
          <div className="w-full max-w-[380px] mx-auto my-auto space-y-6">
            <div>
              <h2 className="font-brand-display text-[27px] sm:text-[30px] font-extrabold text-[#072D59] tracking-tight leading-tight">
                {isId ? 'Selamat Datang di DND Atlas' : 'Welcome Back to DND Atlas'}
              </h2>
              <p className="text-[13.5px] text-[#64748B] mt-1.5">
                {isId
                  ? 'Masuk ke akun operasional logistik multimoda Anda'
                  : 'Sign in to your multimodal operations account'}
              </p>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-[#FFF0F3] border border-[#FD6E88] text-[#9F1D35] text-[12.5px] flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-[12.5px] font-semibold text-[#1E293B] mb-1.5"
                >
                  {isId ? 'Alamat Email' : 'Your Email'}
                </label>
                <input
                  id="login-email"
                  data-testid="login-email-input"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@cargotrace.id"
                  className="w-full px-4 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-[13.5px] font-medium text-[#072D59] placeholder:text-[#94A3B8] focus:border-[#072D59] focus:outline-none transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-[12.5px] font-semibold text-[#1E293B] mb-1.5"
                >
                  {isId ? 'Kata Sandi' : 'Password'}
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    data-testid="login-password-input"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isId ? 'Masukkan kata sandi' : 'Enter your password'}
                    className="w-full pl-4 pr-10 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-[13.5px] font-medium text-[#072D59] placeholder:text-[#94A3B8] focus:border-[#072D59] focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#072D59] p-1"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-[12.5px]">
                <label className="inline-flex items-center gap-2 cursor-pointer text-[#334155] font-medium select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#2F6BFF]"
                  />
                  <span>{isId ? 'Ingat Saya' : 'Remember Me'}</span>
                </label>
                <span className="text-[#64748B] text-[12px]">
                  {isId ? 'Sandi:' : 'Pass:'}{' '}
                  <code className="font-semibold text-[#072D59]">password123</code>
                </span>
              </div>

              <button
                type="submit"
                data-testid="login-submit-button"
                className="w-full py-3 rounded-xl bg-[#2F6BFF] hover:bg-[#1D4ED8] text-white font-semibold text-[14px] shadow-sm transition-colors cursor-pointer"
              >
                {isId ? 'Masuk ke Portal' : 'Login'}
              </button>
            </form>

            {/* Divider matching "Instan Login" */}
            <div className="relative flex items-center justify-center">
              <div className="border-t border-[#E2E8F0] w-full" />
              <span className="bg-white px-3 text-[11.5px] text-[#94A3B8] font-medium whitespace-nowrap">
                {isId ? 'Masuk Instan Berdasarkan Peran' : 'Instant Role Login'}
              </span>
              <div className="border-t border-[#E2E8F0] w-full" />
            </div>

            {/* Two side-by-side buttons */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleInstantLogin('admin@cargotrace.id')}
                className="px-3 py-2.5 rounded-xl border border-[#E2E8F0] hover:border-[#2F6BFF] bg-white text-[12px] font-semibold text-[#1E293B] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-[#2F6BFF] shrink-0" />
                <span>{isId ? 'Portal Admin' : 'Admin Portal'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleInstantLogin('budisiregar@cargotrace.id')}
                className="px-3 py-2.5 rounded-xl border border-[#E2E8F0] hover:border-[#2F6BFF] bg-white text-[12px] font-semibold text-[#1E293B] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <UserCheck className="w-4 h-4 text-[#0D9488] shrink-0" />
                <span>{isId ? 'Meja Operator' : 'Operator Desk'}</span>
              </button>
            </div>
          </div>

          {/* Bottom Footer Link */}
          <div className="text-center text-[12px] text-[#64748B] pt-4">
            {isId ? 'Ingin menguji akun Pelanggan?' : 'Testing Customer isolation?'}{' '}
            <button
              type="button"
              onClick={() => handleInstantLogin('ayu@nusantararetail.co.id')}
              className="font-bold text-[#2F6BFF] hover:underline cursor-pointer"
            >
              {isId ? 'Masuk sebagai Pelanggan' : 'Sign in as Customer'}
            </button>{' '}
            · {isId ? 'Daftar lengkap di' : 'Full list in'}{' '}
            <code className="font-semibold text-[#072D59]">README.md</code>
          </div>
        </div>
      </div>
    </div>
  );
};
