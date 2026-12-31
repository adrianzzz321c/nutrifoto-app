import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../server/app.js';
import healthHandler from '../api/health.js';
import analyzeMealHandler from '../api/analyze-meal.js';
import parsePlanHandler from '../api/parse-plan.js';
import planBHandler from '../api/plan-b-recipes.js';

function createMockVercelRes() {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let jsonBody: unknown;
  let ended = false;

  const res = {
    setHeader(name: string, value: string) {
      headers[name.toLowerCase()] = value;
      return res;
    },
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(body: unknown) {
      jsonBody = body;
      ended = true;
      return res;
    },
    end() {
      ended = true;
      return res;
    },
  };

  return {
    res,
    getStatus: () => statusCode,
    getBody: () => jsonBody as Record<string, unknown>,
    getHeaders: () => headers,
    isEnded: () => ended,
  };
}

describe('Express API — /api/health y /api/analyze-meal', () => {
  const originalKey = process.env.GEMINI_API_KEY;
  const originalPin = process.env.APP_ACCESS_PIN;
  const fakeBase64 = 'data:image/jpeg;base64,' + 'A'.repeat(120);

  beforeEach(() => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.APP_ACCESS_PIN;
  });

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalKey;
    }
    if (originalPin === undefined) {
      delete process.env.APP_ACCESS_PIN;
    } else {
      process.env.APP_ACCESS_PIN = originalPin;
    }
  });

  it('GET /api/health reporta modo demo y pinRequired false cuando faltan claves', async () => {
    const app = createApp();
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.mode).toBe('demo');
    expect(res.body.pinRequired).toBe(false);
    expect(typeof res.body.model).toBe('string');
  });

  it('POST /api/analyze-meal responde JSON estructurado en Modo Demo con Nota 0-100 y micro-consejo', async () => {
    const app = createApp();
    const res = await request(app).post('/api/analyze-meal').send({
      imageBase64: fakeBase64,
      mimeType: 'image/jpeg',
      context: 'pollo al horno sin piel con arroz, comida casera boliviana',
      goal: 'lose_fat',
      targetKcal: 2100,
    });

    expect(res.status).toBe(200);
    expect(res.body.mode).toBe('demo');
    expect(res.body.demoNotice).toContain('GEMINI_API_KEY');
    expect(res.body.dishScore).toBeGreaterThanOrEqual(0);
    expect(res.body.dishScore).toBeLessThanOrEqual(100);
    expect(typeof res.body.microTip).toBe('string');
    expect(res.body.microTip.length).toBeGreaterThan(10);
    expect(Array.isArray(res.body.ingredients)).toBe(true);
    expect(res.body.ingredients.length).toBeGreaterThanOrEqual(3);
    expect(res.body.ingredients[0]).toHaveProperty('grams');
    expect(res.body.ingredients[0]).toHaveProperty('confidence');
  });

  it('adapta la respuesta del Modo Demo según el contexto (ej. avena/desayuno)', async () => {
    const app = createApp();
    const res = await request(app).post('/api/analyze-meal').send({
      imageBase64: fakeBase64,
      mimeType: 'image/jpeg',
      context: 'avena con yogur y platano',
      goal: 'gain_muscle',
    });

    expect(res.status).toBe(200);
    expect(res.body.dishName.toLowerCase()).toContain('avena');
    expect(res.body.dishScore).toBeGreaterThanOrEqual(85);
  });

  it('devuelve 400 cuando falta la imagen o el formato no es válido', async () => {
    const app = createApp();

    const missing = await request(app).post('/api/analyze-meal').send({});
    expect(missing.status).toBe(400);
    expect(missing.body.error).toBeTruthy();

    const badMime = await request(app).post('/api/analyze-meal').send({
      imageBase64: 'A'.repeat(120),
      mimeType: 'application/pdf',
    });
    expect(badMime.status).toBe(400);
    expect(badMime.body.error).toContain('Formato');
  });

  it('protege /api/analyze-meal con PIN cuando APP_ACCESS_PIN está configurado', async () => {
    process.env.APP_ACCESS_PIN = '2468';
    const app = createApp();

    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.pinRequired).toBe(true);

    const noPin = await request(app).post('/api/analyze-meal').send({
      imageBase64: fakeBase64,
      mimeType: 'image/jpeg',
    });
    expect(noPin.status).toBe(401);
    expect(noPin.body.pinRequired).toBe(true);

    const wrongPin = await request(app)
      .post('/api/analyze-meal')
      .set('x-app-pin', '9999')
      .send({
        imageBase64: fakeBase64,
        mimeType: 'image/jpeg',
      });
    expect(wrongPin.status).toBe(401);

    const validPin = await request(app)
      .post('/api/analyze-meal')
      .set('x-app-pin', '2468')
      .send({
        imageBase64: fakeBase64,
        mimeType: 'image/jpeg',
      });
    expect(validPin.status).toBe(200);
    expect(validPin.body.mode).toBe('demo');
  });

  it('usa siempre gemini-3.6-flash (alta precisión) incluso si un cliente antiguo envía precision fast', async () => {
    const app = createApp();

    const defaultRes = await request(app).post('/api/analyze-meal').send({
      imageBase64: fakeBase64,
      mimeType: 'image/jpeg',
    });
    expect(defaultRes.status).toBe(200);
    expect(String(defaultRes.body.modelUsed)).toContain('gemini-3.6-flash');

    const legacyFastRes = await request(app).post('/api/analyze-meal').send({
      imageBase64: fakeBase64,
      mimeType: 'image/jpeg',
      precision: 'fast',
    });
    expect(legacyFastRes.status).toBe(200);
    expect(String(legacyFastRes.body.modelUsed)).toContain('gemini-3.6-flash');

    const detailedRes = await request(app).post('/api/analyze-meal').send({
      imageBase64: fakeBase64,
      mimeType: 'image/jpeg',
      precision: 'detailed',
    });
    expect(detailedRes.status).toBe(200);
    expect(String(detailedRes.body.modelUsed)).toContain('gemini-3.6-flash');
  });

  it('reconoce corrección de queso criollo con perfil alto en proteína/grasa y bajo en carbos', async () => {
    const app = createApp();
    const res = await request(app).post('/api/analyze-meal').send({
      imageBase64: fakeBase64,
      mimeType: 'image/jpeg',
      context: 'CORRECCIÓN DEL USUARIO (OBLIGATORIA): es queso criollo, no pan',
      goal: 'gain_muscle',
    });
    expect(res.status).toBe(200);
    expect(res.body.dishName.toLowerCase()).toContain('queso');
    expect(res.body.ingredients[0].protein).toBeGreaterThan(res.body.ingredients[0].carbs);
  });
});

describe('Vercel Serverless Functions — api/health y api/analyze-meal', () => {
  const originalKey = process.env.GEMINI_API_KEY;
  const originalPin = process.env.APP_ACCESS_PIN;
  const fakeBase64 = 'data:image/jpeg;base64,' + 'B'.repeat(120);

  beforeEach(() => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.APP_ACCESS_PIN;
  });

  afterEach(() => {
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;
    if (originalPin === undefined) delete process.env.APP_ACCESS_PIN;
    else process.env.APP_ACCESS_PIN = originalPin;
  });

  it('GET api/health devuelve estado ok en modo demo sin PIN', () => {
    const mock = createMockVercelRes();
    healthHandler({ method: 'GET' }, mock.res);

    expect(mock.getStatus()).toBe(200);
    expect(mock.getBody().status).toBe('ok');
    expect(mock.getBody().mode).toBe('demo');
    expect(mock.getBody().pinRequired).toBe(false);
  });

  it('POST api/analyze-meal responde JSON estructurado y rechaza GET con 405', async () => {
    const wrongMethod = createMockVercelRes();
    await analyzeMealHandler({ method: 'GET' }, wrongMethod.res);
    expect(wrongMethod.getStatus()).toBe(405);

    const ok = createMockVercelRes();
    await analyzeMealHandler(
      {
        method: 'POST',
        headers: {},
        body: {
          imageBase64: fakeBase64,
          mimeType: 'image/jpeg',
          context: 'pollo al horno con arroz',
          goal: 'lose_fat',
        },
      },
      ok.res
    );
    expect(ok.getStatus()).toBe(200);
    expect(ok.getBody().mode).toBe('demo');
    expect(typeof ok.getBody().dishScore).toBe('number');
    expect(typeof ok.getBody().microTip).toBe('string');
    expect(Array.isArray(ok.getBody().ingredients)).toBe(true);
  });

  it('api/analyze-meal valida APP_ACCESS_PIN correctamente', async () => {
    process.env.APP_ACCESS_PIN = '2468';

    const noPin = createMockVercelRes();
    await analyzeMealHandler(
      {
        method: 'POST',
        headers: {},
        body: { imageBase64: fakeBase64, mimeType: 'image/jpeg' },
      },
      noPin.res
    );
    expect(noPin.getStatus()).toBe(401);

    const withPin = createMockVercelRes();
    await analyzeMealHandler(
      {
        method: 'POST',
        headers: { 'x-app-pin': '2468' },
        body: { imageBase64: fakeBase64, mimeType: 'image/jpeg', precision: 'detailed' },
      },
      withPin.res
    );
    expect(withPin.getStatus()).toBe(200);
    expect(withPin.getBody().mode).toBe('demo');
    expect(String(withPin.getBody().modelUsed)).toContain('gemini-3.6-flash');
  });

  it('POST api/parse-plan y api/plan-b-recipes funcionan en modo demo y validan método/PIN', async () => {
    const wrongMethod = createMockVercelRes();
    await parsePlanHandler({ method: 'GET' }, wrongMethod.res);
    expect(wrongMethod.getStatus()).toBe(405);

    const parsedPlan = createMockVercelRes();
    await parsePlanHandler(
      {
        method: 'POST',
        headers: {},
        body: {
          fileBase64: 'data:application/pdf;base64,' + 'C'.repeat(120),
          mimeType: 'application/pdf',
          fileName: 'plan.pdf',
        },
      },
      parsedPlan.res
    );
    expect(parsedPlan.getStatus()).toBe(200);
    expect(parsedPlan.getBody().mode).toBe('demo');
    expect(String(parsedPlan.getBody().modelUsed)).toContain('gemini-3.6-flash');
    expect((parsedPlan.getBody().targets as { kcal: number }).kcal).toBe(2000);
    expect(Array.isArray(parsedPlan.getBody().sections)).toBe(true);

    const badMime = createMockVercelRes();
    await parsePlanHandler(
      {
        method: 'POST',
        headers: {},
        body: { fileBase64: 'C'.repeat(120), mimeType: 'text/plain' },
      },
      badMime.res
    );
    expect(badMime.getStatus()).toBe(400);

    const planBWrong = createMockVercelRes();
    await planBHandler({ method: 'GET' }, planBWrong.res);
    expect(planBWrong.getStatus()).toBe(405);

    const planBOk = createMockVercelRes();
    await planBHandler(
      {
        method: 'POST',
        headers: {},
        body: {
          slot: 'lunch',
          slotLabel: 'Almuerzo',
          targetMealKcal: 500,
          targetMealProteinG: 35,
          availableIngredients: 'atún, arroz, tomate',
        },
      },
      planBOk.res
    );
    expect(planBOk.getStatus()).toBe(200);
    expect(planBOk.getBody().mode).toBe('demo');
    expect(String(planBOk.getBody().modelUsed)).toContain('gemini-3.5-flash-lite');
    expect(Array.isArray(planBOk.getBody().recipes)).toBe(true);

    process.env.APP_ACCESS_PIN = '1357';
    const planBUnauthorized = createMockVercelRes();
    await planBHandler(
      { method: 'POST', headers: {}, body: { slotLabel: 'Cena' } },
      planBUnauthorized.res
    );
    expect(planBUnauthorized.getStatus()).toBe(401);
  });
});
