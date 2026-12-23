import React from 'react';
import { Award, BookOpen, Compass, HeartHandshake, User } from 'lucide-react';
import { AppView } from '../types/recovery';

interface TopNavProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  onOpenAccount: () => void;
  isSignedIn: boolean;
  displayName: string;
}

const NAV_ITEMS: { id: AppView; label: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: Compass },
  { id: 'milestones', label: 'Milestones', icon: Award },
  { id: 'journal', label: 'Journal', icon: BookOpen },
  { id: 'support', label: 'Support', icon: HeartHandshake },
];

export function TopNav({
  activeView,
  onSelectView,
  onOpenAccount,
  isSignedIn,
  displayName,
}: TopNavProps) {
  const firstName = displayName.trim().split(/\s+/)[0] || 'Account';
  const accountLabel = isSignedIn ? firstName : 'Sign In';

  return (
    <>
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => onSelectView('overview')}
            className="font-display text-lg font-bold tracking-tight text-[#0A192F] whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF] rounded-md px-1 -ml-1"
          >
            Clearpath
          </button>

          {/* Zone 2: 4 concise single-line nav links (desktop) */}
          <nav aria-label="Primary" className="hidden md:flex items-center gap-7">
            {NAV_ITEMS.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectView(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative py-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF] rounded-sm ${
                    active
                      ? 'text-[#0A192F]'
                      : 'text-slate-500 hover:text-[#0A192F]'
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

          {/* Zone 3: Single primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onOpenAccount}
              aria-label={isSignedIn ? `Open account settings for ${displayName}` : 'Sign in or manage account'}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg bg-[#0A192F] text-white text-sm font-medium hover:bg-[#0D2342] active:scale-[0.99] transition-all whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF] focus-visible:ring-offset-2"
            >
              <User className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="max-w-[110px] truncate">{accountLabel}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile bottom navigation bar — compact height (60px + safe area <= 15% of 844px) */}
      <nav
        aria-label="Mobile"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200/80 pb-safe"
      >
        <div className="grid grid-cols-4 h-[60px]">
          {NAV_ITEMS.map((item) => {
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
                <Icon className="w-[19px] h-[19px]" aria-hidden="true" />
                <span className="text-[11px] font-medium whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
