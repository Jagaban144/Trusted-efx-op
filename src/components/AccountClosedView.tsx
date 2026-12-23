import React from 'react';
import { Ban, LogOut, ShieldAlert } from 'lucide-react';
import { AccountStatus } from '../types/broker';

interface AccountClosedViewProps {
  status: Extract<AccountStatus, 'closed' | 'suspended'>;
  email: string;
  accountCode: string;
  note?: string;
  onSignOut: () => Promise<void>;
}

export function AccountClosedView({
  status,
  email,
  accountCode,
  note,
  onSignOut,
}: AccountClosedViewProps) {
  const isClosed = status === 'closed';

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
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
            isClosed ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'
          }`}>
            {isClosed ? (
              <Ban className="w-6 h-6" aria-hidden="true" />
            ) : (
              <ShieldAlert className="w-6 h-6" aria-hidden="true" />
            )}
          </div>

          <div>
            <h1 className="font-display text-2xl font-semibold text-[#0A192F] tracking-tight">
              {isClosed ? 'Account closed' : 'Account temporarily suspended'}
            </h1>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              {isClosed
                ? 'This TrustedEfx Option account has been closed. Deposits, withdrawals, transfers, and trading access are disabled.'
                : 'Access to this TrustedEfx Option account is temporarily suspended pending account review. Outbound transactions and trading are paused.'}
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Account email</span>
              <span className="font-medium text-[#0A192F] break-all">{email}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Account code</span>
              <span className="font-mono font-medium text-[#0A192F]">{accountCode}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Status</span>
              <span className={`font-medium capitalize ${isClosed ? 'text-rose-700' : 'text-amber-700'}`}>
                {status}
              </span>
            </div>
          </div>

          {note && (
            <div className="rounded-xl bg-[#EFF6FF] border border-blue-100 p-3.5 text-xs text-[#003580]">
              <p className="font-semibold">Account notice</p>
              <p className="mt-1 leading-relaxed">{note}</p>
            </div>
          )}

          <p className="text-xs text-slate-500 leading-relaxed">
            If you believe this status is an error or would like to request account assistance, please contact TrustedEfx Option support with your account code above.
          </p>

          <button
            type="button"
            onClick={() => void onSignOut()}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 min-h-[44px] rounded-lg bg-[#0A192F] hover:bg-[#0D2342] text-white text-sm font-medium transition-colors"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </main>

      <footer className="text-center text-xs text-slate-400">
        TrustedEfx Option · Private Banking, Brokerage &amp; Multi-Asset Ledger
      </footer>
    </div>
  );
}
