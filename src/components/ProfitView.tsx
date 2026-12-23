import React, { useState } from 'react';
import { ArrowRight, Calculator, Check, TrendingUp } from 'lucide-react';
import {
  CurrencyCode,
  FiatAccount,
  PROFIT_PLANS,
  Portfolio,
  ProfitOption,
  Transaction,
  UserProfile,
} from '../types/broker';
import { formatFiat, fromUsd, getAccountLabel, toUsd } from '../utils/brokerMath';
import { CountdownBanner } from './CountdownBanner';

interface ProfitViewProps {
  profile: UserProfile;
  portfolio: Portfolio;
  currency: CurrencyCode;
  transactions: Transaction[];
  onClaimProfit: (amountUsd: number, targetAccount: FiatAccount, note: string) => Promise<void>;
  onUpdateProfitPreferences: (patch: Pick<Portfolio, 'profitOption' | 'profitAutoCompound'>) => Promise<void>;
}

export function ProfitView({
  profile,
  portfolio,
  currency,
  transactions,
  onClaimProfit,
  onUpdateProfitPreferences,
}: ProfitViewProps) {
  const [claimInput, setClaimInput] = useState('');
  const [targetAccount, setTargetAccount] = useState<FiatAccount>('checking');
  const [note, setNote] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [savingPlan, setSavingPlan] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [calcDeposit, setCalcDeposit] = useState('100000');
  const [calcPlan, setCalcPlan] = useState<Exclude<ProfitOption, 'none'>>(
    portfolio.profitOption === 'none' ? 'institutional' : portfolio.profitOption
  );

  const profitTxs = transactions.filter((t) => t.type === 'profit_credit' || t.type === 'profit_claim');
  const currentRate =
    portfolio.profitRatePct > 0
      ? portfolio.profitRatePct
      : portfolio.profitOption !== 'none'
        ? PROFIT_PLANS[portfolio.profitOption].ratePct
        : 0;

  const parsedCalc = Math.max(0, Number(calcDeposit) || 0);
  const estProfit = (parsedCalc * PROFIT_PLANS[calcPlan].ratePct) / 100;

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const val = Number(claimInput);
    if (!Number.isFinite(val) || val <= 0) {
      setError('Enter a valid amount to transfer.');
      return;
    }
    const usdAmount = toUsd(val, currency);
    if (usdAmount > portfolio.profitBalanceUsd + 0.01) {
      setError('Amount exceeds available profit balance.');
      return;
    }
    setClaiming(true);
    try {
      await onClaimProfit(usdAmount, targetAccount, note.trim() || `Profit transfer to ${getAccountLabel(targetAccount)}`);
      setClaimInput('');
      setNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transfer failed.');
    } finally {
      setClaiming(false);
    }
  };

  const handleSelectPlan = async (option: Exclude<ProfitOption, 'none'>) => {
    setSavingPlan(true);
    try {
      await onUpdateProfitPreferences({
        profitOption: option,
        profitAutoCompound: portfolio.profitAutoCompound,
      });
    } finally {
      setSavingPlan(false);
    }
  };

  const handleToggleAutoCompound = async () => {
    setSavingPlan(true);
    try {
      await onUpdateProfitPreferences({
        profitOption: portfolio.profitOption,
        profitAutoCompound: !portfolio.profitAutoCompound,
      });
    } finally {
      setSavingPlan(false);
    }
  };

  const fillMaxClaim = () => {
    setClaimInput(fromUsd(portfolio.profitBalanceUsd, currency).toFixed(2));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#0A192F] tracking-tight">
            Profit Option &amp; Yield
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track accrued profit balances, select a profit option cycle, and transfer profit to your banking accounts.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#EFF6FF] text-[#003580] text-xs font-medium w-fit">
          <TrendingUp className="w-4 h-4 text-[#0066FF]" aria-hidden="true" />
          <span>
            {portfolio.profitCycleLabel || 'Standard Cycle'} · {currentRate.toFixed(1)}% rate
          </span>
        </div>
      </div>

      <CountdownBanner
        label={profile.countdownLabel}
        targetMs={profile.countdownTargetMs}
        active={profile.countdownActive}
      />

      {/* Profit KPI Strip */}
      <div className="card-elevated rounded-2xl grid grid-cols-1 sm:grid-cols-3 overflow-hidden">
        <div className="p-5 border-b sm:border-b-0 sm:border-r border-slate-200/80">
          <p className="text-xs text-slate-500">Available Profit Balance</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-emerald-700">
            {formatFiat(portfolio.profitBalanceUsd, currency)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Ready to transfer or compound</p>
        </div>
        <div className="p-5 border-b sm:border-b-0 sm:border-r border-slate-200/80">
          <p className="text-xs text-slate-500">Total Profit Claimed</p>
          <p className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-[#0A192F]">
            {formatFiat(portfolio.totalProfitClaimedUsd || 0, currency)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Transferred to checking / cash</p>
        </div>
        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-slate-500">Auto-Compound</p>
            <p className="mt-1 text-sm font-semibold text-[#0A192F]">
              {portfolio.profitAutoCompound ? 'Enabled' : 'Manual Claim'}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">Roll earnings into next cycle</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={portfolio.profitAutoCompound}
            disabled={savingPlan}
            onClick={handleToggleAutoCompound}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors shrink-0 ${
              portfolio.profitAutoCompound
                ? 'bg-[#0066FF] text-white hover:bg-[#3B82F6]'
                : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
            }`}
          >
            {portfolio.profitAutoCompound ? 'On' : 'Off'}
          </button>
        </div>
      </div>

      {/* Main Split: Plan Selector + Claim Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 space-y-4">
          <div className="card-elevated rounded-2xl p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#0A192F]">Select Profit Option</h2>
            <div className="grid grid-cols-1 gap-3">
              {(['steady', 'growth', 'institutional'] as Exclude<ProfitOption, 'none'>[]).map((key) => {
                const plan = PROFIT_PLANS[key];
                const active = portfolio.profitOption === key;
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={savingPlan}
                    onClick={() => handleSelectPlan(key)}
                    className={`w-full text-left p-4 rounded-xl border transition-all ${
                      active
                        ? 'border-[#0066FF] bg-[#EFF6FF]/60 ring-1 ring-[#0066FF]'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-base font-semibold text-[#0A192F]">
                          {plan.label}
                        </span>
                        {active && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#0066FF] text-white text-[11px] font-medium">
                            <Check className="w-3 h-3" aria-hidden="true" />
                            Active
                          </span>
                        )}
                      </div>
                      <span className="font-mono tabular-nums text-sm font-semibold text-[#003580]">
                        {plan.ratePct.toFixed(1)}% / {plan.cycleDays}d
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{plan.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Yield Estimator */}
          <div className="card-elevated rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-[#0066FF]" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-[#0A192F]">Cycle Estimator</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="profit-calc-amt" className="block text-xs font-medium text-slate-600 mb-1">
                  Reference capital ({currency})
                </label>
                <input
                  id="profit-calc-amt"
                  type="number"
                  min="0"
                  step="any"
                  value={calcDeposit}
                  onChange={(e) => setCalcDeposit(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 font-mono text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                />
              </div>
              <div>
                <label htmlFor="profit-calc-plan" className="block text-xs font-medium text-slate-600 mb-1">
                  Profit option tier
                </label>
                <select
                  id="profit-calc-plan"
                  value={calcPlan}
                  onChange={(e) => setCalcPlan(e.target.value as Exclude<ProfitOption, 'none'>)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] bg-white focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                >
                  <option value="steady">Steady Yield (3.5%)</option>
                  <option value="growth">Balanced Growth (5.8%)</option>
                  <option value="institutional">Institutional Tier (8.5%)</option>
                </select>
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[#F8FAFC] flex items-center justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500">Projected cycle profit</p>
                <p className="font-mono tabular-nums text-xl font-semibold text-emerald-700">
                  +{formatFiat(estProfit, currency, { alreadyConverted: true })}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-500">Cycle duration</p>
                <p className="font-mono text-sm font-medium text-[#0A192F]">
                  {PROFIT_PLANS[calcPlan].cycleDays} days
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Right Rail: Transfer Profit & Recent Profit History */}
        <aside className="lg:col-span-5 space-y-6">
          <form onSubmit={handleClaim} className="card-elevated rounded-2xl p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#0A192F]">Transfer Profit</h2>
            <p className="text-xs text-slate-500">
              Move accrued profit into Private Checking, Reserve Savings, or Brokerage Cash.
            </p>

            {error && (
              <p role="alert" className="text-xs px-3 py-2 rounded-lg bg-rose-50 text-rose-800">
                {error}
              </p>
            )}

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="profit-claim-amt" className="text-xs font-medium text-[#0A192F]">
                  Amount ({currency})
                </label>
                <button
                  type="button"
                  onClick={fillMaxClaim}
                  className="text-xs font-medium text-[#0066FF] hover:text-[#003580]"
                >
                  Use max
                </button>
              </div>
              <input
                id="profit-claim-amt"
                type="number"
                min="1"
                step="any"
                value={claimInput}
                onChange={(e) => setClaimInput(e.target.value)}
                placeholder="0.00"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 font-mono text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
              />
            </div>

            <div>
              <label htmlFor="profit-target-acc" className="block text-xs font-medium text-[#0A192F] mb-1">
                Destination account
              </label>
              <select
                id="profit-target-acc"
                value={targetAccount}
                onChange={(e) => setTargetAccount(e.target.value as FiatAccount)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] bg-white focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
              >
                <option value="checking">Private Checking</option>
                <option value="savings">Reserve Savings</option>
                <option value="brokerage">Brokerage Cash</option>
              </select>
            </div>

            <div>
              <label htmlFor="profit-note" className="block text-xs font-medium text-[#0A192F] mb-1">
                Note (optional)
              </label>
              <input
                id="profit-note"
                type="text"
                maxLength={240}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Cycle payout transfer"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
              />
            </div>

            <button
              type="submit"
              disabled={claiming || portfolio.profitBalanceUsd <= 0}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 min-h-[44px] rounded-lg bg-[#0066FF] hover:bg-[#3B82F6] disabled:opacity-60 text-white text-sm font-medium transition-colors"
            >
              <span>{claiming ? 'Transferring...' : 'Transfer Profit'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>

          <section className="card-elevated rounded-2xl p-5 sm:p-6 space-y-3">
            <h2 className="font-display text-base font-semibold text-[#0A192F]">Profit Activity</h2>
            {profitTxs.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                No profit credits or transfers recorded yet.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {profitTxs.slice(0, 6).map((tx) => (
                  <li key={tx.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#0A192F] truncate">
                        {tx.type === 'profit_credit' ? 'Profit Credit' : 'Profit Transfer'}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {new Date(tx.createdAtMs).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · {tx.destinationLabel}
                      </p>
                    </div>
                    <p className="font-mono tabular-nums text-sm font-medium text-emerald-700 shrink-0">
                      +{formatFiat(tx.amountUsd, currency)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
