import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  DownloadCloud,
  Flame,
  Loader2,
  MessageCircle,
  PackageCheck,
  ReceiptText,
  Settings,
  Trash2,
  Truck,
} from 'lucide-react';
import { AppState, FulfillmentStatus, Pedido } from '../types';
import {
  buildWhatsAppMessage,
  fmtBs,
  fmtUSD,
  FULFILLMENT_LABELS,
  FULFILLMENT_ORDER,
} from '../utils/bakeryLogic';
import {
  DEFAULT_PEDIDOS_QR_URL,
  fetchQROrders,
  loadQRConfig,
  saveQRConfig,
  testQRConnection,
} from '../utils/qrOrdersSync';
import { ConfirmDialog, Modal } from '../components/Modal';

interface PedidosViewProps {
  state: AppState;
  onUpdateFulfillmentStatus: (id: string, status: FulfillmentStatus) => void;
  onViewConfirm: (pedido: Pedido) => void;
  onDeleteOrder: (id: string) => void;
  onNavigateToProduction: () => void;
  onImportQROrders: (orders: Pedido[]) => { added: number; updated: number };
  qrSyncErrors?: Record<string, string>;
  onRetryQRSync?: (id: string) => void;
  onToast: (message: string, kind?: 'success' | 'error' | 'info' | 'warning') => void;
}

const STATUS_STYLE: Record<FulfillmentStatus, string> = {
  confirmado: 'bg-dorado text-cacao',
  en_produccion: 'bg-naranja text-tiza',
  en_camino: 'bg-cacao text-dorado',
  entregado: 'bg-cancha text-tiza',
};

const STATUS_BORDER: Record<FulfillmentStatus, string> = {
  confirmado: 'border-dorado/70',
  en_produccion: 'border-naranja/40',
  en_camino: 'border-cacao/25',
  entregado: 'border-cancha/30',
};

const STATUS_ICON: Record<FulfillmentStatus, React.ComponentType<{ className?: string }>> = {
  confirmado: ClipboardList,
  en_produccion: Flame,
  en_camino: Truck,
  entregado: PackageCheck,
};

export const PedidosView: React.FC<PedidosViewProps> = ({
  state,
  onUpdateFulfillmentStatus,
  onViewConfirm,
  onDeleteOrder,
  onNavigateToProduction,
  onImportQROrders,
  qrSyncErrors = {},
  onRetryQRSync,
  onToast,
}) => {
  const [filter, setFilter] = useState<'todos' | FulfillmentStatus>('todos');
  const [deleteTarget, setDeleteTarget] = useState<Pedido | null>(null);
  const [showQRConfig, setShowQRConfig] = useState(false);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrUrl, setQrUrl] = useState(() => loadQRConfig().url);
  const [qrPin, setQrPin] = useState(() => loadQRConfig().pin);
  const [qrTestMsg, setQrTestMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [qrTesting, setQrTesting] = useState(false);

  const runFetchQR = async (urlToUse?: string, pinToUse?: string) => {
    const fresh = loadQRConfig();
    const activeUrl = (urlToUse ?? fresh.url).trim();
    const activePin = (pinToUse ?? fresh.pin).trim();

    if (!navigator.onLine) {
      onToast('Sin conexión a internet para traer Pedidos QR.', 'warning');
      return;
    }
    if (!activeUrl || !activePin) {
      setQrUrl(activeUrl);
      setQrPin(activePin);
      setQrTestMsg(null);
      setShowQRConfig(true);
      onToast('Configura tu URL /exec y OWNER_PIN de Pedidos_QR.gs para conectar.', 'info');
      return;
    }
    setQrLoading(true);
    try {
      const fetched = await fetchQROrders(
        { url: activeUrl, pin: activePin },
        state.catalog,
        state.bcv
      );
      if (fetched.length === 0) {
        onToast('No se encontraron pedidos en la pestaña Pedidos_QR.', 'info');
        return;
      }
      const { added, updated } = onImportQROrders(fetched);
      if (added > 0 && updated > 0) {
        onToast(`+${added} nuevo(s) y ${updated} actualizado(s) desde Pedidos QR`, 'success');
      } else if (added > 0) {
        onToast(`+${added} pedido(s) nuevo(s) importado(s) desde Pedidos QR`, 'success');
      } else if (updated > 0) {
        onToast(`${updated} pedido(s) QR actualizado(s) desde Sheets`, 'success');
      } else {
        onToast('Todo al día: los pedidos QR ya estaban sincronizados.', 'info');
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudieron traer los Pedidos QR.';
      onToast(msg, 'error');
    } finally {
      setQrLoading(false);
    }
  };

  const handleSaveQRAndFetch = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedUrl = qrUrl.trim() || DEFAULT_PEDIDOS_QR_URL;
    const cleanedPin = qrPin.trim();
    saveQRConfig({ url: cleanedUrl, pin: cleanedPin });
    setQrUrl(cleanedUrl);
    setQrPin(cleanedPin);
    setShowQRConfig(false);
    await runFetchQR(cleanedUrl, cleanedPin);
  };

  const counts = useMemo(() => {
    const map: Record<FulfillmentStatus, number> = {
      confirmado: 0,
      en_produccion: 0,
      en_camino: 0,
      entregado: 0,
    };
    for (const p of state.pedidos) {
      const st = p.fulfillmentStatus ?? 'confirmado';
      map[st] = (map[st] ?? 0) + 1;
    }
    return map;
  }, [state.pedidos]);

  const visibleOrders = useMemo(() => {
    const list =
      filter === 'todos'
        ? state.pedidos
        : state.pedidos.filter((p) => (p.fulfillmentStatus ?? 'confirmado') === filter);
    return [...list].sort((a, b) => {
      const ai = FULFILLMENT_ORDER.indexOf(a.fulfillmentStatus ?? 'confirmado');
      const bi = FULFILLMENT_ORDER.indexOf(b.fulfillmentStatus ?? 'confirmado');
      if (ai !== bi) return ai - bi;
      return b.date.localeCompare(a.date);
    });
  }, [state.pedidos, filter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-cacao">
            Estado de Pedidos
          </h2>
          <p className="text-xs text-cacao/65">
            Solo los pedidos en <strong className="text-cacao">Confirmado</strong> suman bandejas en Producción. Al marcarlos como <strong className="text-cancha">Entregado</strong> salen automáticamente de la tanda.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg shadow-sm overflow-hidden border border-cancha/30">
            <button
              type="button"
              disabled={qrLoading}
              onClick={() => runFetchQR()}
              className="inline-flex items-center gap-1.5 bg-cancha hover:bg-cancha/90 disabled:opacity-60 text-tiza px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              {qrLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <DownloadCloud className="h-3.5 w-3.5" />
              )}
              {qrLoading ? 'Trayendo QR...' : 'Traer Pedidos QR'}
            </button>
            <button
              type="button"
              onClick={() => { const cfg = loadQRConfig(); setQrUrl(cfg.url); setQrPin(cfg.pin); setQrTestMsg(null); setShowQRConfig(true); }}
              title="Configurar conexión Pedidos QR"
              aria-label="Configurar conexión Pedidos QR"
              className="inline-flex items-center justify-center bg-cancha/90 hover:bg-cancha text-tiza px-2.5 py-2 border-l border-tiza/20 cursor-pointer shrink-0"
            >
              <Settings className="h-3.5 w-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={onNavigateToProduction}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cacao hover:bg-cacao/90 text-dorado px-3.5 py-2 text-xs font-semibold shadow-sm cursor-pointer whitespace-nowrap shrink-0"
          >
            <Flame className="h-3.5 w-3.5" />
            Ver bandejas en Producción ({counts.confirmado})
          </button>
        </div>
      </div>

      {/* Status KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {FULFILLMENT_ORDER.map((status) => {
          const Icon = STATUS_ICON[status];
          const isActive = filter === status;
          return (
            <button
              key={status}
              type="button"
              onClick={() => setFilter(isActive ? 'todos' : status)}
              className={`rounded-2xl p-4 text-left border transition-colors cursor-pointer ${
                isActive
                  ? 'bg-cacao text-tiza border-dorado shadow-sm'
                  : 'bg-white border-cacao/10 hover:border-dorado/70 text-cacao'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`text-xs font-semibold ${isActive ? 'text-dorado' : 'text-cacao/65'}`}>
                  {FULFILLMENT_LABELS[status]}
                </span>
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-dorado' : 'text-cacao/50'}`} />
              </div>
              <p className="font-display text-3xl font-bold mt-1 tabular-nums">
                {counts[status]}
              </p>
              <p className={`text-[11px] mt-0.5 ${isActive ? 'text-tiza/70' : 'text-cacao/55'}`}>
                {status === 'confirmado'
                  ? 'Activos para hornear'
                  : status === 'en_produccion'
                    ? 'En preparación'
                    : status === 'en_camino'
                      ? 'Listos / despachando'
                      : 'Completados'}
              </p>
            </button>
          );
        })}
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => setFilter('todos')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
            filter === 'todos'
              ? 'bg-cacao text-tiza'
              : 'bg-white border border-cacao/15 text-cacao/75 hover:bg-dorado/20'
          }`}
        >
          Todos ({state.pedidos.length})
        </button>
        {FULFILLMENT_ORDER.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setFilter(status)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              filter === status
                ? STATUS_STYLE[status]
                : 'bg-white border border-cacao/15 text-cacao/75 hover:bg-dorado/20'
            }`}
          >
            {FULFILLMENT_LABELS[status]} ({counts[status]})
          </button>
        ))}
      </div>

      {/* Orders List */}
      <div className="space-y-3">
        {visibleOrders.length === 0 ? (
          <div className="rounded-2xl bg-white border border-cacao/10 p-10 text-center space-y-1">
            <CheckCircle2 className="h-8 w-8 text-cancha/50 mx-auto" />
            <p className="font-display text-base font-semibold text-cacao">
              Sin pedidos en «{filter === 'todos' ? 'Todos' : FULFILLMENT_LABELS[filter]}»
            </p>
            <p className="text-xs text-cacao/60">
              Pulsa <strong className="text-cancha">Traer Pedidos QR</strong>, registra uno con + Nuevo Pedido o cambia el filtro.
            </p>
          </div>
        ) : (
          visibleOrders.map((pedido) => {
            const currentStatus: FulfillmentStatus = pedido.fulfillmentStatus ?? 'confirmado';
            const currentIdx = FULFILLMENT_ORDER.indexOf(currentStatus);
            const nextStatus =
              currentIdx < FULFILLMENT_ORDER.length - 1
                ? FULFILLMENT_ORDER[currentIdx + 1]
                : null;
            const socio = state.socios.find((s) => s.id === pedido.socioId);
            const wa = buildWhatsAppMessage(pedido, state.pagoMovilInfo, state.bcv);
            const shortId = pedido.id.replace('ped_qr_', '').replace('ped_', '');

            return (
              <article
                key={pedido.id}
                className={`rounded-2xl bg-white border ${STATUS_BORDER[currentStatus]} p-4 sm:p-5 shadow-sm space-y-3`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${STATUS_STYLE[currentStatus]}`}>
                        {FULFILLMENT_LABELS[currentStatus]}
                      </span>
                      {pedido.id.startsWith('ped_qr_') && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-cancha/15 text-cancha">
                          QR
                        </span>
                      )}
                      {qrSyncErrors[pedido.id] && (
                        <button
                          type="button"
                          onClick={() => onRetryQRSync?.(pedido.id)}
                          title={qrSyncErrors[pedido.id]}
                          className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-cereza/15 text-cereza hover:bg-cereza/25 cursor-pointer"
                        >
                          Sin sync · Reintentar
                        </button>
                      )}
                      <h3 className="font-display text-base font-bold text-cacao">
                        {pedido.client}
                      </h3>
                      <span className="text-xs text-cacao/55 tabular-nums">
                        #{shortId} · {pedido.date} · {pedido.zone}
                      </span>
                    </div>

                    <p className="text-xs font-medium text-cacao/85">
                      {pedido.items.map((i) => `${i.qty}x ${i.name}`).join(' · ')}
                    </p>

                    <p className="text-[11px] text-cacao/60">
                      Pago:{' '}
                      <strong className={pedido.status === 'pagado' ? 'text-cancha' : pedido.paymentReport?.reported ? 'text-[#b45309]' : 'text-cereza'}>
                        {pedido.status === 'pagado' ? 'Pagado verificado' : pedido.paymentReport?.reported ? 'Reportado por verificar' : 'Pendiente'}
                      </strong>{' '}
                      ({pedido.paymentReport?.method ?? pedido.method}
                      {pedido.paymentReport?.reference ? ` · Ref. ${pedido.paymentReport.reference}` : ''}
                      {pedido.paymentReport?.amount ? ` · ${pedido.paymentReport.currency === 'Bs' ? 'Bs' : '$'} ${pedido.paymentReport.amount.toLocaleString('es-VE')}` : ''}
                      {pedido.paymentReport?.bank ? ` · ${pedido.paymentReport.bank}` : ''}
                      {pedido.paymentReport?.phone ? ` · tel. …${pedido.paymentReport.phone.replace(/\D/g, '').slice(-4)}` : ''})
                      {pedido.paymentReport?.proofUrl ? <> · <a href={pedido.paymentReport.proofUrl} target="_blank" rel="noreferrer" className="font-bold text-cancha underline">Ver captura</a></> : ''}
                      {socio ? ` · Reparte: ${socio.name}` : ''}
                      {pedido.notes ? ` · Nota: ${pedido.notes}` : ''}
                    </p>
                  </div>

                  <div className="text-left lg:text-right shrink-0">
                    <p className="font-display text-xl font-bold text-cacao tabular-nums">
                      {fmtUSD(pedido.totalUsd)}
                    </p>
                    <p className="text-xs font-semibold text-cancha tabular-nums">
                      {fmtBs(pedido.totalUsd * state.bcv)}
                    </p>
                  </div>
                </div>

                {/* Progress Bar + Quick Controls */}
                <div className="pt-3 border-t border-cacao/10 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <label htmlFor={`status-${pedido.id}`} className="text-[11px] font-semibold text-cacao/60">
                      Estado:
                    </label>
                    <select
                      id={`status-${pedido.id}`}
                      aria-label={`Estado del pedido de ${pedido.client}`}
                      value={currentStatus}
                      onChange={(e) =>
                        onUpdateFulfillmentStatus(pedido.id, e.target.value as FulfillmentStatus)
                      }
                      className="rounded-lg border border-cacao/20 bg-crema/50 px-2.5 py-1.5 text-xs font-semibold text-cacao focus:border-dorado focus:outline-none cursor-pointer"
                    >
                      {FULFILLMENT_ORDER.map((st) => (
                        <option key={st} value={st}>
                          {FULFILLMENT_LABELS[st]}
                        </option>
                      ))}
                    </select>

                    {nextStatus && (
                      <button
                        type="button"
                        onClick={() => onUpdateFulfillmentStatus(pedido.id, nextStatus)}
                        className="rounded-lg bg-cereza hover:bg-cereza/90 text-tiza px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        Pasar a {FULFILLMENT_LABELS[nextStatus]}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onViewConfirm(pedido)}
                      className="inline-flex items-center gap-1 rounded-lg border border-cacao/20 bg-white hover:bg-crema px-2.5 py-1.5 text-xs font-semibold text-cacao cursor-pointer whitespace-nowrap"
                    >
                      <ReceiptText className="h-3.5 w-3.5" />
                      Comprobante
                    </button>
                    <a
                      href={wa.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-[#25D366] hover:bg-[#1ebe5a] text-cacao px-2.5 py-1.5 text-xs font-bold whitespace-nowrap"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(pedido)}
                      aria-label={`Eliminar pedido de ${pedido.client}`}
                      className="p-1.5 rounded-lg text-cacao/45 hover:text-cereza hover:bg-cereza/10 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      <Modal
        open={showQRConfig}
        title="Conectar Pedidos QR"
        subtitle="Se guarda solo en este dispositivo (no se expone en GitHub)"
        onClose={() => setShowQRConfig(false)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveQRAndFetch} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="qr-script-url" className="block text-xs font-semibold text-cacao">
              URL de Apps Script (Pedidos_QR)
            </label>
            <input
              id="qr-script-url"
              type="url"
              required
              value={qrUrl}
              onChange={(e) => setQrUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-xs text-cacao focus:border-dorado focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="qr-owner-pin" className="block text-xs font-semibold text-cacao">
              Tu clave OWNER_PIN
            </label>
            <input
              id="qr-owner-pin"
              type="password"
              required
              value={qrPin}
              onChange={(e) => setQrPin(e.target.value)}
              placeholder="La misma clave de tu Pedidos_QR.gs"
              className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-xs text-cacao focus:border-dorado focus:outline-none"
            />
            <p className="text-[11px] text-cacao/60">
              Debe ser la <strong>misma URL /exec</strong> que tiene tu app de clientes (<code>kerikura.github.io</code>). Los pedidos ya importados no se duplican.
            </p>
          </div>

          {qrTestMsg && (
            <div
              className={`rounded-lg px-3 py-2 text-[11px] font-semibold border ${
                qrTestMsg.ok
                  ? 'bg-cancha/10 border-cancha/30 text-cancha'
                  : 'bg-cereza/10 border-cereza/30 text-cereza'
              }`}
            >
              {qrTestMsg.text}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2">
            <button
              type="button"
              disabled={qrTesting}
              onClick={async () => {
                setQrTesting(true);
                setQrTestMsg(null);
                const res = await testQRConnection({ url: qrUrl, pin: qrPin });
                setQrTestMsg({ ok: res.ok, text: res.message });
                setQrTesting(false);
              }}
              className="px-3 py-2 text-xs font-semibold rounded-lg border border-cancha/35 bg-cancha/10 hover:bg-cancha/20 text-cancha cursor-pointer disabled:opacity-60"
            >
              {qrTesting ? 'Probando...' : 'Probar conexión'}
            </button>
            <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowQRConfig(false)}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-cacao/20 text-cacao hover:bg-cacao/5 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-cancha hover:bg-cancha/90 text-tiza cursor-pointer"
            >
              <DownloadCloud className="h-3.5 w-3.5" />
              Guardar y traer pedidos
            </button>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Eliminar pedido"
        message={`¿Seguro que deseas eliminar el pedido de "${deleteTarget?.client ?? ''}"?`}
        confirmLabel="Eliminar"
        danger
        onConfirm={() => {
          if (deleteTarget) onDeleteOrder(deleteTarget.id);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
