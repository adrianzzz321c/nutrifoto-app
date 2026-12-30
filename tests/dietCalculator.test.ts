import { describe, expect, it } from 'vitest';
import {
  calculateDietTargets,
  calculateRecommendedWaterMl,
  calculateTDEE,
  calculateTMB,
} from '../src/domain/dietCalculator';

describe('dietCalculator — Mifflin-St Jeor, TDEE, macros y agua', () => {
  it('calcula TMB exacto para hombre y mujer', () => {
    const maleTmb = calculateTMB({ sex: 'male', age: 23, weightKg: 72, heightCm: 175 });
    // 10*72 + 6.25*175 - 5*23 + 5 = 720 + 1093.75 - 115 + 5 = 1703.75 -> 1704
    expect(maleTmb).toBe(1704);

    const femaleTmb = calculateTMB({ sex: 'female', age: 25, weightKg: 60, heightCm: 165 });
    // 10*60 + 6.25*165 - 5*25 - 161 = 600 + 1031.25 - 125 - 161 = 1345.25 -> 1345
    expect(femaleTmb).toBe(1345);
  });

  it('aplica los 5 multiplicadores de actividad para TDEE', () => {
    const tmb = 1700;
    expect(calculateTDEE(tmb, 'sedentary')).toBe(2040);
    expect(calculateTDEE(tmb, 'light')).toBe(2338);
    expect(calculateTDEE(tmb, 'moderate')).toBe(2635);
    expect(calculateTDEE(tmb, 'active')).toBe(2933);
    expect(calculateTDEE(tmb, 'very_active')).toBe(3230);
  });

  it('calcula metas diferenciadas según objetivo (déficit, mantener, ganar músculo)', () => {
    const base = { sex: 'male' as const, age: 23, weightKg: 72, heightCm: 175, activityLevel: 'moderate' as const };
    const lose = calculateDietTargets({ ...base, goal: 'lose_fat' });
    const maintain = calculateDietTargets({ ...base, goal: 'maintain' });
    const gain = calculateDietTargets({ ...base, goal: 'gain_muscle' });

    expect(lose.targetKcal).toBeLessThan(maintain.targetKcal);
    expect(gain.targetKcal).toBeGreaterThan(maintain.targetKcal);
    expect(lose.proteinG).toBe(144); // 2.0 g/kg
    expect(maintain.proteinG).toBe(115); // 1.6 g/kg
    expect(gain.proteinG).toBe(144); // 2.0 g/kg
    expect(lose.fiberG).toBeGreaterThanOrEqual(20);
  });

  it('calcula meta diaria de agua (~35 ml/kg) y respeta valor personalizado', () => {
    expect(calculateRecommendedWaterMl(72)).toBe(2520);

    const withDefault = calculateDietTargets({
      sex: 'male',
      age: 23,
      weightKg: 72,
      heightCm: 175,
      activityLevel: 'moderate',
      goal: 'lose_fat',
      customWaterMl: null,
    });
    expect(withDefault.recommendedWaterMl).toBe(2520);
    expect(withDefault.waterTargetMl).toBe(2520);

    const withCustom = calculateDietTargets({
      sex: 'male',
      age: 23,
      weightKg: 72,
      heightCm: 175,
      activityLevel: 'moderate',
      goal: 'lose_fat',
      customWaterMl: 3000,
    });
    expect(withCustom.recommendedWaterMl).toBe(2520);
    expect(withCustom.waterTargetMl).toBe(3000);
  });
});
