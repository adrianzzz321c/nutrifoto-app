import {
  analyzeMealImage,
  getGeminiModel,
  hasValidApiKey,
  stripBase64Prefix,
} from './geminiAnalyzer.js';
import type { AllowedMimeType, AnalyzeMealRequest, HealthResponse } from './types.js';

const ALLOWED_MIMES = new Set<AllowedMimeType>(['image/jpeg', 'image/png', 'image/webp']);
const MAX_BASE64_LENGTH = 8_500_000; // ~6 MB decoded binary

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
  const configuredPin = getConfiguredPin();
  if (configuredPin.length > 0) {
    const providedPin = (params.pinHeader || '').trim();
    if (providedPin !== configuredPin) {
      return {
        status: 401,
        body: {
          error: 'PIN de acceso requerido o incorrecto. Ingrésalo para usar el escáner.',
          pinRequired: true,
        },
      };
    }
  }

  if (params.isRateLimited && params.isRateLimited(params.clientIp)) {
    return {
      status: 429,
      body: {
        error: 'Demasiados escaneos seguidos. Espera unos minutos e intenta de nuevo.',
      },
    };
  }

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
  const precision = body.precision === 'detailed' ? 'detailed' : 'fast';

  const result = await analyzeMealImage(
    {
      imageBase64: strippedBase64,
      mimeType: candidateMime,
      context,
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
