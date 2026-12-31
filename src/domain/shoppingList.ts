import type {
  MealSlot,
  PersonalNutritionPlan,
  PlanMealSlot,
  ShoppingCategory,
  ShoppingListItem,
} from '../types';
import { createLocalId } from './portionMath';

export const SHOPPING_CATEGORY_ORDER: ShoppingCategory[] = [
  'protein',
  'produce',
  'grains',
  'dairy_pantry',
];

export const SHOPPING_CATEGORY_LABELS: Record<ShoppingCategory, string> = {
  protein: 'Proteínas y Huevos',
  produce: 'Frutas y Verduras',
  grains: 'Granos, Pan y Tubérculos',
  dairy_pantry: 'Lácteos y Despensa',
};

export function mapPlanSlotToMealSlot(planSlot: PlanMealSlot): MealSlot {
  if (planSlot === 'breakfast') return 'breakfast';
  if (planSlot === 'lunch') return 'lunch';
  if (planSlot === 'dinner') return 'dinner';
  return 'snack';
}

function normalizeIngredientKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Generates/updates the weekly shopping list from selected plan menu option IDs.
 * - Groups identical ingredients and tracks repetitions.
 * - Preserves `checked` state for existing items.
 * - Preserves all `custom: true` manual items untouched.
 */
export function buildShoppingListFromPlan(
  plan: PersonalNutritionPlan | null | undefined,
  selectedOptionIds: string[],
  existingItems: ShoppingListItem[] = []
): ShoppingListItem[] {
  const existingAutoChecked = new Map<string, boolean>();
  const customItems: ShoppingListItem[] = [];

  for (const item of existingItems) {
    if (item.custom) {
      customItems.push(item);
    } else {
      existingAutoChecked.set(normalizeIngredientKey(item.name), item.checked);
    }
  }

  if (!plan || selectedOptionIds.length === 0) {
    return customItems;
  }

  const selectedSet = new Set(selectedOptionIds);
  const grouped = new Map<
    string,
    {
      name: string;
      category: ShoppingCategory;
      quantities: string[];
      fromOptionIds: Set<string>;
      count: number;
    }
  >();

  for (const section of plan.sections) {
    for (const option of section.options) {
      if (!selectedSet.has(option.id)) continue;
      for (const ing of option.ingredients) {
        const key = normalizeIngredientKey(ing.name);
        if (!key) continue;
        const existing = grouped.get(key);
        if (existing) {
          existing.count += 1;
          existing.fromOptionIds.add(option.id);
          if (ing.quantity && !existing.quantities.includes(ing.quantity)) {
            existing.quantities.push(ing.quantity);
          }
        } else {
          grouped.set(key, {
            name: ing.name.trim(),
            category: ing.category || 'dairy_pantry',
            quantities: ing.quantity ? [ing.quantity] : ['1 porción'],
            fromOptionIds: new Set([option.id]),
            count: 1,
          });
        }
      }
    }
  }

  const autoItems: ShoppingListItem[] = [];
  for (const [key, entry] of grouped.entries()) {
    const qtyLabel =
      entry.count === 1
        ? entry.quantities[0]
        : entry.quantities.length === 1
          ? `${entry.quantities[0]} · ×${entry.count}`
          : `${entry.quantities.slice(0, 2).join(' + ')} (×${entry.count})`;

    autoItems.push({
      id: `shop-${key.replace(/\s+/g, '-')}`,
      name: entry.name,
      quantity: qtyLabel,
      category: entry.category,
      checked: existingAutoChecked.get(key) ?? false,
      fromOptionIds: Array.from(entry.fromOptionIds),
      custom: false,
    });
  }

  return [...autoItems, ...customItems];
}

export function createCustomShoppingItem(
  name: string,
  quantity: string,
  category: ShoppingCategory
): ShoppingListItem {
  return {
    id: createLocalId('shop'),
    name: name.trim(),
    quantity: quantity.trim() || '1 unidad',
    category,
    checked: false,
    custom: true,
  };
}
