import React, { useEffect, useState } from 'react';
import { Download, LogIn, LogOut, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import {
  CURRENCIES,
  CurrencyCode,
  LIMITS,
  TRACKER_CATEGORIES,
  Tracker,
  TrackerCategory,
  UserProfile,
} from '../types/recovery';
import {
  calculateElapsed,
  formatShortDate,
  isoToDatetimeLocalValue,
  validateTrackerDraft,
} from '../utils/recoveryMath';

type ModalTab = 'account' | 'tracker' | 'reset';

interface AccountModalProps {
  open: boolean;
  initialTab?: ModalTab;
  onClose: () => void;
  isSignedIn: boolean;
  authBusy: boolean;
  profile: UserProfile;
  trackers: Tracker[];
  activeTracker: Tracker;
  onSignIn: () => Promise<void> | void;
  onSignOut: () => Promise<void> | void;
  onUpdateProfile: (patch: Partial<Pick<UserProfile, 'displayName' | 'currency'>>) => Promise<void> | void;
  onSaveTracker: (
    draft: {
      id?: string;
      name: string;
      category: TrackerCategory;
      startDateIso: string;
      dailyCost: number;
      dailyHours: number;
      currency: CurrencyCode;
      motivation: string;
    },
    isNew: boolean
  ) => Promise<void> | void;
  onDeleteTracker: (trackerId: string) => Promise<void> | void;
  onLogReset: (trackerId: string, resetAtIso: string, note: string) => Promise<void> | void;
  onExportJson: () => void;
  onExportCsv: () => void;
}

export function AccountModal({
  open,
  initialTab = 'account',
  onClose,
  isSignedIn,
  authBusy,
  profile,
  trackers,
  activeTracker,
  onSignIn,
  onSignOut,
  onUpdateProfile,
  onSaveTracker,
  onDeleteTracker,
  onLogReset,
  onExportJson,
  onExportCsv,
}: AccountModalProps) {
  const [tab, setTab] = useState<ModalTab>(initialTab);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);

  // Tracker form state
  const [editingTrackerId, setEditingTrackerId] = useState<string | null>(null);
  const [tName, setTName] = useState('');
  const [tCategory, setTCategory] = useState<TrackerCategory>('Alcohol');
  const [tStart, setTStart] = useState(isoToDatetimeLocalValue(new Date().toISOString()));
  const [tCost, setTCost] = useState('15');
  const [tHours, setTHours] = useState('1');
  const [tCurrency, setTCurrency] = useState<CurrencyCode>(profile.currency);
  const [tMotivation, setTMotivation] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Compassionate Reset state
  const [resetNote, setResetNote] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setDisplayName(profile.displayName);
    setCurrency(profile.currency);
    setFormError(null);
    setResetNote('');
    setConfirmReset(false);
    if (initialTab === 'tracker') {
      startNewTrackerForm();
    } else {
      loadTrackerIntoForm(activeTracker);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialTab, profile.displayName, profile.currency]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const startNewTrackerForm = () => {
    setEditingTrackerId(null);
    setTName('');
    setTCategory('Alcohol');
    setTStart(isoToDatetimeLocalValue(new Date().toISOString()));
    setTCost('15');
    setTHours('1');
    setTCurrency(profile.currency);
    setTMotivation('');
    setFormError(null);
  };

  const loadTrackerIntoForm = (t: Tracker) => {
    setEditingTrackerId(t.id);
    setTName(t.name);
    setTCategory(t.category);
    setTStart(isoToDatetimeLocalValue(t.startDateIso));
    setTCost(String(t.dailyCost));
    setTHours(String(t.dailyHours));
    setTCurrency(t.currency);
    setTMotivation(t.motivation);
    setFormError(null);
  };

  if (!open) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const safeName = displayName.trim();
    if (!safeName) {
      setFormError('Display name cannot be empty.');
      return;
    }
    setFormError(null);
    await onUpdateProfile({ displayName: safeName, currency });
    onClose();
  };

  const handleSubmitTracker = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedDate = tStart ? new Date(tStart).toISOString() : '';
    const costNum = Number(tCost);
    const hoursNum = Number(tHours);
    const err = validateTrackerDraft({
      name: tName,
      category: tCategory,
      startDateIso: parsedDate,
      dailyCost: costNum,
      dailyHours: hoursNum,
      motivation: tMotivation,
    });
    if (err) {
      setFormError(err);
      return;
    }
    setFormError(null);
    await onSaveTracker(
      {
        id: editingTrackerId ?? undefined,
        name: tName.trim(),
        category: tCategory,
        startDateIso: parsedDate,
        dailyCost: costNum,
        dailyHours: hoursNum,
        currency: tCurrency,
        motivation: tMotivation.trim(),
      },
      editingTrackerId === null
    );
    onClose();
  };

  const handleConfirmReset = async () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    await onLogReset(activeTracker.id, new Date().toISOString(), resetNote.trim());
    setConfirmReset(false);
    setResetNote('');
    onClose();
  };

  const currentStreakDays = Math.floor(calculateElapsed(activeTracker.startDateIso).totalDays);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A192F]/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
    >
      <div className="animate-modal-in bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100 sticky top-0 bg-white z-10">
          <h2 id="account-modal-title" className="font-display text-lg font-semibold text-[#0A192F]">
            Account &amp; commitments
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account settings"
            className="p-2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Modal tabs */}
        <div className="px-6 pt-4">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {[
              { id: 'account' as ModalTab, label: 'Account' },
              { id: 'tracker' as ModalTab, label: 'Goals' },
              { id: 'reset' as ModalTab, label: 'Log a Reset' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setFormError(null);
                  setConfirmReset(false);
                }}
                aria-pressed={tab === item.id}
                className={`px-3.5 py-1.5 min-h-[36px] text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                  tab === item.id
                    ? 'bg-white text-[#0A192F] shadow-sm'
                    : 'text-slate-600 hover:text-[#0A192F]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 space-y-6">
          {formError && (
            <p role="alert" className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-4 py-2.5">
              {formError}
            </p>
          )}

          {tab === 'account' && (
            <div className="space-y-6">
              {/* Cloud Sign-In / Status Card */}
              <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <p className="text-sm font-semibold text-[#0A192F] truncate">
                    {isSignedIn ? profile.displayName : 'Local preview account'}
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {isSignedIn
                      ? `Synced privately · ${profile.email}`
                      : 'Sign in with Google to save your progress across devices.'}
                  </p>
                </div>
                {isSignedIn ? (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={onSignOut}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] rounded-lg border border-slate-300 bg-white text-sm font-medium text-[#0A192F] hover:bg-slate-50 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={onSignIn}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] rounded-lg bg-[#0A192F] hover:bg-[#0D2342] text-white text-sm font-medium whitespace-nowrap shrink-0 transition-colors disabled:opacity-60"
                  >
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    <span>{authBusy ? 'Connecting...' : 'Sign In with Google'}</span>
                  </button>
                )}
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-700">Display name</span>
                    <input
                      type="text"
                      maxLength={LIMITS.displayName}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-700">Default currency</span>
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                      className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                    >
                      {CURRENCIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-5 py-2 min-h-[40px] rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-semibold transition-colors"
                  >
                    Save Preferences
                  </button>
                </div>
              </form>

              <div className="pt-4 border-t border-slate-100 space-y-3">
                <p className="text-xs font-medium text-slate-700">Export your data</p>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={onExportCsv}
                    className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-lg border border-slate-300 text-xs font-medium text-[#0A192F] hover:bg-slate-50 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Journal CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={onExportJson}
                    className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-lg border border-slate-300 text-xs font-medium text-[#0A192F] hover:bg-slate-50 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Full Backup JSON</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'tracker' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-2">
                {trackers.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => loadTrackerIntoForm(t)}
                    className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium border transition-colors ${
                      editingTrackerId === t.id
                        ? 'bg-[#0A192F] text-white border-[#0A192F]'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {t.name}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={startNewTrackerForm}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium border transition-colors ${
                    editingTrackerId === null
                      ? 'bg-[#0066FF]/10 text-[#003580] border-[#0066FF]/40'
                      : 'bg-white text-slate-600 border-dashed border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>New Goal</span>
                </button>
              </div>

              <form onSubmit={handleSubmitTracker} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-700">Goal name</span>
                    <input
                      type="text"
                      maxLength={LIMITS.trackerName}
                      value={tName}
                      onChange={(e) => setTName(e.target.value)}
                      placeholder="e.g., Alcohol Free"
                      className="w-full h-11 px-3 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-700">Category</span>
                    <select
                      value={tCategory}
                      onChange={(e) => setTCategory(e.target.value as TrackerCategory)}
                      className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                    >
                      {TRACKER_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-700">Start date &amp; time</span>
                  <input
                    type="datetime-local"
                    value={tStart}
                    onChange={(e) => setTStart(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 font-mono text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                  />
                </label>

                <div className="grid grid-cols-3 gap-3">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-700">Daily cost</span>
                    <input
                      type="number"
                      min={0}
                      max={LIMITS.maxDailyCost}
                      step="0.5"
                      value={tCost}
                      onChange={(e) => setTCost(e.target.value)}
                      className="w-full h-11 px-3 rounded-lg border border-slate-300 font-mono text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-700">Currency</span>
                    <select
                      value={tCurrency}
                      onChange={(e) => setTCurrency(e.target.value as CurrencyCode)}
                      className="w-full h-11 px-2.5 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                    >
                      {CURRENCIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-700">Hours / day</span>
                    <input
                      type="number"
                      min={0}
                      max={LIMITS.maxDailyHours}
                      step="0.25"
                      value={tHours}
                      onChange={(e) => setTHours(e.target.value)}
                      className="w-full h-11 px-3 rounded-lg border border-slate-300 font-mono text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                    />
                  </label>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-700">Why this matters to you</span>
                  <textarea
                    rows={3}
                    maxLength={LIMITS.motivation}
                    value={tMotivation}
                    onChange={(e) => setTMotivation(e.target.value)}
                    placeholder="A short reminder for harder days..."
                    className="w-full p-3 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                  />
                </label>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  {editingTrackerId && trackers.length > 1 ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await onDeleteTracker(editingTrackerId);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Delete Goal</span>
                    </button>
                  ) : (
                    <span />
                  )}

                  <button
                    type="submit"
                    className="px-5 py-2.5 min-h-[42px] rounded-lg bg-[#0066FF] hover:bg-[#0052CC] text-white text-sm font-semibold transition-colors"
                  >
                    {editingTrackerId ? 'Update Goal' : 'Create Goal'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {tab === 'reset' && (
            <div className="space-y-5">
              <div className="space-y-2">
                <h3 className="font-display text-base font-semibold text-[#0A192F]">
                  Restart {activeTracker.name} with compassion
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Progress isn’t erased by a setback. Your current{' '}
                  <span className="font-mono tabular-nums font-medium text-[#0A192F]">
                    {currentStreakDays}-day
                  </span>{' '}
                  streak (started {formatShortDate(activeTracker.startDateIso)}) and all journal notes will stay saved in your history.
                </p>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700">
                  What did you learn or notice? (optional)
                </span>
                <textarea
                  rows={3}
                  maxLength={LIMITS.resetNote}
                  value={resetNote}
                  onChange={(e) => setResetNote(e.target.value)}
                  placeholder="Write a brief note for your future self..."
                  className="w-full p-3 rounded-lg border border-slate-300 text-sm text-[#0A192F] focus:outline-none focus:ring-2 focus:ring-[#0066FF]"
                />
              </label>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
                {confirmReset && (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-4 py-2 min-h-[42px] rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100"
                  >
                    Keep Current Streak
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] rounded-lg text-white text-sm font-semibold transition-colors ${
                    confirmReset
                      ? 'bg-[#0A192F] hover:bg-[#0D2342]'
                      : 'bg-slate-700 hover:bg-slate-800'
                  }`}
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>{confirmReset ? 'Confirm Restart Today' : 'Restart Counter'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
