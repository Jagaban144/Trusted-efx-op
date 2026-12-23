import React, { useEffect, useState } from 'react';
import { LogOut, ShieldCheck, X } from 'lucide-react';
import { CURRENCIES, CurrencyCode, UserProfile } from '../types/broker';

interface BrokerAccountModalProps {
  open: boolean;
  onClose: () => void;
  isSignedIn: boolean;
  authBusy: boolean;
  profile: UserProfile;
  wOtpEnabled: boolean;
  onToggleWOtp: (enabled: boolean) => Promise<void>;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onUpdateProfile: (patch: Partial<Pick<UserProfile, 'displayName' | 'currency'>>) => Promise<void>;
  onExportJson: () => void;
  onExportCsv: () => void;
  onGoLanding?: () => void;
  onGoLogin?: () => void;
}

export function BrokerAccountModal({
  open,
  onClose,
  isSignedIn,
  authBusy,
  profile,
  wOtpEnabled,
  onToggleWOtp,
  onSignIn,
  onSignOut,
  onUpdateProfile,
  onExportJson,
  onExportCsv,
  onGoLanding,
  onGoLogin,
}: BrokerAccountModalProps) {
  const [name, setName] = useState(profile.displayName);
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [saving, setSaving] = useState(false);
  const [togglingOtp, setTogglingOtp] = useState(false);

  useEffect(() => {
    setName(profile.displayName);
    setCurrency(profile.currency);
  }, [profile.displayName, profile.currency, open]);

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onUpdateProfile({ displayName: name.trim(), currency });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleOtpToggle = async () => {
    setTogglingOtp(true);
    try {
      await onToggleWOtp(!wOtpEnabled);
    } finally {
      setTogglingOtp(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A192F]/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white shadow-xl border border-slate-200 animate-modal-in overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 id="account-modal-title" className="font-display text-lg font-semibold text-[#0A192F]">
            Account &amp; Security
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="p-2 -mr-2 rounded-lg text-slate-400 hover:text-[#0A192F] hover:bg-slate-100"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Cloud Auth */}
          <div className="p-4 rounded-xl bg-[#F8FAFC] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#0A192F] truncate">
                {isSignedIn ? profile.displayName : 'Not signed in'}
              </p>
              <p className="text-xs text-slate-500 truncate">
                {isSignedIn ? profile.email : 'Sign in with Google to sync privately'}
              </p>
            </div>
            {isSignedIn ? (
              <button
                type="button"
                onClick={onSignOut}
                disabled={authBusy}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-[#0A192F] hover:bg-slate-50 shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                disabled={authBusy}
                className="px-3.5 py-2 rounded-lg bg-[#0066FF] hover:bg-[#3B82F6] text-white text-xs font-medium shrink-0"
              >
                {authBusy ? 'Signing in...' : 'Sign In'}
              </button>
            )}
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label htmlFor="acc-name" className="block text-sm font-medium text-[#0A192F] mb-1">
                Display name
              </label>
              <input
                id="acc-name"
                type="text"
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
              />
            </div>

            <div>
              <label htmlFor="acc-currency" className="block text-sm font-medium text-[#0A192F] mb-1">
                Display currency
              </label>
              <select
                id="acc-currency"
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

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-lg bg-[#0A192F] hover:bg-[#0D2342] text-white text-sm font-medium transition-colors"
            >
              {saving ? 'Saving...' : 'Save Preferences'}
            </button>
          </form>

          {/* W-OTP Debit Guard */}
          <div className="p-4 rounded-xl border border-slate-200/80 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0A192F]">
                <ShieldCheck className="w-4 h-4 text-[#0066FF]" aria-hidden="true" />
                W-OTP debit protection
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Require a 6-digit confirmation code for withdrawals &amp; wires
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={wOtpEnabled}
              disabled={togglingOtp}
              onClick={handleOtpToggle}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors shrink-0 ${
                wOtpEnabled
                  ? 'bg-[#0066FF] text-white hover:bg-[#3B82F6]'
                  : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
              }`}
            >
              {wOtpEnabled ? 'Enabled' : 'Disabled'}
            </button>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onExportCsv}
                className="py-2 px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-[#0A192F]"
              >
                Export CSV
              </button>
              <button
                type="button"
                onClick={onExportJson}
                className="py-2 px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-[#0A192F]"
              >
                Export JSON
              </button>
            </div>

            {(onGoLanding || (!isSignedIn && onGoLogin)) && (
              <div className="pt-1 flex items-center justify-center gap-4 text-xs text-slate-500">
                {onGoLanding && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onGoLanding();
                    }}
                    className="hover:text-[#0A192F] transition-colors"
                  >
                    Home / Landing Page
                  </button>
                )}
                {!isSignedIn && onGoLogin && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onGoLogin();
                    }}
                    className="hover:text-[#0A192F] transition-colors"
                  >
                    Full Login Screen
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
