import { GoogleGenAI } from '@google/genai';
import { hasValidApiKey } from './geminiAnalyzer.js';
import { hasDegenerateRepetition, sanitizePlainText } from './textGuard.js';
import type {
  MacroTotals,
  ParsedNutritionPlanResponse,
  ParsePlanRequest,
  PlanBRecipe,
  PlanBRequest,
  PlanBResponse,
  PlanDocumentMimeType,
  PlanIngredientItem,
  PlanMealOption,
  PlanMealSlot,
  PlanRecipe,
  PlanSection,
  ShoppingCategory,
} from './types.js';

const DEMO_NOTICE =
  'Modo Demo activo: aún no se configuró GEMINI_API_KEY en el servidor. Se muestra un plan/recetas de ejemplo editables.';

const VALID_PLAN_SLOTS = new Set<PlanMealSlot>([
  'breakfast',
  'mid_morning',
  'lunch',
  'mid_afternoon',
  'dinner',
]);

const VALID_CATEGORIES = new Set<ShoppingCategory>([
  'protein',
  'produce',
  'grains',
  'dairy_pantry',
]);

function getPlanParserModel(): string {
  return (process.env.GEMINI_PLAN_MODEL || 'gemini-3.6-flash').trim() || 'gemini-3.6-flash';
}

function getPlanBModel(): string {
  return (process.env.GEMINI_PLAN_B_MODEL || 'gemini-3.5-flash-lite').trim() || 'gemini-3.5-flash-lite';
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

function round1(val: number): number {
  return Math.round(clamp(val, 0, 5000) * 10) / 10;
}

function sanitizeTotals(raw: unknown): MacroTotals {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const protein = round1(Number(obj.protein) || 0);
  const carbs = round1(Number(obj.carbs) || 0);
  const fat = round1(Number(obj.fat) || 0);
  const fiber = round1(Number(obj.fiber) || 0);
  const rawKcal = Number(obj.kcal);
  const fallbackKcal = Math.round(protein * 4 + carbs * 4 + fat * 9);
  const kcal = Math.round(
    clamp(Number.isFinite(rawKcal) && rawKcal > 0 ? rawKcal : fallbackKcal, 0, 3500)
  );
  return { kcal, protein, carbs, fat, fiber };
}

function normalizeSlot(raw: unknown, fallbackIndex: number): PlanMealSlot {
  if (typeof raw === 'string' && VALID_PLAN_SLOTS.has(raw as PlanMealSlot)) {
    return raw as PlanMealSlot;
  }
  const lower = String(raw || '').toLowerCase();
  if (lower.includes('desay')) return 'breakfast';
  if (lower.includes('mañ') || lower.includes('man')) return 'mid_morning';
  if (lower.includes('almu')) return 'lunch';
  if (lower.includes('tarde') || lower.includes('merienda')) return 'mid_afternoon';
  if (lower.includes('cena')) return 'dinner';
  const order: PlanMealSlot[] = ['breakfast', 'mid_morning', 'lunch', 'mid_afternoon', 'dinner'];
  return order[fallbackIndex % order.length];
}

function normalizeCategory(raw: unknown, name: string): ShoppingCategory {
  if (typeof raw === 'string' && VALID_CATEGORIES.has(raw as ShoppingCategory)) {
    return raw as ShoppingCategory;
  }
  const lower = name.toLowerCase();
  if (/pollo|carne|res|atun|atún|pescado|trucha|huevo|jamón|jamon|proteína|whey/.test(lower)) {
    return 'protein';
  }
  if (/tomate|lechuga|cebolla|morrón|morron|zanahoria|remolacha|palta|aguacate|plátano|platano|manzana|fruta|verdura|espinaca|zukini|calabac/.test(lower)) {
    return 'produce';
  }
  if (/pan|arroz|papa|quinua|lenteja|avena|tortilla|cereal|fideo|maíz|choclo/.test(lower)) {
    return 'grains';
  }
  return 'dairy_pantry';
}

function buildDemoPlan(modelUsed: string): ParsedNutritionPlanResponse {
  return {
    mode: 'demo',
    demoNotice: DEMO_NOTICE,
    modelUsed: `demo (${modelUsed})`,
    patientName: 'Paciente Demo',
    nutritionistName: 'Plan Nutricional Ejemplo',
    regime: 'HIPERPROTEICO',
    targetWeightRange: '73 a 80 kg',
    targets: {
      kcal: 2000,
      proteinG: 97,
      carbsG: 280,
      fatG: 56,
      fiberG: 28,
      waterMl: 2500,
    },
    restrictions: [
      'Evitar pasteles, masitas y bollería con alto azúcar y harinas refinadas.',
      'Evitar frituras, snacks y comida rápida.',
      'Evitar fiambres y embutidos altos en sodio y grasas trans.',
      'Evitar gaseosas, jugos procesados y exceso de alcohol.',
    ],
    recommendations: [
      'Respetar los horarios y fraccionamiento de las 5 comidas.',
      'Tomar 2 L de agua pura al día más 500 ml en leche, yogur o sopa.',
      'Incluir 1 porción de fruta mediana todos los días.',
    ],
    sections: [
      {
        id: 'sec-1',
        slot: 'breakfast',
        label: 'Desayuno',
        suggestedTime: '6:00 am',
        commonNotes: 'Acompañar con bebida tibia (mate, té o café de cebada) y 1 fruta mediana.',
        options: [
          {
            id: 'opt-1-1',
            title: 'Huevo hervido con tomate y pan',
            ingredients: [
              { name: 'Huevo', quantity: '2 unidades', grams: 100, category: 'protein' },
              { name: 'Tomate', quantity: '1 unidad mediana', grams: 120, category: 'produce' },
              { name: 'Pan', quantity: '1 ½ unidad', grams: 75, category: 'grains' },
            ],
            estimatedTotals: { kcal: 390, protein: 19, carbs: 42, fat: 15, fiber: 4 },
          },
          {
            id: 'opt-1-2',
            title: 'Tostadas con palta y queso',
            ingredients: [
              { name: 'Palta', quantity: '2 cucharadas (20 g)', grams: 20, category: 'produce' },
              { name: 'Queso fresco', quantity: '30 g', grams: 30, category: 'dairy_pantry' },
              { name: 'Pan molde', quantity: '3 unidades', grams: 80, category: 'grains' },
            ],
            estimatedTotals: { kcal: 345, protein: 13, carbs: 40, fat: 14, fiber: 5 },
          },
        ],
      },
      {
        id: 'sec-2',
        slot: 'mid_morning',
        label: 'Media Mañana',
        suggestedTime: '10:00 am',
        options: [
          {
            id: 'opt-2-1',
            title: 'Yogurt griego con cereal y miel',
            ingredients: [
              { name: 'Yogurt griego', quantity: '250 ml', grams: 250, category: 'dairy_pantry' },
              { name: 'Pop de quinua', quantity: '30 g', grams: 30, category: 'grains' },
              { name: 'Miel', quantity: '1 cuchara', grams: 15, category: 'dairy_pantry' },
            ],
            estimatedTotals: { kcal: 365, protein: 22, carbs: 46, fat: 9, fiber: 3 },
          },
          {
            id: 'opt-2-2',
            title: 'Suplemento de proteína con agua',
            ingredients: [
              { name: 'Proteína en polvo', quantity: '1 scoop', grams: 30, category: 'protein' },
            ],
            estimatedTotals: { kcal: 120, protein: 24, carbs: 3, fat: 1.5, fiber: 0 },
          },
        ],
      },
      {
        id: 'sec-3',
        slot: 'lunch',
        label: 'Almuerzo',
        suggestedTime: '12:30 a 13:30 pm',
        options: [
          {
            id: 'opt-3-1',
            title: 'Filete de pollo a la plancha con papa y verduras',
            ingredients: [
              { name: 'Filete de pollo', quantity: '150 g', grams: 150, category: 'protein' },
              { name: 'Papa', quantity: '200 g', grams: 200, category: 'grains' },
              { name: 'Verduras (zanahoria, zukini, cebolla)', quantity: '150 g', grams: 150, category: 'produce' },
              { name: 'Aceite', quantity: '1 cuchara (10 ml)', grams: 10, category: 'dairy_pantry' },
            ],
            estimatedTotals: { kcal: 540, protein: 42, carbs: 48, fat: 17, fiber: 7 },
          },
          {
            id: 'opt-3-2',
            title: 'Ensalada de pollo y lentejas',
            ingredients: [
              { name: 'Pollo cocido', quantity: '100 g', grams: 100, category: 'protein' },
              { name: 'Lentejas crudas', quantity: '40 g', grams: 40, category: 'grains' },
              { name: 'Tomate, morrón y zanahoria', quantity: '150 g', grams: 150, category: 'produce' },
              { name: 'Aceite', quantity: '1 cuchara (10 ml)', grams: 10, category: 'dairy_pantry' },
            ],
            estimatedTotals: { kcal: 445, protein: 35, carbs: 34, fat: 15, fiber: 8 },
          },
        ],
      },
      {
        id: 'sec-4',
        slot: 'mid_afternoon',
        label: 'Media Tarde',
        suggestedTime: '18:00 pm',
        options: [
          {
            id: 'opt-4-1',
            title: 'Sándwich de jamón y queso mozzarella',
            ingredients: [
              { name: 'Pan molde', quantity: '3 unidades', grams: 80, category: 'grains' },
              { name: 'Queso mozzarella', quantity: '2 fetas', grams: 40, category: 'dairy_pantry' },
              { name: 'Pollo o jamón magro', quantity: '2 lonjas', grams: 40, category: 'protein' },
            ],
            estimatedTotals: { kcal: 380, protein: 20, carbs: 38, fat: 16, fiber: 3 },
          },
          {
            id: 'opt-4-2',
            title: 'Hojuelas de quinua con manzana',
            ingredients: [
              { name: 'Hojuelas de quinua', quantity: '20 g', grams: 20, category: 'grains' },
              { name: 'Manzana', quantity: '1 mediana (135 g)', grams: 135, category: 'produce' },
              { name: 'Miel', quantity: '2 cucharillas', grams: 14, category: 'dairy_pantry' },
              { name: 'Canela', quantity: '1 ramita', category: 'dairy_pantry' },
            ],
            estimatedTotals: { kcal: 195, protein: 3.5, carbs: 43, fat: 1.5, fiber: 5 },
          },
        ],
      },
      {
        id: 'sec-5',
        slot: 'dinner',
        label: 'Cena',
        suggestedTime: '21:00 pm',
        options: [
          {
            id: 'opt-5-1',
            title: 'Tacos de atún, pollo o carne',
            ingredients: [
              { name: 'Tortilla', quantity: '2 grandes', grams: 90, category: 'grains' },
              { name: 'Atún en agua o pollo', quantity: '150 g', grams: 150, category: 'protein' },
              { name: 'Lechuga, tomate y morrón', quantity: '150 g', grams: 150, category: 'produce' },
              { name: 'Aceite', quantity: '1 cuchara (10 ml)', grams: 10, category: 'dairy_pantry' },
            ],
            estimatedTotals: { kcal: 540, protein: 38, carbs: 46, fat: 20, fiber: 6 },
          },
          {
            id: 'opt-5-2',
            title: 'Yogurt griego con proteína y plátano',
            ingredients: [
              { name: 'Yogurt griego', quantity: '200 ml', grams: 200, category: 'dairy_pantry' },
              { name: 'Proteína en polvo', quantity: '1 scoop', grams: 30, category: 'protein' },
              { name: 'Plátano', quantity: '1 unidad mediana', grams: 100, category: 'produce' },
            ],
            estimatedTotals: { kcal: 390, protein: 39, carbs: 35, fat: 8, fiber: 3 },
          },
        ],
      },
    ],
    recipes: [
      {
        id: 'rec-1',
        title: 'Hojuelas de quinua con manzana',
        ingredients: [
          'Agua: 1 taza (300 ml)',
          'Hojuelas de quinua: 2 cucharas (20 g)',
          'Manzana mediana rallada o en cubitos (120–150 g)',
          'Azúcar o miel: 2 cucharillas (opcional)',
          'Canela: 1 ramita',
        ],
        steps: [
          'Colocar el agua con la ramita de canela al fuego.',
          'Cuando tome color, añadir la manzana y cocer 10 minutos.',
          'Agregar azúcar o miel al gusto y remover.',
          'Incorporar las hojuelas de quinua y cocer 2 a 5 minutos más.',
          'Servir tibio.',
        ],
      },
    ],
  };
}

export async function parseNutritionPlanDocument(
  _request: ParsePlanRequest,
  normalizedMime: PlanDocumentMimeType,
  rawBase64: string
): Promise<ParsedNutritionPlanResponse> {
  const model = getPlanParserModel();

  if (!hasValidApiKey()) {
    return buildDemoPlan(model);
  }

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY!.trim() });
  const mediaPart =
    normalizedMime === 'application/pdf'
      ? { type: 'document' as const, data: rawBase64, mime_type: 'application/pdf' as const }
      : {
          type: 'image' as const,
          data: rawBase64,
          mime_type: normalizedMime,
          resolution: 'high' as const,
        };

  const prompt = [
    'Lee ÍNTEGRAMENTE TODAS las páginas de este Plan Nutricional Personal (de principio a fin, sin omitir ninguna tabla, recuadro ni opción) y extrae TODA su estructura en JSON exacto en español.',
    '1. Datos generales: patientName, nutritionistName, regime (ej. HIPERPROTEICO, HIPOENERGÉTICO, etc.), targetWeightRange.',
    '2. targets: calorías diarias exactas (kcal), proteinG, carbsG, fatG, fiberG (si no figura explícito, estima 25–30g), y waterMl (líquidos totales diarios en ml; si viene en litros, multiplica por 1000).',
    '3. restrictions: lista completa, breve y clara de TODOS los alimentos, preparaciones o hábitos contraindicados o a evitar.',
    '4. recommendations: lista completa de pautas generales (horarios, porciones de fruta diaria, agua, cocción, sal/azúcar, etc.).',
    '5. sections: agrupa por tiempo de comida (slot debe ser exactamente uno de: breakfast, mid_morning, lunch, mid_afternoon, dinner) incluyendo suggestedTime, commonNotes (ej. bebida tibia, infusión sin azúcar o fruta diaria fija) y TODAS las opciones de menú del documento (Ej. 1, Ej. 2, Ej. 3, Ej. 4, Ej. 5, etc. — no omitas ninguna opción ni resumas varias en una sola).',
    '   - Para cada opción indica un title claro y fiel al PDF, y en notes cualquier indicación específica de preparación.',
    '   - Para cada opción estima estimatedTotals (kcal, protein, carbs, fat, fiber) de forma realista y coherente con las cantidades indicadas (4*P + 4*C + 9*G ≈ kcal).',
    '   - Para cada ingrediente indica name, quantity (medida casera + gramos/ml exactos si figuran en el documento), grams (numérico aproximado) y category (exactamente uno de: protein, produce, grains, dairy_pantry).',
    '6. recipes: extrae TODAS las recetas detalladas que aparezcan en cualquier parte o al final del documento con title, ingredients[] (incluyendo cantidades exactas) y steps[] completos.',
  ].join('\n');

  const interaction = await ai.interactions.create({
    model,
    generation_config: {
      thinking_level: 'low',
      max_output_tokens: 12000,
    },
    system_instruction:
      'Eres un nutricionista clínico experto digitalizando planes alimenticios completos de Latinoamérica y Bolivia. Lee cada página, tabla y nota al pie con máxima fidelidad. Prohibido omitir opciones de menú, recetas, horarios, restricciones o medidas caseras/gramos. Calcula estimatedTotals coherentes (4*P + 4*C + 9*G ≈ kcal) y asigna correctamente las categorías de compra (protein, produce, grains, dairy_pantry). Responde exclusivamente en JSON válido en texto plano, sin HTML y sin repetir palabras.',
    input: [{ type: 'text', text: prompt }, mediaPart],
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          patientName: { type: 'string' },
          nutritionistName: { type: 'string' },
          regime: { type: 'string' },
          targetWeightRange: { type: 'string' },
          targets: {
            type: 'object',
            properties: {
              kcal: { type: 'number' },
              proteinG: { type: 'number' },
              carbsG: { type: 'number' },
              fatG: { type: 'number' },
              fiberG: { type: 'number' },
              waterMl: { type: 'number' },
            },
            required: ['kcal', 'proteinG', 'carbsG', 'fatG', 'fiberG', 'waterMl'],
          },
          restrictions: { type: 'array', items: { type: 'string' } },
          recommendations: { type: 'array', items: { type: 'string' } },
          sections: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                slot: { type: 'string' },
                label: { type: 'string' },
                suggestedTime: { type: 'string' },
                commonNotes: { type: 'string' },
                options: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      title: { type: 'string' },
                      notes: { type: 'string' },
                      estimatedTotals: {
                        type: 'object',
                        properties: {
                          kcal: { type: 'number' },
                          protein: { type: 'number' },
                          carbs: { type: 'number' },
                          fat: { type: 'number' },
                          fiber: { type: 'number' },
                        },
                        required: ['kcal', 'protein', 'carbs', 'fat', 'fiber'],
                      },
                      ingredients: {
                        type: 'array',
                        items: {
                          type: 'object',
                          properties: {
                            name: { type: 'string' },
                            quantity: { type: 'string' },
                            grams: { type: 'number' },
                            category: { type: 'string' },
                          },
                          required: ['name', 'quantity', 'category'],
                        },
                      },
                    },
                    required: ['title', 'ingredients', 'estimatedTotals'],
                  },
                },
              },
              required: ['slot', 'label', 'options'],
            },
          },
          recipes: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                ingredients: { type: 'array', items: { type: 'string' } },
                steps: { type: 'array', items: { type: 'string' } },
              },
              required: ['title', 'ingredients', 'steps'],
            },
          },
        },
        required: ['targets', 'restrictions', 'recommendations', 'sections', 'recipes'],
      },
    },
    store: false,
  });

  const text = interaction.output_text;
  if (!text) {
    throw new Error('Gemini no devolvió datos legibles del plan nutricional.');
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error('No se pudo interpretar la estructura JSON del plan nutricional.');
  }

  const rawTargets =
    parsed.targets && typeof parsed.targets === 'object'
      ? (parsed.targets as Record<string, unknown>)
      : {};

  const targets = {
    kcal: Math.round(clamp(Number(rawTargets.kcal) || 2000, 1000, 5000)),
    proteinG: Math.round(clamp(Number(rawTargets.proteinG) || 100, 30, 350)),
    carbsG: Math.round(clamp(Number(rawTargets.carbsG) || 220, 40, 700)),
    fatG: Math.round(clamp(Number(rawTargets.fatG) || 60, 20, 220)),
    fiberG: Math.round(clamp(Number(rawTargets.fiberG) || 28, 10, 80)),
    waterMl: Math.round(clamp(Number(rawTargets.waterMl) || 2500, 1000, 7000)),
  };

  const rawSections = Array.isArray(parsed.sections) ? parsed.sections : [];
  const sections: PlanSection[] = rawSections
    .map((secRaw, sIdx): PlanSection | null => {
      if (!secRaw || typeof secRaw !== 'object') return null;
      const sec = secRaw as Record<string, unknown>;
      const slot = normalizeSlot(sec.slot || sec.label, sIdx);
      const label = sanitizePlainText(sec.label, 50, 'Comida');
      const rawOptions = Array.isArray(sec.options) ? sec.options : [];
      const options: PlanMealOption[] = rawOptions
        .map((optRaw, oIdx): PlanMealOption | null => {
          if (!optRaw || typeof optRaw !== 'object') return null;
          const opt = optRaw as Record<string, unknown>;
          const title = sanitizePlainText(opt.title, 95, `Opción ${oIdx + 1}`);
          const rawIngs = Array.isArray(opt.ingredients) ? opt.ingredients : [];
          const ingredients: PlanIngredientItem[] = rawIngs
            .map((ingRaw): PlanIngredientItem | null => {
              if (!ingRaw || typeof ingRaw !== 'object') return null;
              const ing = ingRaw as Record<string, unknown>;
              const name = sanitizePlainText(ing.name, 75, '');
              if (!name) return null;
              const quantity = sanitizePlainText(ing.quantity, 60, '1 porción');
              const gVal = Number(ing.grams);
              return {
                name,
                quantity,
                grams: Number.isFinite(gVal) && gVal > 0 ? Math.round(clamp(gVal, 1, 2000)) : undefined,
                category: normalizeCategory(ing.category, name),
              };
            })
            .filter((x): x is PlanIngredientItem => x !== null);

          const cleanNotes = sanitizePlainText(opt.notes, 200, '');
          return {
            id: `opt-${sIdx + 1}-${oIdx + 1}`,
            title,
            ingredients,
            estimatedTotals: sanitizeTotals(opt.estimatedTotals),
            notes: cleanNotes || undefined,
          };
        })
        .filter((x): x is PlanMealOption => x !== null);

      if (options.length === 0) return null;
      const cleanTime = sanitizePlainText(sec.suggestedTime, 45, '');
      const cleanCommonNotes = sanitizePlainText(sec.commonNotes, 220, '');
      return {
        id: `sec-${sIdx + 1}`,
        slot,
        label,
        suggestedTime: cleanTime || undefined,
        commonNotes: cleanCommonNotes || undefined,
        options,
      };
    })
    .filter((x): x is PlanSection => x !== null);

  if (sections.length === 0) {
    throw new Error('No se encontraron comidas o menús claros en el documento enviado.');
  }

  const rawRecipes = Array.isArray(parsed.recipes) ? parsed.recipes : [];
  const recipes: PlanRecipe[] = rawRecipes
    .map((rRaw, rIdx) => {
      if (!rRaw || typeof rRaw !== 'object') return null;
      const r = rRaw as Record<string, unknown>;
      const title = sanitizePlainText(r.title, 95, '');
      if (!title) return null;
      return {
        id: `rec-${rIdx + 1}`,
        title,
        ingredients: Array.isArray(r.ingredients)
          ? r.ingredients
              .map((i) => sanitizePlainText(String(i), 120, ''))
              .filter(Boolean)
          : [],
        steps: Array.isArray(r.steps)
          ? r.steps
              .map((s) => sanitizePlainText(String(s), 260, ''))
              .filter(Boolean)
          : [],
      };
    })
    .filter((x): x is PlanRecipe => x !== null);

  const cleanPatient = sanitizePlainText(parsed.patientName, 80, '');
  const cleanNutri = sanitizePlainText(parsed.nutritionistName, 80, '');
  const cleanRegime = sanitizePlainText(parsed.regime, 60, '');
  const cleanRange = sanitizePlainText(parsed.targetWeightRange, 40, '');

  return {
    mode: 'gemini',
    modelUsed: model,
    patientName: cleanPatient || undefined,
    nutritionistName: cleanNutri || undefined,
    regime: cleanRegime || undefined,
    targetWeightRange: cleanRange || undefined,
    targets,
    restrictions: Array.isArray(parsed.restrictions)
      ? parsed.restrictions
          .map((s) => sanitizePlainText(String(s), 180, ''))
          .filter(Boolean)
          .slice(0, 15)
      : [],
    recommendations: Array.isArray(parsed.recommendations)
      ? parsed.recommendations
          .map((s) => sanitizePlainText(String(s), 180, ''))
          .filter(Boolean)
          .slice(0, 15)
      : [],
    sections,
    recipes,
  };
}

function buildDemoPlanBRecipes(request: PlanBRequest, modelUsed: string): PlanBResponse {
  const kcal = Math.round(clamp(request.targetMealKcal || 400, 150, 900));
  const hint = (request.availableIngredients || '').trim().toLowerCase();

  const recipes: PlanBRecipe[] = hint.includes('atun') || hint.includes('atún')
    ? [
        {
          id: 'pb-1',
          title: 'Bowl express de atún, arroz y tomate',
          prepMinutes: 8,
          whyItFits: 'Usa el atún que tienes en casa y cubre tu meta proteica sin frituras.',
          ingredients: [
            { name: 'Atún en agua escurrido', quantity: '1 lata (140 g)', grams: 140 },
            { name: 'Arroz cocido', quantity: '1 taza (150 g)', grams: 150 },
            { name: 'Tomate picado', quantity: '1 mediano (100 g)', grams: 100 },
            { name: 'Aceite de oliva y limón', quantity: '1 cucharilla (5 ml)', grams: 5 },
          ],
          steps: [
            'Escurre bien la lata de atún y colócala en un bol.',
            'Suma el arroz tibio y el tomate cortado en cubitos.',
            'Aliña con limón, sal moderada y la cucharilla de aceite.',
          ],
          totals: { kcal: Math.round(Math.min(kcal + 40, 420)), protein: 35, carbs: 44, fat: 8, fiber: 3 },
        },
        {
          id: 'pb-2',
          title: 'Tostadas rápidas de huevo y queso',
          prepMinutes: 7,
          whyItFits: 'Muy simple, alta proteína y cero complicaciones en sartén antiadherente.',
          ingredients: [
            { name: 'Huevos', quantity: '2 unidades', grams: 100 },
            { name: 'Pan integral o molde', quantity: '2 rebanadas', grams: 56 },
            { name: 'Queso fresco', quantity: '25 g', grams: 25 },
          ],
          steps: [
            'Bate los huevos con una pizca de sal y cuájalos 3 minutos en sartén.',
            'Tuesta el pan y cubre con el queso fresco.',
            'Sirve los huevos encima y acompaña con un vaso de agua.',
          ],
          totals: { kcal: 365, protein: 22, carbs: 28, fat: 17, fiber: 3 },
        },
      ]
    : [
        {
          id: 'pb-1',
          title: 'Revuelto rápido de huevo con tomate y pan',
          prepMinutes: 8,
          whyItFits: 'Súper fácil, ingredientes básicos y equivalente a tu comida del plan.',
          ingredients: [
            { name: 'Huevos', quantity: '2 unidades', grams: 100 },
            { name: 'Tomate picado', quantity: '1 unidad (100 g)', grams: 100 },
            { name: 'Pan integral', quantity: '2 rebanadas', grams: 56 },
          ],
          steps: [
            'Sofríe el tomate 2 minutos en sartén apenas engrasada.',
            'Añade los huevos batidos y revuelve hasta que cuajen.',
            'Sirve con el pan tostado.',
          ],
          totals: { kcal: 330, protein: 19, carbs: 32, fat: 13, fiber: 4 },
        },
        {
          id: 'pb-2',
          title: 'Yogurt griego express con plátano y avena',
          prepMinutes: 5,
          whyItFits: 'Cero cocción, ideal cuando vas con prisa y quieres buena proteína.',
          ingredients: [
            { name: 'Yogurt griego natural', quantity: '200 g', grams: 200 },
            { name: 'Plátano', quantity: '1 mediano (100 g)', grams: 100 },
            { name: 'Avena instantánea', quantity: '3 cucharas (30 g)', grams: 30 },
          ],
          steps: [
            'Sirve el yogurt griego en un vaso o bol.',
            'Agrega la avena y el plátano en rodajas.',
            'Mezcla ligeramente y listo para comer.',
          ],
          totals: { kcal: 365, protein: 21, carbs: 49, fat: 8, fiber: 5 },
        },
      ];

  return {
    mode: 'demo',
    demoNotice: DEMO_NOTICE,
    modelUsed: `demo (${modelUsed})`,
    recipes,
  };
}

function hasDegeneratePlanBPayload(parsed: Record<string, unknown>): boolean {
  if (!Array.isArray(parsed.recipes)) return false;
  for (const rRaw of parsed.recipes) {
    if (!rRaw || typeof rRaw !== 'object') continue;
    const r = rRaw as Record<string, unknown>;
    if (hasDegenerateRepetition(r.title, 110)) return true;
    if (hasDegenerateRepetition(r.whyItFits, 200)) return true;
    if (Array.isArray(r.steps)) {
      for (const s of r.steps) {
        if (hasDegenerateRepetition(s, 280)) return true;
      }
    }
    if (Array.isArray(r.ingredients)) {
      for (const ing of r.ingredients) {
        if (ing && typeof ing === 'object') {
          if (hasDegenerateRepetition((ing as Record<string, unknown>).name, 100)) return true;
        }
      }
    }
  }
  return false;
}

async function callGeminiPlanB(
  ai: GoogleGenAI,
  model: string,
  prompt: string
): Promise<Record<string, unknown>> {
  const interaction = await ai.interactions.create({
    model,
    generation_config: {
      thinking_level: 'low',
      max_output_tokens: 3072,
    },
    system_instruction:
      'Eres un nutricionista práctico que ayuda a estudiantes y familias ocupadas en Bolivia a cumplir su dieta con recetas súper fáciles y rápidas. Responde exclusivamente en JSON válido en español plano, sin etiquetas HTML y sin repetir palabras.',
    input: prompt,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          recipes: {
            type: 'array',
            maxItems: 3,
            items: {
              type: 'object',
              properties: {
                title: { type: 'string', description: 'Nombre corto de la receta (texto plano).' },
                prepMinutes: { type: 'number' },
                whyItFits: { type: 'string', description: 'Una sola línea breve (texto plano).' },
                ingredients: {
                  type: 'array',
                  maxItems: 8,
                  items: {
                    type: 'object',
                    properties: {
                      name: { type: 'string', description: 'Nombre breve del ingrediente (texto plano).' },
                      quantity: { type: 'string' },
                      grams: { type: 'number' },
                    },
                    required: ['name', 'quantity'],
                  },
                },
                steps: {
                  type: 'array',
                  maxItems: 6,
                  items: { type: 'string' },
                },
                totals: {
                  type: 'object',
                  properties: {
                    kcal: { type: 'number' },
                    protein: { type: 'number' },
                    carbs: { type: 'number' },
                    fat: { type: 'number' },
                    fiber: { type: 'number' },
                  },
                  required: ['kcal', 'protein', 'carbs', 'fat', 'fiber'],
                },
              },
              required: ['title', 'prepMinutes', 'whyItFits', 'ingredients', 'steps', 'totals'],
            },
          },
        },
        required: ['recipes'],
      },
    },
    store: false,
  });

  const text = interaction.output_text;
  if (!text) {
    throw new Error('Gemini no devolvió recetas alternativas.');
  }

  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error('La respuesta de recetas no pudo interpretarse como JSON válido.');
  }
}

export async function generatePlanBRecipes(request: PlanBRequest): Promise<PlanBResponse> {
  const model = getPlanBModel();

  if (!hasValidApiKey()) {
    return buildDemoPlanBRecipes(request, model);
  }

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY!.trim() });
  const restrictionsText =
    request.restrictions && request.restrictions.length > 0
      ? `RESTRICCIONES DEL NUTRICIONISTA (ESTRICTAMENTE PROHIBIDO incluir): ${request.restrictions.join('; ')}.`
      : 'Evita frituras, comida rápida y exceso de azúcares.';
  const ingredientsText = request.availableIngredients?.trim()
    ? `El usuario tiene en casa: "${request.availableIngredients.trim()}". Prioriza recetas que usen estos ingredientes.`
    : 'Usa únicamente ingredientes muy comunes y económicos en Bolivia/Latinoamérica (huevo, atún, pollo, arroz, papa, pan, yogur, avena, plátano, tomate, palta, queso fresco).';

  const prompt = [
    `El usuario no puede cumplir hoy con su tiempo de comida "${request.slotLabel}"${request.originalOptionTitle ? ` (${request.originalOptionTitle})` : ''}.`,
    `Genera exactamente 3 recetas MUY FÁCILES de emergencia ("Plan B Express"): máximo 5 a 15 minutos, máximo 5-6 ingredientes y máximo 4 pasos cortos y claros.`,
    `Aproximación objetivo para esta comida: ~${Math.round(request.targetMealKcal)} kcal y ~${Math.round(request.targetMealProteinG)} g de proteína.`,
    request.remainingKcal !== undefined
      ? `Calorías restantes del día: ${Math.round(request.remainingKcal)} kcal.`
      : '',
    ingredientsText,
    restrictionsText,
    'Incluye prepMinutes (5 a 15), whyItFits (1 línea breve), ingredients (name, quantity, grams), steps[] y totals coherentes (kcal, protein, carbs, fat, fiber).',
  ]
    .filter(Boolean)
    .join(' ');

  let modelUsed = model;
  let parsed = await callGeminiPlanB(ai, model, prompt);

  if (hasDegeneratePlanBPayload(parsed)) {
    const retryModel = 'gemini-3.6-flash';
    try {
      const retried = await callGeminiPlanB(
        ai,
        retryModel,
        `${prompt} RESPUESTA ANTERIOR INVÁLIDA POR REPETICIÓN: usa títulos e ingredientes muy cortos en texto plano sin HTML ni repeticiones.`
      );
      parsed = retried;
      modelUsed = retryModel;
    } catch {
      // Keep sanitized initial payload if retry fails transiently
    }
  }

  const rawList = Array.isArray(parsed.recipes) ? parsed.recipes : [];
  const recipes: PlanBRecipe[] = rawList
    .slice(0, 3)
    .map((rRaw, idx): PlanBRecipe | null => {
      if (!rRaw || typeof rRaw !== 'object') return null;
      const r = rRaw as Record<string, unknown>;
      const title = sanitizePlainText(r.title, 85, '');
      if (!title) return null;
      return {
        id: `pb-${Date.now().toString(36)}-${idx + 1}`,
        title,
        prepMinutes: Math.round(clamp(Number(r.prepMinutes) || 10, 3, 25)),
        whyItFits: sanitizePlainText(
          r.whyItFits,
          160,
          'Rápida y equilibrada con las metas de tu plan.'
        ),
        ingredients: Array.isArray(r.ingredients)
          ? r.ingredients
              .slice(0, 8)
              .map((ingRaw): { name: string; quantity: string; grams?: number } | null => {
                if (!ingRaw || typeof ingRaw !== 'object') return null;
                const ing = ingRaw as Record<string, unknown>;
                const name = sanitizePlainText(ing.name, 75, '');
                if (!name) return null;
                const quantity = sanitizePlainText(ing.quantity, 55, '1 porción');
                const gVal = Number(ing.grams);
                return {
                  name,
                  quantity,
                  grams: Number.isFinite(gVal) && gVal > 0 ? Math.round(gVal) : undefined,
                };
              })
              .filter((x): x is { name: string; quantity: string; grams?: number } => x !== null)
          : [],
        steps: Array.isArray(r.steps)
          ? r.steps
              .map((s) => sanitizePlainText(String(s), 220, ''))
              .filter(Boolean)
              .slice(0, 6)
          : [],
        totals: sanitizeTotals(r.totals),
      };
    })
    .filter((x): x is PlanBRecipe => x !== null);

  if (recipes.length === 0) {
    throw new Error('No se pudieron generar recetas alternativas. Intenta de nuevo.');
  }

  return {
    mode: 'gemini',
    modelUsed,
    recipes,
  };
}
