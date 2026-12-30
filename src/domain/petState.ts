export type PetMood = 'thirsty' | 'happy' | 'hydrated' | 'strong' | 'celebrating';

export interface PetStateInput {
  waterMl: number;
  waterTargetMl: number;
  proteinG: number;
  proteinTargetG: number;
  kcal: number;
  kcalTarget: number;
  missionsCompletedCount: number;
  streakCompletedToday: boolean;
}

export interface PetState {
  mood: PetMood;
  badgeLabel: string;
  phrase: string;
  accentColor: string;
  softBg: string;
  energyPercent: number;
}

export function computePetState(input: PetStateInput): PetState {
  const waterTarget = Math.max(1000, input.waterTargetMl);
  const proteinTarget = Math.max(40, input.proteinTargetG);
  const kcalTarget = Math.max(1000, input.kcalTarget);

  const waterPct = Math.round((input.waterMl / waterTarget) * 100);
  const proteinPct = Math.round((input.proteinG / proteinTarget) * 100);
  const kcalPct = Math.round((input.kcal / kcalTarget) * 100);

  const energyPercent = Math.min(
    100,
    Math.round(Math.min(waterPct, 100) * 0.45 + Math.min(proteinPct, 100) * 0.35 + Math.min(kcalPct, 100) * 0.2)
  );

  // Celebrating: 100% water AND strong progress on meals/missions
  if (
    waterPct >= 100 &&
    (input.missionsCompletedCount >= 3 ||
      kcalPct >= 75 ||
      (input.streakCompletedToday && proteinPct >= 50))
  ) {
    return {
      mood: 'celebrating',
      badgeLabel: '¡Celebrando!',
      phrase: '¡Día épico! Hidratación al 100% y nutrición en punto. ¡Seguimos imparables!',
      accentColor: '#D97706',
      softBg: '#FEF3C7',
      energyPercent: Math.max(92, energyPercent),
    };
  }

  // Strong: solid protein intake (either with 100% water or >= 35g / 45% target)
  if ((waterPct >= 100 && input.proteinG >= 30) || input.proteinG >= 35 || proteinPct >= 45) {
    return {
      mood: 'strong',
      badgeLabel: 'Fuerte y enérgico',
      phrase:
        waterPct >= 100
          ? '¡Hidratado al 100% y cargado de proteínas! Qué energía tenemos hoy.'
          : '¡Esas proteínas se notan! Músculos activos y excelente saciedad.',
      accentColor: '#0F7B52',
      softBg: '#DCFCE7',
      energyPercent: Math.max(68, energyPercent),
    };
  }

  // Hydrated: reached 100% water goal
  if (waterPct >= 100) {
    return {
      mood: 'hydrated',
      badgeLabel: 'Hidratado 100%',
      phrase: '¡Meta de agua lograda! Ahora sumemos un plato nutritivo para mi energía.',
      accentColor: '#0284C7',
      softBg: '#E0F2FE',
      energyPercent: Math.max(60, energyPercent),
    };
  }

  // Thirsty: low water below 35%
  if (waterPct < 35) {
    return {
      mood: 'thirsty',
      badgeLabel: 'Sediento',
      phrase: '¡Glup! Me falta agüita... toca +250 ml para recargar mi energía.',
      accentColor: '#0369A1',
      softBg: '#F0F9FF',
      energyPercent: Math.max(15, energyPercent),
    };
  }

  // Happy / on track
  return {
    mood: 'happy',
    badgeLabel: 'Con buen ritmo',
    phrase: '¡Vas muy bien! Cada vaso de agua y comida real protege tu racha.',
    accentColor: '#0F7B52',
    softBg: '#ECFDF5',
    energyPercent: Math.max(40, energyPercent),
  };
}
