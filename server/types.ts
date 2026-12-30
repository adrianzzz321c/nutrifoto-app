export type GoalType = 'lose_fat' | 'maintain' | 'gain_muscle';

export type AnalysisPrecision = 'fast' | 'detailed';

export type AllowedMimeType = 'image/jpeg' | 'image/png' | 'image/webp';

export interface AnalyzeMealRequest {
  imageBase64: string;
  mimeType?: AllowedMimeType | string;
  context?: string;
  goal?: GoalType;
  targetKcal?: number;
  precision?: AnalysisPrecision;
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

export interface HealthResponse {
  status: 'ok';
  mode: 'gemini' | 'demo';
  model: string;
  pinRequired: boolean;
}
