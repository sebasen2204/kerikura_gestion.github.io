import React, { useMemo, useState } from 'react';
import { Check, ClipboardList, Flame, PackageCheck, Plus, Trash2, Truck } from 'lucide-react';
import { AppState, Entrega, FulfillmentStatus, HorneadoSlot } from '../types';
import { calcRecipeTotals, computeProductionTrays, fmtBs, fmtUSD } from '../utils/bakeryLogic';
import { getTodayISO } from '../data/defaultState';
import { Modal } from '../components/Modal';

interface ProduccionViewProps {
  state: AppState;
  onAddHorneado: (slot: HorneadoSlot) => void;
  onCycleHorneadoStatus: (id: string) => void;
  onDeleteHorneado: (id: string) => void;
  onAddEntrega: (entrega: Entrega) => void;
  onToggleEntrega: (id: string) => void;
  onDeleteEntrega: (id: string) => void;
  onUpdateFulfillmentStatus: (id: string, status: FulfillmentStatus) => void;
  onNavigateToPedidos: () => void;
}

export const ProduccionView: React.FC<ProduccionViewProps> = ({
  state,
  onAddHorneado,
  onCycleHorneadoStatus,
  onDeleteHorneado,
  onAddEntrega,
  onToggleEntrega,
  onDeleteEntrega,
  onUpdateFulfillmentStatus,
  onNavigateToPedidos,
}) => {
  const [calcRecipeId, setCalcRecipeId] = useState(state.recipes[0]?.id ?? '');
  const [calcTargetUnits, setCalcTargetUnits] = useState(24);
  const [showSlotModal, setShowSlotModal] = useState(false);
  const [showEntregaModal, setShowEntregaModal] = useState(false);

  // Horneado form
  const [slotDay, setSlotDay] = useState('Vie');
  const [slotRecipeId, setSlotRecipeId] = useState(state.recipes[0]?.id ?? '');
  const [slotBatches, setSlotBatches] = useState(1);
  const [slotTime, setSlotTime] = useState('09:00 AM');

  // Entrega form
  const [entClient, setEntClient] = useState('');
  const [entZone, setEntZone] = useState('Club Horno & Cancha');
  const [entWindow, setEntWindow] = useState('11:00 AM - 12:00 PM');
  const [entSummary, setEntSummary] = useState('');
  const [entSocioId, setEntSocioId] = useState(state.socios[0]?.id ?? '');

  const calcRecipe = useMemo(
    () => state.recipes.find((r) => r.id === calcRecipeId) ?? state.recipes[0],
    [state.recipes, calcRecipeId]
  );

  const requiredBatches = useMemo(() => {
    if (!calcRecipe || calcRecipe.yieldUnits <= 0) return 1;
    return Math.ceil(Math.max(1, calcTargetUnits) / calcRecipe.yieldUnits);
  }, [calcRecipe, calcTargetUnits]);

  const calcTotals = useMemo(
    () => calcRecipeTotals(calcRecipe, state.bcv, requiredBatches),
    [calcRecipe, state.bcv, requiredBatches]
  );

  const handleCreateSlot = (e: React.FormEvent) => {
    e.preventDefault();
    onAddHorneado({
      id: `hor_${Date.now().toString().slice(-5)}`,
      day: slotDay,
      recipeId: slotRecipeId,
      batches: Math.max(1, slotBatches),
      timeSlot: slotTime.trim() || '09:00 AM',
      status: 'planificado',
    });
    setShowSlotModal(false);
  };

  const handleCreateEntrega = (e: React.FormEvent) => {
    e.preventDefault();
    if (!entClient.trim()) return;
    onAddEntrega({
      id: `ent_${Date.now().toString().slice(-5)}`,
      date: getTodayISO(),
      window: entWindow.trim() || 'Por coordinar',
      zone: entZone.trim() || 'Caracas',
      client: entClient.trim(),
      summary: entSummary.trim() || 'Pedido artesanal',
      socioId: entSocioId,
      done: false,
    });
    setEntClient('');
    setEntSummary('');
    setShowEntregaModal(false);
  };

  const traySummary = useMemo(
    () => computeProductionTrays(state.pedidos),
    [state.pedidos]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-cacao">
            Producción, Horneado y Entregas
          </h2>
          <p className="text-xs text-cacao/65">
            Calcula bandejas automáticamente desde los pedidos <strong className="text-cacao">Confirmados</strong> y organiza tu calendario de hornos y despachos.
          </p>
        </div>
        <button
          type="button"
          onClick={onNavigateToPedidos}
          className="inline-flex items-center gap-1.5 rounded-lg border border-cacao/20 bg-white hover:bg-dorado/20 text-cacao px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
        >
          <ClipboardList className="h-3.5 w-3.5" />
          Gestionar Pedidos ({traySummary.confirmedOrders.length} confirmados)
        </button>
      </div>

      {/* Automatic Trays from Confirmed Orders */}
      <section className="rounded-2xl bg-white border border-dorado/70 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold text-cacao">
              Bandejas Automáticas (Pedidos Confirmados)
            </h3>
            <p className="text-xs text-cacao/65">
              Reglas de horno: Chispitas 48/bandeja · Craqueladas 16/bandeja · Grandes Rellenas 12/bandeja · Roles 12/bandeja.
            </p>
          </div>
          <div className="text-right tabular-nums">
            <span className="text-[11px] font-medium text-cacao/60 block">Total estimado</span>
            <span className="font-display text-xl font-bold text-cereza">
              {traySummary.totalTrays} {traySummary.totalTrays === 1 ? 'bandeja' : 'bandejas'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {traySummary.requirements.map((req) => (
            <div
              key={req.key}
              data-testid={`tray-card-${req.key}`}
              className={`rounded-xl border p-3.5 flex flex-col gap-2 ${
                req.units > 0
                  ? 'bg-crema/70 border-dorado/70'
                  : 'bg-tiza/60 border-cacao/10 opacity-75'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-cacao leading-tight">
                    {req.label}
                  </p>
                  <p className="text-[11px] text-cacao/60 tabular-nums">
                    {req.capacity} uds / bandeja
                  </p>
                </div>
                <span
                  className={`font-display text-lg font-bold tabular-nums shrink-0 ${
                    req.trays > 0 ? 'text-cereza' : 'text-cacao/40'
                  }`}
                >
                  {req.trays} {req.trays === 1 ? 'bdj' : 'bdjs'}
                </span>
              </div>

              <div className="space-y-1">
                <div className="flex items-baseline justify-between text-xs tabular-nums">
                  <span className="font-bold text-cacao">
                    {req.units} {req.unitLabel}
                  </span>
                  <span className="text-[11px] text-cacao/60">{req.fillPct}%</span>
                </div>
                <div className="h-2 rounded-full bg-cacao/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      req.units > 0 ? 'bg-naranja' : 'bg-cacao/20'
                    }`}
                    style={{ width: `${Math.min(100, req.fillPct)}%` }}
                  />
                </div>
                <p className="text-[11px] text-cacao/65 tabular-nums">
                  {req.units === 0
                    ? 'Sin unidades pendientes'
                    : req.leftoverSlots > 0
                      ? `Sobra espacio para ${req.leftoverSlots} ud(s)`
                      : 'Bandeja llena exacta'}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Confirmed Orders Feeding Production */}
        <div className="pt-2 border-t border-cacao/10 space-y-2">
          <p className="text-xs font-semibold text-cacao/75">
            Pedidos confirmados en esta tanda ({traySummary.confirmedOrders.length})
          </p>
          {traySummary.confirmedOrders.length === 0 ? (
            <div className="rounded-xl bg-crema/50 border border-cacao/10 p-4 text-center text-xs text-cacao/65">
              No hay pedidos en estado «Confirmado». Los pedidos «En producción», «En camino» o «Entregado» salen automáticamente de este cálculo.
            </div>
          ) : (
            <div className="space-y-2">
              {traySummary.confirmedOrders.map((pedido) => (
                <div
                  key={pedido.id}
                  className="rounded-xl bg-crema/50 border border-cacao/10 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-cacao truncate">
                      {pedido.client}{' '}
                      <span className="font-normal text-cacao/60 tabular-nums">
                        · #{pedido.id.replace('ped_', '')} · {pedido.zone}
                      </span>
                    </p>
                    <p className="text-[11px] text-cacao/75">
                      {pedido.items.map((i) => `${i.qty}x ${i.name}`).join(' · ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={() => onUpdateFulfillmentStatus(pedido.id, 'en_produccion')}
                      className="inline-flex items-center gap-1 rounded-lg bg-naranja hover:bg-naranja/90 text-tiza px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Flame className="h-3 w-3" />
                      A producción
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateFulfillmentStatus(pedido.id, 'entregado')}
                      className="inline-flex items-center gap-1 rounded-lg bg-cancha hover:bg-cancha/90 text-tiza px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <PackageCheck className="h-3 w-3" />
                      Entregado
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Production Calculator */}
      <section className="rounded-2xl bg-cacao text-tiza border border-dorado/40 p-5 shadow-sm">
        <h3 className="font-display text-base font-semibold text-dorado mb-4">
          Calculadora Rápida de Lotes
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs text-tiza/75 mb-1" htmlFor="calc-rec">
              Receta base
            </label>
            <select
              id="calc-rec"
              value={calcRecipeId}
              onChange={(e) => setCalcRecipeId(e.target.value)}
              className="w-full rounded-lg bg-tiza/10 border border-dorado/50 px-3 py-2 text-sm text-tiza focus:outline-none"
            >
              {state.recipes.map((r) => (
                <option key={r.id} value={r.id} className="text-cacao">
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-tiza/75 mb-1" htmlFor="calc-units">
              Meta de {calcRecipe.yieldUnitName}s a producir
            </label>
            <input
              id="calc-units"
              type="number"
              min={1}
              value={calcTargetUnits}
              onChange={(e) => setCalcTargetUnits(Math.max(1, parseInt(e.target.value, 10) || 1))}
              className="w-full rounded-lg bg-tiza/10 border border-dorado/50 px-3 py-2 text-sm font-bold text-tiza tabular-nums"
            />
          </div>
          <div className="rounded-xl bg-tiza/10 px-4 py-2.5 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] text-tiza/70">Lotes necesarios</p>
              <p className="font-display text-2xl font-bold text-dorado tabular-nums">
                {requiredBatches} ({requiredBatches * calcRecipe.yieldUnits} {calcRecipe.yieldUnitName})
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-tiza/70">Costo estimado</p>
              <p className="text-sm font-bold tabular-nums">{fmtUSD(calcTotals.totalUsd)}</p>
              <p className="text-[11px] text-dorado tabular-nums">{fmtBs(calcTotals.totalBs)}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Weekly Baking Schedule */}
        <section className="rounded-2xl bg-white border border-cacao/10 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-naranja" />
              <h3 className="font-display text-base font-semibold text-cacao">
                Plan de Horneado
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowSlotModal(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-cacao text-tiza px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Programar tanda
            </button>
          </div>

          <div className="space-y-2.5">
            {state.horneado.length === 0 ? (
              <p className="text-sm text-cacao/60 py-4 text-center">Sin tandas programadas.</p>
            ) : (
              state.horneado.map((slot) => {
                const recipe = state.recipes.find((r) => r.id === slot.recipeId);
                const statusLabel =
                  slot.status === 'listo'
                    ? 'Listo'
                    : slot.status === 'en_horno'
                      ? 'En horno'
                      : 'Planificado';
                const statusStyle =
                  slot.status === 'listo'
                    ? 'bg-cancha text-tiza'
                    : slot.status === 'en_horno'
                      ? 'bg-naranja text-tiza'
                      : 'bg-crema text-cacao border border-cacao/20';

                return (
                  <div
                    key={slot.id}
                    className="rounded-xl border border-cacao/10 bg-crema/40 p-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-cacao truncate">
                        {slot.day} · {recipe?.name ?? 'Receta'}
                      </p>
                      <p className="text-[11px] text-cacao/65">
                        {slot.timeSlot} · {slot.batches} lote(s) · {recipe?.bakeTemp} ({recipe?.bakeTime})
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onCycleHorneadoStatus(slot.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${statusStyle}`}
                        title="Cambiar estado de horneado"
                      >
                        {statusLabel}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteHorneado(slot.id)}
                        aria-label="Eliminar tanda"
                        className="p-1.5 text-cacao/40 hover:text-cereza cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Deliveries Schedule */}
        <section className="rounded-2xl bg-white border border-cacao/10 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Truck className="h-5 w-5 text-cancha" />
              <h3 className="font-display text-base font-semibold text-cacao">
                Agenda de Entregas
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowEntregaModal(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-cancha text-tiza px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Nueva entrega
            </button>
          </div>

          <div className="space-y-2.5">
            {state.entregas.length === 0 ? (
              <p className="text-sm text-cacao/60 py-4 text-center">No hay entregas pendientes.</p>
            ) : (
              state.entregas.map((ent) => {
                const socio = state.socios.find((s) => s.id === ent.socioId);
                return (
                  <div
                    key={ent.id}
                    className={`rounded-xl border p-3 flex items-start justify-between gap-3 ${
                      ent.done ? 'bg-cancha/8 border-cancha/25' : 'bg-crema/40 border-cacao/10'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => onToggleEntrega(ent.id)}
                        aria-label={`Marcar entrega de ${ent.client}`}
                        className={`mt-0.5 h-5 w-5 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                          ent.done ? 'bg-cancha border-cancha text-tiza' : 'bg-white border-cacao/30'
                        }`}
                      >
                        {ent.done && <Check className="h-3.5 w-3.5" />}
                      </button>
                      <div className="min-w-0">
                        <p className={`text-sm font-semibold text-cacao truncate ${ent.done ? 'line-through opacity-65' : ''}`}>
                          {ent.client} · {ent.zone}
                        </p>
                        <p className="text-[11px] text-cacao/65">
                          {ent.date} · {ent.window} · {ent.summary}
                        </p>
                        {socio && (
                          <p className="text-[11px] text-cancha font-medium">
                            Reparte: {socio.name}
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteEntrega(ent.id)}
                      aria-label={`Eliminar entrega de ${ent.client}`}
                      className="p-1.5 text-cacao/40 hover:text-cereza shrink-0 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      <Modal open={showSlotModal} onClose={() => setShowSlotModal(false)} title="Programar tanda de horneado" maxWidthClass="max-w-md">
        <form onSubmit={handleCreateSlot} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1" htmlFor="hor-day">Día</label>
              <select
                id="hor-day"
                value={slotDay}
                onChange={(e) => setSlotDay(e.target.value)}
                className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm"
              >
                {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" htmlFor="hor-time">Hora</label>
              <input
                id="hor-time"
                type="text"
                value={slotTime}
                onChange={(e) => setSlotTime(e.target.value)}
                className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1" htmlFor="hor-rec">Receta</label>
            <select
              id="hor-rec"
              value={slotRecipeId}
              onChange={(e) => setSlotRecipeId(e.target.value)}
              className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm"
            >
              {state.recipes.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1" htmlFor="hor-bat">Cantidad de lotes</label>
            <input
              id="hor-bat"
              type="number"
              min={1}
              value={slotBatches}
              onChange={(e) => setSlotBatches(Math.max(1, parseInt(e.target.value, 10) || 1))}
              className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowSlotModal(false)} className="px-4 py-2 text-xs font-semibold rounded-lg border border-cacao/20 cursor-pointer">
              Cancelar
            </button>
            <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-lg bg-cacao text-dorado cursor-pointer">
              Guardar tanda
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={showEntregaModal} onClose={() => setShowEntregaModal(false)} title="Programar entrega" maxWidthClass="max-w-md">
        <form onSubmit={handleCreateEntrega} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold mb-1" htmlFor="ent-cli">Cliente *</label>
            <input
              id="ent-cli"
              required
              type="text"
              value={entClient}
              onChange={(e) => setEntClient(e.target.value)}
              className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1" htmlFor="ent-zone">Zona</label>
              <input
                id="ent-zone"
                type="text"
                value={entZone}
                onChange={(e) => setEntZone(e.target.value)}
                className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" htmlFor="ent-win">Franja horaria</label>
              <input
                id="ent-win"
                type="text"
                value={entWindow}
                onChange={(e) => setEntWindow(e.target.value)}
                className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1" htmlFor="ent-sum">Resumen del pedido</label>
            <input
              id="ent-sum"
              type="text"
              value={entSummary}
              onChange={(e) => setEntSummary(e.target.value)}
              placeholder="Ej. 2x Roles · 1x Chispas"
              className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1" htmlFor="ent-soc">Repartidor</label>
            <select
              id="ent-soc"
              value={entSocioId}
              onChange={(e) => setEntSocioId(e.target.value)}
              className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm"
            >
              <option value="">Entrega directa</option>
              {state.socios.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowEntregaModal(false)} className="px-4 py-2 text-xs font-semibold rounded-lg border border-cacao/20 cursor-pointer">
              Cancelar
            </button>
            <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-lg bg-cancha text-tiza cursor-pointer">
              Guardar entrega
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
