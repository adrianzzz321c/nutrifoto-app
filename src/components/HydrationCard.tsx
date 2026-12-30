import { useState } from 'react';
import { Droplets, Plus, Sparkles, Undo2 } from 'lucide-react';

interface HydrationCardProps {
  waterMl: number;
  waterTargetMl: number;
  customGlassMl: number;
  canUndo: boolean;
  onAddWater: (ml: number, updatedCustomGlassMl?: number) => void;
  onUndoWater: () => void;
}

const CONFETTI_COLORS = ['#257CA3', '#3B2418', '#C88A2E', '#6FB3CF', '#A66A38', '#4E7A5B'];

export function HydrationCard({
  waterMl,
  waterTargetMl,
  customGlassMl,
  canUndo,
  onAddWater,
  onUndoWater,
}: HydrationCardProps) {
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customDraft, setCustomDraft] = useState(String(customGlassMl));

  const safeTarget = Math.max(1000, waterTargetMl);
  const pct = Math.round((waterMl / safeTarget) * 100);
  const clampedFill = Math.min(100, Math.max(0, pct));
  const goalReached = pct >= 100;

  // SVG bottle geometry: interior spans y=26 to y=104 (height=78)
  const bottleInnerTop = 26;
  const bottleInnerHeight = 78;
  const fillHeight = (clampedFill / 100) * bottleInnerHeight;
  const fillY = bottleInnerTop + bottleInnerHeight - fillHeight;

  const handleConfirmCustom = () => {
    const parsed = Math.round(Number(customDraft));
    if (Number.isFinite(parsed) && parsed >= 50 && parsed <= 2500) {
      onAddWater(parsed, parsed);
      setShowCustomInput(false);
    }
  };

  return (
    <section className="card hydration-card" aria-label="Hidratación interactiva">
      {goalReached && (
        <div className="confetti-layer" aria-hidden="true">
          {CONFETTI_COLORS.map((color, i) => (
            <span
              key={i}
              className="confetti-dot"
              style={{
                left: `${12 + i * 14}%`,
                backgroundColor: color,
                animationDelay: `${i * 0.12}s`,
              }}
            />
          ))}
        </div>
      )}

      <div className="card-header" style={{ marginBottom: '10px' }}>
        <div className="card-title-row">
          <div className="icon-chip" style={{ background: '#E3F0F5', color: '#257CA3' }}>
            <Droplets size={18} />
          </div>
          <div>
            <h2 className="card-title">Hidratación</h2>
            <p className="card-subtitle">Toca para llenar tu botella en tiempo real</p>
          </div>
        </div>
        <span
          className="pill-metric mono"
          style={{
            background: goalReached ? '#257CA3' : '#E3F0F5',
            color: goalReached ? '#FCF8F2' : '#1B5E7D',
            borderColor: 'transparent',
          }}
        >
          {pct}%
        </span>
      </div>

      <div className="hydration-layout">
        <div className="bottle-wrap" aria-hidden="true">
          <svg width="78" height="114" viewBox="0 0 78 114">
            <defs>
              <clipPath id="bottleClip">
                <path d="M26 24 H52 L58 34 V98 A9 9 0 0 1 49 107 H29 A9 9 0 0 1 20 98 V34 Z" />
              </clipPath>
              <linearGradient id="waterGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#6FB3CF" />
                <stop offset="100%" stopColor="#257CA3" />
              </linearGradient>
            </defs>

            {/* Bottle Cap */}
            <rect x="27" y="8" width="24" height="12" rx="4" fill="#3B2418" />
            <rect x="24" y="19" width="30" height="5" rx="2.5" fill="#5B3824" />

            {/* Bottle Interior Background */}
            <path
              d="M26 24 H52 L58 34 V98 A9 9 0 0 1 49 107 H29 A9 9 0 0 1 20 98 V34 Z"
              fill="#EFF6F8"
              stroke="#7EB6CE"
              strokeWidth="2.5"
            />

            {/* Animated Rising Liquid */}
            <g clipPath="url(#bottleClip)">
              <rect
                className="bottle-liquid"
                x="14"
                y={fillY}
                width="50"
                height={fillHeight + 8}
                fill="url(#waterGrad)"
              />
              {clampedFill > 4 && (
                <g
                  transform={`translate(0, ${fillY - 4})`}
                  style={{ transition: 'transform 0.6s cubic-bezier(0.22, 1, 0.36, 1)' }}
                >
                  <path
                    className="bottle-wave"
                    d="M0 4 Q7 0 14 4 T28 4 T42 4 T56 4 T70 4 T84 4 T98 4 V14 H0 Z"
                    fill="#95C8DC"
                    opacity="0.7"
                  />
                </g>
              )}
              {clampedFill > 22 && (
                <>
                  <circle cx="32" cy={Math.min(100, fillY + 18)} r="2.2" fill="#FFFFFF" opacity="0.65" />
                  <circle cx="46" cy={Math.min(96, fillY + 28)} r="1.6" fill="#FFFFFF" opacity="0.55" />
                </>
              )}
            </g>

            {/* Measurement ticks */}
            <line x1="22" y1="45" x2="29" y2="45" stroke="#1B5E7D" strokeWidth="1.5" opacity="0.45" />
            <line x1="22" y1="65" x2="31" y2="65" stroke="#1B5E7D" strokeWidth="1.5" opacity="0.45" />
            <line x1="22" y1="85" x2="29" y2="85" stroke="#1B5E7D" strokeWidth="1.5" opacity="0.45" />

            {/* Glass Shine */}
            <rect x="27" y="38" width="4" height="54" rx="2" fill="#FFFFFF" opacity="0.42" />
          </svg>
        </div>

        <div className="hydration-controls">
          <div className="hydration-numbers">
            <span className="hydration-ml mono">{waterMl} ml</span>
            <span className="hydration-goal mono">/ {safeTarget} ml</span>
          </div>

          <div className="hydration-btn-grid">
            <button
              type="button"
              className="btn btn-water btn-sm"
              onClick={() => onAddWater(250)}
            >
              +250 ml
            </button>
            <button
              type="button"
              className="btn btn-water btn-sm"
              onClick={() => onAddWater(500)}
            >
              +500 ml
            </button>
            <button
              type="button"
              className="btn btn-water-soft btn-sm"
              onClick={() => {
                setCustomDraft(String(customGlassMl));
                setShowCustomInput((prev) => !prev);
              }}
            >
              <Plus size={14} />
              Vaso
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onUndoWater}
              disabled={!canUndo}
            >
              <Undo2 size={14} />
              Deshacer
            </button>
          </div>

          {showCustomInput && (
            <div className="custom-water-row">
              <input
                type="number"
                inputMode="numeric"
                className="input input-sm mono"
                min={50}
                max={2500}
                step={50}
                value={customDraft}
                onChange={(e) => setCustomDraft(e.target.value)}
                aria-label="Cantidad personalizada en mililitros"
                placeholder="ml"
              />
              <button
                type="button"
                className="btn btn-water btn-sm"
                onClick={handleConfirmCustom}
              >
                Sumar
              </button>
            </div>
          )}
        </div>
      </div>

      {goalReached && (
        <div className="hydration-celebration" role="status">
          <Sparkles size={16} />
          ¡Meta diaria de hidratación al 100%!
        </div>
      )}
    </section>
  );
}
