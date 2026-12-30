import { describe, expect, it } from 'vitest';
import {
  buildCustomIngredient,
  calculateMealTotals,
  createEditableIngredient,
  updateIngredientGrams,
} from '../src/domain/portionMath';

describe('portionMath — recálculo proporcional de gramos y totales', () => {
  it('escala calorías y macros proporcionalmente al cambiar gramos', () => {
    const chicken = createEditableIngredient({
      name: 'Pechuga de pollo',
      grams: 100,
      kcal: 165,
      protein: 31,
      carbs: 0,
      fat: 3.6,
      fiber: 0,
      confidence: 0.93,
    });

    const doubled = updateIngredientGrams(chicken, 200);
    expect(doubled.grams).toBe(200);
    expect(doubled.kcal).toBe(330);
    expect(doubled.protein).toBe(62);
    expect(doubled.fat).toBe(7.2);

    const halved = updateIngredientGrams(doubled, 50);
    expect(halved.kcal).toBe(83);
    expect(halved.protein).toBe(15.5);
  });

  it('permite pasar por 0 g y recuperar los valores originales sin perder densidad nutricional', () => {
    const rice = createEditableIngredient({
      name: 'Arroz blanco',
      grams: 130,
      kcal: 169,
      protein: 3.5,
      carbs: 36.4,
      fat: 0.4,
      fiber: 0.5,
      confidence: 0.91,
    });

    const zero = updateIngredientGrams(rice, 0);
    expect(zero.kcal).toBe(0);
    expect(zero.carbs).toBe(0);

    const restored = updateIngredientGrams(zero, 130);
    expect(restored.kcal).toBe(169);
    expect(restored.carbs).toBe(36.4);
  });

  it('suma correctamente totales al añadir y quitar ingredientes', () => {
    const a = createEditableIngredient({
      name: 'Pollo',
      grams: 160,
      kcal: 264,
      protein: 49.6,
      carbs: 0,
      fat: 5.8,
      fiber: 0,
      confidence: 0.92,
    });
    const b = buildCustomIngredient({
      name: 'Ensalada',
      grams: 100,
      kcal: 30,
      protein: 1.4,
      carbs: 5.8,
      fat: 0.2,
      fiber: 2.5,
    });

    const totalsBoth = calculateMealTotals([a, b]);
    expect(totalsBoth).toEqual({
      grams: 260,
      kcal: 294,
      protein: 51,
      carbs: 5.8,
      fat: 6,
      fiber: 2.5,
    });

    const totalsOnlyA = calculateMealTotals([a]);
    expect(totalsOnlyA.kcal).toBe(264);
    expect(totalsOnlyA.grams).toBe(160);
  });
});
