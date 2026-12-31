import {
  analyzeMealImage,
  getGeminiModel,
  hasValidApiKey,
  stripBase64Prefix,
} from './geminiAnalyzer.js';
import { generatePlanBRecipes, parseNutritionPlanDocument } from './planService.js';
import type {
  AllowedMimeType,
  AnalyzeMealRequest,
  HealthResponse,
  ParsePlanRequest,
  PlanBRequest,
  PlanDocumentMimeType,
  PlanMealSlot,
} from './types.js';

const ALLOWED_MIMES = new Set<AllowedMimeType>(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_PLAN_MIMES = new Set<PlanDocumentMimeType>([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const MAX_BASE64_LENGTH = 8_500_000; // ~6 MB decoded binary
const VALID_PLAN_SLOTS = new Set<PlanMealSlot>([
  'breakfast',
  'mid_morning',
  'lunch',
  'mid_afternoon',
  'dinner',
]);

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const RATE_LIMIT_MAX_REQUESTS = 25;

export function getConfiguredPin(): string {
  return (process.env.APP_ACCESS_PIN || '').trim();
}

export function createRateLimiter() {
  const requestLog = new Map<string, number[]>();

  return function isRateLimited(ip: string): boolean {
    const now = Date.now();
    const cutoff = now - RATE_LIMIT_WINDOW_MS;

    if (requestLog.size > 200) {
      for (const [key, timestamps] of requestLog.entries()) {
        const fresh = timestamps.filter((t) => t > cutoff);
        if (fresh.length === 0) requestLog.delete(key);
        else requestLog.set(key, fresh);
      }
    }

    const recent = (requestLog.get(ip) || []).filter((t) => t > cutoff);
    if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
      requestLog.set(ip, recent);
      return true;
    }
    recent.push(now);
    requestLog.set(ip, recent);
    return false;
  };
}

function stripDataUrlPrefix(input: string): { data: string; detectedMime?: string } {
  const trimmed = input.trim();
  const match = /^data:([a-zA-Z0-9.+/-]+);base64,(.+)$/s.exec(trimmed);
  if (match) {
    return {
      detectedMime: match[1].toLowerCase(),
      data: match[2].replace(/\s+/g, ''),
    };
  }
  return {
    data: trimmed.replace(/\s+/g, ''),
  };
}

function checkPinAndRateLimit(params: {
  pinHeader?: string;
  clientIp: string;
  isRateLimited?: (ip: string) => boolean;
}): { status: number; body: Record<string, unknown> } | null {
  const configuredPin = getConfiguredPin();
  if (configuredPin.length > 0) {
    const providedPin = (params.pinHeader || '').trim();
    if (providedPin !== configuredPin) {
      return {
        status: 401,
        body: {
          error: 'PIN de acceso requerido o incorrecto. Ingrésalo para continuar.',
          pinRequired: true,
        },
      };
    }
  }

  if (params.isRateLimited && params.isRateLimited(params.clientIp)) {
    return {
      status: 429,
      body: {
        error: 'Demasiadas solicitudes seguidas. Espera unos minutos e intenta de nuevo.',
      },
    };
  }

  return null;
}

export function handleHealthRequest(): { status: number; body: HealthResponse } {
  return {
    status: 200,
    body: {
      status: 'ok',
      mode: hasValidApiKey() ? 'gemini' : 'demo',
      model: getGeminiModel(),
      pinRequired: getConfiguredPin().length > 0,
    },
  };
}

export async function handleAnalyzeMealRequest(params: {
  body: unknown;
  pinHeader?: string;
  clientIp: string;
  isRateLimited?: (ip: string) => boolean;
}): Promise<{ status: number; body: Record<string, unknown> }> {
  const guardError = checkPinAndRateLimit(params);
  if (guardError) return guardError;

  const body = (params.body && typeof params.body === 'object'
    ? params.body
    : {}) as Partial<AnalyzeMealRequest>;

  if (typeof body.imageBase64 !== 'string' || body.imageBase64.trim().length < 32) {
    return {
      status: 400,
      body: {
        error: 'Imagen inválida o vacía. Envía una foto codificada en base64.',
      },
    };
  }

  if (body.imageBase64.length > MAX_BASE64_LENGTH) {
    return {
      status: 400,
      body: {
        error: 'La imagen es demasiado grande. Comprímela antes de enviarla (máximo ~6 MB).',
      },
    };
  }

  const { data: strippedBase64, detectedMime } = stripBase64Prefix(body.imageBase64);
  if (strippedBase64.length < 32) {
    return {
      status: 400,
      body: {
        error: 'El contenido de la imagen está incompleto.',
      },
    };
  }

  const candidateMime = (detectedMime || body.mimeType || 'image/jpeg').toLowerCase();
  if (!ALLOWED_MIMES.has(candidateMime as AllowedMimeType)) {
    return {
      status: 400,
      body: {
        error: 'Formato de imagen no soportado. Usa JPEG, PNG o WebP.',
      },
    };
  }

  const context =
    typeof body.context === 'string' ? body.context.trim().slice(0, 300) : undefined;
  const planContext =
    typeof body.planContext === 'string' ? body.planContext.trim().slice(0, 500) : undefined;
  const precision = body.precision === 'detailed' ? 'detailed' : 'fast';

  const result = await analyzeMealImage(
    {
      imageBase64: strippedBase64,
      mimeType: candidateMime,
      context,
      planContext,
      goal: body.goal,
      targetKcal: body.targetKcal,
      precision,
    },
    candidateMime as AllowedMimeType,
    strippedBase64
  );

  return {
    status: 200,
    body: result as unknown as Record<string, unknown>,
  };
}

export async function handleParsePlanRequest(params: {
  body: unknown;
  pinHeader?: string;
  clientIp: string;
  isRateLimited?: (ip: string) => boolean;
}): Promise<{ status: number; body: Record<string, unknown> }> {
  const guardError = checkPinAndRateLimit(params);
  if (guardError) return guardError;

  const body = (params.body && typeof params.body === 'object'
    ? params.body
    : {}) as Partial<ParsePlanRequest>;

  if (typeof body.fileBase64 !== 'string' || body.fileBase64.trim().length < 32) {
    return {
      status: 400,
      body: {
        error: 'Archivo inválido o vacío. Sube tu plan en PDF o foto.',
      },
    };
  }

  if (body.fileBase64.length > MAX_BASE64_LENGTH) {
    return {
      status: 400,
      body: {
        error: 'El archivo es demasiado pesado. Prueba con un PDF más liviano (<3.2 MB) o sube una foto.',
      },
    };
  }

  const { data: strippedBase64, detectedMime } = stripDataUrlPrefix(body.fileBase64);
  if (strippedBase64.length < 32) {
    return {
      status: 400,
      body: {
        error: 'El contenido del archivo está incompleto.',
      },
    };
  }

  const candidateMime = (detectedMime || body.mimeType || 'application/pdf').toLowerCase();
  if (!ALLOWED_PLAN_MIMES.has(candidateMime as PlanDocumentMimeType)) {
    return {
      status: 400,
      body: {
        error: 'Formato no soportado. Sube un PDF, JPEG, PNG o WebP.',
      },
    };
  }

  const result = await parseNutritionPlanDocument(
    {
      fileBase64: strippedBase64,
      mimeType: candidateMime,
      fileName: typeof body.fileName === 'string' ? body.fileName.trim().slice(0, 120) : undefined,
    },
    candidateMime as PlanDocumentMimeType,
    strippedBase64
  );

  return {
    status: 200,
    body: result as unknown as Record<string, unknown>,
  };
}

export async function handlePlanBRequest(params: {
  body: unknown;
  pinHeader?: string;
  clientIp: string;
  isRateLimited?: (ip: string) => boolean;
}): Promise<{ status: number; body: Record<string, unknown> }> {
  const guardError = checkPinAndRateLimit(params);
  if (guardError) return guardError;

  const body = (params.body && typeof params.body === 'object'
    ? params.body
    : {}) as Partial<PlanBRequest>;

  const slot: PlanMealSlot =
    typeof body.slot === 'string' && VALID_PLAN_SLOTS.has(body.slot as PlanMealSlot)
      ? (body.slot as PlanMealSlot)
      : 'lunch';
  const slotLabel =
    typeof body.slotLabel === 'string' && body.slotLabel.trim()
      ? body.slotLabel.trim().slice(0, 60)
      : 'Comida';
  const targetMealKcal = Number.isFinite(Number(body.targetMealKcal))
    ? Number(body.targetMealKcal)
    : 400;
  const targetMealProteinG = Number.isFinite(Number(body.targetMealProteinG))
    ? Number(body.targetMealProteinG)
    : 25;

  const result = await generatePlanBRecipes({
    slot,
    slotLabel,
    originalOptionTitle:
      typeof body.originalOptionTitle === 'string'
        ? body.originalOptionTitle.trim().slice(0, 120)
        : undefined,
    targetMealKcal,
    targetMealProteinG,
    availableIngredients:
      typeof body.availableIngredients === 'string'
        ? body.availableIngredients.trim().slice(0, 260)
        : undefined,
    restrictions: Array.isArray(body.restrictions)
      ? body.restrictions.map((r) => String(r).trim()).filter(Boolean).slice(0, 12)
      : undefined,
    goal: body.goal,
    remainingKcal: Number.isFinite(Number(body.remainingKcal))
      ? Number(body.remainingKcal)
      : undefined,
    remainingProteinG: Number.isFinite(Number(body.remainingProteinG))
      ? Number(body.remainingProteinG)
      : undefined,
  });

  return {
    status: 200,
    body: result as unknown as Record<string, unknown>,
  };
}
