import {
  Checkin,
  CurrencyCode,
  CustomMilestone,
  DATE_KEY_PATTERN,
  ElapsedTime,
  EvaluatedMilestone,
  LIMITS,
  MoodType,
  ResetLog,
  TRACKER_CATEGORIES,
  Tracker,
  TrackerCategory,
} from '../types/recovery';

const MS_PER_SECOND = 1000;
const MS_PER_MINUTE = 60 * MS_PER_SECOND;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;
const MS_PER_DAY = 24 * MS_PER_HOUR;

export interface StandardMilestoneDef {
  id: string;
  title: string;
  targetDays: number;
  description: string;
}

export const STANDARD_MILESTONES: StandardMilestoneDef[] = [
  {
    id: 'std-24h',
    title: '24 Hours',
    targetDays: 1,
    description: 'Your first full day of clarity and commitment.',
  },
  {
    id: 'std-3d',
    title: '3 Days',
    targetDays: 3,
    description: 'Early physical routines begin resetting.',
  },
  {
    id: 'std-1w',
    title: 'One Week',
    targetDays: 7,
    description: 'Seven consecutive mornings choosing your path.',
  },
  {
    id: 'std-2w',
    title: 'Two Weeks',
    targetDays: 14,
    description: 'Sleep rhythm and focus start sharpening steadily.',
  },
  {
    id: 'std-30d',
    title: 'One Month',
    targetDays: 30,
    description: 'A full calendar cycle of steady new habits.',
  },
  {
    id: 'std-45d',
    title: '45 Days',
    targetDays: 45,
    description: 'Momentum builds past early friction points.',
  },
  {
    id: 'std-60d',
    title: 'Two Months',
    targetDays: 60,
    description: 'Consistency reshapes how you handle daily stress.',
  },
  {
    id: 'std-90d',
    title: '90 Days',
    targetDays: 90,
    description: 'A foundational quarter of durable recovery.',
  },
  {
    id: 'std-180d',
    title: 'Six Months',
    targetDays: 180,
    description: 'Half a year of grounded, intentional living.',
  },
  {
    id: 'std-365d',
    title: 'One Year',
    targetDays: 365,
    description: 'Every season experienced with a clear mind.',
  },
  {
    id: 'std-500d',
    title: '500 Days',
    targetDays: 500,
    description: 'Enduring strength forged one day at a time.',
  },
  {
    id: 'std-730d',
    title: 'Two Years',
    targetDays: 730,
    description: 'Two full years of sustained freedom and growth.',
  },
];

export function calculateElapsed(startDateIso: string, nowMs: number = Date.now()): ElapsedTime {
  const startMs = Date.parse(startDateIso);
  if (Number.isNaN(startMs)) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, totalDays: 0, totalHours: 0 };
  }
  const diffMs = Math.max(0, nowMs - startMs);
  const days = Math.floor(diffMs / MS_PER_DAY);
  const hours = Math.floor((diffMs % MS_PER_DAY) / MS_PER_HOUR);
  const minutes = Math.floor((diffMs % MS_PER_HOUR) / MS_PER_MINUTE);
  const seconds = Math.floor((diffMs % MS_PER_MINUTE) / MS_PER_SECOND);
  return {
    days,
    hours,
    minutes,
    seconds,
    totalDays: diffMs / MS_PER_DAY,
    totalHours: diffMs / MS_PER_HOUR,
  };
}

export function calculateSavings(totalDays: number, dailyCost: number, dailyHours: number) {
  const safeDays = Math.max(0, totalDays);
  const safeCost = Math.max(0, dailyCost);
  const safeHours = Math.max(0, dailyHours);
  return {
    moneySaved: safeDays * safeCost,
    hoursReclaimed: safeDays * safeHours,
    fullDaysReclaimed: (safeDays * safeHours) / 24,
  };
}

export function evaluateMilestones(
  startDateIso: string,
  totalDays: number,
  customMilestones: CustomMilestone[],
  trackerId: string
): EvaluatedMilestone[] {
  const startMs = Date.parse(startDateIso);
  const safeStartMs = Number.isNaN(startMs) ? Date.now() : startMs;

  const stdItems: EvaluatedMilestone[] = STANDARD_MILESTONES.map((def) => {
    const progressPct = Math.min(100, Math.max(0, (totalDays / def.targetDays) * 100));
    const targetDateIso = new Date(safeStartMs + def.targetDays * MS_PER_DAY).toISOString();
    return {
      id: def.id,
      title: def.title,
      targetDays: def.targetDays,
      description: def.description,
      isCustom: false,
      achieved: totalDays >= def.targetDays,
      progressPct,
      targetDateIso,
      daysRemaining: Math.max(0, Math.ceil(def.targetDays - totalDays)),
    };
  });

  const customItems: EvaluatedMilestone[] = customMilestones
    .filter((m) => m.trackerId === trackerId)
    .map((m) => {
      const progressPct = Math.min(100, Math.max(0, (totalDays / m.targetDays) * 100));
      const targetDateIso = new Date(safeStartMs + m.targetDays * MS_PER_DAY).toISOString();
      return {
        id: `custom-${m.id}`,
        customId: m.id,
        title: m.title,
        targetDays: m.targetDays,
        description: m.rewardNote || 'Personal recovery milestone',
        isCustom: true,
        achieved: totalDays >= m.targetDays,
        progressPct,
        targetDateIso,
        daysRemaining: Math.max(0, Math.ceil(m.targetDays - totalDays)),
      };
    });

  return [...stdItems, ...customItems].sort((a, b) => a.targetDays - b.targetDays);
}

export function getNextMilestone(milestones: EvaluatedMilestone[]): EvaluatedMilestone | null {
  return milestones.find((m) => !m.achieved) ?? null;
}

export function formatCurrency(amount: number, currency: CurrencyCode): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      minimumFractionDigits: safe >= 100 ? 0 : 2,
      maximumFractionDigits: safe >= 100 ? 0 : 2,
    }).format(safe);
  } catch {
    return `${currency} ${safe.toFixed(0)}`;
  }
}

export function formatShortDate(isoOrDateKey: string): string {
  const parsed = DATE_KEY_PATTERN.test(isoOrDateKey)
    ? new Date(`${isoOrDateKey}T12:00:00`)
    : new Date(isoOrDateKey);
  if (Number.isNaN(parsed.getTime())) return isoOrDateKey;
  return parsed.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatMonthDay(dateKey: string): string {
  const parsed = new Date(`${dateKey}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateKey;
  return parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function toLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isoToDatetimeLocalValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function computeLongestStreakDays(
  tracker: Tracker,
  resets: ResetLog[],
  nowMs: number = Date.now()
): number {
  const currentDays = Math.floor(calculateElapsed(tracker.startDateIso, nowMs).totalDays);
  const storedMax = Math.floor(Math.max(0, tracker.longestPastStreakDays ?? 0));
  const pastMax = resets
    .filter((r) => r.trackerId === tracker.id)
    .reduce((max, r) => Math.max(max, Math.floor(r.streakDays)), storedMax);
  return Math.max(currentDays, pastMax);
}

export function computeCheckinStreak(checkins: Checkin[], trackerId: string, todayKey: string): number {
  const dateSet = new Set(
    checkins.filter((c) => c.trackerId === trackerId).map((c) => c.dateKey)
  );
  if (dateSet.size === 0) return 0;

  const cursor = new Date(`${todayKey}T12:00:00`);
  // Allow streak to continue if user hasn't checked in yet today but did yesterday
  if (!dateSet.has(toLocalDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }

  let streak = 0;
  while (dateSet.has(toLocalDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export interface TriggerSummary {
  trigger: string;
  count: number;
  avgUrge: number;
}

export function computeTriggerStats(checkins: Checkin[], trackerId: string): TriggerSummary[] {
  const map = new Map<string, { count: number; urgeSum: number }>();
  for (const c of checkins) {
    if (c.trackerId !== trackerId) continue;
    for (const raw of c.triggers) {
      const t = raw.trim();
      if (!t) continue;
      const prev = map.get(t) ?? { count: 0, urgeSum: 0 };
      map.set(t, { count: prev.count + 1, urgeSum: prev.urgeSum + c.urgeLevel });
    }
  }
  return Array.from(map.entries())
    .map(([trigger, data]) => ({
      trigger,
      count: data.count,
      avgUrge: Math.round((data.urgeSum / data.count) * 10) / 10,
    }))
    .sort((a, b) => b.count - a.count || b.avgUrge - a.avgUrge);
}

export interface DailyTrendPoint {
  dateKey: string;
  label: string;
  urgeLevel: number | null;
  mood: MoodType | null;
  pledged: boolean;
}

export function buildLast14DaysTrend(
  checkins: Checkin[],
  trackerId: string,
  todayKey: string
): DailyTrendPoint[] {
  const byDate = new Map<string, Checkin>();
  for (const c of checkins) {
    if (c.trackerId !== trackerId) continue;
    const prev = byDate.get(c.dateKey);
    if (!prev || c.urgeLevel > prev.urgeLevel) {
      byDate.set(c.dateKey, c);
    }
  }

  const points: DailyTrendPoint[] = [];
  const base = new Date(`${todayKey}T12:00:00`);
  for (let i = 13; i >= 0; i--) {
    const d = new Date(base);
    d.setDate(base.getDate() - i);
    const key = toLocalDateKey(d);
    const entry = byDate.get(key);
    points.push({
      dateKey: key,
      label: d.toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' }),
      urgeLevel: entry ? entry.urgeLevel : null,
      mood: entry ? entry.mood : null,
      pledged: entry ? entry.pledged : false,
    });
  }
  return points;
}

export function computeAverageUrge(checkins: Checkin[], trackerId: string): number | null {
  const relevant = checkins.filter((c) => c.trackerId === trackerId);
  if (relevant.length === 0) return null;
  const sum = relevant.reduce((acc, c) => acc + c.urgeLevel, 0);
  return Math.round((sum / relevant.length) * 10) / 10;
}

export function generateSafeId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '') || 'item';
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 12);
  return `${cleanPrefix}-${Date.now().toString(36)}-${rand}`.slice(0, LIMITS.id);
}

// Validation helpers synchronized with firebase-blueprint.json
export function validateTrackerDraft(input: {
  name: string;
  category: TrackerCategory;
  startDateIso: string;
  dailyCost: number;
  dailyHours: number;
  motivation: string;
}): string | null {
  const trimmedName = input.name.trim();
  if (!trimmedName) return 'Please enter a name for this recovery goal.';
  if (trimmedName.length > LIMITS.trackerName) {
    return `Name must be ${LIMITS.trackerName} characters or fewer.`;
  }
  if (!TRACKER_CATEGORIES.includes(input.category)) {
    return 'Please select a valid category.';
  }
  const startMs = Date.parse(input.startDateIso);
  if (Number.isNaN(startMs)) return 'Please choose a valid start date and time.';
  if (startMs > Date.now() + MS_PER_MINUTE * 5) {
    return 'Start date cannot be in the future.';
  }
  if (!Number.isFinite(input.dailyCost) || input.dailyCost < 0 || input.dailyCost > LIMITS.maxDailyCost) {
    return `Daily cost must be between 0 and ${LIMITS.maxDailyCost}.`;
  }
  if (!Number.isFinite(input.dailyHours) || input.dailyHours < 0 || input.dailyHours > LIMITS.maxDailyHours) {
    return `Daily hours must be between 0 and ${LIMITS.maxDailyHours}.`;
  }
  if (input.motivation.length > LIMITS.motivation) {
    return `Commitment note must be ${LIMITS.motivation} characters or fewer.`;
  }
  return null;
}

export function validateCheckinDraft(input: {
  dateKey: string;
  urgeLevel: number;
  triggers: string[];
  note: string;
}): string | null {
  if (!DATE_KEY_PATTERN.test(input.dateKey)) return 'Please pick a valid date.';
  if (!Number.isFinite(input.urgeLevel) || input.urgeLevel < 0 || input.urgeLevel > 10) {
    return 'Urge level must be between 0 and 10.';
  }
  if (input.triggers.length > LIMITS.maxTriggers) {
    return `Choose up to ${LIMITS.maxTriggers} triggers.`;
  }
  if (input.note.length > LIMITS.note) {
    return `Reflection note must be ${LIMITS.note} characters or fewer.`;
  }
  return null;
}

export function validateMilestoneDraft(input: {
  title: string;
  targetDays: number;
  rewardNote: string;
}): string | null {
  const title = input.title.trim();
  if (!title) return 'Please enter a milestone title.';
  if (title.length > LIMITS.milestoneTitle) {
    return `Title must be ${LIMITS.milestoneTitle} characters or fewer.`;
  }
  if (!Number.isFinite(input.targetDays) || input.targetDays < 1 || input.targetDays > LIMITS.maxTargetDays) {
    return `Target days must be between 1 and ${LIMITS.maxTargetDays}.`;
  }
  if (input.rewardNote.length > LIMITS.milestoneReward) {
    return `Reward note must be ${LIMITS.milestoneReward} characters or fewer.`;
  }
  return null;
}

export function validateContactDraft(input: {
  name: string;
  phone: string;
  note: string;
}): string | null {
  const name = input.name.trim();
  if (!name) return 'Please enter a contact name.';
  if (name.length > LIMITS.contactName) {
    return `Name must be ${LIMITS.contactName} characters or fewer.`;
  }
  if (input.phone.length > LIMITS.contactPhone) {
    return `Phone or handle must be ${LIMITS.contactPhone} characters or fewer.`;
  }
  if (input.note.length > LIMITS.contactNote) {
    return `Note must be ${LIMITS.contactNote} characters or fewer.`;
  }
  return null;
}

export function buildCheckinsCsv(checkins: Checkin[], trackers: Tracker[]): string {
  const trackerNameById = new Map(trackers.map((t) => [t.id, t.name]));
  const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
  const rows = [
    ['Date', 'Commitment', 'Mood', 'Urge Level', 'Pledged', 'Triggers', 'Note'].join(','),
    ...checkins.map((c) =>
      [
        c.dateKey,
        escapeCsv(trackerNameById.get(c.trackerId) ?? c.trackerId),
        c.mood,
        String(c.urgeLevel),
        c.pledged ? 'Yes' : 'No',
        escapeCsv(c.triggers.join('; ')),
        escapeCsv(c.note.replace(/\r?\n/g, ' ')),
      ].join(',')
    ),
  ];
  return rows.join('\n');
}
