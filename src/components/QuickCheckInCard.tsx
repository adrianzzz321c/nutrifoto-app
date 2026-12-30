import { useEffect, useState } from 'react';
import { Activity, Check } from 'lucide-react';
import type { DailyCheckIn } from '../types';

interface QuickCheckInCardProps {
  defaultWeightKg: number;
  existingCheckIn?: DailyCheckIn;
  onSaveCheckIn: (weightKg: number, energyLevel: 1 | 2 | 3 | 4 | 5) => void;
}

const ENERGY_OPTIONS: Array<{ level: 1 | 2 | 3 | 4 | 5; emoji: string; label: string }> = [
  { level: 1, emoji: '😴', label: 'Baja' },
  { level: 2, emoji: '😐', label: 'Tranqui' },
  { level: 3, emoji: '🙂', label: 'Bien' },
  { level: 4, emoji: '😄', label: 'Fuerte' },
  { level: 5, emoji: '⚡', label: 'A tope' },
];

export function QuickCheckInCard({
  defaultWeightKg,
  existingCheckIn,
  onSaveCheckIn,
}: QuickCheckInCardProps) {
  const [weightDraft, setWeightDraft] = useState(
    String(existingCheckIn?.weightKg ?? defaultWeightKg)
  );
  const [energy, setEnergy] = useState<1 | 2 | 3 | 4 | 5>(
    existingCheckIn?.energyLevel ?? 4
  );

  useEffect(() => {
    setWeightDraft(String(existingCheckIn?.weightKg ?? defaultWeightKg));
    if (existingCheckIn?.energyLevel) {
      setEnergy(existingCheckIn.energyLevel);
    }
  }, [existingCheckIn?.weightKg, existingCheckIn?.energyLevel, defaultWeightKg]);

  const adjustWeight = (delta: number) => {
    const current = Number(weightDraft);
    const base = Number.isFinite(current) && current > 0 ? current : defaultWeightKg;
    const next = Math.max(30, Math.min(250, Math.round((base + delta) * 10) / 10));
    setWeightDraft(String(next));
  };

  const handleSubmit = () => {
    const parsed = Number(weightDraft);
    const safeWeight =
      Number.isFinite(parsed) && parsed >= 30 && parsed <= 250
        ? Math.round(parsed * 10) / 10
        : defaultWeightKg;
    onSaveCheckIn(safeWeight, energy);
  };

  return (
    <section className="card" aria-label="Check-in rápido diario">
      <div className="card-header" style={{ marginBottom: '10px' }}>
        <div className="card-title-row">
          <div className="icon-chip" style={{ background: '#F9E3E1', color: '#B83B3B' }}>
            <Activity size={18} />
          </div>
          <div>
            <h2 className="card-title">Check-in rápido</h2>
            <p className="card-subtitle">Peso y energía en 1 toque</p>
          </div>
        </div>
        {existingCheckIn && (
          <span className="pill-metric" style={{ background: '#E9DCCB', color: '#3B2418', borderColor: 'transparent' }}>
            <Check size={13} /> Listo
          </span>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div className="field-group">
          <label className="field-label" htmlFor="checkin-weight-input">
            Peso de hoy (kg)
          </label>
          <div className="checkin-weight-row">
            <button
              type="button"
              className="stepper-btn"
              onClick={() => adjustWeight(-0.1)}
              aria-label="Restar 0.1 kg"
            >
              −
            </button>
            <input
              id="checkin-weight-input"
              type="number"
              inputMode="decimal"
              step="0.1"
              min="30"
              max="250"
              className="input mono"
              style={{ textAlign: 'center' }}
              value={weightDraft}
              onChange={(e) => setWeightDraft(e.target.value)}
            />
            <button
              type="button"
              className="stepper-btn"
              onClick={() => adjustWeight(0.1)}
              aria-label="Sumar 0.1 kg"
            >
              +
            </button>
          </div>
        </div>

        <div className="field-group">
          <span className="field-label">¿Cómo está tu energía?</span>
          <div className="energy-row">
            {ENERGY_OPTIONS.map((opt) => (
              <button
                key={opt.level}
                type="button"
                className={`energy-pill ${energy === opt.level ? 'active' : ''}`}
                onClick={() => setEnergy(opt.level)}
                aria-pressed={energy === opt.level}
              >
                <span className="energy-emoji" role="img" aria-hidden="true">
                  {opt.emoji}
                </span>
                <span className="energy-num">{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-block btn-sm"
          style={{ padding: '11px' }}
          onClick={handleSubmit}
        >
          {existingCheckIn ? 'Actualizar check-in' : 'Guardar check-in (+25 XP)'}
        </button>
      </div>
    </section>
  );
}
