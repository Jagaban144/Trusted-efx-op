import React, { useState } from 'react';
import { CalendarCheck, Plus } from 'lucide-react';
import { ElapsedTime, EvaluatedMilestone, Tracker } from '../types/recovery';
import { formatCurrency, formatShortDate } from '../utils/recoveryMath';

const HERO_IMAGE = '/src/assets/images/hero_calm_horizon_1797860092086.jpg';

interface HeroCounterProps {
  trackers: Tracker[];
  activeTracker: Tracker;
  onSelectTracker: (trackerId: string) => void;
  elapsed: ElapsedTime;
  moneySaved: number;
  hoursReclaimed: number;
  longestStreakDays: number;
  checkinStreakDays: number;
  nextMilestone: EvaluatedMilestone | null;
  checkedInToday: boolean;
  onOpenCheckIn: () => void;
  onOpenAddTracker: () => void;
}

export function HeroCounter({
  trackers,
  activeTracker,
  onSelectTracker,
  elapsed,
  moneySaved,
  hoursReclaimed,
  longestStreakDays,
  checkinStreakDays,
  nextMilestone,
  checkedInToday,
  onOpenCheckIn,
  onOpenAddTracker,
}: HeroCounterProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const pad = (n: number) => String(n).padStart(2, '0');

  return (
    <section aria-label="Sobriety counter" className="space-y-5">
      {/* Tracker switcher strip (when multiple trackers exist or user wants to add another) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Recovery commitments"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg"
        >
          {trackers.map((t) => {
            const active = t.id === activeTracker.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectTracker(t.id)}
                className={`px-3.5 py-1.5 text-sm font-medium rounded-md whitespace-nowrap shrink-0 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF] ${
                  active
                    ? 'bg-white text-[#0A192F] shadow-sm'
                    : 'text-slate-600 hover:text-[#0A192F]'
                }`}
              >
                {t.name}
              </button>
            );
          })}
          <button
            type="button"
            onClick={onOpenAddTracker}
            aria-label="Add recovery commitment"
            className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-slate-600 hover:text-[#0066FF] rounded-md whitespace-nowrap shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF]"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add Goal</span>
          </button>
        </div>

        <p className="text-xs sm:text-sm text-slate-500">
          {activeTracker.category}
          <span aria-hidden="true" className="mx-2">·</span>
          Started {formatShortDate(activeTracker.startDateIso)}
        </p>
      </div>

      {/* Dominant visual anchor hero */}
      <div className="relative overflow-hidden rounded-2xl bg-[#0A192F] text-white shadow-[0_12px_32px_rgba(10,25,47,0.12)]">
        {!imgFailed ? (
          <img
            src={HERO_IMAGE}
            alt="Calm morning ocean horizon"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-[#0A192F] via-[#003580] to-[#1D4ED8]"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0A192F]/95 via-[#0A192F]/80 to-[#003580]/45"
        />

        <div className="relative z-10 p-6 sm:p-9 lg:p-11 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="space-y-6 max-w-2xl">
            <div className="space-y-2">
              <p className="text-sm font-medium text-blue-200 tracking-wide">
                {activeTracker.name}
              </p>
              <h1
                className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight leading-[1.08] text-white"
                style={{ textWrap: 'balance' }}
              >
                <span className="font-mono tabular-nums">{elapsed.days}</span>{' '}
                {elapsed.days === 1 ? 'day' : 'days'} clear
              </h1>
            </div>

            {/* Live ticking breakdown */}
            <div
              className="flex flex-wrap items-baseline gap-x-6 gap-y-2 font-mono tabular-nums text-blue-100"
              aria-live="off"
              aria-label={`${elapsed.days} days, ${elapsed.hours} hours, ${elapsed.minutes} minutes, ${elapsed.seconds} seconds`}
            >
              <div>
                <span className="text-2xl sm:text-3xl font-medium text-white">{pad(elapsed.hours)}</span>
                <span className="ml-1.5 text-xs text-blue-200/90">hrs</span>
              </div>
              <div>
                <span className="text-2xl sm:text-3xl font-medium text-white">{pad(elapsed.minutes)}</span>
                <span className="ml-1.5 text-xs text-blue-200/90">min</span>
              </div>
              <div>
                <span className="text-2xl sm:text-3xl font-medium text-white">{pad(elapsed.seconds)}</span>
                <span className="ml-1.5 text-xs text-blue-200/90">sec</span>
              </div>
            </div>

            {activeTracker.motivation && (
              <p className="text-sm sm:text-[15px] text-slate-200/95 leading-relaxed max-w-xl">
                {activeTracker.motivation}
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-4 shrink-0">
            <button
              type="button"
              onClick={onOpenCheckIn}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[46px] rounded-xl bg-[#2563EB] hover:bg-[#3B82F6] text-white text-sm font-semibold shadow-sm transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A192F]"
            >
              <CalendarCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{checkedInToday ? 'Update Today’s Check-In' : 'Daily Check-In'}</span>
            </button>

            {nextMilestone && (
              <div className="w-full sm:w-64 lg:w-72 space-y-2">
                <div className="flex items-center justify-between text-xs text-blue-100">
                  <span>Next: {nextMilestone.title}</span>
                  <span className="font-mono tabular-nums">
                    {nextMilestone.daysRemaining}d left
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-valuenow={Math.round(nextMilestone.progressPct)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`Progress to ${nextMilestone.title}`}
                  className="h-2 rounded-full bg-white/15 overflow-hidden"
                >
                  <div
                    className="h-full rounded-full bg-[#60A5FA] transition-[width] duration-300"
                    style={{ width: `${Math.max(2, nextMilestone.progressPct)}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Full-width 4-column metric strip directly below hero */}
      <div className="grid grid-cols-2 lg:grid-cols-4 card-elevated rounded-2xl overflow-hidden divide-y divide-slate-200/70 lg:divide-y-0 lg:divide-x">
        <div className="p-5 sm:p-6">
          <p className="text-xs font-medium text-slate-500 mb-1.5">Estimated Saved</p>
          <p className="font-mono tabular-nums text-2xl sm:text-[1.7rem] font-semibold text-[#0A192F] tracking-tight">
            {formatCurrency(moneySaved, activeTracker.currency)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {formatCurrency(activeTracker.dailyCost, activeTracker.currency)} per day baseline
          </p>
        </div>

        <div className="p-5 sm:p-6 border-l border-slate-200/70 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500 mb-1.5">Time Reclaimed</p>
          <p className="font-mono tabular-nums text-2xl sm:text-[1.7rem] font-semibold text-[#0A192F] tracking-tight">
            {Math.round(hoursReclaimed)} hrs
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {(hoursReclaimed / 24).toFixed(1)} full days returned
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <p className="text-xs font-medium text-slate-500 mb-1.5">Longest Streak</p>
          <p className="font-mono tabular-nums text-2xl sm:text-[1.7rem] font-semibold text-[#0A192F] tracking-tight">
            {longestStreakDays} {longestStreakDays === 1 ? 'day' : 'days'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Includes archived streaks
          </p>
        </div>

        <div className="p-5 sm:p-6 border-l border-slate-200/70 lg:border-l-0">
          <p className="text-xs font-medium text-slate-500 mb-1.5">Check-In Streak</p>
          <p className="font-mono tabular-nums text-2xl sm:text-[1.7rem] font-semibold text-[#0A192F] tracking-tight">
            {checkinStreakDays} {checkinStreakDays === 1 ? 'day' : 'days'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {checkedInToday ? 'Logged for today' : 'Open for today'}
          </p>
        </div>
      </div>
    </section>
  );
}
