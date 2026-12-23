import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Checkin, MOODS, MoodType, ResetLog, Tracker } from '../types/recovery';
import {
  buildLast14DaysTrend,
  computeAverageUrge,
  computeTriggerStats,
  formatShortDate,
  toLocalDateKey,
} from '../utils/recoveryMath';

interface JournalViewProps {
  activeTracker: Tracker;
  checkins: Checkin[];
  resets: ResetLog[];
  hasMoreCheckins?: boolean;
  loadingMoreCheckins?: boolean;
  onLoadMoreCheckins?: () => void;
  hasMoreResets?: boolean;
  loadingResets?: boolean;
  onLoadMoreResets?: () => void;
  onOpenCheckIn: (entry?: Checkin) => void;
  onDeleteCheckin: (checkinId: string) => Promise<void> | void;
}

export function JournalView({
  activeTracker,
  checkins,
  resets,
  hasMoreCheckins = false,
  loadingMoreCheckins = false,
  onLoadMoreCheckins,
  hasMoreResets = false,
  loadingResets = false,
  onLoadMoreResets,
  onOpenCheckIn,
  onDeleteCheckin,
}: JournalViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [moodFilter, setMoodFilter] = useState<MoodType | 'All'>('All');

  const trackerCheckins = useMemo(
    () =>
      checkins
        .filter((c) => c.trackerId === activeTracker.id)
        .sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
    [checkins, activeTracker.id]
  );

  const trackerResets = useMemo(
    () =>
      resets
        .filter((r) => r.trackerId === activeTracker.id)
        .sort((a, b) => b.resetAtIso.localeCompare(a.resetAtIso)),
    [resets, activeTracker.id]
  );

  const trend = useMemo(
    () => buildLast14DaysTrend(checkins, activeTracker.id, toLocalDateKey()),
    [checkins, activeTracker.id]
  );

  const triggerStats = useMemo(
    () => computeTriggerStats(checkins, activeTracker.id).slice(0, 5),
    [checkins, activeTracker.id]
  );

  const avgUrge = useMemo(
    () => computeAverageUrge(checkins, activeTracker.id),
    [checkins, activeTracker.id]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return trackerCheckins.filter((c) => {
      if (moodFilter !== 'All' && c.mood !== moodFilter) return false;
      if (!q) return true;
      return (
        c.note.toLowerCase().includes(q) ||
        c.mood.toLowerCase().includes(q) ||
        c.triggers.some((t) => t.toLowerCase().includes(q)) ||
        c.dateKey.includes(q)
      );
    });
  }, [trackerCheckins, searchQuery, moodFilter]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-slate-500">
            {activeTracker.name}
            <span aria-hidden="true" className="mx-2">·</span>
            <span className="font-mono tabular-nums">{trackerCheckins.length} entries</span>
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0A192F]">
            Journal &amp; patterns
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onOpenCheckIn()}
          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-semibold whitespace-nowrap transition-colors"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>New Check-In</span>
        </button>
      </div>

      {/* 14-day urge intensity chart + top triggers */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 card-elevated rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#0A192F]">
                14-day urge intensity
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Daily peak score on a 0–10 scale
              </p>
            </div>
            <p className="font-mono tabular-nums text-sm text-[#0A192F] font-semibold">
              {avgUrge !== null ? `Avg ${avgUrge}/10` : 'No data'}
            </p>
          </div>

          <div className="flex items-end justify-between gap-1.5 h-36 pt-4 border-b border-slate-200/80">
            {trend.map((pt) => {
              const hasValue = pt.urgeLevel !== null;
              const pct = hasValue ? Math.max(8, (pt.urgeLevel! / 10) * 100) : 4;
              const barColor = !hasValue
                ? 'bg-slate-100'
                : pt.urgeLevel! >= 7
                ? 'bg-amber-500'
                : pt.urgeLevel! >= 4
                ? 'bg-[#3B82F6]'
                : 'bg-[#0A192F]';
              return (
                <div
                  key={pt.dateKey}
                  className="flex-1 flex flex-col items-center justify-end h-full gap-1.5"
                  title={
                    hasValue
                      ? `${pt.label}: Urge ${pt.urgeLevel}/10 (${pt.mood})`
                      : `${pt.label}: No entry`
                  }
                >
                  <div className="w-full max-w-[28px] flex-1 flex items-end">
                    <div
                      className={`w-full rounded-t-sm transition-all ${barColor}`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="space-y-2.5">
            <div className="flex justify-between text-[11px] font-mono tabular-nums text-slate-500">
              <span>{trend[0]?.label}</span>
              <span>{trend[6]?.label}</span>
              <span>{trend[13]?.label}</span>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0A192F]" aria-hidden="true" />
                Low 0–3
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#3B82F6]" aria-hidden="true" />
                Moderate 4–6
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-amber-500" aria-hidden="true" />
                High 7–10
              </span>
            </div>
          </div>
        </section>

        <section className="lg:col-span-5 card-elevated rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#0A192F]">
              Frequent triggers
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Situations appearing most in your reflections
            </p>
          </div>
          {triggerStats.length === 0 ? (
            <p className="text-sm text-slate-500 pt-4">
              Tag triggers during check-ins to surface helpful patterns here.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {triggerStats.map((item) => (
                <li key={item.trigger} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#0A192F] truncate">{item.trigger}</p>
                    <div className="mt-1.5 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#2563EB]"
                        style={{
                          width: `${Math.min(100, (item.count / (triggerStats[0]?.count || 1)) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                  <p className="font-mono tabular-nums text-xs text-slate-600 shrink-0 text-right">
                    {item.count}x · avg {item.avgUrge}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Filters & search */}
      <section className="card-elevated rounded-2xl overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes, triggers, or dates..."
              aria-label="Search journal entries"
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-200 bg-[#F8FAFC] text-sm text-[#0A192F] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#0066FF]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['All', ...MOODS] as (MoodType | 'All')[]).map((m) => {
              const active = moodFilter === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMoodFilter(m)}
                  aria-pressed={active}
                  className={`px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                    active ? 'bg-white text-[#0A192F] shadow-sm' : 'text-slate-600 hover:text-[#0A192F]'
                  }`}
                >
                  {m}
                </button>
              );
            })}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm text-slate-600">
              {trackerCheckins.length === 0
                ? 'Start logging daily check-ins to build your recovery journal.'
                : 'No entries match your current search or mood filter.'}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filtered.map((entry) => (
              <li key={entry.id} className="p-5 sm:p-6 hover:bg-[#F8FAFC]/70 transition-colors">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <p className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-mono tabular-nums font-medium text-[#0A192F]">
                        {formatShortDate(entry.dateKey)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{entry.mood}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">Urge {entry.urgeLevel}/10</span>
                      {entry.pledged && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-700 font-medium">Pledged</span>
                        </>
                      )}
                    </p>
                    <p className="text-sm text-[#0A192F] leading-relaxed whitespace-pre-line">
                      {entry.note || 'No note written for this check-in.'}
                    </p>
                    {entry.triggers.length > 0 && (
                      <p className="text-xs text-slate-500 pt-1">
                        Triggers: {entry.triggers.join(' · ')}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenCheckIn(entry)}
                      aria-label={`Edit check-in from ${formatShortDate(entry.dateKey)}`}
                      className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-[#0A192F] hover:bg-slate-100 transition-colors"
                    >
                      <Pencil className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCheckin(entry.id)}
                      aria-label={`Delete check-in from ${formatShortDate(entry.dateKey)}`}
                      className="p-2 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
        {hasMoreCheckins && onLoadMoreCheckins && (
          <div className="px-6 py-4 border-t border-slate-100 flex justify-center">
            <button
              type="button"
              disabled={loadingMoreCheckins}
              onClick={onLoadMoreCheckins}
              className="px-4 py-2 min-h-[40px] rounded-lg border border-slate-300 text-xs font-medium text-[#0A192F] hover:bg-slate-50 disabled:opacity-60 transition-colors"
            >
              {loadingMoreCheckins ? 'Loading older entries...' : 'Load older entries'}
            </button>
          </div>
        )}
      </section>

      {/* Archived streak history (compassionate resets) */}
      {(trackerResets.length > 0 || loadingResets) && (
        <section className="card-elevated rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h2 className="font-display text-base font-semibold text-[#0A192F]">
              Earlier streaks &amp; lessons
            </h2>
          </div>
          {loadingResets && trackerResets.length === 0 ? (
            <div className="px-6 py-6 text-xs text-slate-500">Loading streak history...</div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {trackerResets.map((r) => (
                <li key={r.id} className="px-6 py-4 space-y-1">
                  <p className="text-xs text-slate-500">
                    <span className="font-mono tabular-nums font-medium text-[#0A192F]">
                      {r.streakDays} {r.streakDays === 1 ? 'day' : 'days'}
                    </span>
                    <span aria-hidden="true" className="mx-2">·</span>
                    <span>
                      {formatShortDate(r.previousStartIso)} – {formatShortDate(r.resetAtIso)}
                    </span>
                  </p>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    {r.note || 'Reset logged and streak restarted.'}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {hasMoreResets && onLoadMoreResets && (
            <div className="px-6 py-4 border-t border-slate-100 flex justify-center">
              <button
                type="button"
                disabled={loadingResets}
                onClick={onLoadMoreResets}
                className="px-4 py-2 min-h-[40px] rounded-lg border border-slate-300 text-xs font-medium text-[#0A192F] hover:bg-slate-50 disabled:opacity-60 transition-colors"
              >
                {loadingResets ? 'Loading...' : 'Load older streaks'}
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
