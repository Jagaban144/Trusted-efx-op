import React from 'react';
import {
  ArrowLeftRight,
  Clock,
  Landmark,
  LayoutDashboard,
  Settings,
  Shield,
  TrendingUp,
  User,
} from 'lucide-react';
import { AppView } from '../types/broker';

interface BrokerTopNavProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  onOpenAccount: () => void;
  isSignedIn: boolean;
  isAdmin?: boolean;
  displayName: string;
}

const BASE_NAV_ITEMS: { id: AppView; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'banking', label: 'Banking', icon: Landmark },
  { id: 'trade', label: 'Trade', icon: ArrowLeftRight },
  { id: 'profit', label: 'Profit', icon: TrendingUp },
  { id: 'history', label: 'History', icon: Clock },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const MOBILE_NAV_ITEMS: { id: AppView; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'banking', label: 'Banking', icon: Landmark },
  { id: 'profit', label: 'Profit', icon: TrendingUp },
  { id: 'history', label: 'History', icon: Clock },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function BrokerTopNav({
  activeView,
  onSelectView,
  onOpenAccount,
  isSignedIn,
  isAdmin = false,
  displayName,
}: BrokerTopNavProps) {
  const firstName = displayName.trim().split(/\s+/)[0] || 'Account';
  const accountLabel = isSignedIn ? firstName : 'Sign In';

  const desktopItems = isAdmin
    ? [...BASE_NAV_ITEMS, { id: 'admin' as AppView, label: 'Admin', icon: Shield }]
    : BASE_NAV_ITEMS;

  return (
    <>
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto h-full px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
          <button
            type="button"
            onClick={() => onSelectView('overview')}
            className="inline-flex items-center gap-2 font-display text-sm sm:text-lg font-bold tracking-tight text-[#0A192F] whitespace-nowrap min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF] rounded-md px-1 -ml-1"
          >
            <img src="/logo-trustedefx.svg" alt="" className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg shrink-0" />
            <span className="truncate">TrustedEfx Option</span>
          </button>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-5 lg:gap-6">
            {desktopItems.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectView(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative py-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF] rounded-sm ${
                    active ? 'text-[#0A192F]' : 'text-slate-500 hover:text-[#0A192F]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="block absolute left-0 right-0 -bottom-[17px] h-[2px] bg-[#0066FF]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={() => onSelectView('admin')}
                className="md:hidden inline-flex items-center justify-center p-2 min-h-[38px] min-w-[38px] rounded-lg bg-[#EFF6FF] text-[#003580]"
                aria-label="Open Admin Control Center"
              >
                <Shield className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAccount}
              aria-label={isSignedIn ? `Open account settings for ${displayName}` : 'Sign in or manage account'}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-lg bg-[#0A192F] text-white text-sm font-medium hover:bg-[#0D2342] active:scale-[0.99] transition-all whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF] focus-visible:ring-offset-2"
            >
              <User className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="max-w-[96px] truncate">{accountLabel}</span>
            </button>
          </div>
        </div>
      </header>

      <nav
        aria-label="Mobile"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200/80 pb-safe"
      >
        <div className="grid grid-cols-5 h-[60px]">
          {MOBILE_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0066FF] ${
                  active ? 'text-[#0066FF]' : 'text-slate-500 hover:text-[#0A192F]'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
                <span className="text-[10px] font-medium whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
