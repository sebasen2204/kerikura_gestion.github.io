import React, { useEffect, useState } from 'react';
import { Download, Share, WifiOff } from 'lucide-react';
import { Modal } from './Modal';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return isOnline;
}

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-naranja px-3.5 py-2 text-xs font-semibold text-cacao shadow-lg"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>Modo sin conexión · Datos locales activos</span>
    </div>
  );
};

export const PWAInstallButton: React.FC<{ onToast?: (msg: string) => void }> = ({ onToast }) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handlePrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      onToast?.('Ke Rikura instalada correctamente');
    };

    window.addEventListener('beforeinstallprompt', handlePrompt);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handlePrompt);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, [onToast]);

  if (isInstalled) return null;

  if (deferredPrompt) {
    return (
      <button
        type="button"
        onClick={async () => {
          await deferredPrompt.prompt();
          const { outcome } = await deferredPrompt.userChoice;
          if (outcome === 'accepted') {
            setIsInstalled(true);
            setDeferredPrompt(null);
          }
        }}
        className="flex items-center gap-1.5 rounded-lg bg-dorado/20 border border-dorado/60 px-2.5 py-1.5 text-xs font-semibold text-dorado hover:bg-dorado/30 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        aria-label="Instalar aplicación PWA"
      >
        <Download className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Instalar</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex items-center gap-1.5 rounded-lg bg-dorado/20 border border-dorado/60 px-2.5 py-1.5 text-xs font-semibold text-dorado hover:bg-dorado/30 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Share className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Instalar</span>
        </button>
        <Modal
          open={showIOSGuide}
          title="Instalar en iPhone / iPad"
          onClose={() => setShowIOSGuide(false)}
          maxWidthClass="max-w-sm"
        >
          <ol className="space-y-2.5 text-sm text-cacao/90 list-decimal list-inside">
            <li>Toca el botón <strong>Compartir</strong> en la barra inferior de Safari.</li>
            <li>Desliza y selecciona <strong>Agregar a pantalla de inicio</strong>.</li>
            <li>Confirma tocando <strong>Agregar</strong> en la esquina superior derecha.</li>
          </ol>
          <button
            type="button"
            onClick={() => setShowIOSGuide(false)}
            className="mt-5 w-full rounded-lg bg-cacao py-2.5 text-sm font-semibold text-tiza cursor-pointer"
          >
            Entendido
          </button>
        </Modal>
      </>
    );
  }

  return null;
};
