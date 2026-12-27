import React, { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  MessageCircle,
  ReceiptText,
  Smartphone,
  Trash2,
  Undo2,
} from 'lucide-react';
import { AppState, PagoMovilInfo, Pedido } from '../types';
import { buildWhatsAppMessage, fmtBs, fmtUSD, FULFILLMENT_LABELS } from '../utils/bakeryLogic';
import { ConfirmDialog } from '../components/Modal';

interface PagosViewProps {
  state: AppState;
  onUpdatePagoMovil: (info: PagoMovilInfo) => void;
  onToggleOrderStatus: (id: string) => void;
  onDeleteOrder: (id: string) => void;
  onViewConfirm: (pedido: Pedido) => void;
  onToast: (msg: string, kind?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const PagosView: React.FC<PagosViewProps> = ({
  state,
  onUpdatePagoMovil,
  onToggleOrderStatus,
  onDeleteOrder,
  onViewConfirm,
  onToast,
}) => {
  const [subTab, setSubTab] = useState<'pendiente' | 'pagado'>('pendiente');
  const [deleteTarget, setDeleteTarget] = useState<Pedido | null>(null);

  const visibleOrders = state.pedidos.filter((p) => p.status === subTab);
  const pendingCount = state.pedidos.filter((p) => p.status === 'pendiente').length;
  const paidCount = state.pedidos.filter((p) => p.status === 'pagado').length;
  const visibleSumUsd = visibleOrders.reduce((a, p) => a + p.totalUsd, 0);

  const copyPagoMovil = async () => {
    const text = `Pago Móvil Ke Rikura\nBanco: ${state.pagoMovilInfo.banco}\nTeléfono: ${state.pagoMovilInfo.telefono}\nCédula: ${state.pagoMovilInfo.cedula}`;
    try {
      await navigator.clipboard.writeText(text);
      onToast('Datos de Pago Móvil copiados', 'success');
    } catch {
      onToast('No se pudo copiar automáticamente', 'warning');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-cacao">
            Cobros, Pago Móvil y WhatsApp
          </h2>
          <p className="text-xs text-cacao/65">
            Gestiona pedidos pendientes/pagados y genera mensajes listos para enviar por WhatsApp.
          </p>
        </div>
      </div>

      {/* Editable Pago Movil Info Card */}
      <section className="rounded-2xl bg-white border border-cacao/10 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-cancha" />
            <h3 className="font-display text-base font-semibold text-cacao">
              Datos de Pago Móvil
            </h3>
          </div>
          <button
            type="button"
            onClick={copyPagoMovil}
            className="inline-flex items-center gap-1.5 rounded-lg bg-crema border border-cacao/15 px-3 py-1.5 text-xs font-semibold hover:bg-dorado/25 cursor-pointer"
          >
            <Copy className="h-3.5 w-3.5" />
            Copiar datos
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-cacao/65 mb-1" htmlFor="pm-bank">
              Banco
            </label>
            <input
              id="pm-bank"
              type="text"
              value={state.pagoMovilInfo.banco}
              onChange={(e) =>
                onUpdatePagoMovil({ ...state.pagoMovilInfo, banco: e.target.value })
              }
              className="w-full rounded-lg border border-cacao/20 bg-crema/35 px-3 py-2 text-sm font-medium"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-cacao/65 mb-1" htmlFor="pm-tel">
              Teléfono
            </label>
            <input
              id="pm-tel"
              type="text"
              value={state.pagoMovilInfo.telefono}
              onChange={(e) =>
                onUpdatePagoMovil({ ...state.pagoMovilInfo, telefono: e.target.value })
              }
              className="w-full rounded-lg border border-cacao/20 bg-crema/35 px-3 py-2 text-sm font-medium tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-cacao/65 mb-1" htmlFor="pm-ci">
              Cédula / RIF
            </label>
            <input
              id="pm-ci"
              type="text"
              value={state.pagoMovilInfo.cedula}
              onChange={(e) =>
                onUpdatePagoMovil({ ...state.pagoMovilInfo, cedula: e.target.value })
              }
              className="w-full rounded-lg border border-cacao/20 bg-crema/35 px-3 py-2 text-sm font-medium tabular-nums"
            />
          </div>
        </div>
      </section>

      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-white border border-cacao/15 p-1">
          <button
            type="button"
            onClick={() => setSubTab('pendiente')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              subTab === 'pendiente' ? 'bg-cereza text-tiza' : 'text-cacao/75 hover:bg-crema'
            }`}
          >
            Pendientes ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('pagado')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              subTab === 'pagado' ? 'bg-cancha text-tiza' : 'text-cacao/75 hover:bg-crema'
            }`}
          >
            Pagados ({paidCount})
          </button>
        </div>
        <div className="text-right">
          <span className="text-xs text-cacao/65 mr-2">Subtotal visible:</span>
          <span className="font-display text-lg font-bold text-cacao tabular-nums">
            {fmtUSD(visibleSumUsd)}
          </span>
          <span className="ml-2 text-xs font-semibold text-cancha tabular-nums">
            ({fmtBs(visibleSumUsd * state.bcv)})
          </span>
        </div>
      </div>

      {/* Orders List */}
      <div className="space-y-3">
        {visibleOrders.length === 0 ? (
          <div className="rounded-2xl bg-white border border-cacao/10 p-8 text-center text-sm text-cacao/65">
            No hay pedidos en estado «{subTab === 'pendiente' ? 'Pendiente' : 'Pagado'}».
          </div>
        ) : (
          visibleOrders.map((pedido) => {
            const wa = buildWhatsAppMessage(pedido, state.pagoMovilInfo, state.bcv);
            const socio = state.socios.find((s) => s.id === pedido.socioId);

            return (
              <article
                key={pedido.id}
                className="rounded-2xl bg-white border border-cacao/10 p-4 sm:p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-base font-bold text-cacao">
                      {pedido.client}
                    </h3>
                    <span className="text-xs text-cacao/55">
                      {pedido.date} · {pedido.zone} · {pedido.method} · {FULFILLMENT_LABELS[pedido.fulfillmentStatus ?? 'confirmado']}
                    </span>
                  </div>
                  <p className="text-xs text-cacao/80">
                    {pedido.items.map((i) => `${i.qty}x ${i.name}`).join(' · ')}
                  </p>
                  <p className="text-[11px] text-cacao/60">
                    {socio ? `Socio: ${socio.name}` : 'Venta directa'}
                    {pedido.phone ? ` · Tel: ${pedido.phone}` : ''}
                    {pedido.notes ? ` · Nota: ${pedido.notes}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 md:justify-end shrink-0">
                  <div className="text-left md:text-right mr-1">
                    <p className="font-display text-xl font-bold text-cacao tabular-nums">
                      {fmtUSD(pedido.totalUsd)}
                    </p>
                    <p className="text-xs font-semibold text-cancha tabular-nums">
                      {fmtBs(pedido.totalUsd * state.bcv)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onViewConfirm(pedido)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-cacao/20 bg-white hover:bg-crema text-cacao px-3 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <ReceiptText className="h-3.5 w-3.5" />
                    Comprobante
                  </button>

                  <a
                    href={wa.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] hover:bg-[#1ebe5a] text-cacao px-3 py-2 text-xs font-bold whitespace-nowrap"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    WhatsApp
                  </a>

                  <button
                    type="button"
                    onClick={() => onToggleOrderStatus(pedido.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      pedido.status === 'pendiente'
                        ? 'bg-cancha text-tiza hover:bg-cancha/90'
                        : 'border border-cacao/20 bg-crema text-cacao hover:bg-dorado/20'
                    }`}
                  >
                    {pedido.status === 'pendiente' ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Marcar pagado
                      </>
                    ) : (
                      <>
                        <Undo2 className="h-3.5 w-3.5" />
                        A pendiente
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeleteTarget(pedido)}
                    aria-label={`Eliminar pedido de ${pedido.client}`}
                    className="p-2 rounded-lg text-cacao/45 hover:text-cereza hover:bg-cereza/10 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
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
