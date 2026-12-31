import { describe, expect, it } from 'vitest';
import {
  buildPlanContextSummary,
  resolveEffectiveTargets,
} from '../src/domain/dietCalculator';
import {
  buildShoppingListFromPlan,
  createCustomShoppingItem,
  mapPlanSlotToMealSlot,
} from '../src/domain/shoppingList';
import {
  createInitialAppState,
  exportAppBackupJson,
  parseAppBackupJson,
} from '../src/utils/storage';
import type { PersonalNutritionPlan } from '../src/types';

function makeSamplePlan(useClinicalTargets = true): PersonalNutritionPlan {
  return {
    id: 'plan-1',
    uploadedAt: 1000,
    sourceName: 'Lic. Yhoselin Peredo',
    useClinicalTargets,
    patientName: 'Jorge Adrián',
    regime: 'HIPERPROTEICO',
    targets: {
      kcal: 2000,
      proteinG: 97,
      carbsG: 280,
      fatG: 56,
      fiberG: 28,
      waterMl: 2500,
    },
    restrictions: ['Evitar frituras', 'Evitar gaseosas'],
    recommendations: ['Respetar horarios'],
    sections: [
      {
        id: 'sec-1',
        slot: 'breakfast',
        label: 'Desayuno',
        suggestedTime: '6:00 am',
        options: [
          {
            id: 'opt-1',
            title: 'Huevo con tomate y pan',
            ingredients: [
              { name: 'Huevo', quantity: '2 unidades', grams: 100, category: 'protein' },
              { name: 'Tomate', quantity: '1 unidad', grams: 120, category: 'produce' },
            ],
            estimatedTotals: { kcal: 390, protein: 19, carbs: 42, fat: 15, fiber: 4 },
          },
        ],
      },
      {
        id: 'sec-2',
        slot: 'lunch',
        label: 'Almuerzo',
        suggestedTime: '12:30 pm',
        options: [
          {
            id: 'opt-2',
            title: 'Pollo con verduras',
            ingredients: [
              { name: 'Pollo', quantity: '150 g', grams: 150, category: 'protein' },
              { name: 'Tomate', quantity: '1 unidad', grams: 120, category: 'produce' },
            ],
            estimatedTotals: { kcal: 540, protein: 42, carbs: 48, fat: 17, fiber: 7 },
          },
        ],
      },
    ],
    recipes: [],
  };
}

describe('dietCalculator — metas clínicas del plan nutricional', () => {
  const profile = {
    sex: 'male' as const,
    age: 21,
    weightKg: 80.6,
    heightCm: 181,
    activityLevel: 'moderate' as const,
    goal: 'lose_fat' as const,
    customWaterMl: null,
  };

  it('usa metas del nutricionista cuando useClinicalTargets está activo', () => {
    const eff = resolveEffectiveTargets(profile, makeSamplePlan(true));
    expect(eff.source).toBe('plan');
    expect(eff.targetKcal).toBe(2000);
    expect(eff.proteinG).toBe(97);
    expect(eff.carbsG).toBe(280);
    expect(eff.fatG).toBe(56);
    expect(eff.waterTargetMl).toBe(2500);
  });

  it('vuelve al cálculo Mifflin-St Jeor cuando useClinicalTargets está desactivado', () => {
    const eff = resolveEffectiveTargets(profile, makeSamplePlan(false));
    expect(eff.source).toBe('calculated');
    expect(eff.targetKcal).not.toBe(2000);
  });

  it('genera contexto resumido del plan para el escáner', () => {
    const ctx = buildPlanContextSummary(makeSamplePlan(true));
    expect(ctx).toContain('HIPERPROTEICO');
    expect(ctx).toContain('2000 kcal');
    expect(ctx).toContain('Evitar frituras');
  });
});

describe('shoppingList — lista semanal agrupada y persistencia en respaldo', () => {
  it('agrupa ingredientes repetidos, conserva marcados y preserva ítems manuales', () => {
    const plan = makeSamplePlan(true);
    const customItem = createCustomShoppingItem('Café en grano', '250 g', 'dairy_pantry');

    const first = buildShoppingListFromPlan(plan, ['opt-1', 'opt-2'], [customItem]);
    const tomate = first.find((i) => i.name.toLowerCase() === 'tomate');
    expect(tomate).toBeDefined();
    expect(tomate?.quantity).toContain('×2');
    expect(first.some((i) => i.custom && i.name === 'Café en grano')).toBe(true);

    // Mark tomate checked and remove opt-2 -> tomate should remain checked and manual item preserved
    const checkedList = first.map((i) =>
      i.name.toLowerCase() === 'tomate' ? { ...i, checked: true } : i
    );
    const updated = buildShoppingListFromPlan(plan, ['opt-1'], checkedList);
    expect(updated.find((i) => i.name.toLowerCase() === 'tomate')?.checked).toBe(true);
    expect(updated.find((i) => i.name.toLowerCase() === 'pollo')).toBeUndefined();
    expect(updated.some((i) => i.custom && i.name === 'Café en grano')).toBe(true);
  });

  it('mapea correctamente horarios de 5 comidas a 4 slots de historial', () => {
    expect(mapPlanSlotToMealSlot('breakfast')).toBe('breakfast');
    expect(mapPlanSlotToMealSlot('mid_morning')).toBe('snack');
    expect(mapPlanSlotToMealSlot('lunch')).toBe('lunch');
    expect(mapPlanSlotToMealSlot('mid_afternoon')).toBe('snack');
    expect(mapPlanSlotToMealSlot('dinner')).toBe('dinner');
  });

  it('respalda y restaura nutritionPlan, selección semanal y lista de compras', () => {
    const state = createInitialAppState('2026-12-30');
    state.profile.name = 'Adrián';
    state.nutritionPlan = makeSamplePlan(true);
    state.weeklySelectedOptionIds = ['opt-1', 'opt-2'];
    state.shoppingList = buildShoppingListFromPlan(state.nutritionPlan, ['opt-1', 'opt-2']);

    const restored = parseAppBackupJson(exportAppBackupJson(state));
    expect(restored.nutritionPlan?.sourceName).toBe('Lic. Yhoselin Peredo');
    expect(restored.nutritionPlan?.targets.kcal).toBe(2000);
    expect(restored.weeklySelectedOptionIds).toEqual(['opt-1', 'opt-2']);
    expect(restored.shoppingList?.length).toBeGreaterThanOrEqual(3);
  });
});
