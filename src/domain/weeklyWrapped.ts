import type { AppState, MealSlot } from '../types';
import { addDays, formatShortLabel } from '../utils/dateUtils';
import { getDayMacros } from './gamification';
import { getDayWaterMl } from './streaks';

export interface WrappedBestDish {
  dishName: string;
  score: number;
  date: string;
  label: string;
  slot: MealSlot;
  kcal: number;
}

export interface WeightPoint {
  date: string;
  label: string;
  weightKg: number;
}

export interface WeeklyWrappedSummary {
  startDate: string;
  endDate: string;
  totalWaterMl: number;
  totalWaterLiters: number;
  averageKcal: number;
  totalMeals: number;
  activeDaysCount: number;
  bestDish: WrappedBestDish | null;
  weightCurve: WeightPoint[];
  weightDeltaKg: number | null;
  averageEnergy: number | null;
  weeklyXpEarned: number;
  dailyWaterBars: Array<{ date: string; label: string; waterMl: number; kcal: number }>;
}

export function computeWeeklyWrapped(state: AppState, endDateStr: string): WeeklyWrappedSummary {
  const startDateStr = addDays(endDateStr, -6);

  let totalWaterMl = 0;
  let totalKcalWithMeals = 0;
  let mealDaysCount = 0;
  let totalMeals = 0;
  let activeDaysCount = 0;
  let weeklyXpEarned = 0;
  let bestDish: WrappedBestDish | null = null;
  const weightCurve: WeightPoint[] = [];
  const energyValues: number[] = [];
  const dailyWaterBars: Array<{ date: string; label: string; waterMl: number; kcal: number }> = [];

  for (let i = 0; i < 7; i++) {
    const date = addDays(startDateStr, i);
    const label = formatShortLabel(date);
    const day = state.days[date];
    const waterMl = getDayWaterMl(day);
    const macros = getDayMacros(day);

    dailyWaterBars.push({ date, label, waterMl, kcal: macros.kcal });

    if (!day) continue;

    totalWaterMl += waterMl;
    weeklyXpEarned += day.xpEarned || 0;

    if (day.meals.length > 0 || waterMl > 0 || day.checkIn) {
      activeDaysCount += 1;
    }

    if (day.meals.length > 0) {
      mealDaysCount += 1;
      totalKcalWithMeals += macros.kcal;
      totalMeals += day.meals.length;

      for (const meal of day.meals) {
        if (!bestDish || meal.dishScore > bestDish.score) {
          bestDish = {
            dishName: meal.dishName,
            score: meal.dishScore,
            date,
            label,
            slot: meal.slot,
            kcal: meal.totals.kcal,
          };
        }
      }
    }

    if (day.checkIn) {
      weightCurve.push({
        date,
        label,
        weightKg: day.checkIn.weightKg,
      });
      energyValues.push(day.checkIn.energyLevel);
    }
  }

  // If the user has only 1 check-in this week and it differs from onboarding weight,
  // include the starting baseline so the weight curve draws a meaningful evolution line.
  if (weightCurve.length === 1 && state.profile.weightKg > 0) {
    const only = weightCurve[0];
    if (Math.abs(state.profile.weightKg - only.weightKg) >= 0.05) {
      weightCurve.unshift({
        date: startDateStr,
        label: 'Inicio',
        weightKg: state.profile.weightKg,
      });
    }
  }

  const weightDeltaKg =
    weightCurve.length >= 2
      ? Math.round((weightCurve[weightCurve.length - 1].weightKg - weightCurve[0].weightKg) * 10) / 10
      : null;

  const averageEnergy =
    energyValues.length > 0
      ? Math.round((energyValues.reduce((s, v) => s + v, 0) / energyValues.length) * 10) / 10
      : null;

  return {
    startDate: startDateStr,
    endDate: endDateStr,
    totalWaterMl,
    totalWaterLiters: Math.round((totalWaterMl / 1000) * 100) / 100,
    averageKcal: mealDaysCount > 0 ? Math.round(totalKcalWithMeals / mealDaysCount) : 0,
    totalMeals,
    activeDaysCount,
    bestDish,
    weightCurve,
    weightDeltaKg,
    averageEnergy,
    weeklyXpEarned,
    dailyWaterBars,
  };
}
