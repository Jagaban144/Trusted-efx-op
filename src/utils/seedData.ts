import { RecoveryWorkspace } from '../types/recovery';
import { toLocalDateKey } from './recoveryMath';

function daysAgoIso(days: number, hour = 8, minute = 15): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function daysAgoKey(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return toLocalDateKey(d);
}

export function createSeedWorkspace(): RecoveryWorkspace {
  const ownerId = 'local-preview';
  return {
    profile: {
      ownerId,
      displayName: 'Alex Mercer',
      email: 'local@clearpath.app',
      currency: 'USD',
      activeTrackerId: 'alcohol-free',
    },
    trackers: [
      {
        id: 'alcohol-free',
        ownerId,
        name: 'Alcohol Free',
        category: 'Alcohol',
        startDateIso: daysAgoIso(47, 7, 30),
        dailyCost: 18,
        dailyHours: 1.5,
        currency: 'USD',
        motivation: 'Clear Saturday mornings, steadier sleep, and being fully present with family.',
        longestPastStreakDays: 28,
      },
      {
        id: 'nicotine-free',
        ownerId,
        name: 'Nicotine Free',
        category: 'Nicotine',
        startDateIso: daysAgoIso(19, 9, 0),
        dailyCost: 9,
        dailyHours: 0.5,
        currency: 'USD',
        motivation: 'Easier breathing on morning runs and breaking the afternoon break habit.',
        longestPastStreakDays: 0,
      },
    ],
    checkins: [
      {
        id: 'seed-c-1',
        ownerId,
        trackerId: 'alcohol-free',
        dateKey: daysAgoKey(1),
        mood: 'Grateful',
        urgeLevel: 2,
        triggers: ['Evening Habit'],
        note: 'Made herbal tea after dinner and finished two chapters of my book. Sleep has been noticeably deeper all week.',
        pledged: true,
      },
      {
        id: 'seed-c-2',
        ownerId,
        trackerId: 'alcohol-free',
        dateKey: daysAgoKey(2),
        mood: 'Steady',
        urgeLevel: 3,
        triggers: ['Social Event'],
        note: 'Met coworkers after work and ordered sparkling water with lime. Left early feeling energized instead of drained.',
        pledged: true,
      },
      {
        id: 'seed-c-3',
        ownerId,
        trackerId: 'alcohol-free',
        dateKey: daysAgoKey(3),
        mood: 'Restless',
        urgeLevel: 6,
        triggers: ['Stress', 'Work Pressure'],
        note: 'Tough deadline hit around 5pm. Used the 4-7-8 breathing timer and took a brisk 20-minute walk until the craving passed.',
        pledged: true,
      },
      {
        id: 'seed-c-4',
        ownerId,
        trackerId: 'alcohol-free',
        dateKey: daysAgoKey(4),
        mood: 'Hopeful',
        urgeLevel: 2,
        triggers: ['Boredom'],
        note: 'Reorganized the kitchen and cooked a proper dinner. Small routines keep the evening grounded.',
        pledged: true,
      },
      {
        id: 'seed-c-5',
        ownerId,
        trackerId: 'alcohol-free',
        dateKey: daysAgoKey(5),
        mood: 'Steady',
        urgeLevel: 4,
        triggers: ['Fatigue'],
        note: 'Low energy afternoon, but remembered how much worse tomorrow feels after giving in. Went to bed early.',
        pledged: true,
      },
      {
        id: 'seed-c-6',
        ownerId,
        trackerId: 'alcohol-free',
        dateKey: daysAgoKey(7),
        mood: 'Grateful',
        urgeLevel: 1,
        triggers: ['Celebration'],
        note: 'Celebrated a friend’s promotion with a great meal and stayed completely clear-headed.',
        pledged: true,
      },
      {
        id: 'seed-c-7',
        ownerId,
        trackerId: 'alcohol-free',
        dateKey: daysAgoKey(9),
        mood: 'Restless',
        urgeLevel: 5,
        triggers: ['Stress', 'Evening Habit'],
        note: 'Called Maya for ten minutes before heading home. Having someone to talk to quickly broke the loop.',
        pledged: true,
      },
      {
        id: 'seed-c-8',
        ownerId,
        trackerId: 'nicotine-free',
        dateKey: daysAgoKey(1),
        mood: 'Hopeful',
        urgeLevel: 4,
        triggers: ['Work Pressure'],
        note: 'Swapped afternoon break for a walk around the block and cold water.',
        pledged: true,
      },
    ],
    resets: [
      {
        id: 'seed-r-1',
        ownerId,
        trackerId: 'alcohol-free',
        previousStartIso: daysAgoIso(76, 8, 0),
        resetAtIso: daysAgoIso(47, 7, 30),
        streakDays: 28,
        note: 'Long weekend trip caught me off guard without a plan. Learned to pack non-alcoholic options and text my sponsor ahead of events.',
      },
    ],
    customMilestones: [
      {
        id: 'seed-m-1',
        ownerId,
        trackerId: 'alcohol-free',
        title: 'New Running Shoes',
        targetDays: 60,
        rewardNote: 'Reinvest a portion of savings into a good pair of daily trainers.',
      },
      {
        id: 'seed-m-2',
        ownerId,
        trackerId: 'alcohol-free',
        title: 'Coastal Weekend Trip',
        targetDays: 100,
        rewardNote: 'Two calm nights by the water to celebrate triple digits.',
      },
    ],
    contacts: [
      {
        id: 'seed-ct-1',
        ownerId,
        name: 'Maya Patel',
        role: 'Sponsor',
        phone: '+1 (555) 234-8910',
        note: 'Available evenings after 6pm; prefers a quick text before calling.',
      },
      {
        id: 'seed-ct-2',
        ownerId,
        name: 'Dr. David Brooks',
        role: 'Therapist',
        phone: '+1 (555) 891-4420',
        note: 'Biweekly Thursday sessions at 4pm.',
      },
    ],
  };
}
