import { Camera } from 'lucide-react';
import type { UserProfile } from '../types';
import { ProfileForm } from './ProfileForm';

interface OnboardingModalProps {
  initialProfile: UserProfile;
  onComplete: (profile: UserProfile) => void;
}

export function OnboardingModal({ initialProfile, onComplete }: OnboardingModalProps) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="onboarding-title">
      <div className="modal-sheet">
        <div style={{ display: 'flex', alignItems: 'center', gap: '11px', marginBottom: '14px' }}>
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
