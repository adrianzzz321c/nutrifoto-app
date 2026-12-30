import { Camera } from 'lucide-react';
import type { DietTargets } from '../types';

interface CalorieSummaryCardProps {
  consumed: { kcal: number; protein: number; carbs: number; fat: number; fiber: number };
  targets: DietTargets;
  onScanClick: () => void;
}

export function CalorieSummaryCard({ consumed, targets, onScanClick }: CalorieSummaryCardProps) {
  const remaining = Math.round(targets.targetKcal - consumed.kcal);
  const isOver = remaining < 0;
  const pct = Math.min(100, Math.round((consumed.kcal / Math.max(1, targets.targetKcal)) * 100));

  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;

  const macroRows = [
    { label: 'Proteína', val: consumed.protein, target: targets.proteinG, color: '#0F7B52' },
    { label: 'Carbos', val: consumed.carbs, target: targets.carbsG, color: '#D97706' },
    { label: 'Grasas', val: consumed.fat, target: targets.fatG, color: '#7C3AED' },
    { label: 'Fibra', val: consumed.fiber, target: targets.fiberG, color: '#0D9488' },
  ];

  return (
    <section className="card" aria-label="Resumen de calorías y macronutrientes">
      <div className="calorie-grid">
        <div className="ring-wrap">
          <svg width="118" height="118" viewBox="0 0 118 118">
            <circle
              cx="59"
              cy="59"
              r={radius}
              fill="none"
              stroke="#EAF0EB"
              strokeWidth="11"
            />
            <circle
              cx="59"
              cy="59"
              r={radius}
              fill="none"
              stroke={isOver ? '#E11D48' : '#0F7B52'}
              strokeWidth="11"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              transform="rotate(-90 59 59)"
              style={{ transition: 'stroke-dashoffset 0.55s cubic-bezier(0.22, 1, 0.36, 1)' }}
            />
          </svg>
          <div className="ring-center">
            <span className="ring-kcal-val mono">{Math.abs(remaining)}</span>
            <span className="ring-kcal-label">{isOver ? 'kcal extra' : 'restantes'}</span>
          </div>
        </div>

        <div className="macro-list">
          {macroRows.map((row) => {
            const rowPct = Math.min(100, Math.round((row.val / Math.max(1, row.target)) * 100));
            return (
              <div className="macro-row" key={row.label}>
                <div className="macro-row-top">
                  <span className="macro-name">{row.label}</span>
                  <span className="macro-value mono">
                    {Math.round(row.val)} / {row.target}g
                  </span>
                </div>
                <div className="progress-track" style={{ height: '7px' }}>
                  <div
                    className="progress-fill"
                    style={{ width: `${rowPct}%`, backgroundColor: row.color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="calorie-footer">
        <div className="calorie-stat-group">
          <div className="calorie-stat">
            <span className="calorie-stat-label">Consumidas</span>
            <span className="calorie-stat-value mono">{consumed.kcal} kcal</span>
          </div>
          <div className="calorie-stat">
            <span className="calorie-stat-label">Meta diaria</span>
            <span className="calorie-stat-value mono">{targets.targetKcal} kcal</span>
          </div>
        </div>

        <button type="button" className="btn btn-primary btn-sm" onClick={onScanClick}>
          <Camera size={15} />
          Escanear
        </button>
      </div>
    </section>
  );
}
