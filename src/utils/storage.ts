import type { AppState, DayRecord, UserProfile } from '../types';
import { createInitialStreakState } from '../domain/streaks';
import { getLocalDateString } from './dateUtils';

export const STORAGE_KEY = 'nutrifoto_app_state_v1';
export const STATE_VERSION = 1;

export function createEmptyDay(date: string): DayRecord {
  return {
    date,
    meals: [],
    waterEntries: [],
    xpEarned: 0,
    completedMissionIds: [],
    waterGoalRewarded: false,
  };
}

export function createDefaultProfile(todayStr: string = getLocalDateString()): UserProfile {
  return {
    name: '',
    sex: 'male',
    age: 23,
    weightKg: 72,
    heightCm: 175,
    activityLevel: 'moderate',
    goal: 'lose_fat',
    customWaterMl: null,
    onboardingCompleted: false,
    onboardingDate: todayStr,
  };
}

export function createInitialAppState(todayStr: string = getLocalDateString()): AppState {
  return {
    version: STATE_VERSION,
    profile: createDefaultProfile(todayStr),
    days: {
      [todayStr]: createEmptyDay(todayStr),
    },
    totalXp: 0,
    streak: createInitialStreakState(todayStr),
    unlockedBadges: [],
    customGlassMl: 300,
    nutritionPlan: null,
    weeklySelectedOptionIds: [],
    shoppingList: [],
  };
}

export function loadAppState(): AppState {
  const todayStr = getLocalDateString();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialAppState(todayStr);

    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!parsed || typeof parsed !== 'object' || !parsed.profile) {
      return createInitialAppState(todayStr);
    }

    const base = createInitialAppState(todayStr);
    return {
      ...base,
      ...parsed,
      version: STATE_VERSION,
      profile: {
        ...base.profile,
        ...parsed.profile,
      },
      days: parsed.days && typeof parsed.days === 'object' ? parsed.days : base.days,
      streak: parsed.streak ? { ...base.streak, ...parsed.streak } : base.streak,
      unlockedBadges: Array.isArray(parsed.unlockedBadges) ? parsed.unlockedBadges : [],
      totalXp: typeof parsed.totalXp === 'number' && Number.isFinite(parsed.totalXp) ? parsed.totalXp : 0,
      customGlassMl:
        typeof parsed.customGlassMl === 'number' && parsed.customGlassMl >= 50
          ? Math.round(parsed.customGlassMl)
          : 300,
      nutritionPlan:
        parsed.nutritionPlan && typeof parsed.nutritionPlan === 'object'
          ? parsed.nutritionPlan
          : null,
      weeklySelectedOptionIds: Array.isArray(parsed.weeklySelectedOptionIds)
        ? parsed.weeklySelectedOptionIds.map(String)
        : [],
      shoppingList: Array.isArray(parsed.shoppingList) ? parsed.shoppingList : [],
    };
  } catch {
    return createInitialAppState(todayStr);
  }
}

export function saveAppState(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Handle quota exceeded by stripping heavy meal thumbnails from oldest records if needed
    try {
      const leanDays: Record<string, DayRecord> = {};
      for (const [date, day] of Object.entries(state.days)) {
        leanDays[date] = {
          ...day,
          meals: day.meals.map((m) => ({ ...m, thumbnailDataUrl: undefined })),
        };
      }
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, days: leanDays }));
    } catch {
      // Ignore storage error gracefully
    }
  }
}

export function exportAppBackupJson(state: AppState): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      app: 'NutriFotoApp',
      state,
    },
    null,
    2
  );
}

export function getBackupFilename(
  profileName: string,
  dateStr: string = getLocalDateString()
): string {
  const slug = (profileName || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const safeName = slug || 'usuario';
  return `nutrifoto-respaldo-${safeName}-${dateStr}.json`;
}

export function parseAppBackupJson(rawText: string): AppState {
  const INVALID_MSG = 'El archivo seleccionado no es un respaldo válido de NutriFotoApp.';
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error(INVALID_MSG);
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error(INVALID_MSG);
  }

  const envelope = parsed as Record<string, unknown>;
  const candidate =
    envelope.app === 'NutriFotoApp' && envelope.state && typeof envelope.state === 'object'
      ? (envelope.state as Partial<AppState>)
      : (parsed as Partial<AppState>);

  if (
    !candidate.profile ||
    typeof candidate.profile !== 'object' ||
    typeof candidate.profile.weightKg !== 'number' ||
    !Number.isFinite(candidate.profile.weightKg) ||
    !candidate.days ||
    typeof candidate.days !== 'object' ||
    Array.isArray(candidate.days)
  ) {
    throw new Error(INVALID_MSG);
  }

  const todayStr = getLocalDateString();
  const base = createInitialAppState(todayStr);

  return {
    ...base,
    ...candidate,
    version: STATE_VERSION,
    profile: {
      ...base.profile,
      ...candidate.profile,
      name: typeof candidate.profile.name === 'string' ? candidate.profile.name : '',
    },
    days: candidate.days,
    streak: candidate.streak ? { ...base.streak, ...candidate.streak } : base.streak,
    unlockedBadges: Array.isArray(candidate.unlockedBadges) ? candidate.unlockedBadges : [],
    totalXp:
      typeof candidate.totalXp === 'number' && Number.isFinite(candidate.totalXp)
        ? Math.max(0, candidate.totalXp)
        : 0,
    customGlassMl:
      typeof candidate.customGlassMl === 'number' && candidate.customGlassMl >= 50
        ? Math.round(candidate.customGlassMl)
        : 300,
    nutritionPlan:
      candidate.nutritionPlan && typeof candidate.nutritionPlan === 'object'
        ? candidate.nutritionPlan
        : null,
    weeklySelectedOptionIds: Array.isArray(candidate.weeklySelectedOptionIds)
      ? candidate.weeklySelectedOptionIds.map(String)
      : [],
    shoppingList: Array.isArray(candidate.shoppingList) ? candidate.shoppingList : [],
    lastBackupAt: Date.now(),
  };
}
