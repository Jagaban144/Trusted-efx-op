import React, { useState } from 'react';
import { Award, CheckCircle2, Plus, Trash2, X } from 'lucide-react';
import { EvaluatedMilestone, LIMITS, Tracker } from '../types/recovery';
import { formatShortDate, validateMilestoneDraft } from '../utils/recoveryMath';

const EMBLEM_IMAGE = '/src/assets/images/milestone_glass_emblem_1797860092323.jpg';

type MilestoneFilter = 'all' | 'achieved' | 'upcoming';

interface MilestonesViewProps {
  activeTracker: Tracker;
  milestones: EvaluatedMilestone[];
  totalDays: number;
  onSelectMilestone: (m: EvaluatedMilestone) => void;
  onCreateMilestone: (draft: {
    trackerId: string;
    title: string;
    targetDays: number;
    rewardNote: string;
  }) => Promise<void> | void;
  onDeleteCustomMilestone: (customId: string) => Promise<void> | void;
}

export function MilestonesView({
  activeTracker,
  milestones,
  totalDays,
  onSelectMilestone,
  onCreateMilestone,
  onDeleteCustomMilestone,
}: MilestonesViewProps) {
  const [filter, setFilter] = useState<MilestoneFilter>('all');
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [targetDays, setTargetDays] = useState('60');
  const [rewardNote, setRewardNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const achievedCount = milestones.filter((m) => m.achieved).length;
  const filtered = milestones.filter((m) => {
    if (filter === 'achieved') return m.achieved;
    if (filter === 'upcoming') return !m.achieved;
    return true;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericDays = Number(targetDays);
    const err = validateMilestoneDraft({ title, targetDays: numericDays, rewardNote });
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    await onCreateMilestone({
      trackerId: activeTracker.id,
      title: title.trim(),
      targetDays: Math.floor(numericDays),
      rewardNote: rewardNote.trim(),
    });
    setTitle('');
    setTargetDays('100');
    setRewardNote('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-8">
      {/* Header banner */}
      <section className="card-elevated rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch md:h-[260px]">
        <div className="md:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-500">
              {activeTracker.name}
              <span aria-hidden="true" className="mx-2">·</span>
              <span className="font-mono tabular-nums">
                {Math.floor(totalDays)} {Math.floor(totalDays) === 1 ? 'day' : 'days'} completed
              </span>
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0A192F]">
              Milestones &amp; rewards
            </h1>
            <p className="text-sm sm:text-[15px] text-slate-600 max-w-xl leading-relaxed">
              Every milestone marks a stretch of steady choices. Select any medallion to view or save a keepsake card, or add your own personal reward.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['all', 'achieved', 'upcoming'] as MilestoneFilter[]).map((key) => {
                const active = filter === key;
                const count =
                  key === 'all'
                    ? milestones.length
                    : key === 'achieved'
                    ? achievedCount
                    : milestones.length - achievedCount;
                const label = key === 'all' ? 'All' : key === 'achieved' ? 'Achieved' : 'Upcoming';
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    aria-pressed={active}
                    className={`px-3.5 py-1.5 min-h-[36px] text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-white text-[#0A192F] shadow-sm'
                        : 'text-slate-600 hover:text-[#0A192F]'
                    }`}
                  >
                    {label} <span className="font-mono tabular-nums text-slate-400 ml-1">{count}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setError(null);
                setShowAdd(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-lg bg-[#0A192F] hover:bg-[#0D2342] text-white text-sm font-medium whitespace-nowrap transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Milestone</span>
            </button>
          </div>
        </div>

        <div className="md:col-span-4 relative h-48 md:h-full bg-slate-200 overflow-hidden">
          {!imgFailed ? (
            <img
              src={EMBLEM_IMAGE}
              alt="Frosted blue glass recovery emblem on pale stone"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover object-center"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#0A192F] to-[#3B82F6]" />
          )}
        </div>
      </section>

      {/* Milestone grid */}
      {filtered.length === 0 ? (
        <div className="card-elevated rounded-2xl p-12 text-center space-y-2">
          <p className="text-sm text-slate-600">No milestones match this filter yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((m) => {
            const radius = 22;
            const circumference = 2 * Math.PI * radius;
            const dashOffset = circumference - (m.progressPct / 100) * circumference;
            return (
              <article
                key={m.id}
                className="card-elevated card-elevated-hover rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectMilestone(m)}
                    className="flex items-center gap-3.5 text-left flex-1 min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF] rounded-lg"
                  >
                    {/* Progress ring */}
                    <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
                      <svg className="w-14 h-14 -rotate-90" viewBox="0 0 56 56" aria-hidden="true">
                        <circle
                          cx="28"
                          cy="28"
                          r={radius}
                          fill="none"
                          stroke="#E2E8F0"
                          strokeWidth="4"
                        />
                        <circle
                          cx="28"
                          cy="28"
                          r={radius}
                          fill="none"
                          stroke={m.achieved ? '#059669' : '#2563EB'}
                          strokeWidth="4"
                          strokeLinecap="round"
                          strokeDasharray={circumference}
                          strokeDashoffset={dashOffset}
                        />
                      </svg>
                      <span className="absolute font-mono tabular-nums text-[11px] font-semibold text-[#0A192F]">
                        {m.targetDays}d
                      </span>
                    </div>

                    <div className="min-w-0">
                      <h2 className="font-display text-base font-semibold text-[#0A192F] truncate">
                        {m.title}
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                        {m.achieved ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                            <span>Reached {formatShortDate(m.targetDateIso)}</span>
                          </>
                        ) : (
                          <span>
                            {m.daysRemaining}d left · {formatShortDate(m.targetDateIso)}
                          </span>
                        )}
                      </p>
                    </div>
                  </button>

                  {m.isCustom && m.customId && (
                    <button
                      type="button"
                      onClick={() => onDeleteCustomMilestone(m.customId!)}
                      aria-label={`Delete personal milestone ${m.title}`}
                      className="p-2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <p className="text-sm text-slate-600 leading-relaxed">{m.description}</p>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-500">
                    {m.isCustom ? 'Personal goal' : 'Standard milestone'}
                    <span aria-hidden="true" className="mx-2">·</span>
                    <span className="font-mono tabular-nums">{Math.round(m.progressPct)}%</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectMilestone(m)}
                    className="inline-flex items-center gap-1 font-medium text-[#0066FF] hover:text-[#003580] transition-colors"
                  >
                    <Award className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{m.achieved ? 'View Keepsake' : 'Preview'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add Personal Milestone Modal */}
      {showAdd && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A192F]/50 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-milestone-title"
        >
          <div className="animate-modal-in bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
              <h2 id="add-milestone-title" className="font-display text-lg font-semibold text-[#0A192F]">
                Add personal milestone
              </h2>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                aria-label="Close add milestone modal"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              {error && (
                <p role="alert" className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-4 py-2.5">
                  {error}
                </p>
              )}

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700">Milestone title</span>
                <input
                  type="text"
                  maxLength={LIMITS.milestoneTitle}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Dinner with family"
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700">Target day count</span>
                <input
                  type="number"
                  min={1}
                  max={LIMITS.maxTargetDays}
                  value={targetDays}
                  onChange={(e) => setTargetDays(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm font-mono tabular-nums text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700">Reward or note (optional)</span>
                <textarea
                  rows={3}
                  maxLength={LIMITS.milestoneReward}
                  value={rewardNote}
                  onChange={(e) => setRewardNote(e.target.value)}
                  placeholder="How will you mark this moment?"
                  className="w-full p-3 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                />
              </label>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="px-4 py-2 min-h-[42px] rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 min-h-[42px] rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-semibold transition-colors"
                >
                  Save Milestone
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
