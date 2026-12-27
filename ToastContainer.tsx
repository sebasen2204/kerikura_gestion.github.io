import React from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

export type ToastKind = 'success' | 'error' | 'info' | 'warning';

export interface ToastItem {
  id: string;
  message: string;
  kind: ToastKind;
}

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (!toasts.length) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-[calc(100vw-2rem)] w-80 pointer-events-none"
      aria-live="polite"
      aria-label="Notificaciones"
    >
      {toasts.map((t) => {
        const bg =
          t.kind === 'success'
            ? 'bg-cancha text-tiza'
            : t.kind === 'error'
              ? 'bg-cereza text-tiza'
              : t.kind === 'warning'
                ? 'bg-naranja text-cacao'
                : 'bg-cacao text-tiza';

        const Icon =
          t.kind === 'success'
            ? CheckCircle2
            : t.kind === 'error' || t.kind === 'warning'
              ? AlertTriangle
              : Info;

        return (
          <div
            key={t.id}
            role="status"
            className={`animate-toast-in pointer-events-auto flex items-start gap-2.5 rounded-xl px-3.5 py-3 shadow-lg border border-black/10 ${bg}`}
          >
            <Icon className="h-4 w-4 shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm font-medium leading-snug flex-1">{t.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Cerrar notificación"
              className="shrink-0 opacity-75 hover:opacity-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
