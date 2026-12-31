import { useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  ChefHat,
  ClipboardList,
  Clock,
  Copy,
  FileText,
  Image as ImageIcon,
  Loader2,
  Lock,
  Plus,
  ShoppingCart,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { createLocalId } from '../domain/portionMath';
import {
  buildShoppingListFromPlan,
  createCustomShoppingItem,
  mapPlanSlotToMealSlot,
  SHOPPING_CATEGORY_LABELS,
  SHOPPING_CATEGORY_ORDER,
} from '../domain/shoppingList';
import {
  ApiError,
  fetchPlanBRecipesViaApi,
  getStoredAccessPin,
  parseNutritionPlanViaApi,
  setStoredAccessPin,
} from '../services/api';
import type {
  GoalType,
  MealRecord,
  PersonalNutritionPlan,
  PlanBRecipe,
  PlanMealOption,
  PlanSection,
  ShoppingCategory,
  ShoppingListItem,
} from '../types';
import { compressImageFile } from '../utils/imageCompressor';

interface NutritionPlanViewProps {
  todayStr: string;
  goal: GoalType;
  remainingKcal: number;
  remainingProteinG: number;
  pinRequired: boolean;
  plan: PersonalNutritionPlan | null;
  weeklySelectedOptionIds: string[];
  shoppingList: ShoppingListItem[];
  onSavePlan: (plan: PersonalNutritionPlan) => void;
  onToggleClinicalTargets: (useClinical: boolean) => void;
  onDeletePlan: () => void;
  onToggleWeeklyOption: (optionId: string) => void;
  onSelectOnePerMealForWeek: () => void;
  onUpdateShoppingList: (nextList: ShoppingListItem[]) => void;
  onLogMealFromPlan: (meal: MealRecord) => void;
}

const MAX_PDF_BYTES = 3_200_000; // ~3.2 MB keeps base64 safely under Vercel's 4.5 MB body cap

function readFileAsBase64DataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('No se pudo leer el archivo seleccionado.'));
    };
    reader.onerror = () => reject(new Error('Error al leer el archivo.'));
    reader.readAsDataURL(file);
  });
}

export function NutritionPlanView({
  todayStr,
  goal,
  remainingKcal,
  remainingProteinG,
  pinRequired,
  plan,
  weeklySelectedOptionIds,
  shoppingList,
  onSavePlan,
  onToggleClinicalTargets,
  onDeletePlan,
  onToggleWeeklyOption,
  onSelectOnePerMealForWeek,
  onUpdateShoppingList,
  onLogMealFromPlan,
}: NutritionPlanViewProps) {
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [subTab, setSubTab] = useState<'menu' | 'shopping'>('menu');
  const [showUploader, setShowUploader] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [accessPin, setAccessPin] = useState(() => getStoredAccessPin());
  const [showPinInput, setShowPinInput] = useState(pinRequired && !getStoredAccessPin());

  // Plan B Express state (per section)
  const [activePlanBSectionId, setActivePlanBSectionId] = useState<string | null>(null);
  const [availableIngredients, setAvailableIngredients] = useState('');
  const [isGeneratingPlanB, setIsGeneratingPlanB] = useState(false);
  const [planBError, setPlanBError] = useState('');
  const [planBRecipesBySection, setPlanBRecipesBySection] = useState<Record<string, PlanBRecipe[]>>(
    {}
  );

  // Shopping list manual add
  const [newItemName, setNewItemName] = useState('');
  const [newItemQty, setNewItemQty] = useState('');
  const [newItemCat, setNewItemCat] = useState<ShoppingCategory>('produce');
  const [copiedMsg, setCopiedMsg] = useState(false);

  const uncheckedCount = shoppingList.filter((i) => !i.checked).length;

  const handlePinChange = (val: string) => {
    setAccessPin(val);
    setStoredAccessPin(val);
  };

  const handlePdfSelected = async (file?: File | null) => {
    if (!file) return;
    setUploadError('');
    if (file.size > MAX_PDF_BYTES) {
      setUploadError(
        'Este PDF pesa más de 3.2 MB. Prueba exportándolo más liviano o sube fotos de las páginas.'
      );
      if (pdfInputRef.current) pdfInputRef.current.value = '';
      return;
    }

    setIsParsing(true);
    try {
      const dataUrl = await readFileAsBase64DataUrl(file);
      const parsed = await parseNutritionPlanViaApi({
        fileBase64: dataUrl,
        mimeType: 'application/pdf',
        fileName: file.name,
      });

      const savedPlan: PersonalNutritionPlan = {
        id: createLocalId('plan'),
        uploadedAt: Date.now(),
        sourceName: parsed.nutritionistName || file.name.replace(/\.pdf$/i, ''),
        useClinicalTargets: true,
        patientName: parsed.patientName,
        nutritionistName: parsed.nutritionistName,
        regime: parsed.regime,
        targetWeightRange: parsed.targetWeightRange,
        targets: parsed.targets,
        restrictions: parsed.restrictions,
        recommendations: parsed.recommendations,
        sections: parsed.sections,
        recipes: parsed.recipes,
      };
      onSavePlan(savedPlan);
      setShowUploader(false);
    } catch (err) {
      if (err instanceof ApiError && err.pinRequired) {
        setShowPinInput(true);
      }
      setUploadError(err instanceof Error ? err.message : 'No se pudo leer el PDF.');
    } finally {
      setIsParsing(false);
      if (pdfInputRef.current) pdfInputRef.current.value = '';
    }
  };

  const handlePhotoSelected = async (file?: File | null) => {
    if (!file) return;
    setUploadError('');
    setIsParsing(true);
    try {
      const compressed = await compressImageFile(file, { maxEdge: 1280, quality: 0.85 });
      const parsed = await parseNutritionPlanViaApi({
        fileBase64: compressed.dataUrl,
        mimeType: compressed.mimeType,
        fileName: file.name,
      });

      const savedPlan: PersonalNutritionPlan = {
        id: createLocalId('plan'),
        uploadedAt: Date.now(),
        sourceName: parsed.nutritionistName || 'Plan en foto',
        useClinicalTargets: true,
        patientName: parsed.patientName,
        nutritionistName: parsed.nutritionistName,
        regime: parsed.regime,
        targetWeightRange: parsed.targetWeightRange,
        targets: parsed.targets,
        restrictions: parsed.restrictions,
        recommendations: parsed.recommendations,
        sections: parsed.sections,
        recipes: parsed.recipes,
      };
      onSavePlan(savedPlan);
      setShowUploader(false);
    } catch (err) {
      if (err instanceof ApiError && err.pinRequired) {
        setShowPinInput(true);
      }
      setUploadError(err instanceof Error ? err.message : 'No se pudo leer la foto del plan.');
    } finally {
      setIsParsing(false);
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  };

  const handleLogOption = (section: PlanSection, option: PlanMealOption) => {
    const totals = option.estimatedTotals;
    const ingList = option.ingredients.map((ing) => {
      const grams = ing.grams && ing.grams > 0 ? ing.grams : 50;
      const share = option.ingredients.length > 0 ? 1 / option.ingredients.length : 1;
      const kcal = Math.round(totals.kcal * share);
      const protein = Math.round(totals.protein * share * 10) / 10;
      const carbs = Math.round(totals.carbs * share * 10) / 10;
      const fat = Math.round(totals.fat * share * 10) / 10;
      const fiber = Math.round(totals.fiber * share * 10) / 10;
      const factor = 100 / grams;
      return {
        id: createLocalId('ing'),
        name: `${ing.name} (${ing.quantity})`,
        grams,
        kcal,
        protein,
        carbs,
        fat,
        fiber,
        confidence: 0.9,
        kcalPer100g: kcal * factor,
        proteinPer100g: protein * factor,
        carbsPer100g: carbs * factor,
        fatPer100g: fat * factor,
        fiberPer100g: fiber * factor,
      };
    });

    const meal: MealRecord = {
      id: createLocalId('meal'),
      date: todayStr,
      createdAt: Date.now(),
      slot: mapPlanSlotToMealSlot(section.slot),
      dishName: option.title,
      dishScore: 90,
      microTip: `Cumpliste una opción de ${section.label} de tu plan nutricional.`,
      overallConfidence: 0.92,
      mode: 'manual',
      ingredients: ingList,
      totals: {
        grams: ingList.reduce((s, i) => s + i.grams, 0),
        kcal: totals.kcal,
        protein: totals.protein,
        carbs: totals.carbs,
        fat: totals.fat,
        fiber: totals.fiber,
      },
    };
    onLogMealFromPlan(meal);
  };

  const handleLogPlanBRecipe = (section: PlanSection, recipe: PlanBRecipe) => {
    const t = recipe.totals;
    const count = Math.max(1, recipe.ingredients.length);
    const ingList = recipe.ingredients.map((ing) => {
      const grams = ing.grams && ing.grams > 0 ? ing.grams : 50;
      const share = 1 / count;
      const kcal = Math.round(t.kcal * share);
      const protein = Math.round(t.protein * share * 10) / 10;
      const carbs = Math.round(t.carbs * share * 10) / 10;
      const fat = Math.round(t.fat * share * 10) / 10;
      const fiber = Math.round(t.fiber * share * 10) / 10;
      const factor = 100 / grams;
      return {
        id: createLocalId('ing'),
        name: `${ing.name} (${ing.quantity})`,
        grams,
        kcal,
        protein,
        carbs,
        fat,
        fiber,
        confidence: 0.86,
        kcalPer100g: kcal * factor,
        proteinPer100g: protein * factor,
        carbsPer100g: carbs * factor,
        fatPer100g: fat * factor,
        fiberPer100g: fiber * factor,
      };
    });

    const meal: MealRecord = {
      id: createLocalId('meal'),
      date: todayStr,
      createdAt: Date.now(),
      slot: mapPlanSlotToMealSlot(section.slot),
      dishName: `${recipe.title} (Plan B)`,
      dishScore: 86,
      microTip: recipe.whyItFits,
      overallConfidence: 0.88,
      mode: 'manual',
      ingredients: ingList,
      totals: {
        grams: ingList.reduce((s, i) => s + i.grams, 0),
        kcal: t.kcal,
        protein: t.protein,
        carbs: t.carbs,
        fat: t.fat,
        fiber: t.fiber,
      },
    };
    onLogMealFromPlan(meal);
  };

  const handleGeneratePlanB = async (section: PlanSection) => {
    setPlanBError('');
    setIsGeneratingPlanB(true);
    try {
      const avgKcal =
        section.options.length > 0
          ? section.options.reduce((s, o) => s + o.estimatedTotals.kcal, 0) / section.options.length
          : 400;
      const avgProt =
        section.options.length > 0
          ? section.options.reduce((s, o) => s + o.estimatedTotals.protein, 0) /
            section.options.length
          : 25;

      const data = await fetchPlanBRecipesViaApi({
        slot: section.slot,
        slotLabel: section.label,
        originalOptionTitle: section.options[0]?.title,
        targetMealKcal: Math.round(avgKcal),
        targetMealProteinG: Math.round(avgProt),
        availableIngredients: availableIngredients.trim() || undefined,
        restrictions: plan?.restrictions || [],
        goal,
        remainingKcal,
        remainingProteinG,
      });

      setPlanBRecipesBySection((prev) => ({
        ...prev,
        [section.id]: data.recipes,
      }));
    } catch (err) {
      if (err instanceof ApiError && err.pinRequired) {
        setShowPinInput(true);
      }
      setPlanBError(
        err instanceof Error ? err.message : 'No se pudieron generar recetas fáciles.'
      );
    } finally {
      setIsGeneratingPlanB(false);
    }
  };

  const handleToggleShoppingCheck = (itemId: string) => {
    onUpdateShoppingList(
      shoppingList.map((item) =>
        item.id === itemId ? { ...item, checked: !item.checked } : item
      )
    );
  };

  const handleDeleteShoppingItem = (itemId: string) => {
    onUpdateShoppingList(shoppingList.filter((item) => item.id !== itemId));
  };

  const handleAddManualShoppingItem = () => {
    if (!newItemName.trim()) return;
    const item = createCustomShoppingItem(newItemName, newItemQty, newItemCat);
    onUpdateShoppingList([...shoppingList, item]);
    setNewItemName('');
    setNewItemQty('');
  };

  const handleClearCheckedShopping = () => {
    onUpdateShoppingList(shoppingList.filter((i) => !i.checked));
  };

  const handleCopyShoppingList = async () => {
    const lines: string[] = ['Lista de Compras — NutriFoto'];
    for (const cat of SHOPPING_CATEGORY_ORDER) {
      const group = shoppingList.filter((i) => i.category === cat && !i.checked);
      if (group.length === 0) continue;
      lines.push(`\n${SHOPPING_CATEGORY_LABELS[cat]}:`);
      for (const item of group) {
        lines.push(`- [ ] ${item.name} (${item.quantity})`);
      }
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedMsg(true);
      window.setTimeout(() => setCopiedMsg(false), 2200);
    } catch {
      // Fallback ignored gracefully
    }
  };

  const handleSyncFromPlan = () => {
    if (!plan) return;
    const rebuilt = buildShoppingListFromPlan(plan, weeklySelectedOptionIds, shoppingList);
    onUpdateShoppingList(rebuilt);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div>
        <h1 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 800, letterSpacing: '-0.025em' }}>
          Mi Plan Nutricional
        </h1>
        <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          Digitaliza tu dieta, genera Plan B fácil y arma tu lista semanal.
        </p>
      </div>

      {/* Top Sub-tabs: Menú y Plan B | Compras */}
      <div className="segmented" role="tablist" aria-label="Secciones de Mi Plan">
        <button
          type="button"
          className={`segmented-btn ${subTab === 'menu' ? 'active' : ''}`}
          onClick={() => setSubTab('menu')}
        >
          Menú y Plan B
        </button>
        <button
          type="button"
          className={`segmented-btn ${subTab === 'shopping' ? 'active' : ''}`}
          onClick={() => setSubTab('shopping')}
        >
          Compras {uncheckedCount > 0 ? `(${uncheckedCount})` : ''}
        </button>
      </div>

      {subTab === 'menu' && (
        <>
          {/* Uploader Card (shown when no plan or when user clicks Cambiar) */}
          {(!plan || showUploader) && (
            <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="card-title-row">
                <div className="icon-chip" style={{ background: '#E9DCCB', color: '#3B2418' }}>
                  <FileText size={18} />
                </div>
                <div>
                  <h2 className="card-title">
                    {plan ? 'Cambiar Plan Nutricional' : 'Sube tu plan de nutricionista'}
                  </h2>
                  <p className="card-subtitle">
                    PDF o foto de tu hoja de dieta (se procesa y guarda solo en tu teléfono)
                  </p>
                </div>
              </div>

              {showPinInput && (
                <div className="field-group">
                  <label
                    className="field-label"
                    htmlFor="plan-pin-input"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                  >
                    <Lock size={13} /> PIN de acceso del grupo
                  </label>
                  <input
                    id="plan-pin-input"
                    type="password"
                    inputMode="numeric"
                    className="input input-sm mono"
                    placeholder="Ej: 2580"
                    value={accessPin}
                    onChange={(e) => handlePinChange(e.target.value)}
                  />
                </div>
              )}

              <input
                ref={pdfInputRef}
                type="file"
                accept="application/pdf,.pdf"
                style={{ display: 'none' }}
                aria-label="Subir plan nutricional en PDF"
                onChange={(e) => handlePdfSelected(e.target.files?.[0])}
              />
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                aria-label="Subir foto del plan nutricional"
                onChange={(e) => handlePhotoSelected(e.target.files?.[0])}
              />

              <div className="capture-grid">
                <button
                  type="button"
                  className="capture-tile"
                  disabled={isParsing}
                  onClick={() => pdfInputRef.current?.click()}
                >
                  <div className="icon-chip" style={{ background: '#E9DCCB', color: '#3B2418' }}>
                    <FileText size={19} />
                  </div>
                  Subir PDF (&lt;3.2 MB)
                </button>

                <button
                  type="button"
                  className="capture-tile"
                  disabled={isParsing}
                  onClick={() => photoInputRef.current?.click()}
                >
                  <div className="icon-chip" style={{ background: '#E3F0F5', color: '#257CA3' }}>
                    <ImageIcon size={19} />
                  </div>
                  Foto de la hoja
                </button>
              </div>

              {isParsing && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    padding: '10px',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                  }}
                >
                  <Loader2 size={17} className="spin" />
                  Leyendo tu plan completo con Gemini en alta precisión (~30–45 s)...
                </div>
              )}

              {uploadError && (
                <p style={{ margin: 0, fontSize: '0.76rem', fontWeight: 700, color: '#B83B3B' }}>
                  {uploadError}
                </p>
              )}

              {plan && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowUploader(false)}
                >
                  Cancelar
                </button>
              )}
            </section>
          )}

          {/* Active Plan View */}
          {plan && (
            <>
              {/* Plan Summary & Clinical Targets Switch */}
              <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                  <div style={{ minWidth: 0 }}>
                    {plan.regime && (
                      <span
                        className="xp-level-badge"
                        style={{ marginBottom: '4px', display: 'inline-flex' }}
                      >
                        {plan.regime}
                      </span>
                    )}
                    <h2 className="card-title" style={{ marginTop: '2px' }}>
                      {plan.sourceName}
                    </h2>
                    {plan.targetWeightRange && (
                      <p className="card-subtitle">Peso objetivo: {plan.targetWeightRange}</p>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ padding: '6px 9px', fontSize: '0.72rem' }}
                      onClick={() => setShowUploader(true)}
                    >
                      Cambiar
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-soft btn-sm"
                      style={{ padding: '6px 8px' }}
                      aria-label="Eliminar plan nutricional"
                      onClick={() => {
                        if (window.confirm('¿Eliminar tu plan nutricional guardado de este teléfono?')) {
                          onDeletePlan();
                        }
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <div className="totals-strip" style={{ marginTop: 0 }}>
                  <div className="total-chip">
                    <span className="total-chip-val mono">{plan.targets.kcal}</span>
                    <span className="total-chip-lbl">kcal</span>
                  </div>
                  <div className="total-chip">
                    <span className="total-chip-val mono" style={{ color: '#3B2418' }}>
                      {plan.targets.proteinG}g
                    </span>
                    <span className="total-chip-lbl">Prot</span>
                  </div>
                  <div className="total-chip">
                    <span className="total-chip-val mono" style={{ color: '#B86B1F' }}>
                      {plan.targets.carbsG}g
                    </span>
                    <span className="total-chip-lbl">Carb</span>
                  </div>
                  <div className="total-chip">
                    <span className="total-chip-val mono" style={{ color: '#7D5379' }}>
                      {plan.targets.fatG}g
                    </span>
                    <span className="total-chip-lbl">Gras</span>
                  </div>
                  <div className="total-chip">
                    <span className="total-chip-val mono" style={{ color: '#257CA3' }}>
                      {(plan.targets.waterMl / 1000).toFixed(1)}L
                    </span>
                    <span className="total-chip-lbl">Agua</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleClinicalTargets(!plan.useClinicalTargets)}
                  className={`plan-switch-row ${plan.useClinicalTargets ? 'active' : ''}`}
                  aria-pressed={plan.useClinicalTargets}
                >
                  <div style={{ textAlign: 'left', minWidth: 0 }}>
                    <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                      Usar metas de mi nutricionista
                    </div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                      {plan.useClinicalTargets
                        ? 'Activo en Inicio, Hidratación y Escáner'
                        : 'Usando cálculo automático Mifflin-St Jeor'}
                    </div>
                  </div>
                  <span className={`toggle-pill ${plan.useClinicalTargets ? 'on' : ''}`} aria-hidden="true">
                    <span className="toggle-knob" />
                  </span>
                </button>
              </section>

              {/* Meal Sections */}
              {plan.sections.map((section) => {
                const isPlanBOpen = activePlanBSectionId === section.id;
                const planBRecipes = planBRecipesBySection[section.id] || [];

                return (
                  <section
                    key={section.id}
                    className="card"
                    style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}
                  >
                    <div className="card-header" style={{ marginBottom: 0 }}>
                      <div className="card-title-row">
                        <div className="icon-chip" style={{ background: '#F7E8D0', color: '#B86B1F' }}>
                          <ClipboardList size={17} />
                        </div>
                        <div>
                          <h3 className="card-title">{section.label}</h3>
                          {section.commonNotes && (
                            <p className="card-subtitle" style={{ lineHeight: 1.3 }}>
                              {section.commonNotes}
                            </p>
                          )}
                        </div>
                      </div>
                      {section.suggestedTime && (
                        <span className="pill-metric mono" style={{ fontSize: '0.68rem', padding: '4px 8px' }}>
                          <Clock size={11} />
                          {section.suggestedTime}
                        </span>
                      )}
                    </div>

                    {section.options.map((option) => {
                      const inWeek = weeklySelectedOptionIds.includes(option.id);
                      return (
                        <div key={option.id} className="plan-option-card">
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                            <strong style={{ fontSize: '0.86rem', color: 'var(--text-primary)' }}>
                              {option.title}
                            </strong>
                            <span
                              className="mono"
                              style={{
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                color: 'var(--text-secondary)',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {option.estimatedTotals.kcal} kcal
                            </span>
                          </div>

                          <p
                            className="mono"
                            style={{ margin: 0, fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600 }}
                          >
                            P {option.estimatedTotals.protein}g · C {option.estimatedTotals.carbs}g · G{' '}
                            {option.estimatedTotals.fat}g · F {option.estimatedTotals.fiber}g
                          </p>

                          <ul className="plan-ing-list">
                            {option.ingredients.map((ing, idx) => (
                              <li key={idx}>
                                <span>{ing.name}</span> — <strong>{ing.quantity}</strong>
                              </li>
                            ))}
                          </ul>

                          <div style={{ display: 'flex', gap: '7px', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              style={{ flex: 1, padding: '8px 10px', fontSize: '0.76rem' }}
                              onClick={() => handleLogOption(section, option)}
                            >
                              <Check size={14} />
                              Comí esto (+XP)
                            </button>
                            <button
                              type="button"
                              className={`btn btn-sm ${inWeek ? 'btn-water-soft' : 'btn-secondary'}`}
                              style={{ padding: '8px 10px', fontSize: '0.76rem' }}
                              onClick={() => onToggleWeeklyOption(option.id)}
                            >
                              {inWeek ? <CheckCircle2 size={14} /> : <Plus size={14} />}
                              {inWeek ? 'En semana' : 'Semana'}
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    {/* Plan B Express Trigger */}
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm btn-block"
                      onClick={() => {
                        setPlanBError('');
                        setActivePlanBSectionId(isPlanBOpen ? null : section.id);
                      }}
                    >
                      <ChefHat size={15} />
                      {isPlanBOpen
                        ? 'Cerrar Plan B fácil'
                        : '¿No puedes hacer esto? Plan B fácil (≤15 min)'}
                    </button>

                    {isPlanBOpen && (
                      <div className="plan-b-drawer">
                        <div className="field-group">
                          <label className="field-label" htmlFor={`planb-input-${section.id}`}>
                            ¿Qué tienes en casa hoy? (opcional)
                          </label>
                          <input
                            id={`planb-input-${section.id}`}
                            type="text"
                            className="input input-sm"
                            placeholder="Ej: atún, huevo, arroz, tomate"
                            value={availableIngredients}
                            onChange={(e) => setAvailableIngredients(e.target.value)}
                          />
                        </div>

                        <button
                          type="button"
                          className="btn btn-primary btn-sm btn-block"
                          disabled={isGeneratingPlanB}
                          onClick={() => handleGeneratePlanB(section)}
                        >
                          {isGeneratingPlanB ? (
                            <>
                              <Loader2 size={15} className="spin" />
                              Creando recetas fáciles...
                            </>
                          ) : (
                            <>
                              <Sparkles size={15} />
                              Generar recetas muy fáciles
                            </>
                          )}
                        </button>

                        {planBError && (
                          <p style={{ margin: 0, fontSize: '0.75rem', fontWeight: 700, color: '#B83B3B' }}>
                            {planBError}
                          </p>
                        )}

                        {planBRecipes.map((recipe) => (
                          <div key={recipe.id} className="plan-b-recipe-card">
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                              <strong style={{ fontSize: '0.86rem', color: 'var(--text-primary)' }}>
                                {recipe.title}
                              </strong>
                              <span
                                className="pill-metric mono"
                                style={{ padding: '2px 7px', fontSize: '0.68rem', background: '#F7E8D0', color: '#8A4E16', borderColor: 'transparent' }}
                              >
                                ⏱ {recipe.prepMinutes} min
                              </span>
                            </div>

                            <p style={{ margin: 0, fontSize: '0.73rem', color: 'var(--text-secondary)' }}>
                              {recipe.whyItFits}
                            </p>

                            <p className="mono" style={{ margin: 0, fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                              {recipe.totals.kcal} kcal · P {recipe.totals.protein}g · C {recipe.totals.carbs}g · G{' '}
                              {recipe.totals.fat}g
                            </p>

                            <div className="preset-chips">
                              {recipe.ingredients.map((ing, idx) => (
                                <span
                                  key={idx}
                                  className="preset-chip"
                                  style={{ cursor: 'default', fontSize: '0.69rem', padding: '3px 8px' }}
                                >
                                  {ing.name} ({ing.quantity})
                                </span>
                              ))}
                            </div>

                            <ol className="plan-steps-list">
                              {recipe.steps.map((step, idx) => (
                                <li key={idx}>{step}</li>
                              ))}
                            </ol>

                            <button
                              type="button"
                              className="btn btn-primary btn-sm btn-block"
                              onClick={() => handleLogPlanBRecipe(section, recipe)}
                            >
                              <Check size={14} />
                              Registrar receta en mi día (+XP)
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}

              {/* PDF Extracted Recipes */}
              {plan.recipes.length > 0 && (
                <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div className="card-title-row">
                    <div className="icon-chip" style={{ background: '#E9DCCB', color: '#3B2418' }}>
                      <BookOpen size={17} />
                    </div>
                    <h2 className="card-title">Recetas de tu plan</h2>
                  </div>
                  {plan.recipes.map((rec) => (
                    <div key={rec.id} className="plan-option-card">
                      <strong style={{ fontSize: '0.86rem' }}>{rec.title}</strong>
                      <ul className="plan-ing-list">
                        {rec.ingredients.map((ing, i) => (
                          <li key={i}>{ing}</li>
                        ))}
                      </ul>
                      <ol className="plan-steps-list">
                        {rec.steps.map((st, i) => (
                          <li key={i}>{st}</li>
                        ))}
                      </ol>
                    </div>
                  ))}
                </section>
              )}

              {/* Restrictions & Recommendations */}
              {(plan.restrictions.length > 0 || plan.recommendations.length > 0) && (
                <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div className="card-title-row">
                    <div className="icon-chip" style={{ background: '#F9E3E1', color: '#B83B3B' }}>
                      <AlertTriangle size={17} />
                    </div>
                    <h2 className="card-title">Indicaciones del nutricionista</h2>
                  </div>

                  {plan.restrictions.length > 0 && (
                    <div>
                      <span className="field-label" style={{ color: '#B83B3B' }}>Evitar / Restringir</span>
                      <ul className="plan-ing-list" style={{ marginTop: '4px' }}>
                        {plan.restrictions.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {plan.recommendations.length > 0 && (
                    <div>
                      <span className="field-label">Recomendaciones</span>
                      <ul className="plan-ing-list" style={{ marginTop: '4px' }}>
                        {plan.recommendations.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>
              )}
            </>
          )}
        </>
      )}

      {/* Shopping List Sub-tab */}
      {subTab === 'shopping' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div className="card-title-row">
              <div className="icon-chip" style={{ background: '#E9DCCB', color: '#3B2418' }}>
                <ShoppingCart size={18} />
              </div>
              <div>
                <h2 className="card-title">Lista de compras semanal</h2>
                <p className="card-subtitle">
                  {weeklySelectedOptionIds.length} opciones de tu plan seleccionadas
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '7px', flexWrap: 'wrap' }}>
              {plan && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    if (weeklySelectedOptionIds.length === 0) {
                      onSelectOnePerMealForWeek();
                    } else {
                      handleSyncFromPlan();
                    }
                  }}
                >
                  <Sparkles size={14} />
                  {weeklySelectedOptionIds.length === 0
                    ? 'Armar semana automática'
                    : 'Actualizar desde plan'}
                </button>
              )}
              {shoppingList.length > 0 && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleCopyShoppingList}
                >
                  <Copy size={14} />
                  {copiedMsg ? '¡Copiada!' : 'Copiar lista'}
                </button>
              )}
              {shoppingList.some((i) => i.checked) && (
                <button
                  type="button"
                  className="btn btn-danger-soft btn-sm"
                  onClick={handleClearCheckedShopping}
                >
                  Limpiar comprados
                </button>
              )}
            </div>
          </section>

          {/* Add Manual Item */}
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span className="field-label">Agregar ítem extra</span>
            <input
              type="text"
              className="input input-sm"
              placeholder="Ej: Avena, limones, yogur natural..."
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
            />
            <div className="form-grid-2">
              <input
                type="text"
                className="input input-sm"
                placeholder="Cant. (ej: 1 kg)"
                value={newItemQty}
                onChange={(e) => setNewItemQty(e.target.value)}
              />
              <select
                className="select input-sm"
                value={newItemCat}
                onChange={(e) => setNewItemCat(e.target.value as ShoppingCategory)}
                aria-label="Categoría del producto"
              >
                {SHOPPING_CATEGORY_ORDER.map((cat) => (
                  <option key={cat} value={cat}>
                    {SHOPPING_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={!newItemName.trim()}
              onClick={handleAddManualShoppingItem}
            >
              <Plus size={14} /> Agregar a la lista
            </button>
          </section>

          {shoppingList.length === 0 ? (
            <div className="card empty-state">
              <ShoppingCart size={28} color="#A8917F" />
              <p style={{ margin: 0, fontWeight: 700, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                Tu lista semanal está vacía
              </p>
              <p style={{ margin: 0, fontSize: '0.78rem' }}>
                Toca «+ Semana» en las opciones de Menú y Plan B o pulsa «Armar semana automática».
              </p>
            </div>
          ) : (
            SHOPPING_CATEGORY_ORDER.map((cat) => {
              const items = shoppingList.filter((i) => i.category === cat);
              if (items.length === 0) return null;
              return (
                <section key={cat} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <h3 style={{ margin: 0, fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-secondary)' }}>
                    {SHOPPING_CATEGORY_LABELS[cat]}
                  </h3>
                  {items.map((item) => (
                    <div key={item.id} className={`shop-item ${item.checked ? 'checked' : ''}`}>
                      <button
                        type="button"
                        className="shop-check-btn"
                        onClick={() => handleToggleShoppingCheck(item.id)}
                        aria-pressed={item.checked}
                      >
                        <span className="mission-check" style={{ width: '22px', height: '22px' }}>
                          {item.checked && <Check size={13} strokeWidth={3} />}
                        </span>
                        <div style={{ textAlign: 'left', minWidth: 0 }}>
                          <div className="shop-name">{item.name}</div>
                          <div className="shop-qty mono">{item.quantity}</div>
                        </div>
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-soft btn-sm"
                        style={{ padding: '6px' }}
                        onClick={() => handleDeleteShoppingItem(item.id)}
                        aria-label={`Quitar ${item.name}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </section>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
