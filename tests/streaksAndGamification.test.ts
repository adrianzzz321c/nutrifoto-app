import { describe, expect, it } from 'vitest';
import {
  calculateLevelInfo,
  evaluateUnlockedBadges,
  getDailyMissions,
} from '../src/domain/gamification';
import {
  createInitialStreakState,
  evaluateStreakOnAction,
  getProgressToNextShield,
  reconcileStreakForToday,
} from '../src/domain/streaks';
import { calculateDietTargets } from '../src/domain/dietCalculator';
import { addDays } from '../src/utils/dateUtils';
import { createEmptyDay, createInitialAppState } from '../src/utils/storage';
import type { DayRecord } from '../src/types';

function makeCompletedDay(date: string, waterMl = 2500, dishScore = 90, protein = 45): DayRecord {
  return {
    date,
    meals: [
      {
        id: `m-${date}`,
        date,
        createdAt: Date.now(),
        slot: 'lunch',
        dishName: 'Pollo con arroz',
        dishScore,
        microTip: 'Excelente plato.',
        overallConfidence: 0.9,
        mode: 'demo',
        ingredients: [],
        totals: { grams: 400, kcal: 540, protein, carbs: 45, fat: 12, fiber: 6 },
      },
    ],
    waterEntries: [{ id: `w-${date}`, ml: waterMl, createdAt: Date.now() }],
    xpEarned: 120,
    completedMissionIds: [],
    waterGoalRewarded: true,
  };
}

describe('streaks — rachas diarias y Escudo Protector', () => {
  it('otorga 1 Escudo Protector al llegar a 7 días consecutivos cumplidos', () => {
    const start = '2026-12-01';
    let streak = createInitialStreakState(start);
    const days: Record<string, DayRecord> = {};
    let earnedOnDay7 = false;

    for (let i = 0; i < 7; i++) {
      const date = addDays(start, i);
      days[date] = makeCompletedDay(date, 2500);
      const res = evaluateStreakOnAction(streak, days, 2500, date);
      streak = res.streak;
      if (i === 6) earnedOnDay7 = res.shieldEarned;
    }

    expect(streak.currentStreak).toBe(7);
    expect(streak.longestStreak).toBe(7);
    expect(streak.shields).toBe(1);
    expect(earnedOnDay7).toBe(true);
    expect(getProgressToNextShield(6).daysLeft).toBe(1);
  });

  it('consume 1 Escudo Protector automáticamente al faltar 1 día y salva la racha', () => {
    const start = '2026-12-01';
    let streak = createInitialStreakState(start);
    const days: Record<string, DayRecord> = {};

    for (let i = 0; i < 7; i++) {
      const date = addDays(start, i);
      days[date] = makeCompletedDay(date, 2500);
      streak = evaluateStreakOnAction(streak, days, 2500, date).streak;
    }

    // Saltamos el día 8 (2026-12-08) y volvemos el día 9 (2026-12-09)
    const day9 = addDays(start, 8);
    const reconciled = reconcileStreakForToday(streak, day9);

    expect(reconciled.rescuedDays).toBe(1);
    expect(reconciled.streakBroken).toBe(false);
    expect(reconciled.streak.shields).toBe(0);
    expect(reconciled.streak.currentStreak).toBe(7);
    expect(reconciled.streak.shieldedDates).toContain(addDays(start, 7));
  });

  it('reinicia la racha cuando faltan más días que escudos disponibles', () => {
    const streak = {
      ...createInitialStreakState('2026-12-01'),
      currentStreak: 5,
      longestStreak: 5,
      shields: 0,
      completedDates: ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'],
      lastEvaluatedDate: '2026-12-05',
    };

    const reconciled = reconcileStreakForToday(streak, '2026-12-07');
    expect(reconciled.streakBroken).toBe(true);
    expect(reconciled.streak.currentStreak).toBe(0);
    expect(reconciled.streak.longestStreak).toBe(5);
  });
});

describe('gamification — XP, niveles, misiones y medallas', () => {
  const targets = calculateDietTargets({
    sex: 'male',
    age: 23,
    weightKg: 72,
    heightCm: 175,
    activityLevel: 'moderate',
    goal: 'lose_fat',
    customWaterMl: null,
  });

  it('calcula niveles correctamente cada 200 XP', () => {
    expect(calculateLevelInfo(0).level).toBe(1);
    expect(calculateLevelInfo(150).percent).toBe(75);
    expect(calculateLevelInfo(200).level).toBe(2);
    expect(calculateLevelInfo(460).level).toBe(3);
    expect(calculateLevelInfo(460).currentLevelXp).toBe(60);
  });

  it('genera 3 mini-misiones diarias y detecta cuáles están completas', () => {
    const date = '2026-12-30';
    const emptyDay = createEmptyDay(date);
    const pending = getDailyMissions(date, emptyDay, targets);
    expect(pending).toHaveLength(3);
    expect(pending.every((m) => !m.completed)).toBe(true);

    const fullDay = makeCompletedDay(date, targets.waterTargetMl, 88, 50);
    fullDay.checkIn = { date, weightKg: 71.8, energyLevel: 4, updatedAt: Date.now() };
    const done = getDailyMissions(date, fullDay, targets);
    expect(done.every((m) => m.completed)).toBe(true);
  });

  it('desbloquea medallas según el progreso acumulado', () => {
    const date = '2026-12-30';
    const state = createInitialAppState(date);
    const fullDay = makeCompletedDay(date, targets.waterTargetMl, 91, 150);
    fullDay.checkIn = { date, weightKg: 71.8, energyLevel: 5, updatedAt: Date.now() };
    state.days[date] = fullDay;

    const unlocked = evaluateUnlockedBadges(state, targets).map((b) => b.id);
    expect(unlocked).toContain('first_scan');
    expect(unlocked).toContain('hydration_100');
    expect(unlocked).toContain('star_plate_85');
    expect(unlocked).toContain('daily_pulse');
    expect(unlocked).toContain('triple_mission');
    expect(unlocked).toContain('protein_master');
  });
});
