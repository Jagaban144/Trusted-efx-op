import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  COMMON_TRIGGERS,
  Checkin,
  LIMITS,
  MOODS,
  MoodType,
  Tracker,
} from '../types/recovery';
import { toLocalDateKey, validateCheckinDraft } from '../utils/recoveryMath';

interface CheckInModalProps {
  open: boolean;
  onClose: () => void;
  activeTracker: Tracker;
  existingEntry?: Checkin | null;
  onSave: (draft: {
    id?: string;
    trackerId: string;
    dateKey: string;
    mood: MoodType;
    urgeLevel: number;
    triggers: string[];
    note: string;
    pledged: boolean;
  }) => Promise<void> | void;
}

export function CheckInModal({
  open,
  onClose,
  activeTracker,
  existingEntry,
  onSave,
}: CheckInModalProps) {
  const [dateKey, setDateKey] = useState(toLocalDateKey());
  const [mood, setMood] = useState<MoodType>('Steady');
  const [urgeLevel, setUrgeLevel] = useState(2);
  const [triggers, setTriggers] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [pledged, setPledged] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (existingEntry) {
      setDateKey(existingEntry.dateKey);
      setMood(existingEntry.mood);
      setUrgeLevel(existingEntry.urgeLevel);
      setTriggers(existingEntry.triggers);
      setNote(existingEntry.note);
      setPledged(existingEntry.pledged);
    } else {
      setDateKey(toLocalDateKey());
      setMood('Steady');
      setUrgeLevel(2);
      setTriggers([]);
      setNote('');
      setPledged(true);
    }
    setError(null);
  }, [open, existingEntry]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const toggleTrigger = (t: string) => {
    setTriggers((prev) =>
      prev.includes(t)
        ? prev.filter((item) => item !== t)
        : prev.length < LIMITS.maxTriggers
        ? [...prev, t]
        : prev
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateCheckinDraft({ dateKey, urgeLevel, triggers, note });
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSave({
        id: existingEntry?.id,
        trackerId: existingEntry?.trackerId ?? activeTracker.id,
        dateKey,
        mood,
        urgeLevel,
        triggers,
        note: note.trim(),
        pledged,
      });
      onClose();
    } catch {
      setError('Could not save this check-in. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A192F]/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkin-modal-title"
    >
      <div className="animate-modal-in bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-200/80 sticky top-0 bg-white z-10">
          <div>
            <h2 id="checkin-modal-title" className="font-display text-lg font-semibold text-[#0A192F]">
              {existingEntry ? 'Edit Check-In' : 'Daily Check-In'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{activeTracker.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close check-in modal"
            className="p-2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#0A192F] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {error && (
            <p role="alert" className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-4 py-2.5">
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">Date</span>
              <input
                type="date"
                value={dateKey}
                max={toLocalDateKey()}
                onChange={(e) => setDateKey(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm text-[#0A192F] font-mono focus:outline-none focus:ring-2 focus:ring-[#0066FF] focus:border-[#0066FF]"
              />
            </label>

            <label className="flex items-center gap-3 sm:mt-6 px-3 h-11 rounded-lg bg-[#F8FAFC] border border-slate-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={pledged}
                onChange={(e) => setPledged(e.target.checked)}
                className="w-4 h-4 rounded accent-[#0066FF]"
              />
              <span className="text-sm text-[#0A192F] font-medium">
                I pledge to stay clear today
              </span>
            </label>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-xs font-medium text-slate-700">How are you feeling?</legend>
            <div className="flex flex-wrap gap-2">
              {MOODS.map((m) => {
                const active = mood === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMood(m)}
                    aria-pressed={active}
                    className={`px-3.5 py-2 min-h-[40px] rounded-lg text-sm font-medium border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF] ${
                      active
                        ? 'bg-[#0A192F] text-white border-[#0A192F]'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {m}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="urge-slider" className="text-xs font-medium text-slate-700">
                Urge intensity
              </label>
              <span className="font-mono tabular-nums text-sm font-semibold text-[#0A192F]">
                {urgeLevel} / 10
              </span>
            </div>
            <input
              id="urge-slider"
              type="range"
              min={0}
              max={10}
              step={1}
              value={urgeLevel}
              onChange={(e) => setUrgeLevel(Number(e.target.value))}
              className="w-full accent-[#0066FF] cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>None</span>
              <span>Moderate</span>
              <span>Strong</span>
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-xs font-medium text-slate-700">
              Triggers noticed (optional, up to {LIMITS.maxTriggers})
            </legend>
            <div className="flex flex-wrap gap-2">
              {COMMON_TRIGGERS.map((t) => {
                const active = triggers.includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleTrigger(t)}
                    aria-pressed={active}
                    className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF] ${
                      active
                        ? 'bg-[#2563EB]/10 text-[#003580] border-[#2563EB]/50'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <label className="block space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700">Reflection note</span>
              <span className="font-mono tabular-nums text-[11px] text-slate-400">
                {note.length}/{LIMITS.note}
              </span>
            </div>
            <textarea
              rows={4}
              maxLength={LIMITS.note}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="What helped today, or what challenged your focus?"
              className="w-full p-3 rounded-lg border border-slate-300 text-sm text-[#0A192F] leading-relaxed placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0066FF] focus:border-[#0066FF] resize-y"
            />
          </label>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 min-h-[42px] rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 min-h-[42px] rounded-lg bg-[#0066FF] hover:bg-[#0052CC] disabled:opacity-60 text-white text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0066FF] focus-visible:ring-offset-2"
            >
              {saving ? 'Saving...' : existingEntry ? 'Save Changes' : 'Save Check-In'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
