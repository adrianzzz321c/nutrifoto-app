import { Award, Droplets, Flame, Shield, Sparkles, TrendingUp } from 'lucide-react';
import type { AppNotification } from '../types';

interface ToastStackProps {
  notifications: AppNotification[];
  onDismiss: (id: string) => void;
}

export function ToastStack({ notifications, onDismiss }: ToastStackProps) {
  if (notifications.length === 0) return null;

  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {notifications.map((note) => {
        const variantClass =
          note.kind === 'badge'
            ? 'toast-badge'
            : note.kind === 'level'
              ? 'toast-level'
              : note.kind === 'shield'
                ? 'toast-shield'
                : note.kind === 'water'
                  ? 'toast-water'
                  : '';

        const Icon =
          note.kind === 'badge'
            ? Award
            : note.kind === 'level'
              ? TrendingUp
              : note.kind === 'shield'
                ? Shield
                : note.kind === 'water'
                  ? Droplets
                  : note.kind === 'mission'
                    ? Sparkles
                    : Flame;

        return (
          <div
            key={note.id}
            className={`toast ${variantClass}`}
            onClick={() => onDismiss(note.id)}
          >
            <Icon size={18} style={{ flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <div>{note.title}</div>
              {note.subtitle && (
                <div style={{ fontSize: '0.73rem', fontWeight: 500, opacity: 0.9 }}>
                  {note.subtitle}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
