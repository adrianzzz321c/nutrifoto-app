export type GoalType = 'lose_fat' | 'maintain' | 'gain_muscle';

export type AnalysisPrecision = 'fast' | 'detailed';

export type AllowedMimeType = 'image/jpeg' | 'image/png' | 'image/webp';

export type PlanDocumentMimeType = 'application/pdf' | AllowedMimeType;

export type PlanMealSlot =
  | 'breakfast'
  | 'mid_morning'
  | 'lunch'
  | 'mid_afternoon'
  | 'dinner';

export type ShoppingCategory = 'protein' | 'produce' | 'grains' | 'dairy_pantry';

export interface MacroTotals {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export interface AnalyzeMealRequest {
  imageBase64: string;
  mimeType?: AllowedMimeType | string;
  context?: string;
  goal?: GoalType;
  targetKcal?: number;
  precision?: AnalysisPrecision;
  planContext?: string;
}

export interface AnalyzedIngredient {
  name: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  confidence: number;
}

export interface AnalyzeMealResponse {
  mode: 'gemini' | 'demo';
  demoNotice?: string;
  modelUsed: string;
  dishName: string;
  dishScore: number;
  microTip: string;
  overallConfidence: number;
  ingredients: AnalyzedIngredient[];
}

export interface PlanIngredientItem {
  name: string;
  quantity: string;
  grams?: number;
  category: ShoppingCategory;
}

export interface PlanMealOption {
  id: string;
  title: string;
  ingredients: PlanIngredientItem[];
  estimatedTotals: MacroTotals;
  notes?: string;
}

export interface PlanSection {
  id: string;
  slot: PlanMealSlot;
  label: string;
  suggestedTime?: string;
  commonNotes?: string;
  options: PlanMealOption[];
}

export interface PlanRecipe {
  id: string;
  title: string;
  ingredients: string[];
  steps: string[];
}

export interface ParsePlanRequest {
  fileBase64: string;
  mimeType?: PlanDocumentMimeType | string;
  fileName?: string;
}

export interface ParsedNutritionPlanResponse {
  mode: 'gemini' | 'demo';
  demoNotice?: string;
  modelUsed: string;
  patientName?: string;
  nutritionistName?: string;
  regime?: string;
  targetWeightRange?: string;
  targets: {
    kcal: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    fiberG: number;
    waterMl: number;
  };
  restrictions: string[];
  recommendations: string[];
  sections: PlanSection[];
  recipes: PlanRecipe[];
}

export interface PlanBRequest {
  slot: PlanMealSlot;
  slotLabel: string;
  originalOptionTitle?: string;
  targetMealKcal: number;
  targetMealProteinG: number;
  availableIngredients?: string;
  restrictions?: string[];
  goal?: GoalType;
  remainingKcal?: number;
  remainingProteinG?: number;
}

export interface PlanBRecipe {
  id: string;
  title: string;
  prepMinutes: number;
  whyItFits: string;
  ingredients: Array<{ name: string; quantity: string; grams?: number }>;
  steps: string[];
  totals: MacroTotals;
}

export interface PlanBResponse {
  mode: 'gemini' | 'demo';
  demoNotice?: string;
  modelUsed: string;
  recipes: PlanBRecipe[];
}

export interface HealthResponse {
  status: 'ok';
  mode: 'gemini' | 'demo';
  model: string;
  pinRequired: boolean;
}
