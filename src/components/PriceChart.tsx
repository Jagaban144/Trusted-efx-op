import React, { useMemo, useState } from 'react';
import { CurrencyCode, TimeframeKey } from '../types/broker';
import { buildPriceSeries, formatFiat } from '../utils/brokerMath';

interface PriceChartProps {
  spotPriceUsd: number;
  currency: CurrencyCode;
  priceSource: 'live' | 'reference';
  assetSymbol?: string;
  assetName?: string;
}

const TIMEFRAMES: TimeframeKey[] = ['1D', '1W', '1M', '3M', '1Y', 'ALL'];

export function PriceChart({
  spotPriceUsd,
  currency,
  priceSource,
  assetSymbol = 'BTC',
  assetName = 'Bitcoin',
}: PriceChartProps) {
  const [timeframe, setTimeframe] = useState<TimeframeKey>('1M');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const series = useMemo(() => buildPriceSeries(spotPriceUsd, timeframe), [spotPriceUsd, timeframe]);
  const firstPrice = series[0]?.priceUsd ?? spotPriceUsd;
  const lastPrice = series[series.length - 1]?.priceUsd ?? spotPriceUsd;
  const activePoint = hoverIdx !== null && series[hoverIdx] ? series[hoverIdx] : series[series.length - 1];
  const changeUsd = activePoint.priceUsd - firstPrice;
  const changePct = firstPrice > 0 ? (changeUsd / firstPrice) * 100 : 0;
  const isPositive = changeUsd >= 0;

  const width = 760;
  const height = 220;
  const padX = 10;
  const padY = 18;

  const { linePath, areaPath, coords } = useMemo(() => {
    const prices = series.map((p) => p.priceUsd);
    const minP = Math.min(...prices);
    const maxP = Math.max(...prices);
    const span = Math.max(1, maxP - minP);

    const pts = series.map((p, i) => {
      const x = padX + (i / (series.length - 1)) * (width - padX * 2);
      const y = padY + (1 - (p.priceUsd - minP) / span) * (height - padY * 2);
      return { x, y, ...p };
    });

    const line = pts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ');
    const area = `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${height - 4} L ${pts[0].x.toFixed(1)} ${height - 4} Z`;
    return { linePath: line, areaPath: area, coords: pts };
  }, [series]);

  const activeCoord = hoverIdx !== null && coords[hoverIdx] ? coords[hoverIdx] : coords[coords.length - 1];
  const startLabel = series[0]?.label ?? '';
  const midLabel = series[Math.floor(series.length / 2)]?.label ?? '';
  const endLabel = series[series.length - 1]?.label ?? 'Now';

  const handlePointerMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    let closest = 0;
    let minDist = Infinity;
    for (let i = 0; i < coords.length; i++) {
      const d = Math.abs(coords[i].x - relX);
      if (d < minDist) {
        minDist = d;
        closest = i;
      }
    }
    setHoverIdx(closest);
  };

  return (
    <section className="card-elevated rounded-2xl p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            {assetName} ({assetSymbol})
            <span className="mx-1.5" aria-hidden="true">·</span>
            {priceSource === 'live' ? 'Live spot quote' : 'Reference price'}
            {hoverIdx !== null && (
              <>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>{activePoint.label}</span>
              </>
            )}
          </p>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-[#0A192F] tracking-tight">
              {formatFiat(activePoint.priceUsd, currency)}
            </h2>
            <span
              className={`font-mono tabular-nums text-sm font-medium ${
                isPositive ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {changePct >= 0 ? '+' : ''}
              {changePct.toFixed(2)}% ({timeframe})
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Illustrative {timeframe} trend anchored to current {formatFiat(lastPrice, currency)} quote
          </p>
        </div>

        <div
          role="group"
          aria-label="Chart timeframe"
          className="inline-flex items-center gap-0.5 p-1 bg-slate-100 rounded-lg self-start"
        >
          {TIMEFRAMES.map((tf) => {
            const active = tf === timeframe;
            return (
              <button
                key={tf}
                type="button"
                onClick={() => {
                  setTimeframe(tf);
                  setHoverIdx(null);
                }}
                aria-pressed={active}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF] ${
                  active
                    ? 'bg-white text-[#0A192F] shadow-xs'
                    : 'text-slate-600 hover:text-[#0A192F]'
                }`}
              >
                {tf}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-[200px] sm:h-[220px] select-none cursor-crosshair overflow-visible"
          onMouseMove={handlePointerMove}
          onMouseLeave={() => setHoverIdx(null)}
          role="img"
          aria-label={`${assetName} price curve for ${timeframe}`}
        >
          <defs>
            <linearGradient id="btcAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0066FF" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#0066FF" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Subtle horizontal guide lines */}
          {[0.25, 0.5, 0.75].map((ratio) => (
            <line
              key={ratio}
              x1={padX}
              x2={width - padX}
              y1={height * ratio}
              y2={height * ratio}
              stroke="#E2E8F0"
              strokeWidth="1"
              strokeDasharray="3 4"
            />
          ))}

          <path d={areaPath} fill="url(#btcAreaGrad)" />
          <path
            d={linePath}
            fill="none"
            stroke="#0066FF"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {hoverIdx !== null && (
            <line
              x1={activeCoord.x}
              x2={activeCoord.x}
              y1={padY}
              y2={height - 6}
              stroke="#94A3B8"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          )}

          <circle
            cx={activeCoord.x}
            cy={activeCoord.y}
            r="4.5"
            fill="#0066FF"
            stroke="#FFFFFF"
            strokeWidth="2"
          />
        </svg>

        <div className="mt-2 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500">
          <span>{startLabel}</span>
          <span>{midLabel}</span>
          <span>{endLabel}</span>
        </div>
      </div>
    </section>
  );
}
