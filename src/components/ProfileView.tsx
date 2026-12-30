import { useState } from 'react';
import { Download, Lock, RotateCcw, Smartphone, UserCheck } from 'lucide-react';
import { getStoredAccessPin, setStoredAccessPin } from '../services/api';
import type { AppState, UserProfile } from '../types';
import { exportAppBackupJson } from '../utils/storage';
import { ProfileForm } from './ProfileForm';

interface ProfileViewProps {
  state: AppState;
  apiMode: 'gemini' | 'demo' | 'checking';
  pinRequired?: boolean;
  onSaveProfile: (profile: UserProfile) => void;
  onResetApp: () => void;
}

export function ProfileView({
  state,
  apiMode,
  pinRequired = false,
  onSaveProfile,
  onResetApp,
}: ProfileViewProps) {
  const [accessPin, setAccessPin] = useState(() => getStoredAccessPin());
  const [pinSaved, setPinSaved] = useState(false);

  const handleSavePin = () => {
    setStoredAccessPin(accessPin);
    setPinSaved(true);
    window.setTimeout(() => setPinSaved(false), 2000);
  };

  const handleDownloadBackup = () => {
    const json = exportAppBackupJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nutrifoto-respaldo-${state.profile.onboardingDate}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div>
        <h1 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 800, letterSpacing: '-0.025em' }}>
          Perfil y Metas
        </h1>
        <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          Ajusta tus datos y recalcula TMB, TDEE, macros y agua al instante.
        </p>
      </div>

      <section className="card">
        <div className="card-header">
          <div className="card-title-row">
            <div className="icon-chip" style={{ background: '#E3F5ED', color: '#0F7B52' }}>
              <UserCheck size={18} />
            </div>
            <div>
              <h2 className="card-title">Calculadora de dieta</h2>
              <p className="card-subtitle">
                Motor IA:{' '}
                {apiMode === 'gemini'
                  ? 'Gemini API real'
                  : apiMode === 'demo'
                    ? 'Modo Demo (sin clave en .env)'
                    : 'Comprobando...'}
              </p>
            </div>
          </div>
        </div>

        <ProfileForm
          initialProfile={state.profile}
          submitLabel="Guardar cambios en mi plan"
          onSubmit={onSaveProfile}
        />
      </section>

      {pinRequired && (
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div className="card-title-row">
            <div className="icon-chip" style={{ background: '#FEF3C7', color: '#D97706' }}>
              <Lock size={18} />
            </div>
            <div>
              <h2 className="card-title">PIN de acceso del grupo</h2>
              <p className="card-subtitle">Se guarda localmente para autorizar tus escaneos</p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <input
              type="password"
              inputMode="numeric"
              className="input input-sm mono"
              placeholder="Ej: 2580"
              maxLength={24}
              value={accessPin}
              onChange={(e) => setAccessPin(e.target.value)}
              aria-label="PIN de acceso del grupo"
            />
            <button type="button" className="btn btn-primary btn-sm" onClick={handleSavePin}>
              {pinSaved ? 'Guardado' : 'Guardar'}
            </button>
          </div>
        </section>
      )}

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div className="card-title-row">
          <div className="icon-chip" style={{ background: '#E0F2FE', color: '#0284C7' }}>
            <Smartphone size={18} />
          </div>
          <div>
            <h2 className="card-title">Instalar en iPhone o Android</h2>
            <p className="card-subtitle">Experiencia tipo app nativa a pantalla completa</p>
          </div>
        </div>
        <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
          <strong>iPhone (Safari):</strong> toca el botón <em>Compartir</em> y selecciona <em>«Agregar a inicio»</em>.
        </p>
        <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
          <strong>Android (Chrome):</strong> toca el menú <em>⋮</em> y selecciona <em>«Instalar aplicación»</em> o <em>«Añadir a pantalla de inicio»</em>.
        </p>
      </section>

      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
        <h2 className="card-title">Datos y respaldo local</h2>
        <button type="button" className="btn btn-secondary btn-block btn-sm" onClick={handleDownloadBackup}>
          <Download size={15} />
          Exportar respaldo JSON
        </button>
        <button
          type="button"
          className="btn btn-danger-soft btn-block btn-sm"
          onClick={() => {
            if (window.confirm('¿Reiniciar todos los datos locales de NutriFotoApp?')) {
              onResetApp();
            }
          }}
        >
          <RotateCcw size={15} />
          Reiniciar progreso local
        </button>
      </section>
    </div>
  );
}
