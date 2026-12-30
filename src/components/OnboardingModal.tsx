import { useRef, useState } from 'react';
import { Camera, Upload } from 'lucide-react';
import type { AppState, UserProfile } from '../types';
import { parseAppBackupJson } from '../utils/storage';
import { ProfileForm } from './ProfileForm';

interface OnboardingModalProps {
  initialProfile: UserProfile;
  onComplete: (profile: UserProfile) => void;
  onImportBackup: (restoredState: AppState) => void;
}

export function OnboardingModal({
  initialProfile,
  onComplete,
  onImportBackup,
}: OnboardingModalProps) {
  const restoreInputRef = useRef<HTMLInputElement>(null);
  const [restoreError, setRestoreError] = useState('');

  const handleRestoreFile = async (file?: File | null) => {
    if (!file) return;
    setRestoreError('');
    try {
      const rawText = await file.text();
      const restored = parseAppBackupJson(rawText);
      const totalMeals = Object.values(restored.days).reduce(
        (sum, d) => sum + (Array.isArray(d?.meals) ? d.meals.length : 0),
        0
      );
      const ownerName = restored.profile.name || 'usuario';
      const confirmed = window.confirm(
        `¿Restaurar el respaldo de ${ownerName} (${totalMeals} comidas, ${restored.totalXp} XP, racha ${restored.streak.currentStreak}d)?`
      );
      if (confirmed) {
        onImportBackup({
          ...restored,
          profile: {
            ...restored.profile,
            onboardingCompleted: true,
          },
        });
      }
    } catch (err) {
      setRestoreError(
        err instanceof Error ? err.message : 'No se pudo leer el archivo de respaldo.'
      );
    } finally {
      if (restoreInputRef.current) {
        restoreInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="onboarding-title">
      <div className="modal-sheet">
        <div style={{ display: 'flex', alignItems: 'center', gap: '11px', marginBottom: '12px' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '14px',
              background: 'linear-gradient(135deg, #3B2418, #633D28)',
              color: '#F2E8DA',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Camera size={22} />
          </div>
          <div>
            <h1 id="onboarding-title" style={{ margin: 0, fontSize: '1.22rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
              Bienvenido a NutriFoto
            </h1>
            <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: '#684B3B' }}>
              Configura tu plan en 20 segundos y despierta a Kinoa.
            </p>
          </div>
        </div>

        {/* Direct Restore Backup Option */}
        <div
          style={{
            marginBottom: '14px',
            paddingBottom: '12px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
          }}
        >
          <input
            ref={restoreInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            aria-label="Restaurar respaldo JSON desde bienvenida"
            onChange={(e) => handleRestoreFile(e.target.files?.[0])}
          />
          <button
            type="button"
            className="btn btn-secondary btn-block btn-sm"
            onClick={() => restoreInputRef.current?.click()}
          >
            <Upload size={15} />
            ¿Ya tienes respaldo? Restaurar JSON
          </button>
          {restoreError && (
            <p style={{ margin: 0, fontSize: '0.75rem', fontWeight: 700, color: '#B83B3B', textAlign: 'center' }}>
              {restoreError}
            </p>
          )}
        </div>

        <ProfileForm
          initialProfile={initialProfile}
          submitLabel="Empezar mi plan (+50 XP)"
          onSubmit={onComplete}
        />

        <p className="disclaimer-note" style={{ marginTop: '12px' }}>
          Las estimaciones nutricionales son orientativas y no sustituyen evaluación médica o nutricional clínica.
        </p>
      </div>
    </div>
  );
}
