import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Image as ImageIcon,
  Info,
  Lightbulb,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  buildCustomIngredient,
  buildIngredientFromPreset,
  calculateMealTotals,
  createEditableIngredient,
  createLocalId,
  QUICK_INGREDIENT_PRESETS,
  updateIngredientGrams,
} from '../domain/portionMath';
import {
  analyzeMealViaApi,
  ApiError,
  getStoredAccessPin,
  setStoredAccessPin,
} from '../services/api';
import type {
  AnalysisPrecision,
  DietTargets,
  EditableIngredient,
  GoalType,
  MealRecord,
  MealSlot,
} from '../types';
import { inferMealSlotByHour } from '../utils/dateUtils';
import { compressImageFile, type CompressedImageResult } from '../utils/imageCompressor';

interface FoodScannerViewProps {
  date: string;
  goal: GoalType;
  targets: DietTargets;
  pinRequired?: boolean;
  planContext?: string;
  onSaveMeal: (meal: MealRecord) => void;
}

const SLOT_LABELS: Array<{ id: MealSlot; label: string }> = [
  { id: 'breakfast', label: 'Desayuno' },
  { id: 'lunch', label: 'Almuerzo' },
  { id: 'dinner', label: 'Cena' },
  { id: 'snack', label: 'Snack' },
];

interface DraftAnalysis {
  mode: 'gemini' | 'demo';
  demoNotice?: string;
  dishName: string;
  dishScore: number;
  microTip: string;
  overallConfidence: number;
  ingredients: EditableIngredient[];
}

export function FoodScannerView({
  date,
  goal,
  targets,
  pinRequired = false,
  planContext,
  onSaveMeal,
}: FoodScannerViewProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [slot, setSlot] = useState<MealSlot>(() => inferMealSlotByHour());
  const [context, setContext] = useState('');
  const [precision, setPrecision] = useState<AnalysisPrecision>(() => {
    try {
      return window.localStorage.getItem('nutrifoto_scan_precision') === 'detailed'
        ? 'detailed'
        : 'fast';
    } catch {
      return 'fast';
    }
  });
  const [accessPin, setAccessPin] = useState(() => getStoredAccessPin());
  const [showPinInput, setShowPinInput] = useState(pinRequired);
  const [compressed, setCompressed] = useState<CompressedImageResult | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isReanalyzing, setIsReanalyzing] = useState(false);
  const [isSlowWakeup, setIsSlowWakeup] = useState(false);
  const [correctionText, setCorrectionText] = useState('');
  const [error, setError] = useState('');
  const [analysis, setAnalysis] = useState<DraftAnalysis | null>(null);

  useEffect(() => {
    if (pinRequired) setShowPinInput(true);
  }, [pinRequired]);

  useEffect(() => {
    if (!isAnalyzing) {
      setIsSlowWakeup(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setIsSlowWakeup(true);
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [isAnalyzing]);

  const handlePinChange = (value: string) => {
    setAccessPin(value);
    setStoredAccessPin(value);
  };

  const handlePrecisionChange = (next: AnalysisPrecision) => {
    setPrecision(next);
    try {
      window.localStorage.setItem('nutrifoto_scan_precision', next);
    } catch {
      // Ignore storage errors gracefully
    }
  };

  const [showAddIngredient, setShowAddIngredient] = useState(false);
  const [customIngName, setCustomIngName] = useState('');
  const [customIngGrams, setCustomIngGrams] = useState('100');
  const [customIngKcal, setCustomIngKcal] = useState('120');
  const [customIngProtein, setCustomIngProtein] = useState('4');

  const handleFileSelected = async (file?: File | null) => {
    if (!file) return;
    setError('');
    setIsCompressing(true);
    setAnalysis(null);
    try {
      const result = await compressImageFile(file, { maxEdge: 1024, quality: 0.85 });
      setCompressed(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo procesar la foto.');
    } finally {
      setIsCompressing(false);
    }
  };

  const handleUseSamplePlate = async () => {
    setError('');
    setIsCompressing(true);
    setAnalysis(null);
    try {
      const resp = await fetch('/sample-plate.jpg');
      if (!resp.ok) throw new Error('No se encontró la foto de ejemplo.');
      const blob = await resp.blob();
      const result = await compressImageFile(blob, { maxEdge: 1024, quality: 0.85 });
      setCompressed(result);
      if (!context.trim()) {
        setContext('pollo al horno sin piel con arroz y ensalada, comida casera boliviana');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar la foto de ejemplo.');
    } finally {
      setIsCompressing(false);
    }
  };

  const runAnalysis = async (overrideContext?: string, isCorrection = false) => {
    if (!compressed) {
      setError('Primero toma o selecciona una fotografía de tu comida.');
      return;
    }
    setError('');
    if (isCorrection) setIsReanalyzing(true);
    else setIsAnalyzing(true);
    try {
      const data = await analyzeMealViaApi({
        imageBase64: compressed.dataUrl,
        mimeType: compressed.mimeType,
        context: (overrideContext ?? context).trim() || undefined,
        planContext,
        goal,
        targetKcal: targets.targetKcal,
        precision,
      });

      setAnalysis({
        mode: data.mode,
        demoNotice: data.demoNotice,
        dishName: data.dishName,
        dishScore: data.dishScore,
        microTip: data.microTip,
        overallConfidence: data.overallConfidence,
        ingredients: data.ingredients.map((item) => createEditableIngredient(item)),
      });
      if (isCorrection) {
        setCorrectionText('');
      }
    } catch (err) {
      if (err instanceof ApiError && err.pinRequired) {
        setShowPinInput(true);
      }
      setError(err instanceof Error ? err.message : 'No se pudo analizar el plato.');
    } finally {
      if (isCorrection) setIsReanalyzing(false);
      else setIsAnalyzing(false);
    }
  };

  const handleAnalyze = () => runAnalysis(undefined, false);

  const handleCorrection = () => {
    const clean = correctionText.trim();
    if (!clean) return;
    setContext(clean);
    void runAnalysis(`CORRECCIÓN DEL USUARIO (OBLIGATORIA): ${clean}`, true);
  };

  const handleUpdateGrams = (id: string, grams: number) => {
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        ingredients: prev.ingredients.map((item) =>
          item.id === id ? updateIngredientGrams(item, grams) : item
        ),
      };
    });
  };

  const handleRemoveIngredient = (id: string) => {
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        ingredients: prev.ingredients.filter((item) => item.id !== id),
      };
    });
  };

  const handleAddPreset = (presetIndex: number) => {
    const preset = QUICK_INGREDIENT_PRESETS[presetIndex];
    if (!preset) return;
    setAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        ingredients: [...prev.ingredients, buildIngredientFromPreset(preset)],
      };
    });
    setShowAddIngredient(false);
  };

  const handleAddCustomIngredient = () => {
    const clean = customIngName.trim();
    if (!clean) return;
    const ing = buildCustomIngredient({
      name: clean,
      grams: Number(customIngGrams) || 100,
      kcal: Number(customIngKcal) || 0,
      protein: Number(customIngProtein) || 0,
    });
    setAnalysis((prev) => {
      if (!prev) return prev;
      return { ...prev, ingredients: [...prev.ingredients, ing] };
    });
    setCustomIngName('');
    setShowAddIngredient(false);
  };

  const handleSave = () => {
    if (!analysis || analysis.ingredients.length === 0) {
      setError('Añade al menos un ingrediente antes de guardar.');
      return;
    }

    const totals = calculateMealTotals(analysis.ingredients);
    const meal: MealRecord = {
      id: createLocalId('meal'),
      date,
      createdAt: Date.now(),
      slot,
      dishName: analysis.dishName.trim() || 'Plato escaneado',
      dishScore: analysis.dishScore,
      microTip: analysis.microTip,
      overallConfidence: analysis.overallConfidence,
      context: context.trim() || undefined,
      thumbnailDataUrl: compressed?.thumbnailDataUrl,
      mode: analysis.mode,
      ingredients: analysis.ingredients,
      totals,
    };

    onSaveMeal(meal);
  };

  const totals = analysis ? calculateMealTotals(analysis.ingredients) : null;
  const scoreColor = !analysis
    ? '#4E7A5B'
    : analysis.dishScore >= 80
      ? '#4E7A5B'
      : analysis.dishScore >= 60
        ? '#B86B1F'
        : '#B83B3B';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div>
        <h1 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 800, letterSpacing: '-0.025em' }}>
          Escáner Nutricional
        </h1>
        <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          Toma una foto, revisa la Nota del Plato y ajusta gramos al instante.
        </p>
      </div>

      {/* Meal Slot Selector */}
      <div className="segmented segmented-4" role="tablist" aria-label="Horario de comida">
        {SLOT_LABELS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`segmented-btn ${slot === item.id ? 'active' : ''}`}
            onClick={() => setSlot(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Capture Card */}
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          style={{ display: 'none' }}
          onChange={(e) => handleFileSelected(e.target.files?.[0])}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          aria-label="Subir foto de comida desde galería"
          onChange={(e) => handleFileSelected(e.target.files?.[0])}
        />

        <div className="capture-grid">
          <button
            type="button"
            className="capture-tile"
            onClick={() => cameraInputRef.current?.click()}
          >
            <div className="icon-chip" style={{ background: '#E9DCCB', color: '#3B2418' }}>
              <Camera size={19} />
            </div>
            Cámara trasera
          </button>

          <button
            type="button"
            className="capture-tile"
            onClick={() => galleryInputRef.current?.click()}
          >
            <div className="icon-chip" style={{ background: '#E3F0F5', color: '#257CA3' }}>
              <ImageIcon size={19} />
            </div>
            Subir de galería
          </button>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm btn-block"
          onClick={handleUseSamplePlate}
        >
          <Sparkles size={15} />
          Probar con foto de ejemplo (Pollo con arroz)
        </button>

        {isCompressing && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '12px', color: 'var(--text-secondary)', fontSize: '0.84rem', fontWeight: 700 }}>
            <Loader2 size={18} className="spin" />
            Optimizando imagen para subida rápida...
          </div>
        )}

        {compressed && (
          <div className="preview-box">
            <img src={compressed.dataUrl} alt="Vista previa del plato" className="preview-img" />
            <span className="preview-badge mono">
              {compressed.width}×{compressed.height} · {Math.round(compressed.sizeBytes / 1024)} KB
            </span>
          </div>
        )}

        <div className="field-group">
          <label className="field-label" htmlFor="meal-context-input">
            Contexto opcional (mejora la precisión)
          </label>
          <input
            id="meal-context-input"
            type="text"
            className="input"
            placeholder="Ej: pollo al horno sin piel con arroz, comida casera boliviana"
            maxLength={220}
            value={context}
            onChange={(e) => setContext(e.target.value)}
          />
        </div>

        {showPinInput && (
          <div className="field-group">
            <label
              className="field-label"
              htmlFor="scanner-pin-input"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
            >
              <Lock size={13} /> PIN de acceso del grupo (se guarda en tu teléfono)
            </label>
            <input
              id="scanner-pin-input"
              type="password"
              inputMode="numeric"
              className="input mono"
              placeholder="Ej: 2580"
              maxLength={24}
              value={accessPin}
              onChange={(e) => handlePinChange(e.target.value)}
            />
          </div>
        )}

        {error && (
          <p style={{ margin: 0, fontSize: '0.78rem', fontWeight: 700, color: '#B83B3B' }}>
            {error}
          </p>
        )}

        <div className="field-group">
          <span className="field-label">Modo de análisis IA</span>
          <div className="segmented" role="radiogroup" aria-label="Modo de análisis IA">
            <button
              type="button"
              role="radio"
              aria-checked={precision === 'fast'}
              className={`segmented-btn ${precision === 'fast' ? 'active' : ''}`}
              onClick={() => handlePrecisionChange('fast')}
            >
              ⚡ Rápido (~4 s)
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={precision === 'detailed'}
              className={`segmented-btn ${precision === 'detailed' ? 'active' : ''}`}
              onClick={() => handlePrecisionChange('detailed')}
            >
              🎯 Preciso (~15 s)
            </button>
          </div>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 500 }}>
            {precision === 'fast'
              ? 'Ideal para snacks, desayunos y comidas del día a día.'
              : 'Mayor detalle en salsas, aceites y platos caseros complejos.'}
          </span>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-block"
          onClick={handleAnalyze}
          disabled={!compressed || isAnalyzing}
        >
          {isAnalyzing ? (
            <>
              <Loader2 size={17} className="spin" />
              {isSlowWakeup
                ? 'Analizando detalles del plato con Gemini...'
                : precision === 'detailed'
                  ? 'Analizando al detalle (~15 s)...'
                  : 'Analizando plato (~4 s)...'}
            </>
          ) : (
            <>
              <Sparkles size={17} />
              Analizar plato con IA
            </>
          )}
        </button>
      </section>

      {/* Analysis Result & Interactive Portion Editor */}
      {analysis && totals && (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }} aria-label="Resultado del análisis nutricional">
          {analysis.mode === 'demo' && analysis.demoNotice && (
            <div className="demo-alert" role="note">
              <Info size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
              <span>{analysis.demoNotice}</span>
            </div>
          )}

          <div className="score-hero">
            <div
              className="score-badge-circle"
              style={{ color: scoreColor, backgroundColor: `${scoreColor}14` }}
              aria-label={`Nota del plato ${analysis.dishScore} sobre 100`}
            >
              <span className="score-num mono">{analysis.dishScore}</span>
              <span className="score-max mono">/100</span>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <input
                type="text"
                className="input input-sm"
                style={{ fontWeight: 800, fontSize: '0.94rem', marginBottom: '5px' }}
                value={analysis.dishName}
                onChange={(e) => setAnalysis((prev) => (prev ? { ...prev, dishName: e.target.value } : prev))}
                aria-label="Nombre del plato"
              />
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                <span className="pill-metric mono" style={{ padding: '3px 8px', fontSize: '0.7rem' }}>
                  Confianza {Math.round(analysis.overallConfidence * 100)}%
                </span>
                {analysis.overallConfidence < 0.72 && (
                  <span
                    className="pill-metric"
                    style={{
                      padding: '3px 8px',
                      fontSize: '0.7rem',
                      background: 'var(--amber-soft)',
                      borderColor: '#DEC192',
                      color: '#6B4217',
                    }}
                  >
                    Verifica el alimento
                  </span>
                )}
                <span className="pill-metric" style={{ padding: '3px 8px', fontSize: '0.7rem', color: scoreColor }}>
                  Nota del Plato
                </span>
              </div>
            </div>
          </div>

          <div className="micro-tip-box">
            <Lightbulb size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
            <span>{analysis.microTip}</span>
          </div>

          {/* 1-Tap AI Correction Bar */}
          <div
            style={{
              background: 'var(--bg-inset)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '13px',
              padding: '9px 10px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            <label
              htmlFor="meal-correction-input"
              style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-secondary)' }}
            >
              ¿No es este alimento? Corregir y re-analizar
            </label>
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              <input
                id="meal-correction-input"
                type="text"
                className="input input-sm"
                placeholder="Ej: es queso criollo, no pan"
                maxLength={140}
                value={correctionText}
                onChange={(e) => setCorrectionText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && correctionText.trim() && !isReanalyzing) {
                    e.preventDefault();
                    handleCorrection();
                  }
                }}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleCorrection}
                disabled={!correctionText.trim() || isReanalyzing}
                style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
              >
                {isReanalyzing ? (
                  <Loader2 size={14} className="spin" />
                ) : (
                  <RefreshCw size={14} />
                )}
                Corregir
              </button>
            </div>
          </div>

          {/* Live Totals Strip */}
          <div className="totals-strip" aria-live="polite">
            <div className="total-chip">
              <span className="total-chip-val mono">{totals.kcal}</span>
              <span className="total-chip-lbl">kcal</span>
            </div>
            <div className="total-chip">
              <span className="total-chip-val mono" style={{ color: '#3B2418' }}>{totals.protein}g</span>
              <span className="total-chip-lbl">Prot</span>
            </div>
            <div className="total-chip">
              <span className="total-chip-val mono" style={{ color: '#B86B1F' }}>{totals.carbs}g</span>
              <span className="total-chip-lbl">Carb</span>
            </div>
            <div className="total-chip">
              <span className="total-chip-val mono" style={{ color: '#7D5379' }}>{totals.fat}g</span>
              <span className="total-chip-lbl">Gras</span>
            </div>
            <div className="total-chip">
              <span className="total-chip-val mono" style={{ color: '#4E7A5B' }}>{totals.fiber}g</span>
              <span className="total-chip-lbl">Fibra</span>
            </div>
          </div>

          {/* Editable Ingredients */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '0.86rem', fontWeight: 800 }}>
                Ingredientes ({analysis.ingredients.length})
              </h3>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                Edita gramos y recalcula al instante
              </span>
            </div>

            {analysis.ingredients.map((item) => (
              <div className="ingredient-item" key={item.id}>
                <div className="ingredient-top">
                  <div style={{ minWidth: 0 }}>
                    <p className="ingredient-name">{item.name}</p>
                    <p className="ingredient-meta mono">
                      {item.kcal}{'\u00A0'}kcal · P{'\u00A0'}{item.protein}g · C{'\u00A0'}{item.carbs}g · G{'\u00A0'}{item.fat}g · F{'\u00A0'}{item.fiber}g
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-danger-soft btn-sm"
                    style={{ padding: '6px' }}
                    onClick={() => handleRemoveIngredient(item.id)}
                    aria-label={`Eliminar ${item.name}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                <div className="ingredient-controls">
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                    Conf. {Math.round(item.confidence * 100)}%
                  </span>
                  <div className="gram-editor">
                    <button
                      type="button"
                      className="gram-step-btn"
                      onClick={() => handleUpdateGrams(item.id, Math.max(0, item.grams - 10))}
                      aria-label={`Restar 10 gramos a ${item.name}`}
                    >
                      −10g
                    </button>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={3000}
                      className="input gram-input mono"
                      aria-label={`Gramos de ${item.name}`}
                      value={item.grams}
                      onChange={(e) => handleUpdateGrams(item.id, Number(e.target.value))}
                    />
                    <button
                      type="button"
                      className="gram-step-btn"
                      onClick={() => handleUpdateGrams(item.id, item.grams + 10)}
                      aria-label={`Sumar 10 gramos a ${item.name}`}
                    >
                      +10g
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Add Ingredient Drawer */}
          <button
            type="button"
            className="btn btn-secondary btn-sm btn-block"
            onClick={() => setShowAddIngredient((prev) => !prev)}
          >
            <Plus size={15} />
            {showAddIngredient ? 'Cerrar añadir ingrediente' : 'Agregar ingrediente'}
          </button>

          {showAddIngredient && (
            <div
              style={{
                background: 'var(--bg-inset)',
                borderRadius: '14px',
                padding: '11px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <span className="field-label">Atajos rápidos</span>
              <div className="preset-chips">
                {QUICK_INGREDIENT_PRESETS.map((preset, idx) => (
                  <button
                    key={preset.name}
                    type="button"
                    className="preset-chip"
                    onClick={() => handleAddPreset(idx)}
                  >
                    + {preset.name} ({preset.defaultGrams}g)
                  </button>
                ))}
              </div>

              <span className="field-label" style={{ marginTop: '4px' }}>O añadir personalizado</span>
              <input
                type="text"
                className="input input-sm"
                placeholder="Ej: Llajwa casera"
                value={customIngName}
                onChange={(e) => setCustomIngName(e.target.value)}
              />
              <div className="form-grid-3">
                <input
                  type="number"
                  className="input input-sm mono"
                  placeholder="g"
                  value={customIngGrams}
                  onChange={(e) => setCustomIngGrams(e.target.value)}
                  aria-label="Gramos personalizados"
                />
                <input
                  type="number"
                  className="input input-sm mono"
                  placeholder="kcal"
                  value={customIngKcal}
                  onChange={(e) => setCustomIngKcal(e.target.value)}
                  aria-label="Calorías personalizadas"
                />
                <input
                  type="number"
                  className="input input-sm mono"
                  placeholder="Prot g"
                  value={customIngProtein}
                  onChange={(e) => setCustomIngProtein(e.target.value)}
                  aria-label="Proteína personalizada"
                />
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleAddCustomIngredient}
                disabled={!customIngName.trim()}
              >
                Añadir al plato
              </button>
            </div>
          )}

          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={handleSave}
          >
            <Check size={18} />
            Guardar en {SLOT_LABELS.find((s) => s.id === slot)?.label} (+XP)
          </button>
        </section>
      )}

      <p className="disclaimer-note">
        Las estimaciones nutricionales por foto son orientativas y no sustituyen evaluación médica o nutricional profesional.
      </p>
    </div>
  );
}
