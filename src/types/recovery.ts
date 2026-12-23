export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'NGN' | 'CAD' | 'AUD';

export type TrackerCategory =
  | 'Alcohol'
  | 'Nicotine'
  | 'Vaping'
  | 'Cannabis'
  | 'Gambling'
  | 'Caffeine'
  | 'Social Media'
  | 'Custom';

export type MoodType = 'Steady' | 'Hopeful' | 'Grateful' | 'Restless' | 'Struggling';

export type ContactRole = 'Sponsor' | 'Friend' | 'Family' | 'Therapist' | 'Peer Group' | 'Other';

export type AppView = 'overview' | 'milestones' | 'journal' | 'support';

export const CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'NGN', 'CAD', 'AUD'];

export const TRACKER_CATEGORIES: TrackerCategory[] = [
  'Alcohol',
  'Nicotine',
  'Vaping',
  'Cannabis',
  'Gambling',
  'Caffeine',
  'Social Media',
  'Custom',
];

export const MOODS: MoodType[] = ['Steady', 'Hopeful', 'Grateful', 'Restless', 'Struggling'];

export const CONTACT_ROLES: ContactRole[] = [
  'Sponsor',
  'Friend',
  'Family',
  'Therapist',
  'Peer Group',
  'Other',
];

export const COMMON_TRIGGERS: string[] = [
  'Stress',
  'Social Event',
  'Evening Habit',
  'Boredom',
  'Fatigue',
  'Celebration',
  'Loneliness',
  'Work Pressure',
];

// Verbatim maxLength limits synchronized with firebase-blueprint.json
export const LIMITS = {
  id: 128,
  displayName: 80,
  email: 200,
  trackerName: 60,
  motivation: 400,
  note: 1500,
  resetNote: 600,
  milestoneTitle: 80,
  milestoneReward: 300,
  contactName: 80,
  contactPhone: 40,
  contactNote: 240,
  maxTriggers: 8,
  triggerLen: 40,
  maxDailyCost: 100000,
  maxDailyHours: 24,
  maxTargetDays: 20000,
} as const;

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export interface UserProfile {
  ownerId: string;
  displayName: string;
  email: string;
  currency: CurrencyCode;
  activeTrackerId: string;
}

export interface Tracker {
  id: string;
  ownerId: string;
  name: string;
  category: TrackerCategory;
  startDateIso: string;
  dailyCost: number;
  dailyHours: number;
  currency: CurrencyCode;
  motivation: string;
  longestPastStreakDays: number;
}

export interface Checkin {
  id: string;
  ownerId: string;
  trackerId: string;
  dateKey: string;
  mood: MoodType;
  urgeLevel: number;
  triggers: string[];
  note: string;
  pledged: boolean;
}

export interface ResetLog {
  id: string;
  ownerId: string;
  trackerId: string;
  previousStartIso: string;
  resetAtIso: string;
  streakDays: number;
  note: string;
}

export interface CustomMilestone {
  id: string;
  ownerId: string;
  trackerId: string;
  title: string;
  targetDays: number;
  rewardNote: string;
}

export interface SupportContact {
  id: string;
  ownerId: string;
  name: string;
  role: ContactRole;
  phone: string;
  note: string;
}

export interface RecoveryWorkspace {
  profile: UserProfile;
  trackers: Tracker[];
  checkins: Checkin[];
  resets: ResetLog[];
  customMilestones: CustomMilestone[];
  contacts: SupportContact[];
}

export interface EvaluatedMilestone {
  id: string;
  title: string;
  targetDays: number;
  description: string;
  isCustom: boolean;
  achieved: boolean;
  progressPct: number;
  targetDateIso: string;
  daysRemaining: number;
  customId?: string;
}

export interface ElapsedTime {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalDays: number;
  totalHours: number;
}
