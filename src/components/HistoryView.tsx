import React, { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import {
  CurrencyCode,
  LedgerAsset,
  Portfolio,
  Transaction,
  TxType,
} from '../types/broker';
import {
  computePortfolioMetrics,
  formatAssetUnits,
  formatFiat,
  getTxLabel,
  inferTxAsset,
  isInboundTx,
} from '../utils/brokerMath';

interface HistoryViewProps {
  portfolio: Portfolio;
  currency: CurrencyCode;
  transactions: Transaction[];
  typeFilter: TxType | 'all';
  onChangeTypeFilter: (next: TxType | 'all') => void;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  onExportCsv: () => void;
  onExportJson: () => void;
}

const ASSET_FILTERS: { id: LedgerAsset | 'all'; label: string }[] = [
  { id: 'all', label: 'All Assets' },
  { id: 'USD', label: 'Fiat / Wires' },
  { id: 'BTC', label: 'BTC' },
  { id: 'ETH', label: 'ETH' },
  { id: 'PYUSD', label: 'PYUSD' },
];

export function HistoryView({
  portfolio,
  currency,
  transactions,
  typeFilter,
  onChangeTypeFilter,
  hasMore,
  loadingMore,
  onLoadMore,
  onExportCsv,
  onExportJson,
}: HistoryViewProps) {
  const [search, setSearch] = useState('');
  const [assetFilter, setAssetFilter] = useState<LedgerAsset | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed' | 'declined'>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');

  const metrics = useMemo(
    () =>
      computePortfolioMetrics(portfolio, {
        BTC: { priceUsd: 45000, change24hPct: 0, source: 'reference', updatedAtMs: 0 },
        ETH: { priceUsd: 2650, change24hPct: 0, source: 'reference', updatedAtMs: 0 },
        PYUSD: { priceUsd: 1, change24hPct: 0, source: 'reference', updatedAtMs: 0 },
      }),
    [portfolio]
  );

  const pendingCount = useMemo(
    () => transactions.filter((t) => t.status === 'pending').length,
    [transactions]
  );

  const availableYears = useMemo(() => {
    const years = new Set<string>(['2026', '2025', '2024', '2023', '2022', '2021', '2020']);
    for (const tx of transactions) {
      const y = new Date(tx.createdAtMs).getUTCFullYear();
      if (Number.isFinite(y) && y >= 2000 && y <= 2100) {
        years.add(String(y));
      }
    }
    return Array.from(years).sort((a, b) => Number(b) - Number(a));
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      const txAsset = tx.asset || inferTxAsset(tx.type);
      if (assetFilter !== 'all' && txAsset !== assetFilter) return false;
      if (statusFilter !== 'all' && tx.status !== statusFilter) return false;
      if (yearFilter !== 'all' && String(new Date(tx.createdAtMs).getUTCFullYear()) !== yearFilter) return false;
      if (typeFilter === 'deposit' && !tx.type.includes('deposit')) return false;
      if (typeFilter === 'withdrawal' && !tx.type.includes('withdrawal') && tx.type !== 'wire_out') return false;
      if (typeFilter === 'buy' && !tx.type.endsWith('buy')) return false;
      if (typeFilter === 'sell' && !tx.type.endsWith('sell')) return false;
      if (!q) return true;
      return (
        getTxLabel(tx.type).toLowerCase().includes(q) ||
        tx.method.toLowerCase().includes(q) ||
        (tx.accountRail || '').toLowerCase().includes(q) ||
        (tx.referenceCode || '').toLowerCase().includes(q) ||
        tx.destinationLabel.toLowerCase().includes(q) ||
        tx.note.toLowerCase().includes(q) ||
        (tx.adminNote || '').toLowerCase().includes(q) ||
        txAsset.toLowerCase().includes(q)
      );
    });
  }, [transactions, typeFilter, assetFilter, statusFilter, yearFilter, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Unified BTC, ETH, PYUSD &amp; banking ledger
            <span className="mx-1.5" aria-hidden="true">·</span>
            {transactions.length} loaded
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#0A192F] tracking-tight">
            Transaction History &amp; Statements
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-sm font-medium text-[#0A192F] transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-sm font-medium text-[#0A192F] transition-colors whitespace-nowrap shrink-0"
          >
            Export JSON
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="card-elevated rounded-2xl grid grid-cols-2 lg:grid-cols-4 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-r border-slate-200/80 lg:border-b-0">
          <p className="text-xs text-slate-500">Total Deposited</p>
          <p className="mt-1 font-mono tabular-nums text-lg font-semibold text-emerald-700">
            {formatFiat(portfolio.totalDepositedUsd, currency)}
          </p>
        </div>
        <div className="p-4 sm:p-5 border-b border-slate-200/80 lg:border-b-0 lg:border-r">
          <p className="text-xs text-slate-500">Total Withdrawn / Wired</p>
          <p className="mt-1 font-mono tabular-nums text-lg font-semibold text-[#0A192F]">
            {formatFiat(portfolio.totalWithdrawnUsd, currency)}
          </p>
        </div>
        <div className="p-4 sm:p-5 border-r border-slate-200/80">
          <p className="text-xs text-slate-500">Total Fiat Accounts</p>
          <p className="mt-1 font-mono tabular-nums text-lg font-semibold text-[#0A192F]">
            {formatFiat(metrics.totalFiatUsd, currency)}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs text-slate-500">Vault Holdings</p>
          <p className="mt-1 font-mono tabular-nums text-xs sm:text-sm font-semibold text-[#0A192F]">
            {formatAssetUnits(portfolio.btcBalance, 'BTC', 4)} · {formatAssetUnits(portfolio.ethBalance, 'ETH', 3)} · {formatAssetUnits(portfolio.pyusdBalance, 'PYUSD', 0)}
          </p>
        </div>
      </div>

      {/* Filters & Ledger Table */}
      <section className="card-elevated rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                aria-label="Search transactions"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search reference codes, rails, notes..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
              />
            </div>

            <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 self-start">
              {ASSET_FILTERS.map((f) => {
                const active = assetFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setAssetFilter(f.id)}
                    aria-pressed={active}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active ? 'bg-white text-[#0A192F] shadow-xs' : 'text-slate-600 hover:text-[#0A192F]'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all' as const, label: 'All Types' },
                { id: 'deposit' as const, label: 'Deposits' },
                { id: 'withdrawal' as const, label: 'Withdrawals & Wires' },
                { id: 'buy' as const, label: 'Buys' },
                { id: 'sell' as const, label: 'Sells' },
              ].map((f) => {
                const active = typeFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onChangeTypeFilter(f.id)}
                    aria-pressed={active}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                      active ? 'bg-[#EFF6FF] text-[#003580]' : 'text-slate-500 hover:text-[#0A192F]'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all' as const, label: 'Any Status' },
                { id: 'pending' as const, label: pendingCount > 0 ? `Pending (${pendingCount})` : 'Pending' },
                { id: 'completed' as const, label: 'Completed' },
                { id: 'declined' as const, label: 'Declined' },
              ].map((s) => {
                const active = statusFilter === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStatusFilter(s.id)}
                    aria-pressed={active}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                      active
                        ? s.id === 'pending'
                          ? 'bg-amber-100 text-amber-900'
                          : s.id === 'declined'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-[#0A192F] text-white'
                        : 'bg-slate-100 text-slate-600 hover:text-[#0A192F]'
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
              <select
                aria-label="Filter by year"
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                className="px-2.5 py-1 rounded-md border border-slate-200 bg-white text-xs font-medium text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
              >
                <option value="all">All Years</option>
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-slate-500">No matching transactions found.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs text-slate-500">
                  <th className="py-3 px-4 sm:px-5 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium">Activity &amp; Reference</th>
                  <th className="py-3 px-4 font-medium hidden md:table-cell">Rail / Verification</th>
                  <th className="py-3 px-4 font-medium text-right">Asset Units</th>
                  <th className="py-3 px-4 sm:px-5 font-medium text-right">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((tx) => {
                  const inbound = isInboundTx(tx.type);
                  const txAsset = tx.asset || inferTxAsset(tx.type);
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 sm:px-5 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {new Date(tx.createdAtMs).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium text-[#0A192F]">{getTxLabel(tx.type)}</p>
                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${
                              tx.status === 'pending'
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : tx.status === 'declined'
                                  ? 'bg-rose-50 text-rose-800 border border-rose-200'
                                  : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {tx.status === 'pending'
                              ? 'Pending'
                              : tx.status === 'declined'
                                ? 'Declined'
                                : 'Completed'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 truncate max-w-[280px] mt-0.5">
                          {tx.referenceCode ? (
                            <span className="font-mono">{tx.referenceCode}</span>
                          ) : null}
                          {tx.referenceCode && tx.note ? <span className="mx-1.5" aria-hidden="true">·</span> : null}
                          {tx.note}
                        </p>
                        {tx.adminNote && (
                          <p className={`text-xs mt-1 ${tx.status === 'declined' ? 'text-rose-700' : 'text-slate-500'}`}>
                            Note: {tx.adminNote}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 hidden md:table-cell text-xs text-slate-600">
                        {tx.accountRail || tx.destinationLabel || tx.method}
                        {tx.wOtpVerified ? (
                          <>
                            <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                            <span>W-OTP verified</span>
                          </>
                        ) : null}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                        {txAsset !== 'USD' && tx.btcAmount > 0
                          ? formatAssetUnits(tx.btcAmount, txAsset, txAsset === 'PYUSD' ? 2 : 5)
                          : '—'}
                      </td>
                      <td
                        className={`py-3.5 px-4 sm:px-5 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                          tx.type === 'internal_transfer'
                            ? 'text-[#003580]'
                            : inbound
                              ? 'text-emerald-700'
                              : 'text-[#0A192F]'
                        }`}
                      >
                        {tx.type === 'internal_transfer' ? '' : inbound ? '+' : '-'}
                        {formatFiat(tx.amountUsd, currency)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {hasMore && (
          <div className="p-4 border-t border-slate-100 text-center">
            <button
              type="button"
              onClick={onLoadMore}
              disabled={loadingMore}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-sm font-medium text-[#0A192F] disabled:opacity-60 transition-colors"
            >
              {loadingMore ? 'Loading older transactions...' : 'Load older transactions'}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
