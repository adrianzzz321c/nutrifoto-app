import type { EditableIngredient, MealTotals, RawAnalyzedIngredient } from '../types';

export interface QuickIngredientPreset {
  name: string;
  defaultGrams: number;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  fiberPer100g: number;
}

export const QUICK_INGREDIENT_PRESETS: QuickIngredientPreset[] = [
  { name: 'Pechuga de pollo cocida', defaultGrams: 100, kcalPer100g: 165, proteinPer100g: 31, carbsPer100g: 0, fatPer100g: 3.6, fiberPer100g: 0 },
  { name: 'Arroz blanco cocido', defaultGrams: 100, kcalPer100g: 130, proteinPer100g: 2.7, carbsPer100g: 28, fatPer100g: 0.3, fiberPer100g: 0.4 },
  { name: 'Huevo entero cocido', defaultGrams: 50, kcalPer100g: 155, proteinPer100g: 12.6, carbsPer100g: 1.1, fatPer100g: 10.6, fiberPer100g: 0 },
  { name: 'Palta fresca', defaultGrams: 50, kcalPer100g: 160, proteinPer100g: 2.0, carbsPer100g: 8.5, fatPer100g: 14.7, fiberPer100g: 6.7 },
  { name: 'Quinua cocida', defaultGrams: 100, kcalPer100g: 120, proteinPer100g: 4.4, carbsPer100g: 21.3, fatPer100g: 1.9, fiberPer100g: 2.8 },
  { name: 'Ensalada mixta fresca', defaultGrams: 80, kcalPer100g: 25, proteinPer100g: 1.3, carbsPer100g: 4.8, fatPer100g: 0.2, fiberPer100g: 2.0 },
  { name: 'Pan integral', defaultGrams: 35, kcalPer100g: 247, proteinPer100g: 9.0, carbsPer100g: 44.0, fatPer100g: 3.5, fiberPer100g: 7.0 },
  { name: 'Plátano', defaultGrams: 100, kcalPer100g: 89, proteinPer100g: 1.1, carbsPer100g: 22.8, fatPer100g: 0.3, fiberPer100g: 2.6 },
  { name: 'Aceite de oliva (1 cda)', defaultGrams: 10, kcalPer100g: 884, proteinPer100g: 0, carbsPer100g: 0, fatPer100g: 100, fiberPer100g: 0 },
];

let uidCounter = 1;
export function createLocalId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${uidCounter.toString(36)}`;
}

function round1(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(Math.max(0, value) * 10) / 10;
}

function round0(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(Math.max(0, value));
}

export function createEditableIngredient(raw: RawAnalyzedIngredient, customId?: string): EditableIngredient {
  const safeGrams = Number.isFinite(raw.grams) && raw.grams > 0 ? Math.min(3000, raw.grams) : 100;
  const factor = 100 / safeGrams;

  return {
    id: customId || createLocalId('ing'),
    name: raw.name.trim() || 'Ingrediente',
    grams: Math.round(safeGrams),
    kcal: round0(raw.kcal),
    protein: round1(raw.protein),
    carbs: round1(raw.carbs),
    fat: round1(raw.fat),
    fiber: round1(raw.fiber),
    confidence: Math.min(1, Math.max(0.1, Number.isFinite(raw.confidence) ? raw.confidence : 0.8)),
    kcalPer100g: Math.max(0, (Number(raw.kcal) || 0) * factor),
    proteinPer100g: Math.max(0, (Number(raw.protein) || 0) * factor),
    carbsPer100g: Math.max(0, (Number(raw.carbs) || 0) * factor),
    fatPer100g: Math.max(0, (Number(raw.fat) || 0) * factor),
    fiberPer100g: Math.max(0, (Number(raw.fiber) || 0) * factor),
  };
}

/**
 * Scales calories and macros proportionally from the stored per-100g density.
 * Going to 0g and back to 150g preserves exact original nutrient ratios.
 */
export function updateIngredientGrams(ingredient: EditableIngredient, newGrams: number): EditableIngredient {
  const clampedGrams = Number.isFinite(newGrams) ? Math.min(3000, Math.max(0, Math.round(newGrams))) : 0;
  const ratio = clampedGrams / 100;

  return {
    ...ingredient,
    grams: clampedGrams,
    kcal: round0(ingredient.kcalPer100g * ratio),
    protein: round1(ingredient.proteinPer100g * ratio),
    carbs: round1(ingredient.carbsPer100g * ratio),
    fat: round1(ingredient.fatPer100g * ratio),
    fiber: round1(ingredient.fiberPer100g * ratio),
  };
}

export function buildIngredientFromPreset(preset: QuickIngredientPreset, grams?: number): EditableIngredient {
  const targetGrams = grams ?? preset.defaultGrams;
  const ratio = targetGrams / 100;
  return {
    id: createLocalId('ing'),
    name: preset.name,
    grams: Math.round(Math.max(0, targetGrams)),
    kcal: round0(preset.kcalPer100g * ratio),
    protein: round1(preset.proteinPer100g * ratio),
    carbs: round1(preset.carbsPer100g * ratio),
    fat: round1(preset.fatPer100g * ratio),
    fiber: round1(preset.fiberPer100g * ratio),
    confidence: 1,
    kcalPer100g: preset.kcalPer100g,
    proteinPer100g: preset.proteinPer100g,
    carbsPer100g: preset.carbsPer100g,
    fatPer100g: preset.fatPer100g,
    fiberPer100g: preset.fiberPer100g,
  };
}

export function buildCustomIngredient(params: {
  name: string;
  grams: number;
  kcal: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  fiber?: number;
}): EditableIngredient {
  return createEditableIngredient({
    name: params.name.trim() || 'Ingrediente personalizado',
    grams: Math.max(1, Math.round(params.grams || 100)),
    kcal: Math.max(0, params.kcal || 0),
    protein: Math.max(0, params.protein || 0),
    carbs: Math.max(0, params.carbs || 0),
    fat: Math.max(0, params.fat || 0),
    fiber: Math.max(0, params.fiber || 0),
    confidence: 1,
  });
}

export function calculateMealTotals(ingredients: EditableIngredient[]): MealTotals {
  const totals = ingredients.reduce(
    (acc, item) => ({
      grams: acc.grams + (Number.isFinite(item.grams) ? item.grams : 0),
      kcal: acc.kcal + (Number.isFinite(item.kcal) ? item.kcal : 0),
      protein: acc.protein + (Number.isFinite(item.protein) ? item.protein : 0),
      carbs: acc.carbs + (Number.isFinite(item.carbs) ? item.carbs : 0),
      fat: acc.fat + (Number.isFinite(item.fat) ? item.fat : 0),
      fiber: acc.fiber + (Number.isFinite(item.fiber) ? item.fiber : 0),
    }),
    { grams: 0, kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
  );

  return {
    grams: Math.round(totals.grams),
    kcal: Math.round(totals.kcal),
    protein: round1(totals.protein),
    carbs: round1(totals.carbs),
    fat: round1(totals.fat),
    fiber: round1(totals.fiber),
  };
}
