import { describe, expect, it } from 'vitest';
import {
  createInitialAppState,
  exportAppBackupJson,
  getBackupFilename,
  parseAppBackupJson,
} from '../src/utils/storage';

describe('storage — respaldo y restauración JSON por usuario', () => {
  it('genera nombres de archivo separados por persona (Adrián vs Pablo)', () => {
    expect(getBackupFilename('Adrián', '2026-12-30')).toBe(
      'nutrifoto-respaldo-adrian-2026-12-30.json'
    );
    expect(getBackupFilename('Pablo', '2026-12-30')).toBe(
      'nutrifoto-respaldo-pablo-2026-12-30.json'
    );
    expect(getBackupFilename('', '2026-12-30')).toBe(
      'nutrifoto-respaldo-usuario-2026-12-30.json'
    );
  });

  it('exporta y restaura perfiles independientes sin perder comidas, agua, XP ni racha', () => {
    const adrian = createInitialAppState('2026-12-30');
    adrian.profile.name = 'Adrián';
    adrian.profile.weightKg = 72;
    adrian.profile.onboardingCompleted = true;
    adrian.totalXp = 340;
    adrian.streak.currentStreak = 4;
    adrian.unlockedBadges = [{ id: 'first_scan', unlockedAt: 123 }];
    adrian.days['2026-12-30'] = {
      date: '2026-12-30',
      meals: [
        {
          id: 'm-adrian',
          date: '2026-12-30',
          createdAt: 100,
          slot: 'lunch',
          dishName: 'Pollo al horno con arroz',
          dishScore: 90,
          microTip: 'Muy equilibrado.',
          overallConfidence: 0.92,
          mode: 'gemini',
          ingredients: [],
          totals: { grams: 420, kcal: 560, protein: 52, carbs: 45, fat: 14, fiber: 5 },
        },
      ],
      waterEntries: [{ id: 'w1', ml: 1500, createdAt: 100 }],
      xpEarned: 140,
      completedMissionIds: ['mission_log_meal'],
      waterGoalRewarded: false,
    };

    const pablo = createInitialAppState('2026-12-30');
    pablo.profile.name = 'Pablo';
    pablo.profile.weightKg = 78;
    pablo.profile.onboardingCompleted = true;
    pablo.totalXp = 120;

    const restoredAdrian = parseAppBackupJson(exportAppBackupJson(adrian));
    const restoredPablo = parseAppBackupJson(exportAppBackupJson(pablo));

    expect(restoredAdrian.profile.name).toBe('Adrián');
    expect(restoredAdrian.totalXp).toBe(340);
    expect(restoredAdrian.streak.currentStreak).toBe(4);
    expect(restoredAdrian.days['2026-12-30'].meals).toHaveLength(1);
    expect(restoredAdrian.days['2026-12-30'].waterEntries[0].ml).toBe(1500);
    expect(restoredAdrian.unlockedBadges[0].id).toBe('first_scan');

    expect(restoredPablo.profile.name).toBe('Pablo');
    expect(restoredPablo.profile.weightKg).toBe(78);
    expect(restoredPablo.totalXp).toBe(120);
    expect(restoredPablo.days['2026-12-30'].meals).toHaveLength(0);
  });

  it('rechaza archivos inválidos con un mensaje claro en español', () => {
    expect(() => parseAppBackupJson('no-es-json')).toThrow('respaldo válido');
    expect(() => parseAppBackupJson('{"hola":"mundo"}')).toThrow('respaldo válido');
    expect(() => parseAppBackupJson('null')).toThrow('respaldo válido');
  });
});
