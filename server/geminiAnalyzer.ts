import { GoogleGenAI } from '@google/genai';
import { analyzeInDemoMode } from './demoMeals.js';
import type {
  AllowedMimeType,
  AnalysisPrecision,
  AnalyzedIngredient,
  AnalyzeMealRequest,
  AnalyzeMealResponse,
  GoalType,
} from './types.js';

const PLACEHOLDER_KEYS = new Set([
  '',
  'tu_clave_aqui',
  'your_api_key',
  'your_gemini_api_key',
  'changeme',
]);

export function getGeminiModel(): string {
  return (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim() || 'gemini-3.5-flash-lite';
}

export function resolveModelConfig(precision: AnalysisPrecision = 'fast'): {
  model: string;
  thinkingLevel: 'minimal' | 'low' | 'medium' | 'high' | 'xhigh';
} {
  if (precision === 'detailed') {
    const model =
      (process.env.GEMINI_DETAILED_MODEL || 'gemini-3.6-flash').trim() || 'gemini-3.6-flash';
    return { model, thinkingLevel: 'low' };
  }
  const model =
    (process.env.GEMINI_FAST_MODEL || 'gemini-3.5-flash-lite').trim() || 'gemini-3.5-flash-lite';
  return { model, thinkingLevel: 'low' };
}

export function hasValidApiKey(): boolean {
  const raw = (process.env.GEMINI_API_KEY || '').trim();
  if (!raw) return false;
  if (PLACEHOLDER_KEYS.has(raw.toLowerCase())) return false;
  return raw.length >= 12;
}

export function stripBase64Prefix(input: string): { data: string; detectedMime?: string } {
  const trimmed = input.trim();
  const dataUrlMatch = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s.exec(trimmed);
  if (dataUrlMatch) {
    return {
      detectedMime: dataUrlMatch[1].toLowerCase(),
      data: dataUrlMatch[2].replace(/\s+/g, ''),
    };
  }
  return {
    data: trimmed.replace(/\s+/g, ''),
  };
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function round1(value: number): number {
  return Math.round(clamp(value, 0, 5000) * 10) / 10;
}

function normalizeGoalLabel(goal: GoalType): string {
  if (goal === 'lose_fat') return 'perder grasa (déficit calórico sostenible, priorizar proteína y fibra)';
  if (goal === 'gain_muscle') return 'ganar músculo (superávit controlado, alta proteína y energía)';
  return 'mantener peso (balance saludable de macros y micronutrientes)';
}

function sanitizeIngredient(raw: unknown): AnalyzedIngredient | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === 'string' ? obj.name.trim() : '';
  if (!name) return null;

  const grams = Math.round(clamp(Number(obj.grams) || 100, 1, 3000));
  const protein = round1(Number(obj.protein) || 0);
  const carbs = round1(Number(obj.carbs) || 0);
  const fat = round1(Number(obj.fat) || 0);
  const fiber = round1(Number(obj.fiber) || 0);
  const rawKcal = Number(obj.kcal);
  const computedKcal = Math.round(protein * 4 + carbs * 4 + fat * 9);
  const kcal = Math.round(clamp(Number.isFinite(rawKcal) && rawKcal >= 0 ? rawKcal : computedKcal, 0, 5000));
  const confidence = Math.round(clamp(Number(obj.confidence) || 0.78, 0.1, 1) * 100) / 100;

  return { name, grams, kcal, protein, carbs, fat, fiber, confidence };
}

export async function analyzeMealImage(
  request: AnalyzeMealRequest,
  normalizedMime: AllowedMimeType,
  rawBase64: string
): Promise<AnalyzeMealResponse> {
  const goal: GoalType =
    request.goal === 'lose_fat' || request.goal === 'gain_muscle' || request.goal === 'maintain'
      ? request.goal
      : 'maintain';
  const { model, thinkingLevel } = resolveModelConfig(request.precision);

  if (!hasValidApiKey()) {
    return analyzeInDemoMode({
      context: request.context,
      goal,
      modelName: model,
    });
  }

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY!.trim() });
  const targetLine =
    typeof request.targetKcal === 'number' && Number.isFinite(request.targetKcal)
      ? `Meta calórica diaria del usuario: ${Math.round(request.targetKcal)} kcal.`
      : '';
  const contextLine = request.context?.trim()
    ? `Contexto o corrección del usuario (PRIORIDAD ABSOLUTA: si el usuario especifica qué alimento es, úsalo obligatoriamente y calcula los macros reales de ese alimento): "${request.context.trim()}".`
    : 'El usuario no proporcionó contexto adicional. Si la apariencia es ambigua, indica una confianza realista (0.50–0.70).';
  const planLine = request.planContext?.trim()
    ? `Plan nutricional personal activo del usuario (toma en cuenta sus metas y restricciones al asignar dishScore y microTip): ${request.planContext.trim()}`
    : '';

  const userPrompt = [
    'Analiza nutricionalmente esta fotografía de comida.',
    'Antes de nombrar el plato, inspecciona cuidadosamente la textura superficial, el brillo/humedad, los poros u ojos, los bordes de corte y la presencia o ausencia de corteza horneada (por ejemplo, no confundas queso criollo/fresco/menonita —de superficie lisa/semihúmeda, pequeños ojos de cuajo, corte recto, rico en proteína y grasa y casi sin carbohidratos— con pan, queque o bizcocho —de miga esponjosa y corteza tostada—).',
    `Objetivo del usuario: ${normalizeGoalLabel(goal)}.`,
    targetLine,
    planLine,
    contextLine,
    'Desglosa los ingredientes visibles (incluyendo aceites o salsas evidentes), estima gramos realistas y calcula kcal, proteína, carbohidratos, grasas y fibra por ingrediente.',
    'Asigna dishScore (entero 0 a 100) evaluando qué tan adecuado es este plato para el objetivo del usuario.',
    'Redacta microTip: un único consejo práctico de UNA sola línea (máximo 120 caracteres) en español directo y útil.',
  ]
    .filter(Boolean)
    .join(' ');

  const interaction = await ai.interactions.create({
    model,
    generation_config: {
      thinking_level: thinkingLevel,
    },
    system_instruction:
      'Eres un nutricionista clínico y deportivo experto en cocina latinoamericana y boliviana. Identifica los alimentos con rigor visual (textura, humedad, poros, color, corteza) antes de estimar porciones. Cuando el usuario indique o corrija qué alimento es, obedece esa indicación con prioridad absoluta. Responde exclusivamente con JSON válido siguiendo el esquema solicitado, en español claro y conciso. Asegúrate de que las calorías sean coherentes con los macros (aprox. 4*P + 4*C + 9*G).',
    input: [
      { type: 'text', text: userPrompt },
      { type: 'image', data: rawBase64, mime_type: normalizedMime, resolution: 'high' },
    ],
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          dishName: { type: 'string' },
          dishScore: { type: 'number' },
          microTip: { type: 'string' },
          overallConfidence: { type: 'number' },
          ingredients: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                grams: { type: 'number' },
                kcal: { type: 'number' },
                protein: { type: 'number' },
                carbs: { type: 'number' },
                fat: { type: 'number' },
                fiber: { type: 'number' },
                confidence: { type: 'number' },
              },
              required: ['name', 'grams', 'kcal', 'protein', 'carbs', 'fat', 'fiber', 'confidence'],
            },
          },
        },
        required: ['dishName', 'dishScore', 'microTip', 'overallConfidence', 'ingredients'],
      },
    },
    store: false,
  });

  const text = interaction.output_text;
  if (!text) {
    throw new Error('Gemini no devolvió texto estructurado para el análisis del plato.');
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error('La respuesta de Gemini no pudo interpretarse como JSON válido.');
  }

  const ingredients = Array.isArray(parsed.ingredients)
    ? parsed.ingredients.map(sanitizeIngredient).filter((x): x is AnalyzedIngredient => x !== null)
    : [];

  if (ingredients.length === 0) {
    throw new Error('No se identificaron ingredientes claros en la imagen.');
  }

  const dishName =
    typeof parsed.dishName === 'string' && parsed.dishName.trim()
      ? parsed.dishName.trim()
      : 'Plato analizado';
  const dishScore = Math.round(clamp(Number(parsed.dishScore) || 70, 0, 100));
  const microTip =
    typeof parsed.microTip === 'string' && parsed.microTip.trim()
      ? parsed.microTip.trim().replace(/\s+/g, ' ').slice(0, 160)
      : 'Acompaña este plato con agua y vegetales frescos para mejorar tu balance diario.';
  const overallConfidence =
    Math.round(clamp(Number(parsed.overallConfidence) || 0.8, 0.1, 1) * 100) / 100;

  return {
    mode: 'gemini',
    modelUsed: model,
    dishName,
    dishScore,
    microTip,
    overallConfidence,
    ingredients,
  };
}
