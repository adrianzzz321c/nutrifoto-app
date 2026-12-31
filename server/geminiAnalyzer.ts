import { GoogleGenAI } from '@google/genai';
import { analyzeInDemoMode } from './demoMeals.js';
import { hasDegenerateRepetition, sanitizePlainText } from './textGuard.js';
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
  return (process.env.GEMINI_DETAILED_MODEL || 'gemini-3.6-flash').trim() || 'gemini-3.6-flash';
}

export function resolveModelConfig(_precision: AnalysisPrecision = 'detailed'): {
  model: string;
  thinkingLevel: 'minimal' | 'low' | 'medium' | 'high' | 'xhigh';
} {
  return { model: getGeminiModel(), thinkingLevel: 'low' };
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

function getFallbackRetryModel(primaryModel: string): string {
  if (primaryModel === 'gemini-3.5-flash-lite') {
    return 'gemini-3.6-flash';
  }
  return (process.env.GEMINI_FAST_MODEL || 'gemini-3.5-flash-lite').trim() || 'gemini-3.5-flash-lite';
}

function hasDegenerateMealPayload(parsed: Record<string, unknown>): boolean {
  if (hasDegenerateRepetition(parsed.dishName, 110)) return true;
  if (hasDegenerateRepetition(parsed.microTip, 220)) return true;
  if (Array.isArray(parsed.ingredients)) {
    for (const item of parsed.ingredients) {
      if (item && typeof item === 'object') {
        const name = (item as Record<string, unknown>).name;
        if (hasDegenerateRepetition(name, 110)) return true;
      }
    }
  }
  return false;
}

function sanitizeIngredient(raw: unknown): AnalyzedIngredient | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const name = sanitizePlainText(obj.name, 75, '');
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

async function callGeminiMealAnalysis(params: {
  ai: GoogleGenAI;
  model: string;
  thinkingLevel: 'minimal' | 'low' | 'medium' | 'high' | 'xhigh';
  userPrompt: string;
  rawBase64: string;
  normalizedMime: AllowedMimeType;
}): Promise<Record<string, unknown>> {
  const interaction = await params.ai.interactions.create({
    model: params.model,
    generation_config: {
      thinking_level: params.thinkingLevel,
      max_output_tokens: 3072,
    },
    system_instruction:
      'Eres un nutricionista clínico y deportivo experto en cocina latinoamericana y boliviana. Identifica los alimentos con rigor visual (textura, humedad, poros, color, corteza) antes de estimar porciones. Cuando el usuario indique o corrija qué alimento es, obedece esa indicación con prioridad absoluta. Responde exclusivamente con JSON válido en español claro y conciso, en texto plano sin etiquetas HTML y sin repetir palabras. Asegúrate de que las calorías sean coherentes con los macros (aprox. 4*P + 4*C + 9*G).',
    input: [
      { type: 'text', text: params.userPrompt },
      { type: 'image', data: params.rawBase64, mime_type: params.normalizedMime, resolution: 'high' },
    ],
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          dishName: {
            type: 'string',
            description: 'Nombre corto del plato (2 a 6 palabras, texto plano sin HTML ni repeticiones).',
          },
          dishScore: { type: 'number' },
          microTip: {
            type: 'string',
            description: 'Un único consejo práctico breve de una línea (máximo 120 caracteres, texto plano).',
          },
          overallConfidence: { type: 'number' },
          ingredients: {
            type: 'array',
            maxItems: 16,
            items: {
              type: 'object',
              properties: {
                name: {
                  type: 'string',
                  description: 'Nombre breve del ingrediente (2 a 5 palabras, texto plano sin HTML ni repeticiones).',
                },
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

  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error('La respuesta de Gemini no pudo interpretarse como JSON válido.');
  }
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
    'Desglosa los ingredientes visibles (máximo 16, incluyendo aceites o salsas evidentes), estima gramos realistas y calcula kcal, proteína, carbohidratos, grasas y fibra por ingrediente. Usa nombres cortos de 2 a 5 palabras en texto plano.',
    'Asigna dishScore (entero 0 a 100) evaluando qué tan adecuado es este plato para el objetivo del usuario.',
    'Redacta microTip: un único consejo práctico de UNA sola línea (máximo 120 caracteres) en español directo y útil.',
  ]
    .filter(Boolean)
    .join(' ');

  let modelUsed = model;
  let parsed = await callGeminiMealAnalysis({
    ai,
    model,
    thinkingLevel,
    userPrompt,
    rawBase64,
    normalizedMime,
  });

  if (hasDegenerateMealPayload(parsed)) {
    const retryModel = getFallbackRetryModel(model);
    try {
      const retried = await callGeminiMealAnalysis({
        ai,
        model: retryModel,
        thinkingLevel: 'low',
        userPrompt: `${userPrompt} RESPUESTA ANTERIOR INVÁLIDA POR REPETICIÓN: devuelve nombres muy cortos (2 a 5 palabras) en texto plano sin repetir palabras ni usar HTML.`,
        rawBase64,
        normalizedMime,
      });
      if (!hasDegenerateMealPayload(retried)) {
        parsed = retried;
        modelUsed = retryModel;
      } else {
        // Keep the cleaner/sanitized retry payload only if it parses with ingredients
        parsed = retried;
        modelUsed = retryModel;
      }
    } catch {
      // Fall back to sanitized initial payload if retry fails transiently
    }
  }

  const ingredients = Array.isArray(parsed.ingredients)
    ? parsed.ingredients
        .slice(0, 16)
        .map(sanitizeIngredient)
        .filter((x): x is AnalyzedIngredient => x !== null)
    : [];

  if (ingredients.length === 0) {
    throw new Error('No se identificaron ingredientes claros en la imagen.');
  }

  const dishName = sanitizePlainText(parsed.dishName, 85, 'Plato analizado');
  const dishScore = Math.round(clamp(Number(parsed.dishScore) || 70, 0, 100));
  const microTip = sanitizePlainText(
    parsed.microTip,
    160,
    'Acompaña este plato con agua y vegetales frescos para mejorar tu balance diario.'
  );
  const overallConfidence =
    Math.round(clamp(Number(parsed.overallConfidence) || 0.8, 0.1, 1) * 100) / 100;

  return {
    mode: 'gemini',
    modelUsed,
    dishName,
    dishScore,
    microTip,
    overallConfidence,
    ingredients,
  };
}
