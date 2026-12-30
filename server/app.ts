import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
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

function getConfiguredPin(): string {
  return (process.env.APP_ACCESS_PIN || '').trim();
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));

  // Lightweight in-memory rate limiter for /api/analyze-meal
  const requestLog = new Map<string, number[]>();

  function isRateLimited(ip: string): boolean {
    const now = Date.now();
    const cutoff = now - RATE_LIMIT_WINDOW_MS;

    // Periodic pruning so memory stays bounded on long-lived free instances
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
  }

  app.get('/api/health', (_req: Request, res: Response<HealthResponse>) => {
    res.json({
      status: 'ok',
      mode: hasValidApiKey() ? 'gemini' : 'demo',
      model: getGeminiModel(),
      pinRequired: getConfiguredPin().length > 0,
    });
  });

  app.post('/api/analyze-meal', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const configuredPin = getConfiguredPin();
      if (configuredPin.length > 0) {
        const providedPin = (req.header('x-app-pin') || '').trim();
        if (providedPin !== configuredPin) {
          res.status(401).json({
            error: 'PIN de acceso requerido o incorrecto. Ingrésalo para usar el escáner.',
            pinRequired: true,
          });
          return;
        }
      }

      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      if (isRateLimited(clientIp)) {
        res.status(429).json({
          error: 'Demasiados escaneos seguidos. Espera unos minutos e intenta de nuevo.',
        });
        return;
      }

      const body = (req.body || {}) as Partial<AnalyzeMealRequest>;

      if (typeof body.imageBase64 !== 'string' || body.imageBase64.trim().length < 32) {
        res.status(400).json({
          error: 'Imagen inválida o vacía. Envía una foto codificada en base64.',
        });
        return;
      }

      if (body.imageBase64.length > MAX_BASE64_LENGTH) {
        res.status(400).json({
          error: 'La imagen es demasiado grande. Comprímela antes de enviarla (máximo ~6 MB).',
        });
        return;
      }

      const { data: strippedBase64, detectedMime } = stripBase64Prefix(body.imageBase64);
      if (strippedBase64.length < 32) {
        res.status(400).json({
          error: 'El contenido de la imagen está incompleto.',
        });
        return;
      }

      const candidateMime = (detectedMime || body.mimeType || 'image/jpeg').toLowerCase();
      if (!ALLOWED_MIMES.has(candidateMime as AllowedMimeType)) {
        res.status(400).json({
          error: 'Formato de imagen no soportado. Usa JPEG, PNG o WebP.',
        });
        return;
      }

      const context =
        typeof body.context === 'string' ? body.context.trim().slice(0, 300) : undefined;

      const result = await analyzeMealImage(
        {
          imageBase64: strippedBase64,
          mimeType: candidateMime,
          context,
          goal: body.goal,
          targetKcal: body.targetKcal,
        },
        candidateMime as AllowedMimeType,
        strippedBase64
      );

      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  // Serve built frontend when dist/client exists (production / single-server mode)
  const distClientDir = path.resolve(process.cwd(), 'dist', 'client');
  if (fs.existsSync(distClientDir)) {
    app.use(express.static(distClientDir));
    app.get(/^(?!\/api(?:\/|$)).*/, (_req: Request, res: Response) => {
      res.sendFile(path.join(distClientDir, 'index.html'));
    });
  }

  // Clean error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message =
      err instanceof Error ? err.message : 'Error interno al procesar la solicitud.';
    if (message.includes('too large')) {
      res.status(413).json({ error: 'La imagen enviada supera el tamaño permitido.' });
      return;
    }
    res.status(500).json({ error: message });
  });

  return app;
}
