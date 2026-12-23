import React, { useState } from 'react';
import { CheckCircle2, LogOut, MailCheck, RefreshCw, ShieldCheck } from 'lucide-react';

interface VerifyEmailViewProps {
  email: string;
  busy: boolean;
  message: string | null;
  error: string | null;
  onRefreshStatus: () => Promise<void>;
  onResendEmail: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function VerifyEmailView({
  email,
  busy,
  message,
  error,
  onRefreshStatus,
  onResendEmail,
  onSignOut,
}: VerifyEmailViewProps) {
  const [resentCooldown, setResentCooldown] = useState(false);

  const handleResend = async () => {
    if (resentCooldown || busy) return;
    await onResendEmail();
    setResentCooldown(true);
    window.setTimeout(() => setResentCooldown(false), 15000);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-between p-6 sm:p-10">
      <header className="w-full max-w-4xl mx-auto flex items-center justify-between">
        <span className="inline-flex items-center gap-2.5 font-display text-lg font-bold text-[#0A192F]">
          <img src="/logo-trustedefx.svg" alt="" className="w-7 h-7 rounded-lg" />
          <span>TrustedEfx Option</span>
        </span>
        <button
          type="button"
          onClick={() => void onSignOut()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:text-[#0A192F] hover:bg-slate-200/60 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          Sign Out
        </button>
      </header>

      <main className="w-full max-w-md mx-auto my-8">
        <div className="card-elevated rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] text-[#0066FF] flex items-center justify-center">
            <MailCheck className="w-6 h-6" aria-hidden="true" />
          </div>

          <div>
            <h1 className="font-display text-2xl font-semibold text-[#0A192F] tracking-tight">
              Verify your email address
            </h1>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              We sent a verification link to{' '}
              <span className="font-medium text-[#0A192F] break-all">{email}</span>. Click the link in your inbox (or spam folder) to activate your account and enter the dashboard.
            </p>
          </div>

          {error && (
            <p role="alert" className="text-xs px-3.5 py-2.5 rounded-lg bg-rose-50 text-rose-800 leading-relaxed">
              {error}
            </p>
          )}

          {message && (
            <p role="status" className="text-xs px-3.5 py-2.5 rounded-lg bg-emerald-50 text-emerald-800 leading-relaxed">
              {message}
            </p>
          )}

          <div className="space-y-3 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={() => void onRefreshStatus()}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 min-h-[44px] rounded-lg bg-[#0066FF] hover:bg-[#3B82F6] disabled:opacity-65 text-white text-sm font-medium transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              {busy ? 'Checking verification...' : "I've Verified — Continue"}
            </button>

            <button
              type="button"
              disabled={busy || resentCooldown}
              onClick={() => void handleResend()}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 min-h-[44px] rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-[#0A192F] text-sm font-medium transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} aria-hidden="true" />
              {resentCooldown ? 'Verification Link Sent' : 'Resend Verification Email'}
            </button>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-start gap-2 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-[#0066FF] mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              Email verification helps confirm account ownership for every email &amp; password sign-up.
            </span>
          </div>
        </div>
      </main>

      <footer className="text-center text-xs text-slate-400">
        TrustedEfx Option · Private Banking, Brokerage &amp; Multi-Asset Ledger
      </footer>
    </div>
  );
}
