import { describe, expect, it } from 'vitest';
import { computePetState } from '../src/domain/petState';
import { computeWeeklyWrapped } from '../src/domain/weeklyWrapped';
import { addDays } from '../src/utils/dateUtils';
import { createInitialAppState } from '../src/utils/storage';

describe('petState — mascota virtual reactiva', () => {
  it('cambia de sediento a feliz, hidratado, fuerte y celebrando', () => {
    const thirsty = computePetState({
      waterMl: 0,
      waterTargetMl: 2500,
      proteinG: 0,
      proteinTargetG: 140,
      kcal: 0,
      kcalTarget: 2100,
      missionsCompletedCount: 0,
      streakCompletedToday: false,
    });
    expect(thirsty.mood).toBe('thirsty');

    const happy = computePetState({
      waterMl: 1200,
      waterTargetMl: 2500,
      proteinG: 10,
      proteinTargetG: 140,
      kcal: 300,
      kcalTarget: 2100,
      missionsCompletedCount: 0,
      streakCompletedToday: false,
    });
    expect(happy.mood).toBe('happy');

    const hydrated = computePetState({
      waterMl: 2500,
      waterTargetMl: 2500,
      proteinG: 10,
      proteinTargetG: 140,
      kcal: 200,
      kcalTarget: 2100,
      missionsCompletedCount: 1,
      streakCompletedToday: false,
    });
    expect(hydrated.mood).toBe('hydrated');

    const strong = computePetState({
      waterMl: 1500,
      waterTargetMl: 2500,
      proteinG: 50,
      proteinTargetG: 140,
      kcal: 550,
      kcalTarget: 2100,
      missionsCompletedCount: 1,
      streakCompletedToday: false,
    });
    expect(strong.mood).toBe('strong');

    const celebrating = computePetState({
      waterMl: 2500,
      waterTargetMl: 2500,
      proteinG: 90,
      proteinTargetG: 140,
      kcal: 1700,
      kcalTarget: 2100,
      missionsCompletedCount: 3,
      streakCompletedToday: true,
    });
    expect(celebrating.mood).toBe('celebrating');
  });
});

describe('weeklyWrapped — resumen semanal tipo Wrapped', () => {
  it('agrega litros de agua, promedio kcal, mejor plato, curva de peso y XP', () => {
    const today = '2026-12-30';
    const d2 = addDays(today, -2);
    const d1 = addDays(today, -1);

    const state = createInitialAppState(today);
    state.profile.weightKg = 72.5;
    state.days = {
      [d2]: {
        date: d2,
        meals: [
          {
            id: 'm1',
            date: d2,
            createdAt: 1,
            slot: 'lunch',
            dishName: 'Salteña de pollo',
            dishScore: 68,
            microTip: 'Suma ensalada.',
            overallConfidence: 0.86,
            mode: 'demo',
            ingredients: [],
            totals: { grams: 200, kcal: 400, protein: 18, carbs: 46, fat: 14, fiber: 3 },
          },
        ],
        waterEntries: [{ id: 'w1', ml: 1500, createdAt: 1 }],
        checkIn: { date: d2, weightKg: 72.2, energyLevel: 4, updatedAt: 1 },
        xpEarned: 80,
        completedMissionIds: [],
        waterGoalRewarded: false,
      },
      [d1]: {
        date: d1,
        meals: [
          {
            id: 'm2',
            date: d1,
            createdAt: 2,
            slot: 'lunch',
            dishName: 'Pollo al horno con arroz y ensalada',
            dishScore: 92,
            microTip: 'Excelente balance.',
            overallConfidence: 0.92,
            mode: 'demo',
            ingredients: [],
            totals: { grams: 440, kcal: 600, protein: 56, carbs: 46, fat: 14, fiber: 6 },
          },
        ],
        waterEntries: [{ id: 'w2', ml: 2500, createdAt: 2 }],
        checkIn: { date: d1, weightKg: 71.9, energyLevel: 5, updatedAt: 2 },
        xpEarned: 150,
        completedMissionIds: [],
        waterGoalRewarded: true,
      },
    };

    const wrapped = computeWeeklyWrapped(state, today);
    expect(wrapped.totalWaterLiters).toBe(4);
    expect(wrapped.averageKcal).toBe(500);
    expect(wrapped.bestDish?.dishName).toBe('Pollo al horno con arroz y ensalada');
    expect(wrapped.bestDish?.score).toBe(92);
    expect(wrapped.weightCurve).toHaveLength(2);
    expect(wrapped.weightDeltaKg).toBe(-0.3);
    expect(wrapped.averageEnergy).toBe(4.5);
    expect(wrapped.weeklyXpEarned).toBe(230);
  });
});
