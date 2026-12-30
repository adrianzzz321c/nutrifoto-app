import type { DayRecord, StreakState } from '../types';
import { addDays, diffDays } from '../utils/dateUtils';

export const MAX_STREAK_SHIELDS = 3;
export const SHIELD_MILESTONE_INTERVAL = 7;

export function createInitialStreakState(todayStr: string): StreakState {
  return {
    currentStreak: 0,
    longestStreak: 0,
    shields: 0,
    maxShields: MAX_STREAK_SHIELDS,
    completedDates: [],
    shieldedDates: [],
    awardedMilestoneDays: [],
    lastEvaluatedDate: todayStr,
  };
}

export function getDayWaterMl(day?: DayRecord): number {
  if (!day) return 0;
  return day.waterEntries.reduce((sum, entry) => sum + entry.ml, 0);
}

/**
 * A day counts toward the streak when the user logs at least 1 meal
 * AND reaches at least 80% of their daily water goal.
 */
export function isDayStreakComplete(day: DayRecord | undefined, waterTargetMl: number): boolean {
  if (!day) return false;
  const hasMeal = day.meals.length >= 1;
  const requiredWater = Math.round(Math.max(1000, waterTargetMl) * 0.8);
  const waterMl = getDayWaterMl(day);
  return hasMeal && waterMl >= requiredWater;
}

export interface StreakReconcileResult {
  streak: StreakState;
  rescuedDays: number;
  streakBroken: boolean;
}

/**
 * Checks whether the user missed calendar days between the last completed/shielded date
 * and yesterday. Automatically consumes 1 Protective Shield per missed day if available,
 * preserving the streak; otherwise resets currentStreak to 0.
 */
export function reconcileStreakForToday(
  streak: StreakState,
  todayStr: string
): StreakReconcileResult {
  const next: StreakState = {
    ...streak,
    completedDates: [...streak.completedDates].sort(),
    shieldedDates: [...streak.shieldedDates].sort(),
    awardedMilestoneDays: [...streak.awardedMilestoneDays],
  };

  if (next.currentStreak <= 0) {
    next.lastEvaluatedDate = todayStr;
    return { streak: next, rescuedDays: 0, streakBroken: false };
  }

  // Already completed or evaluated through today without gap
  const activeDates = [...next.completedDates, ...next.shieldedDates].sort();
  const lastActiveDate = activeDates[activeDates.length - 1];

  if (!lastActiveDate) {
    next.currentStreak = 0;
    next.lastEvaluatedDate = todayStr;
    return { streak: next, rescuedDays: 0, streakBroken: false };
  }

  const gapFromLastActive = diffDays(lastActiveDate, todayStr);
  // Gap 0 = today active; Gap 1 = yesterday active (no missed days)
  if (gapFromLastActive <= 1) {
    next.lastEvaluatedDate = todayStr;
    return { streak: next, rescuedDays: 0, streakBroken: false };
  }

  const missedDays = gapFromLastActive - 1;
  if (next.shields >= missedDays) {
    for (let i = 1; i <= missedDays; i++) {
      const missedDate = addDays(lastActiveDate, i);
      if (!next.shieldedDates.includes(missedDate)) {
        next.shieldedDates.push(missedDate);
      }
    }
    next.shieldedDates.sort();
    next.shields -= missedDays;
    next.lastEvaluatedDate = todayStr;
    return { streak: next, rescuedDays: missedDays, streakBroken: false };
  }

  // Not enough shields to cover missed days -> streak resets
  next.currentStreak = 0;
  next.awardedMilestoneDays = [];
  next.lastEvaluatedDate = todayStr;
  return { streak: next, rescuedDays: 0, streakBroken: true };
}

export interface StreakUpdateResult {
  streak: StreakState;
  completedTodayNow: boolean;
  shieldEarned: boolean;
  rescuedDays: number;
  streakBroken: boolean;
}

/**
 * Reconciles missed days and checks if today newly meets the daily streak criteria.
 * Every 7 streak days awards +1 Protective Shield (up to maxShields = 3).
 */
export function evaluateStreakOnAction(
  streak: StreakState,
  daysMap: Record<string, DayRecord>,
  waterTargetMl: number,
  todayStr: string
): StreakUpdateResult {
  const reconciled = reconcileStreakForToday(streak, todayStr);
  const next = reconciled.streak;
  let completedTodayNow = false;
  let shieldEarned = false;

  const todayComplete = isDayStreakComplete(daysMap[todayStr], waterTargetMl);
  const alreadyRecordedToday = next.completedDates.includes(todayStr);

  if (todayComplete && !alreadyRecordedToday) {
    next.completedDates.push(todayStr);
    next.completedDates.sort();
    next.currentStreak += 1;
    if (next.currentStreak > next.longestStreak) {
      next.longestStreak = next.currentStreak;
    }
    completedTodayNow = true;

    if (
      next.currentStreak > 0 &&
      next.currentStreak % SHIELD_MILESTONE_INTERVAL === 0 &&
      !next.awardedMilestoneDays.includes(next.currentStreak)
    ) {
      next.awardedMilestoneDays.push(next.currentStreak);
      if (next.shields < next.maxShields) {
        next.shields += 1;
        shieldEarned = true;
      }
    }
  }

  next.lastEvaluatedDate = todayStr;
  return {
    streak: next,
    completedTodayNow,
    shieldEarned,
    rescuedDays: reconciled.rescuedDays,
    streakBroken: reconciled.streakBroken,
  };
}

export function getProgressToNextShield(currentStreak: number): {
  progress: number;
  interval: number;
  daysLeft: number;
} {
  if (currentStreak <= 0) {
    return { progress: 0, interval: SHIELD_MILESTONE_INTERVAL, daysLeft: SHIELD_MILESTONE_INTERVAL };
  }
  const mod = currentStreak % SHIELD_MILESTONE_INTERVAL;
  if (mod === 0) {
    return { progress: SHIELD_MILESTONE_INTERVAL, interval: SHIELD_MILESTONE_INTERVAL, daysLeft: 0 };
  }
  return {
    progress: mod,
    interval: SHIELD_MILESTONE_INTERVAL,
    daysLeft: SHIELD_MILESTONE_INTERVAL - mod,
  };
}
