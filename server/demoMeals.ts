import type { AnalyzedIngredient, AnalyzeMealResponse, GoalType } from './types.js';

interface DemoMealProfile {
  keywords: string[];
  dishName: string;
  baseScoreByGoal: Record<GoalType, number>;
  microTipByGoal: Record<GoalType, string>;
  overallConfidence: number;
  ingredients: AnalyzedIngredient[];
}

const DEMO_PROFILES: DemoMealProfile[] = [
  {
    keywords: ['queso', 'quesillo', 'criollo', 'menonita', 'cuñape'],
    dishName: 'Queso criollo boliviano',
    baseScoreByGoal: { lose_fat: 66, maintain: 76, gain_muscle: 80 },
    microTipByGoal: {
      lose_fat: 'Buen aporte de proteína y calcio; modera la porción por su densidad en grasas.',
      maintain: 'Combina muy bien con pan integral, fruta o choclo cocido.',
      gain_muscle: 'Proteína y calorías útiles; acompáñalo con carbohidrato complejo o verduras.',
    },
    overallConfidence: 0.88,
    ingredients: [
      { name: 'Queso criollo fresco', grams: 120, kcal: 336, protein: 22.8, carbs: 2.6, fat: 26.4, fiber: 0.0, confidence: 0.88 },
    ],
  },
  {
    keywords: ['avena', 'desayuno', 'yogur', 'yogurt', 'fruta', 'platano', 'plátano', 'banana'],
    dishName: 'Bowl energético de avena, yogur griego y plátano',
    baseScoreByGoal: { lose_fat: 87, maintain: 91, gain_muscle: 93 },
    microTipByGoal: {
      lose_fat: 'Usa yogur natural sin azúcar y añade chía para alargar la saciedad.',
      maintain: 'Gran balance matutino; acompáñalo con un vaso de agua al despertar.',
      gain_muscle: 'Excelente combustible previo al entreno; suma 1 cda de mantequilla de maní.',
    },
    overallConfidence: 0.9,
    ingredients: [
      { name: 'Avena en hojuelas cocida', grams: 160, kcal: 152, protein: 5.4, carbs: 27.2, fat: 2.8, fiber: 4.1, confidence: 0.91 },
      { name: 'Yogur griego natural', grams: 150, kcal: 145, protein: 15.0, carbs: 6.0, fat: 6.5, fiber: 0.0, confidence: 0.89 },
      { name: 'Plátano en rodajas', grams: 95, kcal: 85, protein: 1.0, carbs: 21.7, fat: 0.3, fiber: 2.5, confidence: 0.94 },
      { name: 'Frutillas y semillas de chía', grams: 55, kcal: 56, protein: 1.9, carbs: 6.4, fat: 2.6, fiber: 3.4, confidence: 0.86 },
    ],
  },
  {
    keywords: ['huevo', 'huevos', 'omelette', 'revuelto', 'tostada', 'pan'],
    dishName: 'Huevos revueltos con palta y pan integral',
    baseScoreByGoal: { lose_fat: 85, maintain: 90, gain_muscle: 88 },
    microTipByGoal: {
      lose_fat: 'Añade espinaca o tomate al sartén para sumar volumen con pocas calorías.',
      maintain: 'Buena combinación de proteína y grasas saludables para mantener energía estable.',
      gain_muscle: 'Suma 1 clara extra o queso fresco para potenciar la síntesis proteica.',
    },
    overallConfidence: 0.91,
    ingredients: [
      { name: 'Huevos enteros revueltos', grams: 150, kcal: 232, protein: 18.8, carbs: 1.6, fat: 16.5, fiber: 0.0, confidence: 0.94 },
      { name: 'Pan integral tostado', grams: 60, kcal: 148, protein: 5.4, carbs: 26.4, fat: 2.1, fiber: 4.2, confidence: 0.89 },
      { name: 'Palta fresca', grams: 55, kcal: 88, protein: 1.1, carbs: 4.7, fat: 8.1, fiber: 3.7, confidence: 0.9 },
      { name: 'Tomate en cubos', grams: 70, kcal: 13, protein: 0.6, carbs: 2.7, fat: 0.1, fiber: 0.8, confidence: 0.92 },
    ],
  },
  {
    keywords: ['salteña', 'saltena', 'empanada', 'tucumana'],
    dishName: 'Salteña boliviana de pollo',
    baseScoreByGoal: { lose_fat: 58, maintain: 68, gain_muscle: 72 },
    microTipByGoal: {
      lose_fat: 'Disfrútala con una ensalada fresca y evita sumar bebidas azucaradas.',
      maintain: 'Porción moderada ideal como snack; equilibra la cena con más proteína magra.',
      gain_muscle: 'Aporta buena energía; acompáñala con yogur o huevo para reforzar proteína.',
    },
    overallConfidence: 0.86,
    ingredients: [
      { name: 'Masa horneada de salteña', grams: 75, kcal: 228, protein: 5.2, carbs: 33.0, fat: 8.2, fiber: 1.4, confidence: 0.85 },
      { name: 'Jigote de pollo con papa y arveja', grams: 95, kcal: 132, protein: 11.4, carbs: 12.1, fat: 4.1, fiber: 1.8, confidence: 0.87 },
      { name: 'Caldo gelificado y aceituna', grams: 25, kcal: 28, protein: 1.6, carbs: 1.2, fat: 1.8, fiber: 0.3, confidence: 0.82 },
    ],
  },
  {
    keywords: ['silpancho', 'bistec', 'milanesa', 'lomo'],
    dishName: 'Silpancho casero con arroz, papa y sarza',
    baseScoreByGoal: { lose_fat: 60, maintain: 74, gain_muscle: 84 },
    microTipByGoal: {
      lose_fat: 'Reduce la papa frita a la mitad y duplica la sarza de tomate y cebolla.',
      maintain: 'Controla el aceite de cocción y toma un buen vaso de agua con el almuerzo.',
      gain_muscle: 'Gran aporte proteico y calórico; prioriza cocción a la plancha cuando puedas.',
    },
    overallConfidence: 0.87,
    ingredients: [
      { name: 'Carne de res apanada delgada', grams: 140, kcal: 318, protein: 28.4, carbs: 13.0, fat: 16.8, fiber: 0.7, confidence: 0.86 },
      { name: 'Arroz blanco cocido', grams: 140, kcal: 182, protein: 3.8, carbs: 39.2, fat: 0.4, fiber: 0.6, confidence: 0.9 },
      { name: 'Papa dorada en rodajas', grams: 110, kcal: 174, protein: 2.3, carbs: 24.5, fat: 7.4, fiber: 2.1, confidence: 0.84 },
      { name: 'Huevo frito', grams: 50, kcal: 98, protein: 6.3, carbs: 0.4, fat: 7.5, fiber: 0.0, confidence: 0.93 },
      { name: 'Sarza criolla (tomate y cebolla)', grams: 75, kcal: 22, protein: 0.8, carbs: 4.9, fat: 0.1, fiber: 1.1, confidence: 0.9 },
    ],
  },
  {
    keywords: ['atun', 'atún', 'pescado', 'salmon', 'salmón', 'trucha', 'quinua'],
    dishName: 'Filete de pescado con quinua y vegetales salteados',
    baseScoreByGoal: { lose_fat: 93, maintain: 95, gain_muscle: 94 },
    microTipByGoal: {
      lose_fat: 'Plato sobresaliente: ligero, proteico y rico en fibra y omega-3.',
      maintain: 'Combinación perfecta de micronutrientes, proteína magra y carbohidrato complejo.',
      gain_muscle: 'Excelente base muscular; agrega un poco más de quinua en días de entreno fuerte.',
    },
    overallConfidence: 0.9,
    ingredients: [
      { name: 'Filete de trucha/pescado a la plancha', grams: 165, kcal: 235, protein: 34.0, carbs: 0.0, fat: 10.6, fiber: 0.0, confidence: 0.9 },
      { name: 'Quinua cocida boliviana', grams: 140, kcal: 168, protein: 6.2, carbs: 29.8, fat: 2.7, fiber: 3.9, confidence: 0.91 },
      { name: 'Brócoli y zanahoria al vapor', grams: 110, kcal: 42, protein: 2.6, carbs: 8.1, fat: 0.3, fiber: 3.1, confidence: 0.89 },
    ],
  },
  {
    keywords: ['ensalada', 'verde', 'vegetales', 'verdura', 'cebolla', 'tomate'],
    dishName: 'Ensalada fresca proteica con pollo y palta',
    baseScoreByGoal: { lose_fat: 94, maintain: 88, gain_muscle: 79 },
    microTipByGoal: {
      lose_fat: 'Muy buena densidad nutricional y fibra; cuida no excederte con el aderezo.',
      maintain: 'Suma una porción de arroz o quinua si sientes hambre antes de tu próxima comida.',
      gain_muscle: 'Buena proteína magra; añade papa cocida o quinua para llegar a tus kcal.',
    },
    overallConfidence: 0.89,
    ingredients: [
      { name: 'Mix de lechuga, tomate y pepino', grams: 170, kcal: 36, protein: 1.9, carbs: 7.4, fat: 0.3, fiber: 2.8, confidence: 0.92 },
      { name: 'Pechuga de pollo desmenuzada', grams: 130, kcal: 214, protein: 40.3, carbs: 0.0, fat: 4.7, fiber: 0.0, confidence: 0.89 },
      { name: 'Palta en láminas', grams: 60, kcal: 96, protein: 1.2, carbs: 5.1, fat: 8.8, fiber: 4.0, confidence: 0.88 },
      { name: 'Aceite de oliva y limón', grams: 10, kcal: 88, protein: 0.0, carbs: 0.3, fat: 9.8, fiber: 0.0, confidence: 0.78 },
    ],
  },
  {
    keywords: ['batido', 'proteina', 'proteína', 'whey', 'smoothie', 'licuado'],
    dishName: 'Batido proteico con avena y frutos rojos',
    baseScoreByGoal: { lose_fat: 90, maintain: 91, gain_muscle: 95 },
    microTipByGoal: {
      lose_fat: 'Prepáralo con agua o leche descremada para maximizar proteína por caloría.',
      maintain: 'Snack práctico post-entreno; recuerda acompañar con fibra durante el día.',
      gain_muscle: 'Ideal para sumar proteína limpia y calorías de rápida absorción.',
    },
    overallConfidence: 0.88,
    ingredients: [
      { name: 'Proteína whey (1 scoop)', grams: 30, kcal: 120, protein: 24.0, carbs: 2.5, fat: 1.5, fiber: 0.2, confidence: 0.89 },
      { name: 'Leche descremada', grams: 250, kcal: 88, protein: 8.5, carbs: 12.2, fat: 0.5, fiber: 0.0, confidence: 0.9 },
      { name: 'Avena molida', grams: 35, kcal: 132, protein: 4.6, carbs: 23.4, fat: 2.4, fiber: 3.5, confidence: 0.86 },
      { name: 'Frutos rojos congelados', grams: 80, kcal: 42, protein: 0.7, carbs: 10.2, fat: 0.3, fiber: 3.4, confidence: 0.87 },
    ],
  },
];

const DEFAULT_PROFILE: DemoMealProfile = {
  keywords: ['pollo', 'arroz', 'almuerzo', 'bolivian', 'casera', 'palta'],
  dishName: 'Pollo al horno sin piel con arroz y ensalada fresca',
  baseScoreByGoal: { lose_fat: 88, maintain: 91, gain_muscle: 92 },
  microTipByGoal: {
    lose_fat: 'Buen aporte proteico; mantén el arroz en 1 taza y suma un extra de ensalada verde.',
    maintain: 'Plato muy equilibrado en macros; ideal acompañar con 1 vaso de agua natural.',
    gain_muscle: 'Excelente base magra; si entrenaste hoy, añade +40 g de arroz o quinua.',
  },
  overallConfidence: 0.91,
  ingredients: [
    { name: 'Pechuga de pollo al horno sin piel', grams: 165, kcal: 272, protein: 51.2, carbs: 0.0, fat: 5.9, fiber: 0.0, confidence: 0.93 },
    { name: 'Arroz blanco graneado', grams: 130, kcal: 169, protein: 3.5, carbs: 36.4, fat: 0.4, fiber: 0.5, confidence: 0.91 },
    { name: 'Palta fresca en láminas', grams: 50, kcal: 80, protein: 1.0, carbs: 4.3, fat: 7.3, fiber: 3.4, confidence: 0.89 },
    { name: 'Ensalada de tomate, lechuga y cebolla', grams: 95, kcal: 26, protein: 1.3, carbs: 5.6, fat: 0.2, fiber: 1.9, confidence: 0.9 },
  ],
};

function selectDemoProfile(context?: string): DemoMealProfile {
  const normalized = (context || '').trim().toLowerCase();
  if (!normalized) return DEFAULT_PROFILE;

  // Check if user explicitly mentions default classic Bolivian chicken & rice
  if (normalized.includes('pollo') && normalized.includes('arroz')) {
    return DEFAULT_PROFILE;
  }

  for (const profile of DEMO_PROFILES) {
    if (profile.keywords.some((kw) => normalized.includes(kw))) {
      return profile;
    }
  }

  return DEFAULT_PROFILE;
}

export function analyzeInDemoMode(params: {
  context?: string;
  goal?: GoalType;
  modelName?: string;
}): AnalyzeMealResponse {
  const goal: GoalType = params.goal || 'maintain';
  const profile = selectDemoProfile(params.context);

  return {
    mode: 'demo',
    demoNotice:
      'Modo Demo activo: aún no se configuró GEMINI_API_KEY en el archivo .env del servidor. Se muestran estimaciones realistas de prueba totalmente editables.',
    modelUsed: `demo (${params.modelName || 'gemini-helium'})`,
    dishName: profile.dishName,
    dishScore: profile.baseScoreByGoal[goal],
    microTip: profile.microTipByGoal[goal],
    overallConfidence: profile.overallConfidence,
    ingredients: profile.ingredients.map((item) => ({ ...item })),
  };
}
