import { useRef, useState } from 'react';
import { Download, Lock, RotateCcw, Smartphone, Upload, UserCheck } from 'lucide-react';
import { getStoredAccessPin, setStoredAccessPin } from '../services/api';
import type { AppState, UserProfile } from '../types';
import {
  exportAppBackupJson,
  getBackupFilename,
  parseAppBackupJson,
} from '../utils/storage';
import { GamificationView } from './GamificationView';
import { ProfileForm } from './ProfileForm';

interface ProfileViewProps {
  state: AppState;
  apiMode: 'gemini' | 'demo' | 'checking';
  pinRequired?: boolean;
  onSaveProfile: (profile: UserProfile) => void;
  onImportBackup: (restoredState: AppState) => void;
  onOpenWrapped: () => void;
  onResetApp: () => void;
}

export function ProfileView({
  state,
  apiMode,
  pinRequired = false,
  onSaveProfile,
  onImportBackup,
  onOpenWrapped,
  onResetApp,
}: ProfileViewProps) {
  const restoreInputRef = useRef<HTMLInputElement>(null);
  const [subTab, setSubTab] = useState<'achievements' | 'settings'>('achievements');
  const [accessPin, setAccessPin] = useState(() => getStoredAccessPin());
  const [pinSaved, setPinSaved] = useState(false);
  const [backupError, setBackupError] = useState('');

  const handleSavePin = () => {
    setStoredAccessPin(accessPin);
    setPinSaved(true);
    window.setTimeout(() => setPinSaved(false), 2000);
  };

  const handleDownloadBackup = () => {
    setBackupError('');
    const json = exportAppBackupJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = getBackupFilename(state.profile.name);
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleRestoreFile = async (file?: File | null) => {
    if (!file) return;
    setBackupError('');
    try {
      const rawText = await file.text();
      const restored = parseAppBackupJson(rawText);
      const totalMeals = Object.values(restored.days).reduce(
        (sum, d) => sum + (Array.isArray(d?.meals) ? d.meals.length : 0),
        0
      );
      const ownerName = restored.profile.name || 'usuario';
      const confirmed = window.confirm(
        `¿Restaurar el respaldo de ${ownerName} (${totalMeals} comidas, ${restored.totalXp} XP, racha ${restored.streak.currentStreak}d)? Esto reemplazará los datos locales actuales de este teléfono.`
      );
      if (confirmed) {
        onImportBackup(restored);
      }
    } catch (err) {
      setBackupError(
        err instanceof Error ? err.message : 'No se pudo leer el archivo de respaldo.'
      );
    } finally {
      if (restoreInputRef.current) {
        restoreInputRef.current.value = '';
      }
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div className="segmented" role="tablist" aria-label="Secciones de Perfil">
        <button
          type="button"
          className={`segmented-btn ${subTab === 'achievements' ? 'active' : ''}`}
          onClick={() => setSubTab('achievements')}
        >
          Logros y Rachas
        </button>
        <button
          type="button"
          className={`segmented-btn ${subTab === 'settings' ? 'active' : ''}`}
          onClick={() => setSubTab('settings')}
        >
          Metas y Respaldo
        </button>
      </div>

      {subTab === 'achievements' && (
        <GamificationView
          totalXp={state.totalXp}
          streak={state.streak}
          unlockedBadges={state.unlockedBadges}
          onOpenWrapped={onOpenWrapped}
        />
      )}

      {subTab === 'settings' && (
        <>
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
                <div className="icon-chip" style={{ background: '#E9DCCB', color: '#3B2418' }}>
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

            {state.nutritionPlan?.useClinicalTargets && (
              <div className="demo-alert" style={{ marginBottom: '12px' }}>
                <span>
                  Tus metas activas en Inicio vienen de tu plan de nutricionista ({state.nutritionPlan.targets.kcal} kcal / {state.nutritionPlan.targets.waterMl} ml). Puedes desactivarlas cuando quieras en <strong>Mi Plan</strong>.
                </span>
              </div>
            )}

            <ProfileForm
              initialProfile={state.profile}
              submitLabel="Guardar cambios en mi plan"
              onSubmit={onSaveProfile}
            />
          </section>

          {pinRequired && (
            <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div className="card-title-row">
                <div className="icon-chip" style={{ background: '#F7E8D0', color: '#B86B1F' }}>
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
              <div className="icon-chip" style={{ background: '#E3F0F5', color: '#257CA3' }}>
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
            <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
              Cada teléfono guarda su propio perfil, plan y lista de compras de forma privada y separada.
            </p>
            <input
              ref={restoreInputRef}
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              aria-label="Restaurar archivo de respaldo JSON"
              onChange={(e) => handleRestoreFile(e.target.files?.[0])}
            />
            <button type="button" className="btn btn-secondary btn-block btn-sm" onClick={handleDownloadBackup}>
              <Download size={15} />
              Exportar respaldo JSON
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-block btn-sm"
              onClick={() => restoreInputRef.current?.click()}
            >
              <Upload size={15} />
              Restaurar respaldo JSON
            </button>
            {backupError && (
              <p style={{ margin: 0, fontSize: '0.76rem', fontWeight: 700, color: '#B83B3B' }}>
                {backupError}
              </p>
            )}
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
        </>
      )}
    </div>
  );
}
