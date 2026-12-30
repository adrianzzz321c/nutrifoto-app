import type {
  AppState,
  BadgeDefinition,
  DailyMission,
  DayRecord,
  DietTargets,
} from '../types';
import { getDayWaterMl } from './streaks';

export const XP_PER_LEVEL = 200;

export const XP_REWARDS = {
  onboarding: 50,
  waterTap: 10,
  waterGoal100: 35,
  mealSaved: 40,
  highScoreBonus: 20, // dishScore >= 85
  checkIn: 25,
  streakCompleted: 30,
  shieldEarned: 50,
} as const;

export interface LevelInfo {
  level: number;
  title: string;
  currentLevelXp: number;
  nextLevelXp: number;
  percent: number;
  totalXp: number;
}

export function getLevelTitle(level: number): string {
  if (level <= 1) return 'Semilla Activa';
  if (level === 2) return 'Explorador Nutricional';
  if (level === 3) return 'Atleta Consciente';
  if (level === 4) return 'Maestro Macro';
  if (level === 5) return 'Guardián de la Racha';
  return 'Leyenda NutriFoto';
}

export function calculateLevelInfo(totalXp: number): LevelInfo {
  const safeXp = Math.max(0, Math.round(Number.isFinite(totalXp) ? totalXp : 0));
  const level = Math.floor(safeXp / XP_PER_LEVEL) + 1;
  const currentLevelXp = safeXp % XP_PER_LEVEL;
  const percent = Math.round((currentLevelXp / XP_PER_LEVEL) * 100);
  return {
    level,
    title: getLevelTitle(level),
    currentLevelXp,
    nextLevelXp: XP_PER_LEVEL,
    percent,
    totalXp: safeXp,
  };
}

export function getDayMacros(day?: DayRecord) {
  if (!day) return { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
  return day.meals.reduce(
    (acc, meal) => ({
      kcal: Math.round(acc.kcal + meal.totals.kcal),
      protein: Math.round((acc.protein + meal.totals.protein) * 10) / 10,
      carbs: Math.round((acc.carbs + meal.totals.carbs) * 10) / 10,
      fat: Math.round((acc.fat + meal.totals.fat) * 10) / 10,
      fiber: Math.round((acc.fiber + meal.totals.fiber) * 10) / 10,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
  );
}

function getDateSeed(dateStr: string): number {
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash * 31 + dateStr.charCodeAt(i)) % 10007;
  }
  return hash;
}

/**
 * Generates 3 deterministic daily mini-missions rotating cleanly by dateStr.
 */
export function getDailyMissions(
  dateStr: string,
  day: DayRecord | undefined,
  targets: DietTargets
): DailyMission[] {
  const seed = getDateSeed(dateStr);
  const waterMl = getDayWaterMl(day);
  const macros = getDayMacros(day);
  const meals = day?.meals || [];
  const bestDishScore = meals.reduce((max, m) => Math.max(max, m.dishScore), 0);
  const hasCheckIn = Boolean(day?.checkIn);

  const hydrationVariant = seed % 2;
  const nutritionVariant = (seed >> 1) % 2;
  const wellnessVariant = (seed >> 2) % 2;

  const hydrationMission: DailyMission =
    hydrationVariant === 0
      ? {
          id: 'mission_water_full',
          slot: 'hydration',
          title: 'Meta de hidratación',
          description: `Llega al 100% de tu meta diaria (${targets.waterTargetMl} ml)`,
          current: Math.min(waterMl, targets.waterTargetMl),
          target: targets.waterTargetMl,
          unit: 'ml',
          xpReward: 40,
          completed: waterMl >= targets.waterTargetMl,
        }
      : {
          id: 'mission_water_1500',
          slot: 'hydration',
          title: 'Recarga de agua',
          description: 'Registra al menos 1500 ml de agua hoy',
          current: Math.min(waterMl, 1500),
          target: 1500,
          unit: 'ml',
          xpReward: 35,
          completed: waterMl >= 1500,
        };

  const nutritionMission: DailyMission =
    nutritionVariant === 0
      ? {
          id: 'mission_scan_score_75',
          slot: 'nutrition',
          title: 'Plato de calidad',
          description: 'Guarda un plato con Nota ≥ 75/100',
          current: Math.min(bestDishScore, 75),
          target: 75,
          unit: 'pts',
          xpReward: 50,
          completed: bestDishScore >= 75,
        }
      : {
          id: 'mission_log_meal',
          slot: 'nutrition',
          title: 'Registro inteligente',
          description: 'Escanea o guarda al menos 1 comida hoy',
          current: Math.min(meals.length, 1),
          target: 1,
          unit: 'plato',
          xpReward: 45,
          completed: meals.length >= 1,
        };

  const proteinGoalMini = Math.min(Math.round(targets.proteinG * 0.35), 40);
  const wellnessMission: DailyMission =
    wellnessVariant === 0
      ? {
          id: 'mission_protein_boost',
          slot: 'wellness',
          title: 'Impulso proteico',
          description: `Suma al menos ${proteinGoalMini} g de proteína hoy`,
          current: Math.min(Math.round(macros.protein), proteinGoalMini),
          target: proteinGoalMini,
          unit: 'g',
          xpReward: 40,
          completed: macros.protein >= proteinGoalMini,
        }
      : {
          id: 'mission_daily_checkin',
          slot: 'wellness',
          title: 'Check-in de energía',
          description: 'Registra tu peso y nivel de energía de hoy',
          current: hasCheckIn ? 1 : 0,
          target: 1,
          unit: 'registro',
          xpReward: 35,
          completed: hasCheckIn,
        };

  return [hydrationMission, nutritionMission, wellnessMission];
}

export const BADGE_CATALOG: BadgeDefinition[] = [
  {
    id: 'first_scan',
    title: 'Primer Escaneo',
    description: 'Analizaste y guardaste tu primer plato.',
    icon: 'camera',
    accent: '#3B2418',
  },
  {
    id: 'hydration_100',
    title: 'Hidratación 100%',
    description: 'Completaste tu meta diaria de agua.',
    icon: 'droplet',
    accent: '#257CA3',
  },
  {
    id: 'star_plate_85',
    title: 'Chef 85+',
    description: 'Lograste una Nota del Plato de 85 o más.',
    icon: 'chef',
    accent: '#B86B1F',
  },
  {
    id: 'daily_pulse',
    title: 'Pulso Diario',
    description: 'Registraste tu primer check-in de peso y energía.',
    icon: 'heart',
    accent: '#B83B3B',
  },
  {
    id: 'triple_mission',
    title: 'Triple Misión',
    description: 'Completaste las 3 mini-misiones en un solo día.',
    icon: 'zap',
    accent: '#7D5379',
  },
  {
    id: 'protein_master',
    title: 'Maestro Proteico',
    description: 'Alcanzaste el 100% de tu meta diaria de proteína.',
    icon: 'dumbbell',
    accent: '#4E7A5B',
  },
  {
    id: 'hydration_7d',
    title: '7 Días Hidratado',
    description: 'Cumpliste tu meta de agua durante 7 días.',
    icon: 'calendar',
    accent: '#1B5E7D',
  },
  {
    id: 'impeccable_week',
    title: 'Semana Impecable',
    description: 'Alcanzaste una racha de 7 días y ganaste un Escudo.',
    icon: 'trophy',
    accent: '#8A5622',
  },
];

export function evaluateUnlockedBadges(
  state: AppState,
  targets: DietTargets
): BadgeDefinition[] {
  const alreadyUnlocked = new Set(state.unlockedBadges.map((b) => b.id));
  const allDays = Object.values(state.days);
  const allMeals = allDays.flatMap((d) => d.meals);

  const hydratedDaysCount = allDays.filter(
    (d) => getDayWaterMl(d) >= targets.waterTargetMl
  ).length;
  const hasStarPlate = allMeals.some((m) => m.dishScore >= 85);
  const hasCheckIn = allDays.some((d) => Boolean(d.checkIn));
  const hasProteinMaster = allDays.some((d) => getDayMacros(d).protein >= targets.proteinG);
  const hasTripleMission = allDays.some((d) => {
    const missions = getDailyMissions(d.date, d, targets);
    return missions.every((m) => m.completed);
  });

  const conditions: Record<string, boolean> = {
    first_scan: allMeals.length >= 1,
    hydration_100: hydratedDaysCount >= 1,
    star_plate_85: hasStarPlate,
    daily_pulse: hasCheckIn,
    triple_mission: hasTripleMission,
    protein_master: hasProteinMaster,
    hydration_7d: hydratedDaysCount >= 7,
    impeccable_week: state.streak.longestStreak >= 7,
  };

  return BADGE_CATALOG.filter((badge) => !alreadyUnlocked.has(badge.id) && conditions[badge.id]);
}
