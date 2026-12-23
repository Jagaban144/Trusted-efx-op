import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, Mail, ShieldCheck, UserPlus } from 'lucide-react';
import { CURRENCIES, CurrencyCode } from '../types/broker';

export type AuthTabMode = 'login' | 'signup' | 'reset';

export interface SignUpPayload {
  firstName: string;
  surname: string;
  username: string;
  country: string;
  fullName: string;
  email: string;
  password: string;
  currency: CurrencyCode;
}

interface LoginViewProps {
  initialMode?: AuthTabMode;
  authBusy: boolean;
  errorMessage: string | null;
  infoMessage?: string | null;
  onGoogleSignIn: () => Promise<void>;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (payload: SignUpPayload) => Promise<void>;
  onPasswordReset: (email: string) => Promise<void>;
  onClearMessages: () => void;
  onBackHome: () => void;
}

export function LoginView({
  initialMode = 'login',
  authBusy,
  errorMessage,
  infoMessage,
  onGoogleSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onPasswordReset,
  onClearMessages,
  onBackHome,
}: LoginViewProps) {
  const [mode, setMode] = useState<AuthTabMode>(initialMode);
  const [firstName, setFirstName] = useState('');
  const [surname, setSurname] = useState('');
  const [username, setUsername] = useState('');
  const [country, setCountry] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const switchMode = (next: AuthTabMode) => {
    setMode(next);
    setLocalError(null);
    onClearMessages();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearMessages();

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setLocalError('Enter a valid email address.');
      return;
    }

    if (mode === 'reset') {
      await onPasswordReset(cleanEmail);
      return;
    }

    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'signup') {
      const cleanFirst = firstName.trim();
      const cleanSurname = surname.trim();
      const cleanUsername = username.trim().replace(/[^a-zA-Z0-9._-]/g, '');
      const cleanCountry = country.trim();
      if (!cleanFirst || !cleanSurname) {
        setLocalError('Enter both your first name and surname to create an account.');
        return;
      }
      if (cleanUsername.length < 3) {
        setLocalError('Choose a username with at least 3 letters or numbers.');
        return;
      }
      if (!cleanCountry) {
        setLocalError('Enter your country of residence.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('Passwords do not match.');
        return;
      }
      await onEmailSignUp({
        firstName: cleanFirst,
        surname: cleanSurname,
        username: cleanUsername,
        country: cleanCountry,
        fullName: `${cleanFirst} ${cleanSurname}`.trim(),
        email: cleanEmail,
        password,
        currency,
      });
      return;
    }

    await onEmailSignIn(cleanEmail, password);
  };

  const visibleError = localError || errorMessage;

  return (
    <div className="min-h-screen bg-[#F8FAFC] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Architectural Branding Panel (Desktop) */}
      <div className="hidden lg:flex lg:col-span-6 relative overflow-hidden bg-[#0A192F] text-white flex-col justify-between p-12">
        <img
          src="/src/assets/images/broker_hero_navy_1797860876253.jpg"
          alt="Dark navy minimalist architectural surface"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0A192F]/95 via-[#0A192F]/75 to-[#003580]/40"
        />

        <div className="relative z-10">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2.5 font-display text-xl font-bold tracking-tight text-white hover:opacity-90 transition-opacity"
          >
            <img src="/logo-trustedefx.svg" alt="" className="w-8 h-8 rounded-lg" />
            <span>TrustedEfx Option</span>
          </button>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <h1 className="font-display text-4xl font-semibold leading-tight tracking-tight [text-wrap:balance]">
            {mode === 'signup'
              ? 'Open your private wealth account.'
              : mode === 'reset'
                ? 'Recover access safely.'
                : 'Welcome back to your private vault.'}
          </h1>
          <p className="text-sm text-slate-200/90 leading-relaxed">
            Access checking, reserve savings, Capitec &amp; SWIFT wires, Profit Options, live countdown tracking, verification settings, and BTC, ETH &amp; PYUSD vaults.
          </p>

          <ul className="space-y-3 text-sm text-slate-200/90 pt-2">
            <li className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#60A5FA] mt-0.5 shrink-0" aria-hidden="true" />
              <span>Private per-account data secured with Firebase Authentication.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <UserPlus className="w-4 h-4 text-[#60A5FA] mt-0.5 shrink-0" aria-hidden="true" />
              <span>Sign in with Google or create a standard email &amp; password account.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-[#60A5FA] mt-0.5 shrink-0" aria-hidden="true" />
              <span>Never enter real bank credentials or wallet seed phrases.</span>
            </li>
          </ul>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          TrustedEfx Option · Private Banking, Brokerage &amp; Multi-Asset Ledger
        </p>
      </div>

      {/* Right Auth Form Column */}
      <div className="lg:col-span-6 flex flex-col justify-between p-6 sm:p-10">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0A192F] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to home
          </button>
          <span className="lg:hidden inline-flex items-center gap-2 font-display text-base font-bold text-[#0A192F]">
            <img src="/logo-trustedefx.svg" alt="" className="w-6 h-6 rounded-md" />
            TrustedEfx Option
          </span>
        </div>

        <div className="w-full max-w-md mx-auto py-8">
          <div className="card-elevated rounded-2xl p-6 sm:p-8 space-y-5">
            {/* Segmented Mode Tabs */}
            {mode !== 'reset' && (
              <div
                className="grid grid-cols-2 p-1 rounded-xl bg-slate-100"
                role="tablist"
                aria-label="Authentication mode"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => switchMode('login')}
                  className={`py-2 rounded-lg text-sm font-medium transition-colors ${
                    mode === 'login'
                      ? 'bg-white text-[#0A192F] shadow-xs'
                      : 'text-slate-600 hover:text-[#0A192F]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signup'}
                  onClick={() => switchMode('signup')}
                  className={`py-2 rounded-lg text-sm font-medium transition-colors ${
                    mode === 'signup'
                      ? 'bg-white text-[#0A192F] shadow-xs'
                      : 'text-slate-600 hover:text-[#0A192F]'
                  }`}
                >
                  Create Account
                </button>
              </div>
            )}

            <div>
              <p className="text-xs text-slate-500">Secure account entry</p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-[#0A192F] tracking-tight">
                {mode === 'login'
                  ? 'Sign in to TrustedEfx Option'
                  : mode === 'signup'
                    ? 'Create your account'
                    : 'Reset your password'}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {mode === 'login'
                  ? 'Enter your credentials or continue with Google.'
                  : mode === 'signup'
                    ? 'Register to open your banking, profit, and multi-asset workspace.'
                    : 'We will send a password reset link to your email address.'}
              </p>
            </div>

            {visibleError && (
              <p role="alert" className="text-xs px-3.5 py-2.5 rounded-lg bg-rose-50 text-rose-800 leading-relaxed">
                {visibleError}
              </p>
            )}

            {infoMessage && (
              <p role="status" className="text-xs px-3.5 py-2.5 rounded-lg bg-emerald-50 text-emerald-800 leading-relaxed">
                {infoMessage}
              </p>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="auth-first-name" className="block text-xs font-medium text-[#0A192F] mb-1">
                        First name
                      </label>
                      <input
                        id="auth-first-name"
                        type="text"
                        required
                        maxLength={60}
                        autoComplete="given-name"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        placeholder="e.g. Jordan"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                      />
                    </div>
                    <div>
                      <label htmlFor="auth-surname" className="block text-xs font-medium text-[#0A192F] mb-1">
                        Surname
                      </label>
                      <input
                        id="auth-surname"
                        type="text"
                        required
                        maxLength={60}
                        autoComplete="family-name"
                        value={surname}
                        onChange={(e) => setSurname(e.target.value)}
                        placeholder="e.g. Rivera"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="auth-username" className="block text-xs font-medium text-[#0A192F] mb-1">
                        Username
                      </label>
                      <input
                        id="auth-username"
                        type="text"
                        required
                        maxLength={40}
                        autoComplete="username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value.replace(/[^a-zA-Z0-9._-]/g, ''))}
                        placeholder="e.g. jordan.r"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                      />
                    </div>
                    <div>
                      <label htmlFor="auth-country" className="block text-xs font-medium text-[#0A192F] mb-1">
                        Country
                      </label>
                      <input
                        id="auth-country"
                        type="text"
                        required
                        maxLength={80}
                        autoComplete="country-name"
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                        placeholder="e.g. United Kingdom"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium text-[#0A192F] mb-1">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    maxLength={200}
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                  />
                </div>
              </div>

              {mode !== 'reset' && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label htmlFor="auth-password" className="block text-xs font-medium text-[#0A192F]">
                      Password
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => switchMode('reset')}
                        className="text-xs font-medium text-[#0066FF] hover:text-[#003580]"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter password'}
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="p-1.5 text-slate-400 hover:text-[#0A192F] absolute right-2 top-1/2 -translate-y-1/2"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              {mode === 'signup' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="auth-confirm" className="block text-xs font-medium text-[#0A192F] mb-1">
                      Confirm password
                    </label>
                    <input
                      id="auth-confirm"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat password"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-currency" className="block text-xs font-medium text-[#0A192F] mb-1">
                      Preferred currency
                    </label>
                    <select
                      id="auth-currency"
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] bg-white focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                    >
                      {CURRENCIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-2.5 min-h-[44px] rounded-lg bg-[#0066FF] hover:bg-[#3B82F6] disabled:opacity-65 text-white text-sm font-medium transition-colors"
              >
                {authBusy
                  ? 'Please wait...'
                  : mode === 'login'
                    ? 'Sign In'
                    : mode === 'signup'
                      ? 'Create Account'
                      : 'Send Reset Link'}
              </button>
            </form>

            {mode === 'reset' ? (
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="w-full text-center text-xs font-medium text-[#0066FF] hover:text-[#003580]"
              >
                Back to Sign In
              </button>
            ) : (
              <>
                <div className="relative flex items-center py-1">
                  <div className="flex-1 border-t border-slate-200" />
                  <span className="px-3 text-[11px] text-slate-400">or</span>
                  <div className="flex-1 border-t border-slate-200" />
                </div>

                <button
                  type="button"
                  onClick={onGoogleSignIn}
                  disabled={authBusy}
                  className="w-full inline-flex items-center justify-center gap-3 px-4 py-2.5 min-h-[44px] rounded-lg bg-[#0A192F] hover:bg-[#0D2342] disabled:opacity-65 text-white text-sm font-medium transition-colors"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.9h5.5c-.24 1.25-.96 2.3-2.04 3.01l3.3 2.56c1.92-1.77 3.04-4.38 3.04-7.47 0-.72-.06-1.41-.18-2.08H12z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 22c2.76 0 5.07-.91 6.76-2.47l-3.3-2.56c-.91.61-2.08.98-3.46.98-2.66 0-4.91-1.8-5.71-4.21H2.88v2.64C4.56 19.72 8.01 22 12 22z"
                    />
                    <path
                      fill="#4A90E2"
                      d="M6.29 13.74A6.01 6.01 0 0 1 5.97 12c0-.61.11-1.2.32-1.74V7.62H2.88A10.01 10.01 0 0 0 2 12c0 1.61.39 3.14 1.08 4.38l3.21-2.64z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M12 6.05c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.06 2.99 14.75 2 12 2 8.01 2 4.56 4.28 2.88 7.62l3.41 2.64C7.09 7.85 9.34 6.05 12 6.05z"
                    />
                  </svg>
                  <span>{authBusy ? 'Opening Google Sign-In...' : 'Continue with Google'}</span>
                </button>
              </>
            )}

            <p className="text-[11px] text-slate-500 leading-relaxed">
              Protected by Firebase Authentication.
            </p>
          </div>
        </div>

        <p className="text-center text-xs text-slate-400 lg:hidden">
          TrustedEfx Option · Private Banking &amp; Multi-Asset Ledger
        </p>
        <div className="hidden lg:block" />
      </div>
    </div>
  );
}
