import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import {
  createRateLimiter,
  handleAnalyzeMealRequest,
  handleHealthRequest,
  handleParsePlanRequest,
  handlePlanBRequest,
} from './handlers.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));

  const isRateLimited = createRateLimiter();

  app.get('/api/health', (_req: Request, res: Response) => {
    const result = handleHealthRequest();
    res.status(result.status).json(result.body);
  });

  app.post('/api/analyze-meal', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      const result = await handleAnalyzeMealRequest({
        body: req.body,
        pinHeader: req.header('x-app-pin'),
        clientIp,
        isRateLimited,
      });
      res.status(result.status).json(result.body);
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/parse-plan', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      const result = await handleParsePlanRequest({
        body: req.body,
        pinHeader: req.header('x-app-pin'),
        clientIp,
        isRateLimited,
      });
      res.status(result.status).json(result.body);
    } catch (error) {
      next(error);
    }
  });

  app.post('/api/plan-b-recipes', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      const result = await handlePlanBRequest({
        body: req.body,
        pinHeader: req.header('x-app-pin'),
        clientIp,
        isRateLimited,
      });
      res.status(result.status).json(result.body);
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
      res.status(413).json({ error: 'El archivo enviado supera el tamaño permitido.' });
      return;
    }
    res.status(500).json({ error: message });
  });

  return app;
}
