import React, { useMemo, useState } from 'react';
import {
  CurrencyCode,
  MarketQuotes,
  PYUSD_FEE_RATE,
  Portfolio,
  TRADING_FEE_RATE,
  Transaction,
  VAULT_ASSETS,
  VaultAsset,
} from '../types/broker';
import {
  computePortfolioMetrics,
  formatAssetUnits,
  formatFiat,
  fromUsd,
  getAssetBalance,
  getAssetName,
  getTxLabel,
  inferTxAsset,
  quoteBuyAsset,
  quoteSellAsset,
  toUsd,
} from '../utils/brokerMath';

interface TradeViewProps {
  initialAsset?: VaultAsset;
  initialSide?: 'buy' | 'sell';
  portfolio: Portfolio;
  currency: CurrencyCode;
  quotes: MarketQuotes;
  transactions: Transaction[];
  onExecuteBuy: (asset: VaultAsset, spendUsd: number, displayAmount: number, note: string) => Promise<void>;
  onExecuteSell: (asset: VaultAsset, assetAmount: number, note: string) => Promise<void>;
}

export function TradeView({
  initialAsset = 'BTC',
  initialSide = 'buy',
  portfolio,
  currency,
  quotes,
  transactions,
  onExecuteBuy,
  onExecuteSell,
}: TradeViewProps) {
  const [asset, setAsset] = useState<VaultAsset>(initialAsset);
  const [side, setSide] = useState<'buy' | 'sell'>(initialSide);
  const [inputVal, setInputVal] = useState<string>(initialSide === 'buy' ? '1000' : initialAsset === 'PYUSD' ? '500' : initialAsset === 'ETH' ? '0.5' : '0.02');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);

  const unitQuote = quotes[asset];
  const metrics = useMemo(() => computePortfolioMetrics(portfolio, quotes), [portfolio, quotes]);
  const numericInput = Number(inputVal);
  const feeRate = asset === 'PYUSD' ? PYUSD_FEE_RATE : TRADING_FEE_RATE;

  const buyQuote = useMemo(() => {
    const usdAmount = Number.isFinite(numericInput) ? toUsd(numericInput, currency) : 0;
    return quoteBuyAsset(portfolio, asset, usdAmount, unitQuote.priceUsd);
  }, [numericInput, currency, portfolio, asset, unitQuote.priceUsd]);

  const sellQuote = useMemo(
    () => quoteSellAsset(portfolio, asset, Number.isFinite(numericInput) ? numericInput : 0, unitQuote.priceUsd),
    [numericInput, portfolio, asset, unitQuote.priceUsd]
  );

  const activeQuote = side === 'buy' ? buyQuote : sellQuote;
  const availableUnits = getAssetBalance(portfolio, asset);

  const recentTrades = useMemo(
    () =>
      transactions
        .filter(
          (t) =>
            t.type === 'buy' ||
            t.type === 'sell' ||
            t.type === 'eth_buy' ||
            t.type === 'eth_sell' ||
            t.type === 'pyusd_buy' ||
            t.type === 'pyusd_sell'
        )
        .slice(0, 6),
    [transactions]
  );

  const applyPreset = (pct: number) => {
    setFeedback(null);
    if (side === 'buy') {
      const cashDisplay = fromUsd(portfolio.cashBalanceUsd * pct, currency);
      setInputVal(cashDisplay > 0 ? cashDisplay.toFixed(currency === 'NGN' ? 0 : 2) : '0');
    } else {
      const units = availableUnits * pct;
      setInputVal(units > 0 ? units.toFixed(asset === 'PYUSD' ? 2 : 6).replace(/\.?0+$/, '') : '0');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!activeQuote.ok) {
      setFeedback({ kind: 'err', msg: activeQuote.error || 'Please check order amount.' });
      return;
    }
    setBusy(true);
    try {
      if (side === 'buy') {
        await onExecuteBuy(asset, activeQuote.grossUsd, numericInput, note.trim());
        setFeedback({
          kind: 'ok',
          msg: `Order recorded: +${formatAssetUnits(activeQuote.assetAmount, asset)}`,
        });
      } else {
        await onExecuteSell(asset, activeQuote.assetAmount, note.trim());
        setFeedback({
          kind: 'ok',
          msg: `Order recorded: +${formatFiat(activeQuote.netUsd, currency)} to Brokerage Cash`,
        });
      }
      setNote('');
    } catch {
      setFeedback({ kind: 'err', msg: 'Order could not be recorded. Please try again.' });
    } finally {
      setBusy(false);
    }
  };

  const avgCostUsd =
    asset === 'BTC' ? metrics.avgBuyPriceUsd : asset === 'ETH' ? metrics.ethAvgBuyPriceUsd : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <p className="text-xs text-slate-500">
            Multi-asset order desk
            <span className="mx-1.5" aria-hidden="true">·</span>
            {unitQuote.source === 'live' ? `Live ${asset} quote` : `Reference ${asset} quote`}
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#0A192F] tracking-tight">
            Trade BTC, ETH &amp; PYUSD
          </h1>
        </div>
        <p className="font-mono tabular-nums text-lg font-semibold text-[#0A192F]">
          1 {asset} = {formatFiat(unitQuote.priceUsd, currency)}
        </p>
      </div>

      {/* Asset Selector */}
      <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100" role="tablist" aria-label="Select vault asset">
        {VAULT_ASSETS.map((item) => {
          const active = asset === item;
          return (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setAsset(item);
                setFeedback(null);
                if (side === 'sell') {
                  setInputVal(item === 'PYUSD' ? '500' : item === 'ETH' ? '0.5' : '0.02');
                }
              }}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white text-[#0A192F] shadow-xs'
                  : 'text-slate-600 hover:text-[#0A192F]'
              }`}
            >
              {item} · {getAssetName(item)}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-6 card-elevated rounded-2xl p-6 space-y-5">
          <div className="grid grid-cols-2 p-1 rounded-lg bg-slate-100" role="tablist" aria-label="Order side">
            <button
              type="button"
              role="tab"
              aria-selected={side === 'buy'}
              onClick={() => {
                setSide('buy');
                setInputVal('1000');
                setFeedback(null);
              }}
              className={`py-2 text-sm font-medium rounded-md transition-colors ${
                side === 'buy' ? 'bg-white text-[#0A192F] shadow-xs' : 'text-slate-600 hover:text-[#0A192F]'
              }`}
            >
              Buy {asset}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={side === 'sell'}
              onClick={() => {
                setSide('sell');
                setInputVal(asset === 'PYUSD' ? '500' : asset === 'ETH' ? '0.5' : '0.02');
                setFeedback(null);
              }}
              className={`py-2 text-sm font-medium rounded-md transition-colors ${
                side === 'sell' ? 'bg-white text-[#0A192F] shadow-xs' : 'text-slate-600 hover:text-[#0A192F]'
              }`}
            >
              Sell {asset}
            </button>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="trade-amount" className="text-sm font-medium text-[#0A192F]">
                {side === 'buy' ? `Amount (${currency})` : `Amount (${asset})`}
              </label>
              <span className="font-mono tabular-nums text-xs text-slate-500">
                Available:{' '}
                {side === 'buy'
                  ? formatFiat(portfolio.cashBalanceUsd, currency)
                  : formatAssetUnits(availableUnits, asset)}
              </span>
            </div>
            <input
              id="trade-amount"
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              value={inputVal}
              onChange={(e) => {
                setInputVal(e.target.value);
                setFeedback(null);
              }}
              placeholder={side === 'buy' ? '1000' : asset === 'PYUSD' ? '500' : '0.02'}
              className="w-full px-3.5 py-3 rounded-lg border border-slate-300 bg-white font-mono tabular-nums text-lg text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF] focus:border-transparent"
            />
            <div className="mt-2.5 grid grid-cols-4 gap-2">
              {[0.25, 0.5, 0.75, 1].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => applyPreset(pct)}
                  className="py-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-xs font-medium text-slate-700 transition-colors"
                >
                  {pct === 1 ? 'Max' : `${pct * 100}%`}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="trade-note" className="block text-sm font-medium text-[#0A192F] mb-1.5">
              Order note (optional)
            </label>
            <input
              id="trade-note"
              type="text"
              maxLength={240}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={`e.g., Monthly ${asset} allocation`}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF] focus:border-transparent"
            />
          </div>

          <dl className="pt-4 border-t border-slate-100 space-y-2.5 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-slate-500">Funding account</dt>
              <dd className="font-medium text-[#0A192F]">Brokerage Cash</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-500">Order type</dt>
              <dd className="font-medium text-[#0A192F]">Market Order</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-500">
                Estimated fee ({(feeRate * 100).toFixed(2)}%)
              </dt>
              <dd className="font-mono tabular-nums text-[#0A192F]">
                {formatFiat(activeQuote.feeUsd, currency)}
              </dd>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <dt className="font-medium text-[#0A192F]">
                {side === 'buy' ? 'You receive (est.)' : 'Cash proceeds (est.)'}
              </dt>
              <dd className="font-mono tabular-nums font-semibold text-[#003580]">
                {side === 'buy'
                  ? formatAssetUnits(activeQuote.assetAmount, asset)
                  : formatFiat(activeQuote.netUsd, currency)}
              </dd>
            </div>
          </dl>

          {feedback && (
            <p
              role={feedback.kind === 'err' ? 'alert' : 'status'}
              className={`text-sm px-3.5 py-2.5 rounded-lg ${
                feedback.kind === 'ok' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'
              }`}
            >
              {feedback.msg}
            </p>
          )}

          <button
            type="submit"
            disabled={busy || !activeQuote.ok}
            className="w-full py-3 px-4 min-h-[44px] rounded-lg bg-[#0066FF] hover:bg-[#3B82F6] disabled:bg-slate-200 disabled:text-slate-500 text-white text-sm font-medium transition-colors"
          >
            {busy ? 'Recording order...' : `${side === 'buy' ? 'Buy' : 'Sell'} ${asset}`}
          </button>

          <p className="text-xs text-slate-500 text-center">
            Recorded directly to your private portfolio ledger.
          </p>
        </form>

        <div className="lg:col-span-6 space-y-6">
          <section className="card-elevated rounded-2xl p-6">
            <h2 className="font-display text-base font-semibold text-[#0A192F]">
              {getAssetName(asset)} vault position
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-slate-500">{asset} Held</p>
                <p className="mt-1 font-mono tabular-nums text-lg font-semibold text-[#0A192F]">
                  {formatAssetUnits(availableUnits, asset)}
                </p>
                <p className="font-mono tabular-nums text-xs text-slate-500">
                  {formatFiat(availableUnits * unitQuote.priceUsd, currency)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Average Cost</p>
                <p className="mt-1 font-mono tabular-nums text-lg font-semibold text-[#0A192F]">
                  {availableUnits > 0 && avgCostUsd > 0 ? formatFiat(avgCostUsd, currency) : '—'}
                </p>
                <p className="text-xs text-slate-500">
                  {asset === 'PYUSD' ? 'USD 1:1 pegged reserve' : 'Cost basis tracked in USD'}
                </p>
              </div>
            </div>
          </section>

          <section className="card-elevated rounded-2xl p-6">
            <h2 className="font-display text-base font-semibold text-[#0A192F] mb-3">
              Recent multi-asset orders
            </h2>
            {recentTrades.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">No buys or sells placed yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recentTrades.map((tx) => {
                  const txAsset = tx.asset || inferTxAsset(tx.type);
                  const isBuy = tx.type === 'buy' || tx.type === 'eth_buy' || tx.type === 'pyusd_buy';
                  return (
                    <li key={tx.id} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium text-[#0A192F]">{getTxLabel(tx.type)}</p>
                        <p className="text-xs text-slate-500 font-mono tabular-nums">
                          {new Date(tx.createdAtMs).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                          })}
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          @ {formatFiat(tx.btcPriceUsd, currency)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono tabular-nums text-sm font-medium text-[#0A192F]">
                          {txAsset !== 'USD'
                            ? `${isBuy ? '+' : '-'}${formatAssetUnits(tx.btcAmount, txAsset, txAsset === 'PYUSD' ? 2 : 5)}`
                            : formatFiat(tx.amountUsd, currency)}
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
      </div>
    </div>
  );
}
