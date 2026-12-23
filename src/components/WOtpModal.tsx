import React, { useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck, X } from 'lucide-react';
import { WOtpChallenge } from '../types/broker';
import { verifyWOtpChallenge } from '../utils/brokerMath';

interface WOtpModalProps {
  challenge: WOtpChallenge | null;
  busy?: boolean;
  onRegenerate: () => void;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

export function WOtpModal({
  challenge,
  busy = false,
  onRegenerate,
  onCancel,
  onConfirm,
}: WOtpModalProps) {
  const [codeInput, setCodeInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    setCodeInput('');
    setError(null);
  }, [challenge?.code]);

  useEffect(() => {
    if (!challenge) return;
    const tick = () => {
      setSecondsLeft(Math.max(0, Math.ceil((challenge.expiresAtMs - Date.now()) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [challenge]);

  if (!challenge) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = verifyWOtpChallenge(challenge, codeInput);
    if (!res.ok) {
      setError(res.error || 'Invalid confirmation code.');
      return;
    }
    setError(null);
    await onConfirm();
  };

  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A192F]/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wotp-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white shadow-xl border border-slate-200 animate-modal-in overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#0066FF]" aria-hidden="true" />
            <h2 id="wotp-title" className="font-display text-lg font-semibold text-[#0A192F]">
              W-OTP Debit Confirmation
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Cancel W-OTP verification"
            className="p-2 -mr-2 rounded-lg text-slate-400 hover:text-[#0A192F] hover:bg-slate-100"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="space-y-1 text-sm">
            <p className="font-medium text-[#0A192F]">{challenge.actionSummary}</p>
            <p className="text-xs text-slate-500 font-mono tabular-nums">
              {challenge.amountLabel}
              <span className="mx-1.5" aria-hidden="true">·</span>
              {challenge.railLabel}
            </p>
          </div>

          <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-slate-500">One-time verification code</p>
              <p className="mt-1 font-mono tabular-nums text-2xl font-bold tracking-[0.22em] text-[#0A192F]">
                {challenge.code}
              </p>
            </div>
            <div className="text-right shrink-0 space-y-1">
              <p className={`font-mono tabular-nums text-xs ${secondsLeft <= 20 ? 'text-rose-700' : 'text-slate-500'}`}>
                {secondsLeft > 0 ? `${mins}:${secs} left` : 'Expired'}
              </p>
              <button
                type="button"
                onClick={onRegenerate}
                disabled={busy}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0066FF] hover:text-[#003580]"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                New code
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="wotp-input" className="block text-sm font-medium text-[#0A192F] mb-1.5">
              Enter 6-digit W-OTP code to authorize
            </label>
            <input
              id="wotp-input"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={codeInput}
              onChange={(e) => {
                setCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                setError(null);
              }}
              placeholder="000000"
              className="w-full px-4 py-3 rounded-lg border border-slate-300 bg-white font-mono tabular-nums text-xl tracking-[0.3em] text-center text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF] focus:border-transparent"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs px-3 py-2 rounded-lg bg-rose-50 text-rose-800">
              {error}
            </p>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              disabled={busy}
              className="py-2.5 px-4 min-h-[42px] rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-sm font-medium text-[#0A192F]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || secondsLeft === 0 || codeInput.length !== 6}
              className="py-2.5 px-4 min-h-[42px] rounded-lg bg-[#0066FF] hover:bg-[#3B82F6] disabled:bg-slate-200 disabled:text-slate-500 text-white text-sm font-medium transition-colors"
            >
              {busy ? 'Authorizing...' : 'Authorize Debit'}
            </button>
          </div>

          <p className="text-[11px] leading-relaxed text-slate-500">
            Local per-session confirmation code used to guard ledger debits. Not sent over SMS or email.
          </p>
        </form>
      </div>
    </div>
  );
}
