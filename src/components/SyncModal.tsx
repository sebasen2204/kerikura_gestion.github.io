import React, { useRef, useState } from 'react';
import {
  CloudDownload,
  CloudUpload,
  Download,
  FileCode2,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { AppState, SyncStatus } from '../types';
import { DbSyncMeta, diagnoseDbSync, testDbSyncConnection } from '../utils/dbSync';
import { Modal, ConfirmDialog } from './Modal';
import { downloadStandaloneHtml } from '../utils/exportStandaloneHtml';

interface SyncModalProps {
  open: boolean;
  onClose: () => void;
  state: AppState;
  syncUrl: string;
  syncKey: string;
  syncMeta: DbSyncMeta;
  syncConflict: boolean;
  syncStatus: SyncStatus;
  onSaveSyncConfig: (url: string, key: string) => void;
  onPullFromCloud: (url: string, key: string, force?: boolean) => Promise<void>;
  onPushToCloud: (url: string, key: string, force?: boolean) => Promise<void>;
  onImportState: (newState: AppState) => void;
  onManualWeeklyReset: () => void;
  onResetAllData: () => void;
  onToast: (msg: string, kind?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const SyncModal: React.FC<SyncModalProps> = ({
  open,
  onClose,
  state,
  syncUrl,
  syncKey,
  syncMeta,
  syncConflict,
  syncStatus,
  onSaveSyncConfig,
  onPullFromCloud,
  onPushToCloud,
  onImportState,
  onManualWeeklyReset,
  onResetAllData,
  onToast,
}) => {
  const [urlInput, setUrlInput] = useState(syncUrl);
  const [keyInput, setKeyInput] = useState(syncKey);
  const [confirmFactory, setConfirmFactory] = useState(false);
  const [confirmWeekly, setConfirmWeekly] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleSaveUrl = () => {
    const trimmed = urlInput.trim();
    onSaveSyncConfig(trimmed, keyInput.trim());
    onToast(
      trimmed && keyInput.trim()
        ? 'Sincronización automática segura activada'
        : trimmed
          ? 'URL guardada sin clave: solo sincronización manual antigua'
          : 'Sincronización eliminada',
      'info'
    );
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `kerikura_respaldo_${state.weekKey}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    onToast('Respaldo JSON descargado', 'success');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppState;
        if (!parsed || !Array.isArray(parsed.catalog) || !Array.isArray(parsed.recipes)) {
          throw new Error('Formato inválido');
        }
        onImportState(parsed);
        onToast('Respaldo restaurado correctamente', 'success');
        onClose();
      } catch {
        onToast('El archivo JSON no tiene el formato válido de Ke Rikura.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportHtml = () => {
    downloadStandaloneHtml(state);
    onToast('HTML único generado para GitHub Pages', 'success');
  };

  const statusText =
    syncStatus === 'saving'
      ? 'Guardando en Google Sheets...'
      : syncStatus === 'synced'
        ? 'Sincronizado con éxito'
        : syncStatus === 'error'
          ? 'Error en la sincronización'
          : syncStatus === 'conflict'
            ? 'Conflicto: elige qué versión queda'
            : syncStatus === 'offline'
              ? 'Sin conexión a internet'
              : 'Pendiente de sincronizar';

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="Sincronización y Respaldo"
        subtitle={`Semana activa: ${state.weekKey} · Almacenamiento localStorage activo`}
        maxWidthClass="max-w-xl"
      >
        <div className="space-y-5">
          {/* Google Apps Script Sync */}
          <section className="rounded-xl border border-cacao/15 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-cacao">
                Google Sheets (Apps Script)
              </h3>
              <span className="text-[11px] font-semibold text-cacao/65">{statusText}</span>
            </div>
            <p className="text-xs text-cacao/70 leading-relaxed">
              Pega la URL de implementación y tu clave de sincronización (la misma en
              teléfono e iPad). Con clave, la app baja al abrir y sube sola tras cada
              cambio; la clave viaja en el cuerpo del mensaje, nunca en la URL.
            </p>
            {syncMeta.lastSyncAt && (
              <p className="text-[11px] text-cacao/60">
                Última sincronización: {new Date(syncMeta.lastSyncAt).toLocaleString()} · versión nube {syncMeta.version}
              </p>
            )}
            {syncConflict && (
              <div className="rounded-lg border border-cereza/40 bg-cereza/10 p-3 space-y-2">
                <p className="text-xs font-semibold text-cacao">
                  Conflicto: este aparato y la nube tienen cambios distintos. Elige cuál queda:
                </p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => onPullFromCloud(urlInput.trim(), keyInput.trim(), true)}
                    className="px-3 py-1.5 rounded-lg bg-cacao text-tiza text-xs font-semibold cursor-pointer">
                    Usar la nube
                  </button>
                  <button type="button" onClick={() => onPushToCloud(urlInput.trim(), keyInput.trim(), true)}
                    className="px-3 py-1.5 rounded-lg bg-cereza text-tiza text-xs font-semibold cursor-pointer">
                    Usar este aparato
                  </button>
                </div>
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                aria-label="URL de Google Apps Script"
                className="flex-1 rounded-lg border border-cacao/20 bg-crema/40 px-3 py-2 text-xs focus:border-dorado focus:outline-none focus:ring-2 focus:ring-dorado/40"
              />
              <button
                type="button"
                onClick={handleSaveUrl}
                className="px-3.5 py-2 rounded-lg bg-cacao text-tiza text-xs font-semibold hover:bg-cacao/90 whitespace-nowrap cursor-pointer"
              >
                Guardar
              </button>
            </div>
            <input
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="Clave de sincronización (DB_STATE_KEY)"
              aria-label="Clave de sincronización"
              autoComplete="off"
              className="w-full rounded-lg border border-cacao/20 bg-crema/40 px-3 py-2 text-xs focus:border-dorado focus:outline-none focus:ring-2 focus:ring-dorado/40"
            />
            <p className="text-[11px] text-cacao/60">
              Diagnóstico: URL {diagnoseDbSync(urlInput, keyInput).urlTail} · clave de {diagnoseDbSync(urlInput, keyInput).keyLength} caracteres · datos {(JSON.stringify(state).length / 1024).toFixed(1)} KB
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" disabled={!urlInput.trim()}
                onClick={async () => { try { onToast(await testDbSyncConnection(urlInput.trim(), keyInput.trim()), 'success'); } catch (e) { onToast(e instanceof Error ? e.message : 'Sin conexión', 'error'); } }}
                className="px-3.5 py-2 rounded-lg border border-cacao/20 bg-white text-cacao text-xs font-semibold cursor-pointer">
                Probar conexión
              </button>
              <button type="button"
                onClick={async () => { try { const regs = await navigator.serviceWorker?.getRegistrations?.() ?? []; await Promise.all(regs.map(r => r.update())); if ('caches' in window) { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } onToast('Caché limpiada: recarga la app', 'success'); } catch { onToast('No se pudo limpiar la caché', 'error'); } }}
                className="px-3.5 py-2 rounded-lg border border-cacao/20 bg-white text-cacao text-xs font-semibold cursor-pointer">
                Limpiar caché / actualizar app
              </button>
              <button
                type="button"
                disabled={!urlInput.trim() || syncStatus === 'saving'}
                onClick={() => onPushToCloud(urlInput.trim(), keyInput.trim())}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-cancha text-tiza text-xs font-semibold hover:bg-cancha/90 disabled:opacity-45 cursor-pointer"
              >
                <CloudUpload className="h-3.5 w-3.5" />
                Subir a la nube
              </button>
              <button
                type="button"
                disabled={!urlInput.trim() || syncStatus === 'saving'}
                onClick={() => onPullFromCloud(urlInput.trim(), keyInput.trim())}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-cacao/20 bg-white text-cacao text-xs font-semibold hover:bg-crema disabled:opacity-45 cursor-pointer"
              >
                <CloudDownload className="h-3.5 w-3.5" />
                Cargar desde nube
              </button>
            </div>
          </section>

          {/* Local Backup & Standalone GitHub Pages Export */}
          <section className="rounded-xl border border-cacao/15 bg-white p-4 space-y-3">
            <h3 className="font-display text-sm font-semibold text-cacao">
              Respaldo Local y Exportación
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-crema border border-cacao/20 text-xs font-semibold text-cacao hover:bg-dorado/25 cursor-pointer"
              >
                <Download className="h-4 w-4" />
                Descargar JSON
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-crema border border-cacao/20 text-xs font-semibold text-cacao hover:bg-dorado/25 cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                Restaurar JSON
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportJson}
                className="hidden"
              />
            </div>
            <button
              type="button"
              onClick={handleExportHtml}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-cacao text-dorado text-xs font-semibold hover:bg-cacao/90 cursor-pointer"
            >
              <FileCode2 className="h-4 w-4" />
              Exportar archivo HTML único (listo para GitHub Pages)
            </button>
          </section>

          {/* Maintenance */}
          <section className="rounded-xl border border-cereza/20 bg-cereza/5 p-4 flex flex-wrap items-center justify-between gap-2.5">
            <div>
              <h3 className="font-display text-sm font-semibold text-cacao">Mantenimiento</h3>
              <p className="text-[11px] text-cacao/70">
                El reinicio semanal ocurre automáticamente cada lunes.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setConfirmWeekly(true)}
                className="px-3 py-1.5 rounded-lg border border-naranja/50 bg-white text-xs font-semibold text-cacao hover:bg-naranja/15 cursor-pointer"
              >
                Ejecutar cierre semanal
              </button>
              <button
                type="button"
                onClick={() => setConfirmFactory(true)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cereza text-tiza text-xs font-semibold hover:bg-cereza/90 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reiniciar datos
              </button>
            </div>
          </section>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmWeekly}
        title="Ejecutar cierre semanal"
        message="Se limpiarán las casillas de compras marcadas y agregadas al inventario, y se reiniciará el saldo pagado de la semana en los socios (conservando el historial y catálogo)."
        confirmLabel="Sí, cerrar semana"
        onConfirm={() => {
          onManualWeeklyReset();
          onClose();
        }}
        onCancel={() => setConfirmWeekly(false)}
      />

      <ConfirmDialog
        open={confirmFactory}
        title="Reiniciar todos los datos"
        message="Esta acción reemplazará todos los pedidos, recetas, inventario y socios con los valores iniciales de Ke Rikura. Te recomendamos descargar un respaldo JSON antes."
        confirmLabel="Reiniciar todo"
        danger
        onConfirm={() => {
          onResetAllData();
          onClose();
        }}
        onCancel={() => setConfirmFactory(false)}
      />
    </>
  );
};
