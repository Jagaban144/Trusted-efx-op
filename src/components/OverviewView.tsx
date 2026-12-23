import React from 'react';
import { ArrowRight, CheckCircle2, Clock } from 'lucide-react';
import {
  AppView,
  Checkin,
  ElapsedTime,
  EvaluatedMilestone,
  Tracker,
} from '../types/recovery';
import { formatMonthDay, formatShortDate } from '../utils/recoveryMath';
import { HeroCounter } from './HeroCounter';

interface OverviewViewProps {
  trackers: Tracker[];
  activeTracker: Tracker;
  onSelectTracker: (trackerId: string) => void;
  elapsed: ElapsedTime;
  moneySaved: number;
  hoursReclaimed: number;
  longestStreakDays: number;
  checkinStreakDays: number;
  milestones: EvaluatedMilestone[];
  nextMilestone: EvaluatedMilestone | null;
  recentCheckins: Checkin[];
  todayCheckin: Checkin | null;
  isSignedIn: boolean;
  onOpenCheckIn: (entry?: Checkin) => void;
  onOpenAddTracker: () => void;
  onOpenAccount: () => void;
  onSelectMilestone: (m: EvaluatedMilestone) => void;
  onNavigate: (view: AppView) => void;
}

export function OverviewView({
  trackers,
  activeTracker,
  onSelectTracker,
  elapsed,
  moneySaved,
  hoursReclaimed,
  longestStreakDays,
  checkinStreakDays,
  milestones,
  nextMilestone,
  recentCheckins,
  todayCheckin,
  isSignedIn,
  onOpenCheckIn,
  onOpenAddTracker,
  onOpenAccount,
  onSelectMilestone,
  onNavigate,
}: OverviewViewProps) {
  const upcomingMilestones = milestones.filter((m) => !m.achieved).slice(0, 3);
  const achievedCount = milestones.filter((m) => m.achieved).length;

  return (
    <div className="space-y-8">
      <HeroCounter
        trackers={trackers}
        activeTracker={activeTracker}
        onSelectTracker={onSelectTracker}
        elapsed={elapsed}
        moneySaved={moneySaved}
        hoursReclaimed={hoursReclaimed}
        longestStreakDays={longestStreakDays}
        checkinStreakDays={checkinStreakDays}
        nextMilestone={nextMilestone}
        checkedInToday={Boolean(todayCheckin)}
        onOpenCheckIn={() => onOpenCheckIn(todayCheckin ?? undefined)}
        onOpenAddTracker={onOpenAddTracker}
      />

      {/* Asymmetric 2-column content layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left main column: Today + Recent reflections */}
        <div className="lg:col-span-7 space-y-6">
          <section className="card-elevated rounded-2xl p-6 sm:p-7">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 min-w-0 flex-1">
                <h2 className="font-display text-lg font-semibold text-[#0A192F]">
                  {todayCheckin ? 'Today’s reflection is logged' : 'Daily pledge & reflection'}
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed max-w-md">
                  {todayCheckin
                    ? `Mood: ${todayCheckin.mood} · Urge ${todayCheckin.urgeLevel}/10${
                        todayCheckin.pledged ? ' · Pledge active' : ''
                      }`
                    : 'Take a quiet minute to check in on your mood, note any triggers, and set today’s intention.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenCheckIn(todayCheckin ?? undefined)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] rounded-lg bg-[#0066FF]/10 hover:bg-[#0066FF]/15 text-[#003580] text-sm font-medium whitespace-nowrap shrink-0 self-start sm:self-center transition-colors"
              >
                <span>{todayCheckin ? 'Edit Entry' : 'Check In'}</span>
              </button>
            </div>

            {todayCheckin?.note && (
              <p className="mt-4 pt-4 border-t border-slate-100 text-sm text-slate-700 leading-relaxed">
                {todayCheckin.note}
              </p>
            )}
          </section>

          <section className="card-elevated rounded-2xl overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between gap-4">
              <h2 className="font-display text-lg font-semibold text-[#0A192F]">
                Recent journal entries
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('journal')}
                className="inline-flex items-center gap-1 text-sm font-medium text-[#0066FF] hover:text-[#003580] whitespace-nowrap shrink-0 transition-colors"
              >
                <span>View all</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {recentCheckins.length === 0 ? (
              <div className="px-6 py-10 text-center space-y-3">
                <p className="text-sm text-slate-500">No check-ins recorded for {activeTracker.name} yet.</p>
                <button
                  type="button"
                  onClick={() => onOpenCheckIn()}
                  className="px-4 py-2 rounded-lg bg-[#0A192F] text-white text-sm font-medium hover:bg-[#0D2342] transition-colors"
                >
                  Log First Entry
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recentCheckins.slice(0, 4).map((entry) => (
                  <li key={entry.id}>
                    <button
                      type="button"
                      onClick={() => onOpenCheckIn(entry)}
                      className="w-full text-left px-6 py-4 hover:bg-[#F8FAFC] transition-colors focus:outline-none focus-visible:bg-blue-50/50"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                        <p className="text-xs text-slate-500">
                          <span className="font-mono tabular-nums text-slate-700 font-medium">
                            {formatMonthDay(entry.dateKey)}
                          </span>
                          <span aria-hidden="true" className="mx-2">·</span>
                          <span>{entry.mood}</span>
                          {entry.triggers.length > 0 && (
                            <>
                              <span aria-hidden="true" className="mx-2">·</span>
                              <span>{entry.triggers.slice(0, 2).join(', ')}</span>
                            </>
                          )}
                        </p>
                        <span className="font-mono tabular-nums text-xs text-slate-500">
                          Urge {entry.urgeLevel}/10
                        </span>
                      </div>
                      <p className="text-sm text-[#0A192F] leading-relaxed line-clamp-2">
                        {entry.note || (entry.pledged ? 'Daily sobriety pledge recorded.' : 'Check-in logged.')}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right rail: Upcoming milestones + Private cloud notice */}
        <div className="lg:col-span-5 space-y-6">
          <section className="card-elevated rounded-2xl overflow-hidden">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#0A192F]">
                  Milestones
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                  {achievedCount} of {milestones.length} reached
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('milestones')}
                className="inline-flex items-center gap-1 text-sm font-medium text-[#0066FF] hover:text-[#003580] whitespace-nowrap shrink-0 transition-colors"
              >
                <span>Explore</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <ul className="divide-y divide-slate-100">
              {upcomingMilestones.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => onSelectMilestone(m)}
                    className="w-full text-left px-6 py-4 hover:bg-[#F8FAFC] transition-colors space-y-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-[#0A192F]">
                          {m.title}
                          {m.isCustom && (
                            <span className="ml-2 text-xs font-normal text-[#0066FF]">Personal</span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Projected {formatShortDate(m.targetDateIso)}
                        </p>
                      </div>
                      <span className="font-mono tabular-nums text-xs text-slate-600 shrink-0 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                        {m.daysRemaining}d
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#3B82F6] transition-[width] duration-300"
                        style={{ width: `${Math.max(2, m.progressPct)}%` }}
                      />
                    </div>
                  </button>
                </li>
              ))}
            </ul>

            {achievedCount > 0 && (
              <div className="px-6 py-3.5 bg-[#F8FAFC] border-t border-slate-100 flex items-center gap-2 text-xs text-slate-600">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                <span>
                  Most recent achieved:{' '}
                  <strong className="font-semibold text-[#0A192F]">
                    {milestones.filter((m) => m.achieved).slice(-1)[0]?.title}
                  </strong>
                </span>
              </div>
            )}
          </section>

          {!isSignedIn && (
            <section className="card-elevated rounded-2xl p-6 space-y-3">
              <h2 className="font-display text-base font-semibold text-[#0A192F]">
                Save your recovery privately
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                You are currently exploring in local preview mode. Sign in with Google to back up your streak, milestones, and journal securely across devices.
              </p>
              <button
                type="button"
                onClick={onOpenAccount}
                className="inline-flex items-center justify-center px-4 py-2 min-h-[40px] rounded-lg border border-slate-300 text-sm font-medium text-[#0A192F] hover:bg-slate-50 transition-colors"
              >
                Sign In to Sync
              </button>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
