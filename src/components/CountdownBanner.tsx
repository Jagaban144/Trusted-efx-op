import React, { useEffect, useState } from 'react';
import { Clock, PauseCircle, CheckCircle2 } from 'lucide-react';
import { getCountdownParts } from '../utils/brokerMath';

interface CountdownBannerProps {
  label: string;
  targetMs: number;
  active: boolean;
  compact?: boolean;
  accent?: 'navy' | 'light';
}

export function CountdownBanner({
  label,
  targetMs,
  active,
  compact = false,
  accent = 'navy',
}: CountdownBannerProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active, targetMs]);

  const parts = getCountdownParts(targetMs, nowMs);
  const targetDateLabel =
    targetMs > 0
      ? new Date(targetMs).toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : 'Not scheduled';

  const pad = (n: number) => String(n).padStart(2, '0');

  if (accent === 'light') {
    return (
      <div className="rounded-2xl bg-[#EFF6FF] border border-blue-100 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#003580]">
            {!active ? (
              <PauseCircle className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
            ) : parts.expired ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
            ) : (
              <Clock className="w-3.5 h-3.5 text-[#0066FF]" aria-hidden="true" />
            )}
            <span className="truncate">{label || 'Cycle Countdown'}</span>
          </p>
          <p className="mt-0.5 text-xs text-slate-600">
            {!active ? 'Timer paused' : parts.expired ? 'Countdown completed' : `Target: ${targetDateLabel}`}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0" aria-live="off">
          {[
            { v: pad(parts.days), u: 'D' },
            { v: pad(parts.hours), u: 'H' },
            { v: pad(parts.minutes), u: 'M' },
            { v: pad(parts.seconds), u: 'S' },
          ].map((seg) => (
            <div
              key={seg.u}
              className="px-2.5 py-1.5 rounded-lg bg-white border border-blue-100 text-center min-w-[46px]"
            >
              <span className="block font-mono tabular-nums text-base font-semibold text-[#0A192F] leading-none">
                {seg.v}
              </span>
              <span className="block text-[10px] font-medium text-slate-500 mt-0.5">{seg.u}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl bg-[#0A192F] text-white shadow-[0_6px_20px_rgba(10,25,47,0.12)] ${
        compact ? 'px-5 py-4' : 'px-5 py-4 sm:px-6 sm:py-5'
      } flex flex-col md:flex-row md:items-center md:justify-between gap-4`}
    >
      <div className="min-w-0">
        <p className="inline-flex items-center gap-2 text-xs font-medium text-blue-200">
          {!active ? (
            <PauseCircle className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
          ) : parts.expired ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
          ) : (
            <Clock className="w-4 h-4 text-[#60A5FA] shrink-0" aria-hidden="true" />
          )}
          <span className="truncate">{label || 'Profit Cycle & Settlement Countdown'}</span>
        </p>
        <p className="mt-1 text-xs text-slate-300/85">
          {!active
            ? 'Countdown paused'
            : parts.expired
              ? 'Cycle window completed — ready for settlement or review'
              : `Scheduled completion: ${targetDateLabel}`}
        </p>
      </div>

      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0" aria-label="Countdown timer" aria-live="off">
        {[
          { v: pad(parts.days), u: 'Days' },
          { v: pad(parts.hours), u: 'Hrs' },
          { v: pad(parts.minutes), u: 'Min' },
          { v: pad(parts.seconds), u: 'Sec' },
        ].map((seg, idx) => (
          <React.Fragment key={seg.u}>
            <div className="px-3 py-2 rounded-xl bg-white/10 border border-white/12 text-center min-w-[54px] sm:min-w-[60px]">
              <span className="block font-mono tabular-nums text-lg sm:text-xl font-semibold text-white leading-none">
                {seg.v}
              </span>
              <span className="block text-[10px] text-blue-200/80 mt-1">{seg.u}</span>
            </div>
            {idx < 3 && (
              <span aria-hidden="true" className="font-mono text-white/40 text-sm hidden sm:inline">
                :
              </span>
            )}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}
