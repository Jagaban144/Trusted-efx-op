import React, { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Send,
} from 'lucide-react';
import {
  AppView,
  CurrencyCode,
  MarketQuotes,
  Portfolio,
  Transaction,
  UserProfile,
  VAULT_ASSETS,
  VaultAsset,
} from '../types/broker';
import {
  computePortfolioMetrics,
  formatAssetUnits,
  formatFiat,
  getAssetName,
  getTxLabel,
  inferTxAsset,
  isInboundTx,
} from '../utils/brokerMath';
import { PriceChart } from './PriceChart';
import { CountdownBanner } from './CountdownBanner';

interface BrokerOverviewViewProps {
  profile: UserProfile;
  portfolio: Portfolio;
  currency: CurrencyCode;
  quotes: MarketQuotes;
  transactions: Transaction[];
  onNavigate: (view: AppView) => void;
  onOpenBankingTab: (tab: 'deposit' | 'withdraw' | 'transfer') => void;
  onOpenTrade: (asset: VaultAsset, side: 'buy' | 'sell') => void;
}

export function BrokerOverviewView({
  profile,
  portfolio,
  currency,
  quotes,
  transactions,
  onNavigate,
  onOpenBankingTab,
  onOpenTrade,
}: BrokerOverviewViewProps) {
  const [chartAsset, setChartAsset] = useState<VaultAsset>('BTC');
  const metrics = computePortfolioMetrics(portfolio, quotes);
  const pnlPositive = metrics.unrealizedPnlUsd >= 0;
  const recentTxs = transactions.slice(0, 6);
  const pendingCount = transactions.filter((t) => t.status === 'pending').length;

  return (
    <div className="space-y-6 md:space-y-8">
      {/* Unified Net Worth Hero */}
      <section aria-label="Account summary" className="space-y-4">
        <div className="relative overflow-hidden rounded-2xl bg-[#0A192F] text-white shadow-[0_8px_24px_rgba(10,25,47,0.14)]">
          <img
            src="/src/assets/images/broker_hero_navy_1797860876253.jpg"
            alt="Architectural dark navy financial facade"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0A192F]/95 via-[#0A192F]/82 to-[#003580]/45"
          />

          <div className="relative z-10 p-6 sm:p-8 lg:p-10 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
            <div className="max-w-xl">
              <p className="text-xs sm:text-sm text-blue-200/90 tracking-wide">
                Total Net Worth
                <span className="mx-2 opacity-60" aria-hidden="true">·</span>
                {profile.accountCode}
              </p>
              <h1 className="mt-2 font-mono tabular-nums text-4xl sm:text-5xl font-semibold tracking-tight text-white">
                {formatFiat(metrics.totalPortfolioUsd, currency)}
              </h1>
              <p className="mt-2.5 text-sm text-slate-200/90 font-mono tabular-nums">
                Profit:{' '}
                <span className="text-emerald-300">
                  +{formatFiat(metrics.profitBalanceUsd, currency)}
                </span>
                <span className="mx-2 opacity-50" aria-hidden="true">·</span>
                KYC:{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('settings')}
                  className="underline decoration-white/40 underline-offset-2 capitalize hover:text-white"
                >
                  {profile.verificationStatus}
                </button>
                <span className="mx-2 opacity-50" aria-hidden="true">·</span>
                {portfolio.wOtpEnabled ? 'W-OTP Active' : 'W-OTP Off'}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => onNavigate('profit')}
                className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded-lg bg-[#0066FF] hover:bg-[#3B82F6] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <ArrowLeftRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                Profit Option
              </button>
              <button
                type="button"
                onClick={() => onOpenBankingTab('deposit')}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg bg-white/12 hover:bg-white/20 text-white text-sm font-medium border border-white/20 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <ArrowDownLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                Deposit
              </button>
              <button
                type="button"
                onClick={() => onOpenBankingTab('withdraw')}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg bg-white/12 hover:bg-white/20 text-white text-sm font-medium border border-white/20 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                Wire / Withdraw
              </button>
            </div>
          </div>
        </div>

        {/* Live Countdown Banner */}
        <CountdownBanner
          label={profile.countdownLabel}
          targetMs={profile.countdownTargetMs}
          active={profile.countdownActive}
          accent="light"
        />

        {pendingCount > 0 && (
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="w-full text-left rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-center justify-between gap-3 hover:bg-amber-100/70 transition-colors"
          >
            <span className="text-xs sm:text-sm font-medium text-amber-900">
              {pendingCount} {pendingCount === 1 ? 'request is' : 'requests are'} pending verification approval before balances update.
            </span>
            <span className="text-xs font-medium text-amber-900 whitespace-nowrap shrink-0 underline underline-offset-2">
              View status
            </span>
          </button>
        )}

        {/* Full-width 4-KPI Strip */}
        <div className="card-elevated rounded-2xl grid grid-cols-2 lg:grid-cols-4 overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-r border-slate-200/80 lg:border-b-0">
            <p className="text-xs text-slate-500">Private Checking</p>
            <p className="mt-1.5 font-mono tabular-nums text-lg sm:text-xl font-semibold text-[#0A192F]">
              {formatFiat(portfolio.checkingBalanceUsd, currency)}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">Primary balance &amp; wires</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('profit')}
            className="text-left p-4 sm:p-5 border-b border-slate-200/80 lg:border-b-0 lg:border-r hover:bg-slate-50 transition-colors"
          >
            <p className="text-xs text-slate-500">Profit Option Balance</p>
            <p className="mt-1.5 font-mono tabular-nums text-lg sm:text-xl font-semibold text-emerald-700">
              {formatFiat(portfolio.profitBalanceUsd, currency)}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {portfolio.profitRatePct > 0 ? `${portfolio.profitRatePct.toFixed(1)}% active rate` : 'View profit plans'}
            </p>
          </button>
          <div className="p-4 sm:p-5 border-r border-slate-200/80">
            <p className="text-xs text-slate-500">Brokerage &amp; Savings</p>
            <p className="mt-1.5 font-mono tabular-nums text-lg sm:text-xl font-semibold text-[#0A192F]">
              {formatFiat(portfolio.cashBalanceUsd + portfolio.savingsBalanceUsd, currency)}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">Reserve &amp; trading cash</p>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xs text-slate-500">Digital Asset Vaults</p>
            <p className="mt-1.5 font-mono tabular-nums text-lg sm:text-xl font-semibold text-[#0A192F]">
              {formatFiat(metrics.totalCryptoUsd, currency)}
            </p>
            <p className={`mt-0.5 text-xs font-mono tabular-nums ${pnlPositive ? 'text-emerald-700' : 'text-rose-700'}`}>
              P&amp;L {formatFiat(metrics.unrealizedPnlUsd, currency, { signed: true })}
            </p>
          </div>
        </div>
      </section>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* Asset selector + Chart */}
          <div className="space-y-3">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 w-fit" role="tablist" aria-label="Chart asset">
              {VAULT_ASSETS.map((asset) => {
                const active = chartAsset === asset;
                return (
                  <button
                    key={asset}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setChartAsset(asset)}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white text-[#0A192F] shadow-xs'
                        : 'text-slate-600 hover:text-[#0A192F]'
                    }`}
                  >
                    {asset} · {formatFiat(quotes[asset].priceUsd, currency)}
                  </button>
                );
              })}
            </div>
            <PriceChart
              spotPriceUsd={quotes[chartAsset].priceUsd}
              currency={currency}
              priceSource={quotes[chartAsset].source}
              assetSymbol={chartAsset}
              assetName={getAssetName(chartAsset)}
            />
          </div>

          {/* Unified Recent Activity */}
          <section className="card-elevated rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-4 mb-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#0A192F]">
                  Recent unified activity
                </h2>
                <p className="text-xs text-slate-500">
                  Wires, transfers, deposits, and BTC / ETH / PYUSD orders
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="inline-flex items-center gap-1 text-sm font-medium text-[#0066FF] hover:text-[#003580] whitespace-nowrap shrink-0 transition-colors"
              >
                Full ledger
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {recentTxs.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm text-slate-500">No transactions recorded yet.</p>
                <button
                  type="button"
                  onClick={() => onOpenBankingTab('deposit')}
                  className="mt-3 px-4 py-2 rounded-lg bg-[#0066FF] text-white text-sm font-medium hover:bg-[#3B82F6] transition-colors"
                >
                  Make First Deposit
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recentTxs.map((tx) => {
                  const inbound = isInboundTx(tx.type);
                  const txAsset = tx.asset || inferTxAsset(tx.type);
                  const dateLabel = new Date(tx.createdAtMs).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                  });
                  return (
                    <li
                      key={tx.id}
                      className="py-3.5 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-[#0A192F] truncate">
                            {getTxLabel(tx.type)}
                          </p>
                          {tx.status !== 'completed' && (
                            <span
                              className={`text-[10px] font-medium px-1.5 py-0.5 rounded shrink-0 ${
                                tx.status === 'pending'
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                  : 'bg-rose-50 text-rose-800 border border-rose-200'
                              }`}
                            >
                              {tx.status === 'pending' ? 'Pending' : 'Declined'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 truncate">
                          {dateLabel}
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          {tx.accountRail || tx.method}
                          {tx.referenceCode && (
                            <>
                              <span className="mx-1.5" aria-hidden="true">·</span>
                              <span className="font-mono">{tx.referenceCode}</span>
                            </>
                          )}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p
                          className={`font-mono tabular-nums text-sm font-medium ${
                            tx.type === 'internal_transfer'
                              ? 'text-[#003580]'
                              : inbound
                                ? 'text-emerald-700'
                                : 'text-[#0A192F]'
                          }`}
                        >
                          {txAsset !== 'USD' && tx.btcAmount > 0
                            ? `${tx.type.includes('buy') || tx.type.includes('deposit') ? '+' : '-'}${formatAssetUnits(tx.btcAmount, txAsset, txAsset === 'PYUSD' ? 2 : 5)}`
                            : tx.type === 'internal_transfer'
                              ? formatFiat(tx.amountUsd, currency)
                              : `${inbound ? '+' : '-'}${formatFiat(tx.amountUsd, currency)}`}
                        </p>
                        <p className="font-mono tabular-nums text-xs text-slate-500">
                          {formatFiat(tx.amountUsd, currency)}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Right Rail: Vault Holdings + Allocation */}
        <aside className="lg:col-span-4 space-y-6">
          <section className="card-elevated rounded-2xl p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#0A192F]">
              Multi-asset vaults
            </h2>
            <ul className="divide-y divide-slate-100">
              {VAULT_ASSETS.map((asset) => {
                const balance =
                  asset === 'BTC' ? portfolio.btcBalance : asset === 'ETH' ? portfolio.ethBalance : portfolio.pyusdBalance;
                const valueUsd =
                  asset === 'BTC' ? metrics.btcValueUsd : asset === 'ETH' ? metrics.ethValueUsd : metrics.pyusdValueUsd;
                return (
                  <li key={asset} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenTrade(asset, 'buy')}
                      className="text-left min-w-0 flex-1 group"
                    >
                      <p className="text-sm font-medium text-[#0A192F] group-hover:text-[#0066FF] transition-colors">
                        {getAssetName(asset)}
                      </p>
                      <p className="text-xs text-slate-500 font-mono tabular-nums">
                        {formatAssetUnits(balance, asset)}
                      </p>
                    </button>
                    <p className="font-mono tabular-nums text-sm font-medium text-[#0A192F] shrink-0">
                      {formatFiat(valueUsd, currency)}
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="card-elevated rounded-2xl p-5 sm:p-6">
            <h2 className="font-display text-base font-semibold text-[#0A192F]">
              Portfolio allocation
            </h2>
            <div className="mt-4 h-2.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
              <div style={{ width: `${metrics.btcAllocationPct}%` }} className="bg-[#0066FF] transition-all duration-300" />
              <div style={{ width: `${metrics.ethAllocationPct}%` }} className="bg-[#3B82F6] transition-all duration-300" />
              <div style={{ width: `${metrics.pyusdAllocationPct}%` }} className="bg-[#0EA5E9] transition-all duration-300" />
              <div style={{ width: `${metrics.cashAllocationPct}%` }} className="bg-[#0A192F]/85 transition-all duration-300" />
            </div>

            <div className="mt-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-700">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#0066FF]" aria-hidden="true" />
                  BTC Vault
                </span>
                <span className="font-mono tabular-nums font-medium text-[#0A192F]">{metrics.btcAllocationPct.toFixed(1)}%</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-700">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#3B82F6]" aria-hidden="true" />
                  ETH Vault
                </span>
                <span className="font-mono tabular-nums font-medium text-[#0A192F]">{metrics.ethAllocationPct.toFixed(1)}%</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-700">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#0EA5E9]" aria-hidden="true" />
                  PYUSD Vault
                </span>
                <span className="font-mono tabular-nums font-medium text-[#0A192F]">{metrics.pyusdAllocationPct.toFixed(1)}%</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-700">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#0A192F]/85" aria-hidden="true" />
                  Fiat Banking
                </span>
                <span className="font-mono tabular-nums font-medium text-[#0A192F]">{metrics.cashAllocationPct.toFixed(1)}%</span>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onOpenBankingTab('transfer')}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#003580] text-sm font-medium transition-colors"
              >
                Transfer
              </button>
              <button
                type="button"
                onClick={() => onOpenBankingTab('withdraw')}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0A192F] text-sm font-medium transition-colors"
              >
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                Wire Out
              </button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
