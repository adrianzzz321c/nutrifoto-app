import type {
  AnalysisPrecision,
  ApiAnalyzeMealResponse,
  ApiHealthResponse,
  ApiParsePlanResponse,
  ApiPlanBResponse,
  GoalType,
  PlanMealSlot,
} from '../types';

const API_BASE = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || '').replace(/\/$/, '');
const ACCESS_PIN_STORAGE_KEY = 'nutrifoto_access_pin';

export class ApiError extends Error {
  status: number;
  pinRequired: boolean;

  constructor(message: string, status: number, pinRequired = false) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.pinRequired = pinRequired;
  }
}

export function getStoredAccessPin(): string {
  try {
    return (window.localStorage.getItem(ACCESS_PIN_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function setStoredAccessPin(pin: string): void {
  try {
    const clean = pin.trim();
    if (clean) {
      window.localStorage.setItem(ACCESS_PIN_STORAGE_KEY, clean);
    } else {
      window.localStorage.removeItem(ACCESS_PIN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors gracefully
  }
}

function buildHeaders(): Record<string, string> {
  const storedPin = getStoredAccessPin();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (storedPin) {
    headers['x-app-pin'] = storedPin;
  }
  return headers;
}

async function handleApiResponse<T>(resp: Response, defaultError: string): Promise<T> {
  const data = (await resp.json().catch(() => ({}))) as T & {
    error?: string;
    pinRequired?: boolean;
  };
  if (!resp.ok) {
    const fallbackMsg =
      resp.status === 504
        ? 'El servidor tardó demasiado en responder (timeout 504). Intenta de nuevo.'
        : resp.status === 413
          ? 'El archivo es demasiado pesado. Prueba con un PDF más liviano (<3 MB) o una foto.'
          : `${defaultError} (HTTP ${resp.status}).`;
    throw new ApiError(
      data.error || fallbackMsg,
      resp.status,
      Boolean(data.pinRequired || resp.status === 401)
    );
  }
  return data;
}

export async function fetchApiHealth(): Promise<ApiHealthResponse> {
  const resp = await fetch(`${API_BASE}/api/health`);
  if (!resp.ok) {
    throw new Error('No se pudo verificar el estado del servidor.');
  }
  return (await resp.json()) as ApiHealthResponse;
}

export async function analyzeMealViaApi(payload: {
  imageBase64: string;
  mimeType: string;
  context?: string;
  planContext?: string;
  goal: GoalType;
  targetKcal: number;
  precision?: AnalysisPrecision;
}): Promise<ApiAnalyzeMealResponse> {
  const resp = await fetch(`${API_BASE}/api/analyze-meal`, {
    method: 'POST',
    headers: buildHeaders(),
    body: JSON.stringify(payload),
  });
  return handleApiResponse<ApiAnalyzeMealResponse>(
    resp,
    'No se pudo analizar la fotografía del plato'
  );
}

export async function parseNutritionPlanViaApi(payload: {
  fileBase64: string;
  mimeType: string;
  fileName?: string;
}): Promise<ApiParsePlanResponse> {
  const resp = await fetch(`${API_BASE}/api/parse-plan`, {
    method: 'POST',
    headers: buildHeaders(),
    body: JSON.stringify(payload),
  });
  return handleApiResponse<ApiParsePlanResponse>(
    resp,
    'No se pudo leer el plan nutricional'
  );
}

export async function fetchPlanBRecipesViaApi(payload: {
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
}): Promise<ApiPlanBResponse> {
  const resp = await fetch(`${API_BASE}/api/plan-b-recipes`, {
    method: 'POST',
    headers: buildHeaders(),
    body: JSON.stringify(payload),
  });
  return handleApiResponse<ApiPlanBResponse>(
    resp,
    'No se pudieron generar recetas fáciles'
  );
}
