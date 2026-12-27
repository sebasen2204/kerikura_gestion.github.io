import React, { useMemo, useState } from 'react';
import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { AppState, OrderItem, PaymentMethod, Pedido } from '../types';
import { fmtBs, fmtUSD } from '../utils/bakeryLogic';
import { getDayLabelFromISO, getTodayISO } from '../data/defaultState';
import { Modal } from './Modal';

interface NewOrderModalProps {
  open: boolean;
  onClose: () => void;
  state: AppState;
  onCreateOrder: (pedido: Pedido, addDelivery: boolean) => void;
}

export const NewOrderModal: React.FC<NewOrderModalProps> = ({
  open,
  onClose,
  state,
  onCreateOrder,
}) => {
  const [client, setClient] = useState('');
  const [phone, setPhone] = useState('');
  const [zone, setZone] = useState('Club Horno & Cancha');
  const [date, setDate] = useState(getTodayISO());
  const [method, setMethod] = useState<PaymentMethod>('Pago Móvil');
  const [status, setStatus] = useState<'pendiente' | 'pagado'>('pendiente');
  const [socioId, setSocioId] = useState<string>(state.socios[0]?.id ?? '');
  const [notes, setNotes] = useState('');
  const [addDelivery, setAddDelivery] = useState(true);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [formError, setFormError] = useState('');

  const selectedItems: OrderItem[] = useMemo(() => {
    return state.catalog
      .filter((c) => (quantities[c.id] ?? 0) > 0)
      .map((c) => ({
        catalogId: c.id,
        name: c.name,
        qty: quantities[c.id],
        unitPriceUsd: c.priceUsd,
        unitCostUsd: c.costUsd,
      }));
  }, [state.catalog, quantities]);

  const totals = useMemo(() => {
    const totalUsd = selectedItems.reduce((acc, i) => acc + i.qty * i.unitPriceUsd, 0);
    const costUsd = selectedItems.reduce((acc, i) => acc + i.qty * i.unitCostUsd, 0);
    return { totalUsd, costUsd, totalBs: totalUsd * state.bcv };
  }, [selectedItems, state.bcv]);

  const adjustQty = (id: string, delta: number) => {
    setFormError('');
    setQuantities((prev) => {
      const next = Math.max(0, (prev[id] ?? 0) + delta);
      return { ...prev, [id]: next };
    });
  };

  const resetAndClose = () => {
    setClient('');
    setPhone('');
    setZone('Club Horno & Cancha');
    setDate(getTodayISO());
    setMethod('Pago Móvil');
    setStatus('pendiente');
    setNotes('');
    setQuantities({});
    setFormError('');
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!client.trim()) {
      setFormError('Ingresa el nombre del cliente.');
      return;
    }
    if (selectedItems.length === 0) {
      setFormError('Agrega al menos un producto al pedido.');
      return;
    }
    const pedido: Pedido = {
      id: `ped_${Date.now().toString().slice(-6)}`,
      date,
      dayLabel: getDayLabelFromISO(date),
      client: client.trim(),
      phone: phone.trim(),
      zone: zone.trim() || 'Por definir',
      items: selectedItems,
      totalUsd: Math.round(totals.totalUsd * 100) / 100,
      costUsd: Math.round(totals.costUsd * 100) / 100,
      bcvAtOrder: state.bcv,
      method,
      status,
      fulfillmentStatus: 'confirmado',
      statusUpdatedAt: getTodayISO(),
      socioId: socioId || undefined,
      notes: notes.trim() || undefined,
    };
    onCreateOrder(pedido, addDelivery);
    resetAndClose();
  };

  return (
    <Modal
      open={open}
      onClose={resetAndClose}
      title="Registrar Nuevo Pedido"
      subtitle={`Tasa BCV actual: ${state.bcv.toFixed(2)} Bs/$ · Redondeo ceil50`}
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError && (
          <div className="rounded-xl bg-cereza/10 border border-cereza/30 px-3.5 py-2.5 text-xs font-semibold text-cereza">
            {formError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-cacao/80 mb-1" htmlFor="ord-client">
              Cliente *
            </label>
            <input
              id="ord-client"
              type="text"
              value={client}
              onChange={(e) => {
                setClient(e.target.value);
                setFormError('');
              }}
              placeholder="Ej. María Fernanda Pérez"
              className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm focus:border-dorado focus:outline-none focus:ring-2 focus:ring-dorado/40"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-cacao/80 mb-1" htmlFor="ord-phone">
              WhatsApp / Teléfono
            </label>
            <input
              id="ord-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0414-1234567"
              className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm focus:border-dorado focus:outline-none focus:ring-2 focus:ring-dorado/40"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-cacao/80 mb-1" htmlFor="ord-zone">
              Zona / Punto de entrega
            </label>
            <input
              id="ord-zone"
              type="text"
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm focus:border-dorado focus:outline-none focus:ring-2 focus:ring-dorado/40"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-cacao/80 mb-1" htmlFor="ord-date">
              Fecha del pedido
            </label>
            <input
              id="ord-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm tabular-nums focus:border-dorado focus:outline-none focus:ring-2 focus:ring-dorado/40"
            />
          </div>
        </div>

        {/* Product Selector */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-cacao/80">Selecciona productos *</span>
            {selectedItems.length > 0 && (
              <button
                type="button"
                onClick={() => setQuantities({})}
                className="inline-flex items-center gap-1 text-xs font-medium text-cereza hover:underline cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
                Limpiar selección
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {state.catalog.map((item) => {
              const q = quantities[item.id] ?? 0;
              return (
                <div
                  key={item.id}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 transition-colors ${
                    q > 0
                      ? 'border-dorado bg-dorado/15'
                      : 'border-cacao/15 bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-cacao truncate">{item.name}</p>
                    <p className="text-[11px] text-cacao/65 tabular-nums">
                      {fmtUSD(item.priceUsd)} · {fmtBs(item.priceUsd * state.bcv)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => adjustQty(item.id, -1)}
                      aria-label={`Quitar ${item.name}`}
                      className="h-7 w-7 flex items-center justify-center rounded-md border border-cacao/20 bg-crema hover:bg-cacao/10 cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-6 text-center text-xs font-bold tabular-nums">{q}</span>
                    <button
                      type="button"
                      onClick={() => adjustQty(item.id, 1)}
                      aria-label={`Agregar ${item.name}`}
                      className="h-7 w-7 flex items-center justify-center rounded-md bg-cacao text-tiza hover:bg-cacao/85 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-cacao/80 mb-1" htmlFor="ord-method">
              Método de pago
            </label>
            <select
              id="ord-method"
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm focus:border-dorado focus:outline-none"
            >
              <option value="Pago Móvil">Pago Móvil</option>
              <option value="Efectivo USD">Efectivo USD</option>
              <option value="Zelle">Zelle</option>
              <option value="Mixto">Mixto</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-cacao/80 mb-1" htmlFor="ord-status">
              Estado de pago
            </label>
            <select
              id="ord-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as 'pendiente' | 'pagado')}
              className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm focus:border-dorado focus:outline-none"
            >
              <option value="pendiente">Pendiente</option>
              <option value="pagado">Pagado</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-cacao/80 mb-1" htmlFor="ord-socio">
              Socio / Repartidor
            </label>
            <select
              id="ord-socio"
              value={socioId}
              onChange={(e) => setSocioId(e.target.value)}
              className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm focus:border-dorado focus:outline-none"
            >
              <option value="">Sin socio (directo)</option>
              {state.socios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-cacao/80 mb-1" htmlFor="ord-notes">
            Notas adicionales
          </label>
          <input
            id="ord-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Horario preferido, empaque especial, cambio..."
            className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm focus:border-dorado focus:outline-none"
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-cacao/80 cursor-pointer">
          <input
            type="checkbox"
            checked={addDelivery}
            onChange={(e) => setAddDelivery(e.target.checked)}
            className="h-4 w-4 accent-cancha rounded"
          />
          <span>Programar automáticamente en la lista de entregas de Producción</span>
        </label>

        {/* Summary footer */}
        <div className="rounded-xl bg-crema border border-cacao/15 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium text-cacao/65">
              Total del pedido ({selectedItems.reduce((a, i) => a + i.qty, 0)} ítems)
            </p>
            <div className="flex items-baseline gap-2.5 mt-0.5">
              <span className="font-display text-2xl font-bold text-cacao tabular-nums">
                {fmtUSD(totals.totalUsd)}
              </span>
              <span className="text-sm font-semibold text-cancha tabular-nums">
                {fmtBs(totals.totalBs)}
              </span>
            </div>
            <p className="text-[11px] text-cacao/60 tabular-nums">
              Costo estimado: {fmtUSD(totals.costUsd)} · Ganancia bruta: {fmtUSD(totals.totalUsd - totals.costUsd)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={resetAndClose}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-cacao/20 hover:bg-cacao/5 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold rounded-lg bg-cereza hover:bg-cereza/90 text-tiza shadow-sm cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4" />
              Guardar Pedido
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
