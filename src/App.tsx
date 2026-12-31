import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Camera,
  ClipboardList,
  Flame,
  History,
  Home,
  Info,
  Shield,
  Sparkles,
  User,
} from 'lucide-react';
import { CalorieSummaryCard } from './components/CalorieSummaryCard';
import { DailyMissionsCard } from './components/DailyMissionsCard';
import { FoodScannerView } from './components/FoodScannerView';
import { HistoryView } from './components/HistoryView';
import { HydrationCard } from './components/HydrationCard';
import { NutritionPlanView } from './components/NutritionPlanView';
import { OnboardingModal } from './components/OnboardingModal';
import { PetCompanion } from './components/PetCompanion';
import { ProfileView } from './components/ProfileView';
import { QuickCheckInCard } from './components/QuickCheckInCard';
import { ToastStack } from './components/ToastStack';
import { WeeklyWrappedModal } from './components/WeeklyWrappedModal';
import {
  buildPlanContextSummary,
  resolveEffectiveTargets,
} from './domain/dietCalculator';
import {
  calculateLevelInfo,
  evaluateUnlockedBadges,
  getDailyMissions,
  getDayMacros,
  XP_REWARDS,
} from './domain/gamification';
import { computePetState } from './domain/petState';
import { createLocalId } from './domain/portionMath';
import { buildShoppingListFromPlan } from './domain/shoppingList';
import {
  evaluateStreakOnAction,
  getDayWaterMl,
  isDayStreakComplete,
  reconcileStreakForToday,
} from './domain/streaks';
import { computeWeeklyWrapped } from './domain/weeklyWrapped';
import { fetchApiHealth } from './services/api';
import type {
  AppNotification,
  AppState,
  DayRecord,
  MealRecord,
  PersonalNutritionPlan,
  ShoppingListItem,
  TabId,
  UserProfile,
} from './types';
import { getGreetingByHour, getLocalDateString } from './utils/dateUtils';
import { createEmptyDay, createInitialAppState, loadAppState, saveAppState } from './utils/storage';

function applyGamificationEvaluation(
  prevState: AppState,
  todayStr: string,
  extraXp: number
): { nextState: AppState; toasts: AppNotification[] } {
  const toasts: AppNotification[] = [];
  const targets = resolveEffectiveTargets(prevState.profile, prevState.nutritionPlan);
  const prevLevel = calculateLevelInfo(prevState.totalXp).level;

  const day: DayRecord = prevState.days[todayStr]
    ? { ...prevState.days[todayStr] }
    : createEmptyDay(todayStr);

  let gainedXp = extraXp;
  const completedIds = new Set(day.completedMissionIds || []);

  // 1. Check 100% water daily bonus
  const waterMl = getDayWaterMl(day);
  if (waterMl >= targets.waterTargetMl && !day.waterGoalRewarded) {
    day.waterGoalRewarded = true;
    gainedXp += XP_REWARDS.waterGoal100;
    toasts.push({
      id: createLocalId('toast'),
      kind: 'water',
      title: '¡Meta de agua al 100%!',
      subtitle: `+${XP_REWARDS.waterGoal100} XP de bono diario`,
      createdAt: Date.now(),
    });
  }

  // 2. Evaluate 3 daily mini-missions
  const missions = getDailyMissions(todayStr, day, targets);
  for (const m of missions) {
    if (m.completed && !completedIds.has(m.id)) {
      completedIds.add(m.id);
      gainedXp += m.xpReward;
      toasts.push({
        id: createLocalId('toast'),
        kind: 'mission',
        title: `Misión completada: ${m.title}`,
        subtitle: `+${m.xpReward} XP`,
        createdAt: Date.now(),
      });
    }
  }
  day.completedMissionIds = Array.from(completedIds);

  const daysWithToday: Record<string, DayRecord> = {
    ...prevState.days,
    [todayStr]: day,
  };

  // 3. Evaluate Streak & 7-day Protective Shield
  const streakRes = evaluateStreakOnAction(prevState.streak, daysWithToday, targets.waterTargetMl, todayStr);
  if (streakRes.rescuedDays > 0) {
    toasts.push({
      id: createLocalId('toast'),
      kind: 'shield',
      title: '¡Escudo Protector activado!',
      subtitle: `Salvó tu racha de ${streakRes.streak.currentStreak} días`,
      createdAt: Date.now(),
    });
  }
  if (streakRes.completedTodayNow) {
    gainedXp += XP_REWARDS.streakCompleted;
    toasts.push({
      id: createLocalId('toast'),
      kind: 'xp',
      title: `¡Racha de ${streakRes.streak.currentStreak} día${streakRes.streak.currentStreak === 1 ? '' : 's'}!`,
      subtitle: `+${XP_REWARDS.streakCompleted} XP`,
      createdAt: Date.now(),
    });
  }
  if (streakRes.shieldEarned) {
    gainedXp += XP_REWARDS.shieldEarned;
    toasts.push({
      id: createLocalId('toast'),
      kind: 'shield',
      title: '¡Nuevo Escudo Protector!',
      subtitle: `7 días cumplidos · +${XP_REWARDS.shieldEarned} XP`,
      createdAt: Date.now(),
    });
  }

  day.xpEarned = Math.max(0, (day.xpEarned || 0) + gainedXp);
  const nextTotalXp = Math.max(0, prevState.totalXp + gainedXp);

  let nextState: AppState = {
    ...prevState,
    days: {
      ...prevState.days,
      [todayStr]: day,
    },
    streak: streakRes.streak,
    totalXp: nextTotalXp,
  };

  // 4. Evaluate newly unlocked badges
  const newlyUnlocked = evaluateUnlockedBadges(nextState, targets);
  if (newlyUnlocked.length > 0) {
    nextState = {
      ...nextState,
      unlockedBadges: [
        ...nextState.unlockedBadges,
        ...newlyUnlocked.map((b) => ({ id: b.id, unlockedAt: Date.now() })),
      ],
    };
    for (const badge of newlyUnlocked) {
      toasts.push({
        id: createLocalId('toast'),
        kind: 'badge',
        title: `Medalla: ${badge.title}`,
        subtitle: badge.description,
        createdAt: Date.now(),
      });
    }
  }

  // 5. Level-up check
  const nextLevelInfo = calculateLevelInfo(nextState.totalXp);
  if (nextLevelInfo.level > prevLevel) {
    toasts.push({
      id: createLocalId('toast'),
      kind: 'level',
      title: `¡Subiste a Nivel ${nextLevelInfo.level}!`,
      subtitle: nextLevelInfo.title,
      createdAt: Date.now(),
    });
  }

  return { nextState, toasts };
}

export function App() {
  const todayStr = getLocalDateString();
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [historyDate, setHistoryDate] = useState<string>(todayStr);
  const [showWrapped, setShowWrapped] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [apiMode, setApiMode] = useState<'gemini' | 'demo' | 'checking'>('checking');
  const [pinRequired, setPinRequired] = useState(false);

  const pushToasts = useCallback((items: AppNotification[]) => {
    if (items.length === 0) return;
    setNotifications((prev) => [...items, ...prev].slice(0, 2));
    for (const item of items) {
      window.setTimeout(() => {
        setNotifications((curr) => curr.filter((t) => t.id !== item.id));
      }, 3600);
    }
  }, []);

  const dismissToast = useCallback((id: string) => {
    setNotifications((curr) => curr.filter((t) => t.id !== id));
  }, []);

  // Persist to localStorage on every state update
  useEffect(() => {
    saveAppState(state);
  }, [state]);

  // Reconcile missed streak days on startup (compute synchronously before setState)
  useEffect(() => {
    if (state.streak.lastEvaluatedDate === todayStr) return;
    const res = reconcileStreakForToday(state.streak, todayStr);
    if (res.rescuedDays > 0) {
      pushToasts([
        {
          id: createLocalId('toast'),
          kind: 'shield',
          title: '¡Escudo Protector activado!',
          subtitle: `Protegió ${res.rescuedDays} día${res.rescuedDays > 1 ? 's' : ''} sin registro`,
          createdAt: Date.now(),
        },
      ]);
    }
    setState((prev) => ({ ...prev, streak: res.streak }));
  }, [todayStr, state.streak.lastEvaluatedDate, state.streak, pushToasts]);

  // Check backend health / Demo Mode status and wake Render on foreground return
  useEffect(() => {
    const checkHealth = () => {
      fetchApiHealth()
        .then((h) => {
          setApiMode(h.mode);
          setPinRequired(Boolean(h.pinRequired));
        })
        .catch(() => setApiMode('demo'));
    };

    checkHealth();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkHealth();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const targets = useMemo(
    () => resolveEffectiveTargets(state.profile, state.nutritionPlan),
    [state.profile, state.nutritionPlan]
  );
  const planContextSummary = useMemo(
    () => buildPlanContextSummary(state.nutritionPlan),
    [state.nutritionPlan]
  );
  const todayRecord = state.days[todayStr] || createEmptyDay(todayStr);
  const todayMacros = useMemo(() => getDayMacros(todayRecord), [todayRecord]);
  const todayWaterMl = useMemo(() => getDayWaterMl(todayRecord), [todayRecord]);
  const todayMissions = useMemo(
    () => getDailyMissions(todayStr, todayRecord, targets),
    [todayStr, todayRecord, targets]
  );
  const levelInfo = useMemo(() => calculateLevelInfo(state.totalXp), [state.totalXp]);
  const streakCompletedToday = isDayStreakComplete(todayRecord, targets.waterTargetMl);

  const petState = useMemo(
    () =>
      computePetState({
        waterMl: todayWaterMl,
        waterTargetMl: targets.waterTargetMl,
        proteinG: todayMacros.protein,
        proteinTargetG: targets.proteinG,
        kcal: todayMacros.kcal,
        kcalTarget: targets.targetKcal,
        missionsCompletedCount: todayMissions.filter((m) => m.completed).length,
        streakCompletedToday,
      }),
    [
      todayWaterMl,
      targets.waterTargetMl,
      todayMacros.protein,
      targets.proteinG,
      todayMacros.kcal,
      targets.targetKcal,
      todayMissions,
      streakCompletedToday,
    ]
  );

  const weeklySummary = useMemo(
    () => computeWeeklyWrapped(state, todayStr),
    [state, todayStr]
  );

  // Handlers
  const handleCompleteOnboarding = (profile: UserProfile) => {
    setState((prev) => {
      const base: AppState = {
        ...prev,
        profile: { ...profile, onboardingCompleted: true, onboardingDate: todayStr },
        totalXp: prev.totalXp + XP_REWARDS.onboarding,
      };
      const day = base.days[todayStr] ? { ...base.days[todayStr] } : createEmptyDay(todayStr);
      day.xpEarned = (day.xpEarned || 0) + XP_REWARDS.onboarding;
      base.days = { ...base.days, [todayStr]: day };
      return base;
    });
    pushToasts([
      {
        id: createLocalId('toast'),
        kind: 'level',
        title: `¡Bienvenido, ${profile.name}!`,
        subtitle: `Plan listo · +${XP_REWARDS.onboarding} XP`,
        createdAt: Date.now(),
      },
    ]);
  };

  const handleSaveProfile = (profile: UserProfile) => {
    setState((prev) => ({
      ...prev,
      profile,
    }));
    pushToasts([
      {
        id: createLocalId('toast'),
        kind: 'info',
        title: 'Metas actualizadas',
        subtitle: 'TMB, TDEE, macros y agua recalculados.',
        createdAt: Date.now(),
      },
    ]);
  };

  const handleAddWater = (ml: number, updatedCustomGlassMl?: number) => {
    const safeMl = Math.round(Math.min(3000, Math.max(50, ml)));
    const day = state.days[todayStr] ? { ...state.days[todayStr] } : createEmptyDay(todayStr);
    const updatedDay: DayRecord = {
      ...day,
      waterEntries: [
        ...day.waterEntries,
        { id: createLocalId('water'), ml: safeMl, createdAt: Date.now() },
      ],
    };
    const withWater: AppState = {
      ...state,
      customGlassMl: updatedCustomGlassMl ?? state.customGlassMl,
      days: { ...state.days, [todayStr]: updatedDay },
    };
    const res = applyGamificationEvaluation(withWater, todayStr, XP_REWARDS.waterTap);
    setState(res.nextState);
    pushToasts(
      res.toasts.length > 0
        ? res.toasts
        : [
            {
              id: createLocalId('toast'),
              kind: 'water',
              title: `+${safeMl} ml registrados`,
              subtitle: `+${XP_REWARDS.waterTap} XP`,
              createdAt: Date.now(),
            },
          ]
    );
  };

  const handleUndoWater = () => {
    setState((prev) => {
      const day = prev.days[todayStr];
      if (!day || day.waterEntries.length === 0) return prev;
      const updatedDay: DayRecord = {
        ...day,
        waterEntries: day.waterEntries.slice(0, -1),
      };
      return {
        ...prev,
        days: { ...prev.days, [todayStr]: updatedDay },
      };
    });
  };

  const handleSaveMeal = (meal: MealRecord) => {
    const day = state.days[meal.date] ? { ...state.days[meal.date] } : createEmptyDay(meal.date);
    const updatedDay: DayRecord = {
      ...day,
      meals: [...day.meals, meal],
    };
    const withMeal: AppState = {
      ...state,
      days: { ...state.days, [meal.date]: updatedDay },
    };
    const bonus = meal.dishScore >= 85 ? XP_REWARDS.highScoreBonus : 0;
    const extraXp = XP_REWARDS.mealSaved + bonus;
    const res = applyGamificationEvaluation(withMeal, meal.date, extraXp);
    setState(res.nextState);
    pushToasts([
      {
        id: createLocalId('toast'),
        kind: 'xp',
        title: `Plato guardado (${meal.dishScore}/100)`,
        subtitle: `+${extraXp} XP${bonus > 0 ? ' (incluye bono Nota 85+)' : ''}`,
        createdAt: Date.now(),
      },
      ...res.toasts,
    ]);
    setActiveTab('home');
  };

  const handleUpdateMeal = (date: string, updatedMeal: MealRecord) => {
    setState((prev) => {
      const day = prev.days[date];
      if (!day) return prev;
      return {
        ...prev,
        days: {
          ...prev.days,
          [date]: {
            ...day,
            meals: day.meals.map((m) => (m.id === updatedMeal.id ? updatedMeal : m)),
          },
        },
      };
    });
    pushToasts([
      {
        id: createLocalId('toast'),
        kind: 'info',
        title: 'Comida actualizada',
        subtitle: `Nuevo total: ${updatedMeal.totals.kcal} kcal`,
        createdAt: Date.now(),
      },
    ]);
  };

  const handleDeleteMeal = (date: string, mealId: string) => {
    setState((prev) => {
      const day = prev.days[date];
      if (!day) return prev;
      return {
        ...prev,
        days: {
          ...prev.days,
          [date]: {
            ...day,
            meals: day.meals.filter((m) => m.id !== mealId),
          },
        },
      };
    });
  };

  const handleSaveCheckIn = (weightKg: number, energyLevel: 1 | 2 | 3 | 4 | 5) => {
    const day = state.days[todayStr] ? { ...state.days[todayStr] } : createEmptyDay(todayStr);
    const isFirstToday = !day.checkIn;
    const updatedDay: DayRecord = {
      ...day,
      checkIn: {
        date: todayStr,
        weightKg,
        energyLevel,
        updatedAt: Date.now(),
      },
    };
    const withCheckIn: AppState = {
      ...state,
      days: { ...state.days, [todayStr]: updatedDay },
    };
    const res = applyGamificationEvaluation(
      withCheckIn,
      todayStr,
      isFirstToday ? XP_REWARDS.checkIn : 0
    );
    setState(res.nextState);
    pushToasts(
      isFirstToday
        ? [
            {
              id: createLocalId('toast'),
              kind: 'xp',
              title: 'Check-in registrado',
              subtitle: `${weightKg} kg · Energía ${energyLevel}/5 · +${XP_REWARDS.checkIn} XP`,
              createdAt: Date.now(),
            },
            ...res.toasts,
          ]
        : [
            {
              id: createLocalId('toast'),
              kind: 'info',
              title: 'Check-in actualizado',
              subtitle: `${weightKg} kg · Energía ${energyLevel}/5`,
              createdAt: Date.now(),
            },
          ]
    );
  };

  const handleSaveNutritionPlan = (plan: PersonalNutritionPlan) => {
    setState((prev) => ({
      ...prev,
      nutritionPlan: plan,
      weeklySelectedOptionIds: [],
      shoppingList: (prev.shoppingList || []).filter((i) => i.custom),
    }));
    pushToasts([
      {
        id: createLocalId('toast'),
        kind: 'level',
        title: 'Plan nutricional guardado',
        subtitle: `${plan.targets.kcal} kcal · ${plan.targets.proteinG}g P · ${plan.targets.waterMl} ml`,
        createdAt: Date.now(),
      },
    ]);
  };

  const handleToggleClinicalTargets = (useClinical: boolean) => {
    setState((prev) => {
      if (!prev.nutritionPlan) return prev;
      return {
        ...prev,
        nutritionPlan: { ...prev.nutritionPlan, useClinicalTargets: useClinical },
      };
    });
    pushToasts([
      {
        id: createLocalId('toast'),
        kind: 'info',
        title: useClinical ? 'Metas del nutricionista activas' : 'Metas automáticas activas',
        subtitle: useClinical
          ? 'Inicio, agua y escáner siguen tu plan.'
          : 'Volviste a Mifflin-St Jeor.',
        createdAt: Date.now(),
      },
    ]);
  };

  const handleDeleteNutritionPlan = () => {
    setState((prev) => ({
      ...prev,
      nutritionPlan: null,
      weeklySelectedOptionIds: [],
      shoppingList: (prev.shoppingList || []).filter((i) => i.custom),
    }));
  };

  const handleToggleWeeklyOption = (optionId: string) => {
    setState((prev) => {
      const current = prev.weeklySelectedOptionIds || [];
      const exists = current.includes(optionId);
      const nextIds = exists ? current.filter((id) => id !== optionId) : [...current, optionId];
      const nextList = buildShoppingListFromPlan(prev.nutritionPlan, nextIds, prev.shoppingList || []);
      return {
        ...prev,
        weeklySelectedOptionIds: nextIds,
        shoppingList: nextList,
      };
    });
  };

  const handleSelectOnePerMealForWeek = () => {
    setState((prev) => {
      if (!prev.nutritionPlan) return prev;
      const autoIds = prev.nutritionPlan.sections
        .map((sec) => sec.options[0]?.id)
        .filter((id): id is string => Boolean(id));
      const nextList = buildShoppingListFromPlan(prev.nutritionPlan, autoIds, prev.shoppingList || []);
      return {
        ...prev,
        weeklySelectedOptionIds: autoIds,
        shoppingList: nextList,
      };
    });
    pushToasts([
      {
        id: createLocalId('toast'),
        kind: 'info',
        title: 'Lista semanal armada',
        subtitle: '1 opción por comida agregada a Compras.',
        createdAt: Date.now(),
      },
    ]);
  };

  const handleUpdateShoppingList = (nextList: ShoppingListItem[]) => {
    setState((prev) => ({
      ...prev,
      shoppingList: nextList,
    }));
  };

  const handleImportBackup = (restoredState: AppState) => {
    const normalized: AppState = {
      ...restoredState,
      profile: {
        ...restoredState.profile,
        onboardingCompleted: true,
      },
    };
    setState(normalized);
    pushToasts([
      {
        id: createLocalId('toast'),
        kind: 'info',
        title: 'Respaldo restaurado',
        subtitle: `Datos de ${normalized.profile.name || 'tu perfil'} cargados.`,
        createdAt: Date.now(),
      },
    ]);
  };

  const handleResetApp = () => {
    window.localStorage.clear();
    setState(createInitialAppState(todayStr));
    setActiveTab('home');
  };

  return (
    <div className="app-outer">
      <div className="app-shell">
        <ToastStack notifications={notifications} onDismiss={dismissToast} />

        <main className="app-main">
          {activeTab === 'home' && (
            <>
              {/* Top Greeting & Status Strip */}
              <header className="top-strip">
                <div className="greeting-block">
                  <p className="greeting-sub">{getGreetingByHour()}</p>
                  <h1 className="greeting-title">
                    {state.profile.name ? `Hola, ${state.profile.name}` : 'NutriFoto'}
                  </h1>
                </div>
                <div className="status-pills">
                  <span className="pill-metric pill-streak mono" title="Racha diaria">
                    <Flame size={14} />
                    {state.streak.currentStreak}d
                  </span>
                  <span className="pill-metric pill-shield mono" title="Escudos protectores">
                    <Shield size={14} />
                    {state.streak.shields}
                  </span>
                </div>
              </header>

              {targets.source === 'plan' && state.nutritionPlan && (
                <button
                  type="button"
                  className="pill-plan-active"
                  onClick={() => setActiveTab('plan')}
                >
                  <ClipboardList size={13} />
                  Plan activo: {state.nutritionPlan.regime || 'Nutricionista'} ({targets.targetKcal} kcal)
                </button>
              )}

              {apiMode === 'demo' && (
                <div className="pill-demo">
                  <Info size={13} />
                  Modo Demo IA activo (configura GEMINI_API_KEY en .env para Gemini real)
                </div>
              )}

              {/* XP & Level Strip */}
              <div className="xp-strip" aria-label={`Nivel ${levelInfo.level}`}>
                <div className="xp-strip-row">
                  <span className="xp-level-badge mono">NV. {levelInfo.level}</span>
                  <span className="xp-label-text">{levelInfo.title}</span>
                  <span className="mono" style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                    {levelInfo.currentLevelXp}/{levelInfo.nextLevelXp} XP
                  </span>
                </div>
                <div className="progress-track" style={{ height: '7px' }}>
                  <div
                    className="progress-fill"
                    style={{
                      width: `${levelInfo.percent}%`,
                      background: 'linear-gradient(90deg, #3B2418, #B86B1F)',
                    }}
                  />
                </div>
              </div>

              {/* Reactive Mascot */}
              <PetCompanion pet={petState} />

              {/* Calories & Macros */}
              <CalorieSummaryCard
                consumed={todayMacros}
                targets={targets}
                onScanClick={() => setActiveTab('scan')}
              />

              {/* Interactive Hydration Bottle */}
              <HydrationCard
                waterMl={todayWaterMl}
                waterTargetMl={targets.waterTargetMl}
                customGlassMl={state.customGlassMl}
                canUndo={todayRecord.waterEntries.length > 0}
                onAddWater={(ml, customMl) => handleAddWater(ml, customMl)}
                onUndoWater={handleUndoWater}
              />

              {/* 3 Daily Mini-Missions */}
              <DailyMissionsCard missions={todayMissions} />

              {/* Quick 1-Tap Check-in */}
              <QuickCheckInCard
                defaultWeightKg={state.profile.weightKg}
                existingCheckIn={todayRecord.checkIn}
                onSaveCheckIn={handleSaveCheckIn}
              />

              {/* Weekly Wrapped Banner */}
              <button
                type="button"
                className="wrapped-banner"
                onClick={() => setShowWrapped(true)}
              >
                <div>
                  <div style={{ fontSize: '0.7rem', fontWeight: 700, opacity: 0.88, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    Resumen Semanal
                  </div>
                  <div style={{ fontSize: '1rem', fontWeight: 800, marginTop: '2px' }}>
                    Ver mi Resumen Semanal Wrapped
                  </div>
                  <div style={{ fontSize: '0.74rem', opacity: 0.88, marginTop: '2px' }}>
                    Litros de agua, mejor plato, curva de peso y XP ganado.
                  </div>
                </div>
                <Sparkles size={24} color="#E8C07D" style={{ flexShrink: 0 }} />
              </button>

              <p className="disclaimer-note">
                Aviso: Las estimaciones nutricionales por foto son orientativas y educativas; no sustituyen una consulta médica o nutricional clínica.
              </p>
            </>
          )}

          {activeTab === 'plan' && (
            <NutritionPlanView
              todayStr={todayStr}
              goal={state.profile.goal}
              remainingKcal={Math.max(0, targets.targetKcal - todayMacros.kcal)}
              remainingProteinG={Math.max(0, targets.proteinG - todayMacros.protein)}
              pinRequired={pinRequired}
              plan={state.nutritionPlan || null}
              weeklySelectedOptionIds={state.weeklySelectedOptionIds || []}
              shoppingList={state.shoppingList || []}
              onSavePlan={handleSaveNutritionPlan}
              onToggleClinicalTargets={handleToggleClinicalTargets}
              onDeletePlan={handleDeleteNutritionPlan}
              onToggleWeeklyOption={handleToggleWeeklyOption}
              onSelectOnePerMealForWeek={handleSelectOnePerMealForWeek}
              onUpdateShoppingList={handleUpdateShoppingList}
              onLogMealFromPlan={handleSaveMeal}
            />
          )}

          {activeTab === 'history' && (
            <HistoryView
              selectedDate={historyDate}
              todayStr={todayStr}
              day={state.days[historyDate]}
              targets={targets}
              onSelectDate={setHistoryDate}
              onUpdateMeal={handleUpdateMeal}
              onDeleteMeal={handleDeleteMeal}
            />
          )}

          {activeTab === 'scan' && (
            <FoodScannerView
              date={todayStr}
              goal={state.profile.goal}
              targets={targets}
              pinRequired={pinRequired}
              planContext={planContextSummary}
              onSaveMeal={handleSaveMeal}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              state={state}
              apiMode={apiMode}
              pinRequired={pinRequired}
              onSaveProfile={handleSaveProfile}
              onImportBackup={handleImportBackup}
              onOpenWrapped={() => setShowWrapped(true)}
              onResetApp={handleResetApp}
            />
          )}
        </main>

        {/* Bottom Navigation Bar */}
        <nav className="bottom-nav" aria-label="Navegación principal">
          <button
            type="button"
            className={`nav-item ${activeTab === 'home' ? 'active' : ''}`}
            onClick={() => setActiveTab('home')}
          >
            <Home size={20} />
            Inicio
          </button>

          <button
            type="button"
            className={`nav-item ${activeTab === 'plan' ? 'active' : ''}`}
            onClick={() => setActiveTab('plan')}
          >
            <ClipboardList size={20} />
            Mi Plan
          </button>

          <button
            type="button"
            className="nav-scan-wrap"
            onClick={() => setActiveTab('scan')}
            aria-label="Escanear comida"
          >
            <span className="nav-scan-circle">
              <Camera size={23} />
            </span>
            Escanear
          </button>

          <button
            type="button"
            className={`nav-item ${activeTab === 'history' ? 'active' : ''}`}
            onClick={() => setActiveTab('history')}
          >
            <History size={20} />
            Historial
          </button>

          <button
            type="button"
            className={`nav-item ${activeTab === 'profile' ? 'active' : ''}`}
            onClick={() => setActiveTab('profile')}
          >
            <User size={20} />
            Perfil
          </button>
        </nav>

        {/* Onboarding Modal */}
        {!state.profile.onboardingCompleted && (
          <OnboardingModal
            initialProfile={state.profile}
            onComplete={handleCompleteOnboarding}
            onImportBackup={handleImportBackup}
          />
        )}

        {/* Weekly Wrapped Modal */}
        {showWrapped && (
          <WeeklyWrappedModal
            userName={state.profile.name}
            summary={weeklySummary}
            todayStr={todayStr}
            onClose={() => setShowWrapped(false)}
          />
        )}
      </div>
    </div>
  );
}
