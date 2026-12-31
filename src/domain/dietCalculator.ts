import type {
  ActivityLevel,
  DietTargets,
  EffectiveTargets,
  GoalType,
  PersonalNutritionPlan,
  UserProfile,
} from '../types';

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export const ACTIVITY_LABELS: Record<ActivityLevel, { title: string; detail: string }> = {
  sedentary: { title: 'Sedentario', detail: 'Poco ejercicio' },
  light: { title: 'Ligero', detail: '1–3 días/sem' },
  moderate: { title: 'Moderado', detail: '3–5 días/sem' },
  active: { title: 'Activo', detail: '6–7 días/sem' },
  very_active: { title: 'Muy activo', detail: 'Doble sesión / físico' },
};

export const GOAL_LABELS: Record<GoalType, { title: string; short: string; detail: string }> = {
  lose_fat: {
    title: 'Perder grasa',
    short: 'Déficit',
    detail: '-20% kcal priorizando proteína y fibra',
  },
  maintain: {
    title: 'Mantener peso',
    short: 'Mantenimiento',
    detail: 'Energía estable y macros equilibrados',
  },
  gain_muscle: {
    title: 'Ganar músculo',
    short: 'Volumen',
    detail: '+12% kcal con proteína alta',
  },
};

function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/**
 * Exact Mifflin-St Jeor equation for Basal Metabolic Rate (TMB).
 * Male:   10*weight(kg) + 6.25*height(cm) - 5*age + 5
 * Female: 10*weight(kg) + 6.25*height(cm) - 5*age - 161
 */
export function calculateTMB(params: Pick<UserProfile, 'sex' | 'weightKg' | 'heightCm' | 'age'>): number {
  const weight = clampNumber(params.weightKg, 30, 300);
  const height = clampNumber(params.heightCm, 120, 240);
  const age = clampNumber(params.age, 12, 110);
  const sexOffset = params.sex === 'male' ? 5 : -161;
  return Math.round(10 * weight + 6.25 * height - 5 * age + sexOffset);
}

export function calculateTDEE(tmb: number, activityLevel: ActivityLevel): number {
  const multiplier = ACTIVITY_MULTIPLIERS[activityLevel] ?? 1.55;
  return Math.round(tmb * multiplier);
}

export function calculateRecommendedWaterMl(weightKg: number): number {
  const safeWeight = clampNumber(weightKg, 30, 300);
  return Math.round(safeWeight * 35);
}

export function calculateDietTargets(profile: Pick<UserProfile, 'sex' | 'weightKg' | 'heightCm' | 'age' | 'activityLevel' | 'goal' | 'customWaterMl'>): DietTargets {
  const weight = clampNumber(profile.weightKg, 30, 300);
  const tmb = calculateTMB(profile);
  const tdee = calculateTDEE(tmb, profile.activityLevel);

  let targetKcal = tdee;
  if (profile.goal === 'lose_fat') {
    targetKcal = Math.max(1200, Math.round(tdee * 0.8));
  } else if (profile.goal === 'gain_muscle') {
    targetKcal = Math.round(tdee * 1.12);
  }

  const proteinFactor = profile.goal === 'maintain' ? 1.6 : 2.0;
  const fatFactor =
    profile.goal === 'lose_fat' ? 0.8 : profile.goal === 'maintain' ? 0.9 : 1.0;

  const proteinG = Math.round(weight * proteinFactor);
  const fatG = Math.round(weight * fatFactor);
  const remainingKcalForCarbs = targetKcal - proteinG * 4 - fatG * 9;
  const carbsG = Math.max(50, Math.round(remainingKcalForCarbs / 4));
  const fiberG = Math.min(45, Math.max(20, Math.round((targetKcal / 1000) * 14)));

  const recommendedWaterMl = calculateRecommendedWaterMl(weight);
  const waterTargetMl =
    typeof profile.customWaterMl === 'number' &&
    Number.isFinite(profile.customWaterMl) &&
    profile.customWaterMl >= 1000
      ? Math.round(clampNumber(profile.customWaterMl, 1000, 7000))
      : recommendedWaterMl;

  return {
    tmb,
    tdee,
    targetKcal,
    proteinG,
    carbsG,
    fatG,
    fiberG,
    recommendedWaterMl,
    waterTargetMl,
  };
}

export function resolveEffectiveTargets(
  profile: Pick<
    UserProfile,
    'sex' | 'weightKg' | 'heightCm' | 'age' | 'activityLevel' | 'goal' | 'customWaterMl'
  >,
  nutritionPlan?: PersonalNutritionPlan | null
): EffectiveTargets {
  const base = calculateDietTargets(profile);
  if (nutritionPlan && nutritionPlan.useClinicalTargets) {
    return {
      ...base,
      targetKcal: Math.max(1000, Math.round(nutritionPlan.targets.kcal)),
      proteinG: Math.max(30, Math.round(nutritionPlan.targets.proteinG)),
      carbsG: Math.max(40, Math.round(nutritionPlan.targets.carbsG)),
      fatG: Math.max(20, Math.round(nutritionPlan.targets.fatG)),
      fiberG: Math.max(10, Math.round(nutritionPlan.targets.fiberG)),
      waterTargetMl: Math.max(1000, Math.round(nutritionPlan.targets.waterMl)),
      source: 'plan',
    };
  }
  return {
    ...base,
    source: 'calculated',
  };
}

export function buildPlanContextSummary(
  nutritionPlan?: PersonalNutritionPlan | null
): string | undefined {
  if (!nutritionPlan) return undefined;
  const parts: string[] = [];
  if (nutritionPlan.regime) parts.push(`Régimen: ${nutritionPlan.regime}.`);
  parts.push(
    `Metas diarias: ${nutritionPlan.targets.kcal} kcal, ${nutritionPlan.targets.proteinG}g proteína, ${nutritionPlan.targets.carbsG}g carbos, ${nutritionPlan.targets.fatG}g grasas, ${nutritionPlan.targets.waterMl} ml líquidos.`
  );
  if (nutritionPlan.restrictions.length > 0) {
    parts.push(`Evitar/restringir: ${nutritionPlan.restrictions.slice(0, 5).join(' | ')}`);
  }
  return parts.join(' ').slice(0, 480);
}
