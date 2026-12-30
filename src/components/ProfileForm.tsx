import { useState } from 'react';
import { Droplets, Flame, Sparkles } from 'lucide-react';
import {
  ACTIVITY_LABELS,
  calculateDietTargets,
  GOAL_LABELS,
} from '../domain/dietCalculator';
import type { ActivityLevel, GoalType, Sex, UserProfile } from '../types';

interface ProfileFormProps {
  initialProfile: UserProfile;
  submitLabel: string;
  onSubmit: (profile: UserProfile) => void;
}

export function ProfileForm({ initialProfile, submitLabel, onSubmit }: ProfileFormProps) {
  const [name, setName] = useState(initialProfile.name || '');
  const [sex, setSex] = useState<Sex>(initialProfile.sex);
  const [age, setAge] = useState(String(initialProfile.age || 23));
  const [weightKg, setWeightKg] = useState(String(initialProfile.weightKg || 72));
  const [heightCm, setHeightCm] = useState(String(initialProfile.heightCm || 175));
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(initialProfile.activityLevel);
  const [goal, setGoal] = useState<GoalType>(initialProfile.goal);
  const [useCustomWater, setUseCustomWater] = useState(Boolean(initialProfile.customWaterMl));
  const [customWaterDraft, setCustomWaterDraft] = useState(
    String(initialProfile.customWaterMl || Math.round((initialProfile.weightKg || 72) * 35))
  );
  const [error, setError] = useState('');

  const parsedAge = Number(age) || 23;
  const parsedWeight = Number(weightKg) || 70;
  const parsedHeight = Number(heightCm) || 170;
  const parsedCustomWater = useCustomWater ? Number(customWaterDraft) || null : null;

  const previewTargets = calculateDietTargets({
    sex,
    age: parsedAge,
    weightKg: parsedWeight,
    heightCm: parsedHeight,
    activityLevel,
    goal,
    customWaterMl: parsedCustomWater,
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Escribe tu nombre o alias para personalizar tu plan.');
      return;
    }
    if (!Number.isFinite(parsedAge) || parsedAge < 12 || parsedAge > 100) {
      setError('Ingresa una edad válida (12–100 años).');
      return;
    }
    if (!Number.isFinite(parsedWeight) || parsedWeight < 30 || parsedWeight > 250) {
      setError('Ingresa un peso válido en kg (30–250).');
      return;
    }
    if (!Number.isFinite(parsedHeight) || parsedHeight < 120 || parsedHeight > 230) {
      setError('Ingresa una estatura válida en cm (120–230).');
      return;
    }
    if (useCustomWater && (!parsedCustomWater || parsedCustomWater < 1000 || parsedCustomWater > 7000)) {
      setError('La meta personalizada de agua debe estar entre 1000 y 7000 ml.');
      return;
    }

    setError('');
    onSubmit({
      ...initialProfile,
      name: cleanName,
      sex,
      age: Math.round(parsedAge),
      weightKg: Math.round(parsedWeight * 10) / 10,
      heightCm: Math.round(parsedHeight),
      activityLevel,
      goal,
      customWaterMl: useCustomWater && parsedCustomWater ? Math.round(parsedCustomWater) : null,
      onboardingCompleted: true,
    });
  };

  return (
    <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div className="field-group">
        <label className="field-label" htmlFor="profile-name">
          Nombre o alias
        </label>
        <input
          id="profile-name"
          type="text"
          className="input"
          placeholder="Ej: Adrián"
          maxLength={32}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      <div className="field-group">
        <span className="field-label">Sexo biológico (para Mifflin-St Jeor)</span>
        <div className="segmented">
          <button
            type="button"
            className={`segmented-btn ${sex === 'male' ? 'active' : ''}`}
            onClick={() => setSex('male')}
          >
            Hombre
          </button>
          <button
            type="button"
            className={`segmented-btn ${sex === 'female' ? 'active' : ''}`}
            onClick={() => setSex('female')}
          >
            Mujer
          </button>
        </div>
      </div>

      <div className="form-grid-3">
        <div className="field-group">
          <label className="field-label" htmlFor="profile-age">Edad</label>
          <input
            id="profile-age"
            type="number"
            inputMode="numeric"
            className="input mono"
            min={12}
            max={100}
            value={age}
            onChange={(e) => setAge(e.target.value)}
          />
        </div>
        <div className="field-group">
          <label className="field-label" htmlFor="profile-weight">Peso (kg)</label>
          <input
            id="profile-weight"
            type="number"
            inputMode="decimal"
            step="0.1"
            className="input mono"
            min={30}
            max={250}
            value={weightKg}
            onChange={(e) => setWeightKg(e.target.value)}
          />
        </div>
        <div className="field-group">
          <label className="field-label" htmlFor="profile-height">Estatura (cm)</label>
          <input
            id="profile-height"
            type="number"
            inputMode="numeric"
            className="input mono"
            min={120}
            max={230}
            value={heightCm}
            onChange={(e) => setHeightCm(e.target.value)}
          />
        </div>
      </div>

      <div className="field-group">
        <label className="field-label" htmlFor="profile-activity">Actividad física</label>
        <select
          id="profile-activity"
          className="select"
          value={activityLevel}
          onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
        >
          {(Object.keys(ACTIVITY_LABELS) as ActivityLevel[]).map((level) => (
            <option key={level} value={level}>
              {ACTIVITY_LABELS[level].title} ({ACTIVITY_LABELS[level].detail})
            </option>
          ))}
        </select>
      </div>

      <div className="field-group">
        <span className="field-label">Tu objetivo principal</span>
        <div className="goal-cards">
          {(Object.keys(GOAL_LABELS) as GoalType[]).map((key) => (
            <button
              key={key}
              type="button"
              className={`goal-card ${goal === key ? 'active' : ''}`}
              onClick={() => setGoal(key)}
            >
              <span className="goal-card-title">{GOAL_LABELS[key].title}</span>
              <span className="goal-card-sub">{GOAL_LABELS[key].short}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Live Calculated Plan Preview */}
      <div className="live-preview-box" aria-live="polite">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.76rem', fontWeight: 800, color: '#3B2418', display: 'inline-flex', alignItems: 'center', gap: '5px', whiteSpace: 'nowrap' }}>
            <Flame size={14} /> Tu plan calculado
          </span>
          <span className="mono" style={{ fontSize: '0.7rem', fontWeight: 700, color: '#684B3B', whiteSpace: 'nowrap' }}>
            TMB {previewTargets.tmb} · TDEE {previewTargets.tdee}
          </span>
        </div>

        <div className="live-preview-grid">
          <div className="live-preview-cell">
            <span className="live-preview-val mono">{previewTargets.targetKcal}</span>
            <span className="live-preview-lbl">kcal / día</span>
          </div>
          <div className="live-preview-cell">
            <span className="live-preview-val mono">{previewTargets.proteinG}g</span>
            <span className="live-preview-lbl">Proteína</span>
          </div>
          <div className="live-preview-cell">
            <span className="live-preview-val mono" style={{ color: '#257CA3' }}>
              {previewTargets.waterTargetMl} ml
            </span>
            <span className="live-preview-lbl">Agua / día</span>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px', fontSize: '0.72rem', fontWeight: 700, color: '#684B3B' }}>
          <span className="mono">Carbos: {previewTargets.carbsG}g</span>
          <span className="mono">Grasas: {previewTargets.fatG}g</span>
          <span className="mono">Fibra: {previewTargets.fiberG}g</span>
        </div>
      </div>

      {/* Editable Water Goal Toggle */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          background: '#EBF3F6',
          border: '1px solid #B8D7E3',
          borderRadius: '12px',
          padding: '9px 11px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '0.76rem', color: '#1B5E7D', fontWeight: 700 }}>
          <Droplets size={15} />
          <span>Meta de agua sugerida: <span className="mono">{previewTargets.recommendedWaterMl} ml</span></span>
        </div>
        <button
          type="button"
          className="btn btn-water-soft btn-sm"
          style={{ padding: '5px 9px', fontSize: '0.72rem' }}
          onClick={() => {
            if (!useCustomWater) {
              setCustomWaterDraft(String(previewTargets.recommendedWaterMl));
            }
            setUseCustomWater((prev) => !prev);
          }}
        >
          {useCustomWater ? 'Usar sugerida' : 'Editar'}
        </button>
      </div>

      {useCustomWater && (
        <div className="field-group">
          <label className="field-label" htmlFor="profile-water-custom">
            Meta personalizada de agua (ml)
          </label>
          <input
            id="profile-water-custom"
            type="number"
            inputMode="numeric"
            step="50"
            min={1000}
            max={7000}
            className="input mono"
            value={customWaterDraft}
            onChange={(e) => setCustomWaterDraft(e.target.value)}
          />
        </div>
      )}

      {error && (
        <p style={{ margin: 0, fontSize: '0.78rem', fontWeight: 700, color: '#B83B3B' }}>
          {error}
        </p>
      )}

      <button type="submit" className="btn btn-primary btn-block" style={{ marginTop: '2px' }}>
        <Sparkles size={16} />
        {submitLabel}
      </button>
    </form>
  );
}
