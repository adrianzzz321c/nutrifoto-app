export type Sex = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type GoalType = 'lose_fat' | 'maintain' | 'gain_muscle';
export type AnalysisPrecision = 'fast' | 'detailed';
export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type PlanMealSlot =
  | 'breakfast'
  | 'mid_morning'
  | 'lunch'
  | 'mid_afternoon'
  | 'dinner';
export type ShoppingCategory = 'protein' | 'produce' | 'grains' | 'dairy_pantry';
export type TabId = 'home' | 'plan' | 'scan' | 'history' | 'profile';

export interface MacroTotals {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export interface UserProfile {
  name: string;
  sex: Sex;
  age: number;
  weightKg: number;
  heightCm: number;
  activityLevel: ActivityLevel;
  goal: GoalType;
  customWaterMl?: number | null;
  onboardingCompleted: boolean;
  onboardingDate: string; // Local YYYY-MM-DD
}

export interface DietTargets {
  tmb: number;
  tdee: number;
  targetKcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  recommendedWaterMl: number;
  waterTargetMl: number;
}

export interface EffectiveTargets extends DietTargets {
  source: 'plan' | 'calculated';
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

export interface PersonalNutritionPlan {
  id: string;
  uploadedAt: number;
  sourceName: string;
  useClinicalTargets: boolean;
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

export interface PlanBRecipe {
  id: string;
  title: string;
  prepMinutes: number;
  whyItFits: string;
  ingredients: Array<{ name: string; quantity: string; grams?: number }>;
  steps: string[];
  totals: MacroTotals;
}

export interface ShoppingListItem {
  id: string;
  name: string;
  quantity: string;
  category: ShoppingCategory;
  checked: boolean;
  fromOptionIds?: string[];
  custom?: boolean;
}

export interface RawAnalyzedIngredient {
  name: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  confidence: number;
}

export interface EditableIngredient extends RawAnalyzedIngredient {
  id: string;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  fiberPer100g: number;
}

export interface MealTotals {
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export interface MealRecord {
  id: string;
  date: string; // Local YYYY-MM-DD
  createdAt: number;
  slot: MealSlot;
  dishName: string;
  dishScore: number; // 0-100
  microTip: string;
  overallConfidence: number;
  context?: string;
  thumbnailDataUrl?: string;
  mode: 'gemini' | 'demo' | 'manual';
  ingredients: EditableIngredient[];
  totals: MealTotals;
}

export interface WaterEntry {
  id: string;
  ml: number;
  createdAt: number;
}

export interface DailyCheckIn {
  date: string; // Local YYYY-MM-DD
  weightKg: number;
  energyLevel: 1 | 2 | 3 | 4 | 5;
  updatedAt: number;
}

export interface DayRecord {
  date: string;
  meals: MealRecord[];
  waterEntries: WaterEntry[];
  checkIn?: DailyCheckIn;
  xpEarned: number;
  completedMissionIds: string[];
  waterGoalRewarded: boolean;
}

export interface StreakState {
  currentStreak: number;
  longestStreak: number;
  shields: number; // 0 to MAX_SHIELDS
  maxShields: number;
  completedDates: string[]; // sorted YYYY-MM-DD
  shieldedDates: string[]; // sorted YYYY-MM-DD
  awardedMilestoneDays: number[];
  lastEvaluatedDate: string; // YYYY-MM-DD
}

export interface DailyMission {
  id: string;
  slot: 'hydration' | 'nutrition' | 'wellness';
  title: string;
  description: string;
  current: number;
  target: number;
  unit: string;
  xpReward: number;
  completed: boolean;
}

export interface BadgeDefinition {
  id: string;
  title: string;
  description: string;
  icon: 'camera' | 'droplet' | 'chef' | 'heart' | 'zap' | 'dumbbell' | 'calendar' | 'trophy';
  accent: string;
}

export interface UnlockedBadgeRecord {
  id: string;
  unlockedAt: number;
}

export interface AppNotification {
  id: string;
  kind: 'xp' | 'level' | 'badge' | 'mission' | 'shield' | 'water' | 'info';
  title: string;
  subtitle?: string;
  createdAt: number;
}

export interface AppState {
  version: number;
  profile: UserProfile;
  days: Record<string, DayRecord>;
  totalXp: number;
  streak: StreakState;
  unlockedBadges: UnlockedBadgeRecord[];
  customGlassMl: number;
  lastBackupAt?: number;
  nutritionPlan?: PersonalNutritionPlan | null;
  weeklySelectedOptionIds?: string[];
  shoppingList?: ShoppingListItem[];
}

export interface ApiAnalyzeMealResponse {
  mode: 'gemini' | 'demo';
  demoNotice?: string;
  modelUsed: string;
  dishName: string;
  dishScore: number;
  microTip: string;
  overallConfidence: number;
  ingredients: RawAnalyzedIngredient[];
}

export interface ApiParsePlanResponse {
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

export interface ApiPlanBResponse {
  mode: 'gemini' | 'demo';
  demoNotice?: string;
  modelUsed: string;
  recipes: PlanBRecipe[];
}

export interface ApiHealthResponse {
  status: 'ok';
  mode: 'gemini' | 'demo';
  model: string;
  pinRequired?: boolean;
}
