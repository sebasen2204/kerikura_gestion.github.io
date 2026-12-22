import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Flame,
  MessageCircle,
  PackageCheck,
  ReceiptText,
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
import { ConfirmDialog } from '../components/Modal';

interface PedidosViewProps {
  state: AppState;
  onUpdateFulfillmentStatus: (id: string, status: FulfillmentStatus) => void;
  onViewConfirm: (pedido: Pedido) => void;
  onDeleteOrder: (id: string) => void;
  onNavigateToProduction: () => void;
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
}) => {
  const [filter, setFilter] = useState<'todos' | FulfillmentStatus>('todos');
  const [deleteTarget, setDeleteTarget] = useState<Pedido | null>(null);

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
        <button
          type="button"
          onClick={onNavigateToProduction}
          className="inline-flex items-center gap-1.5 rounded-lg bg-cacao hover:bg-cacao/90 text-dorado px-3.5 py-2 text-xs font-semibold shadow-sm cursor-pointer whitespace-nowrap shrink-0"
        >
          <Flame className="h-3.5 w-3.5" />
          Ver bandejas en Producción ({counts.confirmado})
        </button>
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
              Registra un pedido nuevo con el botón + Nuevo Pedido o cambia el filtro.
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
            const shortId = pedido.id.replace('ped_', '');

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
                      <strong className={pedido.status === 'pagado' ? 'text-cancha' : 'text-cereza'}>
                        {pedido.status === 'pagado' ? 'Pagado' : 'Pendiente'}
                      </strong>{' '}
                      ({pedido.method})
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
