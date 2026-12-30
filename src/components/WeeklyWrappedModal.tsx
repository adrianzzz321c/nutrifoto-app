import { Droplets, Flame, Sparkles, Trophy, X, Zap } from 'lucide-react';
import type { WeeklyWrappedSummary } from '../domain/weeklyWrapped';
import { formatHumanDate } from '../utils/dateUtils';

interface WeeklyWrappedModalProps {
  userName: string;
  summary: WeeklyWrappedSummary;
  todayStr: string;
  onClose: () => void;
}

export function WeeklyWrappedModal({
  userName,
  summary,
  todayStr,
  onClose,
}: WeeklyWrappedModalProps) {
  const maxWater = Math.max(1000, ...summary.dailyWaterBars.map((d) => d.waterMl));

  // Build SVG polyline for weight curve
  const chartW = 280;
  const chartH = 74;
  const padX = 16;
  const padY = 12;
  const points = summary.weightCurve;

  const weightMin = points.length > 0 ? Math.min(...points.map((p) => p.weightKg)) - 0.3 : 0;
  const weightMax = points.length > 0 ? Math.max(...points.map((p) => p.weightKg)) + 0.3 : 1;
  const weightSpan = Math.max(0.5, weightMax - weightMin);

  const svgCoords = points.map((pt, idx) => {
    const x =
      points.length === 1
        ? chartW / 2
        : padX + (idx / (points.length - 1)) * (chartW - padX * 2);
    const y = padY + (1 - (pt.weightKg - weightMin) / weightSpan) * (chartH - padY * 2);
    return { ...pt, x, y };
  });

  const polylinePoints = svgCoords.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wrapped-title"
      onClick={onClose}
    >
      <div
        className="modal-sheet wrapped-sheet"
        onClick={(e) => e.stopPropagation()}
        style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px' }}>
          <div>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '0.72rem',
                fontWeight: 800,
                color: '#E8C07D',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
              }}
            >
              <Sparkles size={13} /> NutriFoto Wrapped
            </span>
            <h2 id="wrapped-title" style={{ margin: '3px 0 0', fontSize: '1.35rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
              Tu semana, {userName || 'campeón'}
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.76rem', opacity: 0.8 }}>
              {formatHumanDate(summary.startDate, todayStr)} — {formatHumanDate(summary.endDate, todayStr)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar resumen semanal"
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '50%',
              border: '1px solid rgba(255,255,255,0.2)',
              background: 'rgba(255,255,255,0.12)',
              color: '#F2E8DA',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Hero KPI tiles */}
        <div className="wrapped-stat-grid">
          <div className="wrapped-stat-tile">
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.72rem', opacity: 0.85, fontWeight: 700 }}>
              <Droplets size={14} color="#8CC4DC" /> Agua total
            </div>
            <div className="mono" style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: '3px', color: '#E3F0F5' }}>
              {summary.totalWaterLiters.toFixed(2)} L
            </div>
            <div style={{ fontSize: '0.68rem', opacity: 0.78 }} className="mono">
              {summary.totalWaterMl} ml registrados
            </div>
          </div>

          <div className="wrapped-stat-tile">
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.72rem', opacity: 0.85, fontWeight: 700 }}>
              <Flame size={14} color="#E8C07D" /> Promedio kcal
            </div>
            <div className="mono" style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: '3px', color: '#F2E8DA' }}>
              {summary.averageKcal}
            </div>
            <div style={{ fontSize: '0.68rem', opacity: 0.78 }} className="mono">
              {summary.totalMeals} {summary.totalMeals === 1 ? 'plato guardado' : 'platos guardados'}
            </div>
          </div>

          <div className="wrapped-stat-tile">
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.72rem', opacity: 0.85, fontWeight: 700 }}>
              <Zap size={14} color="#E8C07D" /> XP semanal
            </div>
            <div className="mono" style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: '3px', color: '#F7E8D0' }}>
              +{summary.weeklyXpEarned}
            </div>
            <div style={{ fontSize: '0.68rem', opacity: 0.78 }}>
              {summary.activeDaysCount}/7 días activos
            </div>
          </div>

          <div className="wrapped-stat-tile">
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.72rem', opacity: 0.85, fontWeight: 700 }}>
              <Sparkles size={14} color="#D8C3A5" /> Energía media
            </div>
            <div className="mono" style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: '3px', color: '#F2E8DA' }}>
              {summary.averageEnergy !== null ? `${summary.averageEnergy}/5` : '—'}
            </div>
            <div style={{ fontSize: '0.68rem', opacity: 0.78 }}>
              Check-in diario
            </div>
          </div>
        </div>

        {/* Best dish of the week */}
        <div className="wrapped-card-wide">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.72rem', fontWeight: 700, color: '#E8C07D' }}>
                <Trophy size={14} /> Mejor Nota del Plato
              </div>
              {summary.bestDish ? (
                <>
                  <p style={{ margin: '4px 0 2px', fontSize: '0.94rem', fontWeight: 800 }}>
                    {summary.bestDish.dishName}
                  </p>
                  <p className="mono" style={{ margin: 0, fontSize: '0.72rem', opacity: 0.82 }}>
                    {summary.bestDish.label} · {summary.bestDish.kcal} kcal
                  </p>
                </>
              ) : (
                <p style={{ margin: '4px 0 0', fontSize: '0.82rem', opacity: 0.8 }}>
                  Escanea tu primer plato para coronar tu mejor comida de la semana.
                </p>
              )}
            </div>
            {summary.bestDish && (
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '50%',
                  border: '3px solid #E8C07D',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  background: 'rgba(232, 192, 125, 0.16)',
                }}
              >
                <span className="mono" style={{ fontSize: '1.18rem', fontWeight: 800, lineHeight: 1, color: '#F7E8D0' }}>
                  {summary.bestDish.score}
                </span>
                <span style={{ fontSize: '0.58rem', fontWeight: 700, opacity: 0.9 }}>/100</span>
              </div>
            )}
          </div>
        </div>

        {/* Daily Hydration Mini Bars */}
        <div className="wrapped-card-wide">
          <div style={{ fontSize: '0.74rem', fontWeight: 700, opacity: 0.9, marginBottom: '8px' }}>
            Hidratación de los últimos 7 días
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '6px', alignItems: 'end', height: '66px' }}>
            {summary.dailyWaterBars.map((bar) => {
              const barPct = bar.waterMl > 0 ? Math.max(12, Math.round((bar.waterMl / maxWater) * 100)) : 4;
              return (
                <div
                  key={bar.date}
                  style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end', gap: '4px' }}
                >
                  <div
                    style={{
                      width: '100%',
                      maxWidth: '22px',
                      height: `${barPct}%`,
                      borderRadius: '6px',
                      background: bar.waterMl > 0 ? 'linear-gradient(180deg, #8CC4DC, #257CA3)' : 'rgba(242,232,218,0.16)',
                    }}
                    title={`${bar.label}: ${bar.waterMl} ml`}
                  />
                  <span style={{ fontSize: '0.62rem', opacity: 0.78, whiteSpace: 'nowrap' }}>
                    {bar.label.split(' ')[0]}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Weight Curve SVG */}
        <div className="wrapped-card-wide">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span style={{ fontSize: '0.74rem', fontWeight: 700, opacity: 0.9 }}>
              Curva de peso
            </span>
            {summary.weightDeltaKg !== null && (
              <span
                className="mono"
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  color: summary.weightDeltaKg <= 0 ? '#E8C07D' : '#F2E8DA',
                }}
              >
                {summary.weightDeltaKg > 0 ? '+' : ''}{summary.weightDeltaKg} kg
              </span>
            )}
          </div>

          {svgCoords.length === 0 ? (
            <p style={{ margin: '6px 0 0', fontSize: '0.76rem', opacity: 0.78 }}>
              Registra tu check-in diario para ver tu evolución aquí.
            </p>
          ) : (
            <svg width="100%" viewBox={`0 0 ${chartW} ${chartH}`} style={{ display: 'block', overflow: 'visible' }}>
              {svgCoords.length >= 2 && (
                <polyline
                  fill="none"
                  stroke="#E8C07D"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={polylinePoints}
                />
              )}
              {svgCoords.map((pt) => (
                <g key={`${pt.date}-${pt.label}`}>
                  <circle cx={pt.x} cy={pt.y} r="4.5" fill="#F2E8DA" stroke="#3B2418" strokeWidth="1.8" />
                  <text
                    x={pt.x}
                    y={pt.y - 8}
                    textAnchor="middle"
                    fill="#F2E8DA"
                    fontSize="9"
                    fontWeight="700"
                    fontFamily="var(--font-mono)"
                  >
                    {pt.weightKg}
                  </text>
                </g>
              ))}
            </svg>
          )}
        </div>

        <button
          type="button"
          className="btn btn-block"
          style={{ background: '#F2E8DA', color: '#3B2418', fontWeight: 800 }}
          onClick={onClose}
        >
          Seguir sumando hábitos
        </button>
      </div>
    </div>
  );
}
