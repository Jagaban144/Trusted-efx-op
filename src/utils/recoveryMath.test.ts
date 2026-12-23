import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCheckinsCsv,
  buildLast14DaysTrend,
  calculateElapsed,
  calculateSavings,
  computeAverageUrge,
  computeCheckinStreak,
  computeLongestStreakDays,
  computeTriggerStats,
  evaluateMilestones,
  getNextMilestone,
  validateCheckinDraft,
  validateContactDraft,
  validateMilestoneDraft,
  validateTrackerDraft,
} from './recoveryMath';
import { Checkin, CustomMilestone, ResetLog, Tracker } from '../types/recovery';

test('calculateElapsed computes exact days, hours, minutes, seconds', () => {
  const start = '2026-11-01T00:00:00.000Z';
  const now = Date.parse('2026-11-04T05:12:34.000Z');
  const elapsed = calculateElapsed(start, now);
  assert.equal(elapsed.days, 3);
  assert.equal(elapsed.hours, 5);
  assert.equal(elapsed.minutes, 12);
  assert.equal(elapsed.seconds, 34);
  assert.ok(elapsed.totalDays > 3.2 && elapsed.totalDays < 3.25);
});

test('calculateElapsed clamps future start dates to zero', () => {
  const start = '2026-12-30T00:00:00.000Z';
  const now = Date.parse('2026-12-20T00:00:00.000Z');
  const elapsed = calculateElapsed(start, now);
  assert.equal(elapsed.days, 0);
  assert.equal(elapsed.hours, 0);
  assert.equal(elapsed.totalDays, 0);
});

test('calculateSavings computes money and reclaimed hours', () => {
  const res = calculateSavings(30, 18, 1.5);
  assert.equal(res.moneySaved, 540);
  assert.equal(res.hoursReclaimed, 45);
  assert.equal(res.fullDaysReclaimed, 45 / 24);
});

test('evaluateMilestones merges standard and custom milestones sorted by targetDays', () => {
  const custom: CustomMilestone[] = [
    {
      id: 'c1',
      ownerId: 'u1',
      trackerId: 't1',
      title: 'Weekend Cabin Trip',
      targetDays: 50,
      rewardNote: 'Celebrate 50 days',
    },
    {
      id: 'c2',
      ownerId: 'u1',
      trackerId: 'other-tracker',
      title: 'Ignored Milestone',
      targetDays: 10,
      rewardNote: '',
    },
  ];
  const evaluated = evaluateMilestones('2026-10-01T00:00:00.000Z', 40, custom, 't1');
  assert.equal(evaluated.some((m) => m.title === 'Ignored Milestone'), false);
  const customItem = evaluated.find((m) => m.title === 'Weekend Cabin Trip');
  assert.ok(customItem);
  assert.equal(customItem.achieved, false);
  assert.equal(customItem.daysRemaining, 10);
  assert.equal(customItem.progressPct, 80);

  const next = getNextMilestone(evaluated);
  assert.equal(next?.targetDays, 45);
});

test('computeLongestStreakDays considers denormalized longestPastStreakDays and loaded resets', () => {
  const tracker: Tracker = {
    id: 't1',
    ownerId: 'u1',
    name: 'Alcohol Free',
    category: 'Alcohol',
    startDateIso: '2026-12-01T00:00:00.000Z',
    dailyCost: 18,
    dailyHours: 1,
    currency: 'USD',
    motivation: '',
    longestPastStreakDays: 75,
  };
  const resets: ResetLog[] = [
    {
      id: 'r1',
      ownerId: 'u1',
      trackerId: 't1',
      previousStartIso: '2026-08-01T00:00:00.000Z',
      resetAtIso: '2026-10-01T00:00:00.000Z',
      streakDays: 61,
      note: 'Holiday gathering',
    },
  ];
  const now = Date.parse('2026-12-15T00:00:00.000Z');
  // Uses denormalized tracker value even when resets aren't loaded yet
  assert.equal(computeLongestStreakDays(tracker, [], now), 75);
  assert.equal(computeLongestStreakDays(tracker, resets, now), 75);

  const trackerWithLowerDenorm = { ...tracker, longestPastStreakDays: 0 };
  assert.equal(computeLongestStreakDays(trackerWithLowerDenorm, resets, now), 61);
});

test('computeCheckinStreak allows today to be unlogged if yesterday is logged', () => {
  const base: Omit<Checkin, 'id' | 'dateKey'> = {
    ownerId: 'u1',
    trackerId: 't1',
    mood: 'Steady',
    urgeLevel: 2,
    triggers: [],
    note: '',
    pledged: true,
  };
  const checkins: Checkin[] = [
    { ...base, id: '1', dateKey: '2026-12-20' },
    { ...base, id: '2', dateKey: '2026-12-19' },
    { ...base, id: '3', dateKey: '2026-12-18' },
    { ...base, id: '4', dateKey: '2026-12-15' },
  ];
  assert.equal(computeCheckinStreak(checkins, 't1', '2026-12-21'), 3);
  assert.equal(computeCheckinStreak(checkins, 't1', '2026-12-22'), 0);
});

test('computeTriggerStats and trend builders summarize urge intensity accurately', () => {
  const checkins: Checkin[] = [
    {
      id: '1',
      ownerId: 'u1',
      trackerId: 't1',
      dateKey: '2026-12-20',
      mood: 'Restless',
      urgeLevel: 6,
      triggers: ['Stress', 'Evening Habit'],
      note: 'Long workday',
      pledged: true,
    },
    {
      id: '2',
      ownerId: 'u1',
      trackerId: 't1',
      dateKey: '2026-12-19',
      mood: 'Steady',
      urgeLevel: 2,
      triggers: ['Stress'],
      note: 'Went running',
      pledged: true,
    },
  ];
  const stats = computeTriggerStats(checkins, 't1');
  assert.equal(stats[0].trigger, 'Stress');
  assert.equal(stats[0].count, 2);
  assert.equal(stats[0].avgUrge, 4);

  assert.equal(computeAverageUrge(checkins, 't1'), 4);

  const trend = buildLast14DaysTrend(checkins, 't1', '2026-12-21');
  assert.equal(trend.length, 14);
  assert.equal(trend[12].urgeLevel, 6);
  assert.equal(trend[13].urgeLevel, null);
});

test('validation helpers reject empty or out-of-bounds payloads', () => {
  assert.ok(
    validateTrackerDraft({
      name: '   ',
      category: 'Alcohol',
      startDateIso: '2026-11-01T00:00:00.000Z',
      dailyCost: 15,
      dailyHours: 1,
      motivation: '',
    })
  );
  assert.ok(
    validateTrackerDraft({
      name: 'Valid Goal',
      category: 'Alcohol',
      startDateIso: new Date(Date.now() + 86400000).toISOString(),
      dailyCost: 15,
      dailyHours: 1,
      motivation: '',
    })
  );
  assert.equal(
    validateTrackerDraft({
      name: 'Alcohol Free',
      category: 'Alcohol',
      startDateIso: '2026-11-01T00:00:00.000Z',
      dailyCost: 15,
      dailyHours: 1,
      motivation: 'Clear mornings',
    }),
    null
  );

  assert.ok(validateCheckinDraft({ dateKey: 'bad', urgeLevel: 5, triggers: [], note: '' }));
  assert.ok(validateCheckinDraft({ dateKey: '2026-12-21', urgeLevel: 12, triggers: [], note: '' }));
  assert.equal(validateCheckinDraft({ dateKey: '2026-12-21', urgeLevel: 4, triggers: ['Stress'], note: 'Okay' }), null);

  assert.ok(validateMilestoneDraft({ title: '', targetDays: 30, rewardNote: '' }));
  assert.ok(validateMilestoneDraft({ title: 'Goal', targetDays: 0, rewardNote: '' }));
  assert.equal(validateMilestoneDraft({ title: '50 Days', targetDays: 50, rewardNote: 'Dinner out' }), null);

  assert.ok(validateContactDraft({ name: '', phone: '555', note: '' }));
  assert.equal(validateContactDraft({ name: 'Maya', phone: '555-0100', note: 'Sponsor' }), null);
});

test('buildCheckinsCsv escapes quotes and newlines safely', () => {
  const trackers: Tracker[] = [
    {
      id: 't1',
      ownerId: 'u1',
      name: 'Alcohol Free',
      category: 'Alcohol',
      startDateIso: '2026-11-01T00:00:00.000Z',
      dailyCost: 18,
      dailyHours: 1.5,
      currency: 'USD',
      motivation: '',
      longestPastStreakDays: 0,
    },
  ];
  const checkins: Checkin[] = [
    {
      id: 'c1',
      ownerId: 'u1',
      trackerId: 't1',
      dateKey: '2026-12-20',
      mood: 'Grateful',
      urgeLevel: 1,
      triggers: ['Celebration'],
      note: 'Felt "proud"\nGreat evening',
      pledged: true,
    },
  ];
  const csv = buildCheckinsCsv(checkins, trackers);
  assert.match(csv, /^Date,Commitment,Mood,Urge Level,Pledged,Triggers,Note/);
  assert.match(csv, /"Felt ""proud"" Great evening"/);
});
