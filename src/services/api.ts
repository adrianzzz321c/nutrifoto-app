import type {
  AnalysisPrecision,
  ApiAnalyzeMealResponse,
  ApiHealthResponse,
  GoalType,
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
  goal: GoalType;
  targetKcal: number;
  precision?: AnalysisPrecision;
}): Promise<ApiAnalyzeMealResponse> {
  const storedPin = getStoredAccessPin();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (storedPin) {
    headers['x-app-pin'] = storedPin;
  }

  const resp = await fetch(`${API_BASE}/api/analyze-meal`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  const data = (await resp.json().catch(() => ({}))) as ApiAnalyzeMealResponse & {
    error?: string;
    pinRequired?: boolean;
  };
  if (!resp.ok) {
    const fallbackMsg =
      resp.status === 504
        ? 'El servidor tardó demasiado en responder (timeout 504). Intenta de nuevo.'
        : `No se pudo analizar la fotografía del plato (HTTP ${resp.status}).`;
    throw new ApiError(
      data.error || fallbackMsg,
      resp.status,
      Boolean(data.pinRequired || resp.status === 401)
    );
  }
  return data;
}
