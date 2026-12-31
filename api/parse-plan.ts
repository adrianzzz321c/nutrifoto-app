import { createRateLimiter, handleParsePlanRequest } from '../server/handlers.js';

interface VercelRequestLike {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
}

interface VercelResponseLike {
  setHeader(name: string, value: string): unknown;
  status(code: number): VercelResponseLike;
  json(body: unknown): unknown;
  end(): unknown;
}

const isRateLimited = createRateLimiter();

function getHeader(
  headers: Record<string, string | string[] | undefined> | undefined,
  name: string
): string | undefined {
  if (!headers) return undefined;
  const val = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(val)) return val[0];
  return val;
}

export default async function handler(req: VercelRequestLike, res: VercelResponseLike) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,x-app-pin');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido. Usa POST.' });
  }

  try {
    let parsedBody: unknown = req.body;
    if (typeof parsedBody === 'string') {
      try {
        parsedBody = JSON.parse(parsedBody);
      } catch {
        return res.status(400).json({ error: 'El cuerpo JSON de la solicitud no es válido.' });
      }
    }

    const forwarded = getHeader(req.headers, 'x-forwarded-for');
    const clientIp =
      forwarded?.split(',')[0]?.trim() || req.socket?.remoteAddress || 'unknown';
    const pinHeader = getHeader(req.headers, 'x-app-pin');

    const result = await handleParsePlanRequest({
      body: parsedBody,
      pinHeader,
      clientIp,
      isRateLimited,
    });

    return res.status(result.status).json(result.body);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Error interno al leer el plan nutricional.';
    return res.status(500).json({ error: message });
  }
}
