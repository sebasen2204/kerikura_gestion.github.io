import React, { useState } from 'react';
import { CheckCircle2, Copy, MessageCircle, Printer, ShoppingBag } from 'lucide-react';
import { PagoMovilInfo, Pedido } from '../types';
import { PRODUCT_IMAGES } from '../data/defaultState';
import {
  buildWhatsAppMessage,
  fmtBs,
  fmtUSD,
  FULFILLMENT_LABELS,
} from '../utils/bakeryLogic';
import { Modal } from './Modal';

interface OrderConfirmModalProps {
  pedido: Pedido | null;
  pagoMovilInfo: PagoMovilInfo;
  bcv: number;
  onClose: () => void;
  onToast: (msg: string, kind?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const OrderConfirmModal: React.FC<OrderConfirmModalProps> = ({
  pedido,
  pagoMovilInfo,
  bcv,
  onClose,
  onToast,
}) => {
  const [logoError, setLogoError] = useState(false);

  if (!pedido) return null;

  const safeBcv = bcv > 0 ? bcv : pedido.bcvAtOrder || 1000;
  const wa = buildWhatsAppMessage(pedido, pagoMovilInfo, safeBcv);
  const shortId = pedido.id.replace('ped_', '');
  const fulfillmentLabel = FULFILLMENT_LABELS[pedido.fulfillmentStatus ?? 'confirmado'];

  const copySummary = async () => {
    try {
      await navigator.clipboard.writeText(wa.text);
      onToast('Comprobante copiado al portapapeles', 'success');
    } catch {
      onToast('No se pudo copiar automáticamente', 'warning');
    }
  };

  return (
    <Modal
      open={!!pedido}
      onClose={onClose}
      title="Confirmación de Pedido"
      subtitle={`Pedido #${shortId} · ${pedido.date}`}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4">
        {/* Brand Header Banner */}
        <div className="rounded-2xl bg-cacao text-tiza border-b-4 border-dorado p-4 flex items-center gap-3.5">
          <div className="h-14 w-14 rounded-full overflow-hidden border-2 border-dorado bg-tiza shrink-0 flex items-center justify-center">
            {!logoError ? (
              <img
                src={PRODUCT_IMAGES.logo}
                alt="Logo oficial Ke Rikura"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <ShoppingBag className="h-6 w-6 text-cacao" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-display text-xl font-bold leading-tight text-tiza">
              Ke Rikura
            </p>
            <p className="text-[11px] font-semibold text-dorado">
              Club Horno &amp; Cancha · Pedido #{shortId}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-tiza/85">
              <span className="inline-flex items-center gap-1 font-semibold text-dorado">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {fulfillmentLabel}
              </span>
              <span>·</span>
              <span>
                Pago: <strong className={pedido.status === 'pagado' ? 'text-[#86efac]' : 'text-dorado'}>
                  {pedido.status === 'pagado' ? 'Pagado' : 'Pendiente'}
                </strong>
              </span>
            </div>
          </div>
        </div>

        {/* Client Info */}
        <div className="rounded-xl bg-crema/70 border border-cacao/10 p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <div>
            <p className="text-[11px] text-cacao/55">Cliente</p>
            <p className="font-semibold text-cacao">{pedido.client}</p>
          </div>
          <div>
            <p className="text-[11px] text-cacao/55">Zona / Punto</p>
            <p className="font-semibold text-cacao">{pedido.zone}</p>
          </div>
          {pedido.phone && (
            <div>
              <p className="text-[11px] text-cacao/55">WhatsApp</p>
              <p className="font-semibold text-cacao tabular-nums">{pedido.phone}</p>
            </div>
          )}
          <div>
            <p className="text-[11px] text-cacao/55">Método</p>
            <p className="font-semibold text-cacao">{pedido.method}</p>
          </div>
        </div>

        {/* Items */}
        <div className="rounded-xl bg-white border border-cacao/10 divide-y divide-cacao/10">
          {pedido.items.map((item, idx) => (
            <div key={`${item.catalogId}-${idx}`} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
              <div className="min-w-0">
                <span className="font-bold text-cacao tabular-nums">{item.qty}x</span>{' '}
                <span className="font-medium text-cacao">{item.name}</span>
                <p className="text-[11px] text-cacao/55 tabular-nums">
                  {fmtUSD(item.unitPriceUsd)} c/u
                </p>
              </div>
              <div className="text-right shrink-0 tabular-nums">
                <p className="font-bold text-cacao">{fmtUSD(item.qty * item.unitPriceUsd)}</p>
                <p className="text-[11px] text-cancha font-medium">
                  {fmtBs(item.qty * item.unitPriceUsd * safeBcv)}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Totals */}
        <div className="rounded-xl bg-dorado/20 border border-dorado/60 px-4 py-3 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium text-cacao/70">
              Total a pagar · BCV {safeBcv.toLocaleString('es-VE', { maximumFractionDigits: 2 })} Bs/$
            </p>
            <p className="text-[11px] text-cacao/60">Redondeo Bs hacia arriba al múltiplo de 50</p>
          </div>
          <div className="text-right tabular-nums">
            <p className="font-display text-2xl font-bold text-cacao leading-none">
              {fmtUSD(pedido.totalUsd)}
            </p>
            <p className="text-sm font-bold text-cancha mt-0.5">
              {fmtBs(pedido.totalUsd * safeBcv)}
            </p>
          </div>
        </div>

        {/* Pago Movil Info when pending */}
        {pedido.status === 'pendiente' && (
          <div className="rounded-xl bg-cancha/10 border border-cancha/30 px-3.5 py-2.5 text-xs space-y-0.5">
            <p className="font-bold text-cancha">Datos de Pago Móvil</p>
            <p className="text-cacao/80">
              {pagoMovilInfo.banco} · Tel: <strong className="tabular-nums">{pagoMovilInfo.telefono}</strong> · CI/RIF: <strong className="tabular-nums">{pagoMovilInfo.cedula}</strong>
            </p>
          </div>
        )}

        {pedido.notes && (
          <p className="text-xs text-cacao/70 italic px-1">
            Nota: {pedido.notes}
          </p>
        )}

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cacao/20 bg-white hover:bg-crema px-3 py-2 text-xs font-semibold text-cacao cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            Imprimir
          </button>
          <button
            type="button"
            onClick={copySummary}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cacao/20 bg-white hover:bg-crema px-3 py-2 text-xs font-semibold text-cacao cursor-pointer"
          >
            <Copy className="h-3.5 w-3.5" />
            Copiar texto
          </button>
          <a
            href={wa.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] hover:bg-[#1ebe5a] text-cacao px-3.5 py-2 text-xs font-bold"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            Enviar WhatsApp
          </a>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-cacao hover:bg-cacao/90 text-tiza px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </Modal>
  );
};
