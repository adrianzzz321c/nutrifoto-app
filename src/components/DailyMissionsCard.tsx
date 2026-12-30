import { Check, Target } from 'lucide-react';
import type { DailyMission } from '../types';

interface DailyMissionsCardProps {
  missions: DailyMission[];
}

export function DailyMissionsCard({ missions }: DailyMissionsCardProps) {
  const completedCount = missions.filter((m) => m.completed).length;

  return (
    <section className="card" aria-label="Mini-misiones diarias">
      <div className="card-header">
        <div className="card-title-row">
          <div className="icon-chip" style={{ background: '#FEF3C7', color: '#D97706' }}>
            <Target size={18} />
          </div>
          <div>
            <h2 className="card-title">3 Mini-Misiones de hoy</h2>
            <p className="card-subtitle">Completa retos diarios y suma XP extra</p>
          </div>
        </div>
        <span className="pill-metric mono">
          {completedCount}/{missions.length}
        </span>
      </div>

      <div className="mission-list">
        {missions.map((mission) => {
          const pct = Math.min(100, Math.round((mission.current / Math.max(1, mission.target)) * 100));
          return (
            <div
              key={mission.id}
              className={`mission-item ${mission.completed ? 'done' : ''}`}
            >
              <div className="mission-check" aria-hidden="true">
                {mission.completed && <Check size={14} strokeWidth={3} />}
              </div>
              <div className="mission-body">
                <div className="mission-top">
                  <span className="mission-title">{mission.title}</span>
                  <span className="mission-xp mono">
                    {mission.completed ? '✓ ' : '+'}{mission.xpReward} XP
                  </span>
                </div>
                <p className="mission-desc">{mission.description}</p>
                <div className="progress-track" style={{ height: '6px' }}>
                  <div
                    className="progress-fill"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: mission.completed ? '#0F7B52' : '#D97706',
                    }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
