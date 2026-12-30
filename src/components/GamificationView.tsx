import {
  Award,
  Calendar,
  Camera,
  ChefHat,
  Droplets,
  Dumbbell,
  Flame,
  Heart,
  Shield,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { BADGE_CATALOG, calculateLevelInfo } from '../domain/gamification';
import { getProgressToNextShield } from '../domain/streaks';
import type { BadgeDefinition, StreakState, UnlockedBadgeRecord } from '../types';

interface GamificationViewProps {
  totalXp: number;
  streak: StreakState;
  unlockedBadges: UnlockedBadgeRecord[];
  onOpenWrapped: () => void;
}

function renderBadgeIcon(icon: BadgeDefinition['icon']) {
  switch (icon) {
    case 'camera':
      return <Camera size={22} />;
    case 'droplet':
      return <Droplets size={22} />;
    case 'chef':
      return <ChefHat size={22} />;
    case 'heart':
      return <Heart size={22} />;
    case 'zap':
      return <Zap size={22} />;
    case 'dumbbell':
      return <Dumbbell size={22} />;
    case 'calendar':
      return <Calendar size={22} />;
    case 'trophy':
      return <Trophy size={22} />;
  }
}

export function GamificationView({
  totalXp,
  streak,
  unlockedBadges,
  onOpenWrapped,
}: GamificationViewProps) {
  const levelInfo = calculateLevelInfo(totalXp);
  const shieldProgress = getProgressToNextShield(streak.currentStreak);
  const unlockedSet = new Set(unlockedBadges.map((b) => b.id));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div>
        <h1 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 800, letterSpacing: '-0.025em' }}>
          Logros y Rachas
        </h1>
        <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          Tu constancia diaria desbloquea XP, escudos protectores y medallas.
        </p>
      </div>

      {/* Streak & Shield Card */}
      <section
        style={{
          borderRadius: '22px',
          padding: '16px',
          background: 'linear-gradient(135deg, #0D4B34 0%, #0F7B52 60%, #15803D 100%)',
          color: '#FFFFFF',
          boxShadow: '0 10px 26px rgba(13, 75, 52, 0.24)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
          <div>
            <span style={{ fontSize: '0.74rem', fontWeight: 700, opacity: 0.85 }}>Racha actual</span>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', marginTop: '2px' }}>
              <Flame size={24} color="#FDE047" />
              <span className="mono" style={{ fontSize: '2rem', fontWeight: 800, lineHeight: 1 }}>
                {streak.currentStreak}
              </span>
              <span style={{ fontSize: '0.9rem', fontWeight: 700, opacity: 0.9 }}>
                {streak.currentStreak === 1 ? 'día' : 'días'}
              </span>
            </div>
            <p style={{ margin: '5px 0 0', fontSize: '0.74rem', opacity: 0.88 }}>
              Mejor racha: <span className="mono">{streak.longestStreak}</span>{' '}
              {streak.longestStreak === 1 ? 'día' : 'días'}
            </p>
          </div>

          <div
            style={{
              background: 'rgba(255,255,255,0.16)',
              border: '1px solid rgba(255,255,255,0.22)',
              borderRadius: '16px',
              padding: '10px 12px',
              textAlign: 'center',
              minWidth: '92px',
            }}
          >
            <Shield size={20} color="#93C5FD" />
            <div className="mono" style={{ fontSize: '1.25rem', fontWeight: 800, lineHeight: 1.15 }}>
              {streak.shields}/{streak.maxShields}
            </div>
            <div style={{ fontSize: '0.68rem', fontWeight: 700, opacity: 0.9 }}>Escudos</div>
          </div>
        </div>

        <div style={{ marginTop: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', fontWeight: 700, opacity: 0.92 }}>
            <span>Progreso al próximo Escudo Protector</span>
            <span className="mono">
              {shieldProgress.progress}/{shieldProgress.interval} días
            </span>
          </div>
          <div className="shield-progress-dots" aria-hidden="true">
            {Array.from({ length: 7 }).map((_, i) => (
              <span
                key={i}
                className={`shield-dot ${i < shieldProgress.progress ? 'filled' : ''}`}
              />
            ))}
          </div>
          <p style={{ margin: '8px 0 0', fontSize: '0.71rem', opacity: 0.85, lineHeight: 1.35 }}>
            Cada 7 días cumplidos (≥1 comida + ≥80% agua) ganas 1 Escudo que protege automáticamente un día sin registro.
          </p>
        </div>
      </section>

      {/* Level & XP Card */}
      <section className="card">
        <div className="card-header" style={{ marginBottom: '8px' }}>
          <div className="card-title-row">
            <div className="icon-chip" style={{ background: '#FEF3C7', color: '#D97706' }}>
              <Award size={18} />
            </div>
            <div>
              <h2 className="card-title">
                Nivel {levelInfo.level} · {levelInfo.title}
              </h2>
              <p className="card-subtitle mono">
                {levelInfo.totalXp} XP acumulados
              </p>
            </div>
          </div>
          <span className="xp-level-badge mono">{levelInfo.percent}%</span>
        </div>

        <div className="progress-track" style={{ height: '10px' }}>
          <div
            className="progress-fill"
            style={{ width: `${levelInfo.percent}%`, background: 'linear-gradient(90deg, #0F7B52, #D97706)' }}
          />
        </div>
        <p style={{ margin: '6px 0 0', fontSize: '0.73rem', color: 'var(--text-muted)', fontWeight: 600 }} className="mono">
          {levelInfo.currentLevelXp} / {levelInfo.nextLevelXp} XP para Nivel {levelInfo.level + 1}
        </p>
      </section>

      {/* Wrapped CTA */}
      <button type="button" className="wrapped-banner" onClick={onOpenWrapped}>
        <div>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, opacity: 0.88, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Resumen Semanal
          </div>
          <div style={{ fontSize: '1.05rem', fontWeight: 800, marginTop: '2px' }}>
            Abrir mi Wrapped semanal
          </div>
          <div style={{ fontSize: '0.74rem', opacity: 0.88, marginTop: '2px' }}>
            Agua total, promedio kcal, mejor plato y curva de peso.
          </div>
        </div>
        <Sparkles size={26} color="#FDE047" style={{ flexShrink: 0 }} />
      </button>

      {/* Medals Gallery */}
      <section className="card">
        <div className="card-header">
          <div className="card-title-row">
            <div className="icon-chip" style={{ background: '#EDE9FE', color: '#7C3AED' }}>
              <Trophy size={18} />
            </div>
            <div>
              <h2 className="card-title">Vitrina de Medallas</h2>
              <p className="card-subtitle">Colecciona todas tus insignias</p>
            </div>
          </div>
          <span className="pill-metric mono">
            {unlockedSet.size}/{BADGE_CATALOG.length}
          </span>
        </div>

        <div className="badges-grid">
          {BADGE_CATALOG.map((badge) => {
            const isUnlocked = unlockedSet.has(badge.id);
            return (
              <div
                key={badge.id}
                className={`badge-card ${isUnlocked ? 'unlocked' : 'locked'}`}
              >
                <div
                  className="badge-icon-circle"
                  style={{
                    backgroundColor: isUnlocked ? `${badge.accent}1A` : '#E5EAE6',
                    color: isUnlocked ? badge.accent : '#8A9C92',
                  }}
                >
                  {renderBadgeIcon(badge.icon)}
                </div>
                <p className="badge-title">{badge.title}</p>
                <p className="badge-desc">{badge.description}</p>
                <span
                  style={{
                    fontSize: '0.66rem',
                    fontWeight: 800,
                    padding: '2px 7px',
                    borderRadius: '999px',
                    background: isUnlocked ? `${badge.accent}1C` : 'rgba(111,132,120,0.14)',
                    color: isUnlocked ? badge.accent : '#6F8478',
                  }}
                >
                  {isUnlocked ? 'Desbloqueada' : 'Por lograr'}
                </span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
