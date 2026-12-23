import React from 'react';
import { AppView } from '../types/broker';

interface AppLoadingScreenProps {
  title?: string;
  subtitle?: string;
}

export function AppLoadingScreen({
  title = 'Preparing your workspace',
  subtitle = 'Connecting securely to TrustedEfx Option',
}: AppLoadingScreenProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="fixed inset-0 z-50 bg-[#0A192F] text-white flex flex-col items-center justify-center px-6"
    >
      <div className="w-full max-w-xs text-center space-y-6">
        <div className="flex flex-col items-center gap-3">
          <img
            src="/logo-trustedefx.svg"
            alt="TrustedEfx Option logo"
            className="w-11 h-11 rounded-xl"
          />
          <div className="space-y-1">
            <p className="font-display text-2xl font-bold tracking-tight text-white">
              TrustedEfx Option
            </p>
            <p className="text-xs text-blue-200/80">
              Private Banking, Brokerage &amp; Multi-Asset Ledger
            </p>
          </div>
        </div>

        <div className="h-[3px] w-full rounded-full bg-white/15 overflow-hidden">
          <div className="h-full w-2/5 rounded-full bg-[#3B82F6] animate-loading-slide" />
        </div>

        <div className="space-y-1">
          <p className="text-sm font-medium text-white">{title}</p>
          <p className="text-xs text-slate-300/85">{subtitle}</p>
        </div>
      </div>
    </div>
  );
}

interface SectionLoaderProps {
  view: AppView;
  label?: string;
}

export function SectionLoader({ view, label }: SectionLoaderProps) {
  const friendlyLabel =
    label ||
    (view === 'overview'
      ? 'Loading account & vault overview'
      : view === 'banking'
        ? 'Loading banking, transfers & global wires'
        : view === 'trade'
          ? 'Loading BTC, ETH & PYUSD order desk'
          : view === 'profit'
            ? 'Loading profit option & cycle countdown'
            : view === 'settings'
              ? 'Loading settings & verification center'
              : view === 'admin'
                ? 'Loading administrator control center'
                : 'Loading unified transaction history');

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label={friendlyLabel}
      className="space-y-6"
    >
      <div className="flex items-center justify-between gap-4">
        <p className="text-xs font-medium text-slate-500">{friendlyLabel}...</p>
        <div className="w-24 h-1 rounded-full bg-slate-200 overflow-hidden">
          <div className="h-full w-1/2 rounded-full bg-[#0066FF] animate-loading-slide" />
        </div>
      </div>

      {view === 'overview' && (
        <>
          <div className="h-56 rounded-2xl bg-slate-200/75 animate-pulse" />
          <div className="h-24 rounded-2xl bg-slate-200/60 animate-pulse" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 h-72 rounded-2xl bg-slate-200/60 animate-pulse" />
            <div className="lg:col-span-4 h-72 rounded-2xl bg-slate-200/55 animate-pulse" />
          </div>
        </>
      )}

      {view === 'banking' && (
        <>
          <div className="h-44 rounded-2xl bg-slate-200/70 animate-pulse" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 h-[430px] rounded-2xl bg-slate-200/65 animate-pulse" />
            <div className="lg:col-span-5 space-y-6">
              <div className="h-48 rounded-2xl bg-slate-200/60 animate-pulse" />
              <div className="h-48 rounded-2xl bg-slate-200/55 animate-pulse" />
            </div>
          </div>
        </>
      )}

      {view === 'trade' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 h-[430px] rounded-2xl bg-slate-200/70 animate-pulse" />
          <div className="lg:col-span-6 space-y-6">
            <div className="h-36 rounded-2xl bg-slate-200/60 animate-pulse" />
            <div className="h-64 rounded-2xl bg-slate-200/55 animate-pulse" />
          </div>
        </div>
      )}

      {(view === 'history' || view === 'profit' || view === 'settings' || view === 'admin') && (
        <>
          <div className="h-24 rounded-2xl bg-slate-200/65 animate-pulse" />
          <div className="h-96 rounded-2xl bg-slate-200/60 animate-pulse" />
        </>
      )}
    </div>
  );
}
