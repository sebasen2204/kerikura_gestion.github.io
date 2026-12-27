import React, { useMemo, useState } from 'react';
import { CheckCircle2, Plus, RotateCcw, Trash2, Users } from 'lucide-react';
import { AppState, Socio } from '../types';
import { computeSocioStats, fmtBs, fmtUSD } from '../utils/bakeryLogic';
import { ConfirmDialog, Modal } from '../components/Modal';

interface SociosViewProps {
  state: AppState;
  onSaveSocio: (socio: Socio) => void;
  onDeleteSocio: (id: string) => void;
  onSettleSocio: (id: string, amountUsd: number) => void;
  onResetSocioWeek: (id: string) => void;
}

export const SociosView: React.FC<SociosViewProps> = ({
  state,
  onSaveSocio,
  onDeleteSocio,
  onSettleSocio,
  onResetSocioWeek,
}) => {
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [role, setRole] = useState('Repartidor');
  const [phone, setPhone] = useState('');
  const [commType, setCommType] = useState<'pct' | 'fixed'>('pct');
  const [commVal, setCommVal] = useState('10');
  const [deleteTarget, setDeleteTarget] = useState<Socio | null>(null);

  const stats = useMemo(
    () => computeSocioStats(state.socios, state.pedidos),
    [state.socios, state.pedidos]
  );

  const totalPendingUsd = stats.reduce((a, s) => a + s.balanceOwedUsd, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSaveSocio({
      id: `soc_${Date.now().toString().slice(-5)}`,
      name: name.trim(),
      role: role.trim() || 'Socio',
      phone: phone.trim(),
      commissionType: commType,
      commissionValue: Math.max(0, parseFloat(commVal) || 0),
      paidThisWeekUsd: 0,
      pendingReset: false,
    });
    setName('');
    setPhone('');
    setCommVal('10');
    setShowModal(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-cacao">
            Socios y Repartidores
          </h2>
          <p className="text-xs text-cacao/65">
            Total por liquidar esta semana:{' '}
            <strong className="text-cereza tabular-nums">{fmtUSD(totalPendingUsd)}</strong> (
            <span className="tabular-nums">{fmtBs(totalPendingUsd * state.bcv)}</span>)
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-cacao text-dorado px-4 py-2 text-xs sm:text-sm font-semibold shadow-sm cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Nuevo socio
        </button>
      </div>

      {stats.length === 0 ? (
        <div className="rounded-2xl bg-white border border-cacao/10 p-8 text-center text-sm text-cacao/65">
          Agrega socios o repartidores para calcular sus comisiones automáticamente.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {stats.map(
            ({
              socio,
              ordersCount,
              paidOrdersCount,
              totalSalesUsd,
              totalEarnedUsd,
              pendingFromOrdersUsd,
              balanceOwedUsd,
            }) => (
              <article
                key={socio.id}
                className="rounded-2xl bg-white border border-cacao/10 p-5 shadow-sm flex flex-col gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-11 w-11 rounded-full bg-crema border border-dorado flex items-center justify-center shrink-0">
                      <Users className="h-5 w-5 text-cacao" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-lg font-bold text-cacao truncate">
                        {socio.name}
                      </h3>
                      <p className="text-xs text-cacao/65 truncate">
                        {socio.role}
                        {socio.phone ? ` · ${socio.phone}` : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(socio)}
                    aria-label={`Eliminar socio ${socio.name}`}
                    className="p-1.5 text-cacao/40 hover:text-cereza cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-xl bg-crema/65 border border-cacao/10 p-3 text-center">
                  <div>
                    <p className="text-[10px] text-cacao/60">Comisión</p>
                    <p className="text-xs font-bold text-cacao tabular-nums">
                      {socio.commissionType === 'pct'
                        ? `${socio.commissionValue}%`
                        : `${fmtUSD(socio.commissionValue)}/ped`}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-cacao/60">Pedidos</p>
                    <p className="text-xs font-bold text-cacao tabular-nums">
                      {paidOrdersCount}/{ordersCount} pagados
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-cacao/60">Ventas</p>
                    <p className="text-xs font-bold text-cancha tabular-nums">
                      {fmtUSD(totalSalesUsd)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div>
                    <p className="text-[11px] text-cacao/60">
                      Ganado {fmtUSD(totalEarnedUsd)} · Pagado {fmtUSD(socio.paidThisWeekUsd)} · En espera {fmtUSD(pendingFromOrdersUsd)}
                    </p>
                    <div className="flex items-baseline gap-2 mt-0.5">
                      <span className="font-display text-2xl font-bold text-cereza tabular-nums">
                        {fmtUSD(balanceOwedUsd)}
                      </span>
                      <span className="text-xs font-semibold text-cacao/70 tabular-nums">
                        {fmtBs(balanceOwedUsd * state.bcv)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1 border-t border-cacao/10">
                  <button
                    type="button"
                    disabled={balanceOwedUsd <= 0.005}
                    onClick={() => onSettleSocio(socio.id, totalEarnedUsd)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-cancha text-tiza px-3 py-2 text-xs font-semibold hover:bg-cancha/90 disabled:opacity-40 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Liquidar saldo
                  </button>
                  <button
                    type="button"
                    onClick={() => onResetSocioWeek(socio.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-cacao/20 bg-white px-3 py-2 text-xs font-semibold hover:bg-crema cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reiniciar semana
                  </button>
                </div>
              </article>
            )
          )}
        </div>
      )}

      <Modal open={showModal} onClose={() => setShowModal(false)} title="Registrar Socio / Repartidor" maxWidthClass="max-w-md">
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold mb-1" htmlFor="soc-name">Nombre *</label>
            <input
              id="soc-name"
              required
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1" htmlFor="soc-role">Rol / Zona</label>
              <input
                id="soc-role"
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" htmlFor="soc-phone">Teléfono</label>
              <input
                id="soc-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1" htmlFor="soc-type">Tipo de comisión</label>
              <select
                id="soc-type"
                value={commType}
                onChange={(e) => setCommType(e.target.value as 'pct' | 'fixed')}
                className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm"
              >
                <option value="pct">Porcentaje (%)</option>
                <option value="fixed">Monto fijo ($/pedido)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" htmlFor="soc-val">Valor</label>
              <input
                id="soc-val"
                type="number"
                step="0.05"
                min="0"
                value={commVal}
                onChange={(e) => setCommVal(e.target.value)}
                className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm tabular-nums"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-xs font-semibold rounded-lg border border-cacao/20 cursor-pointer">
              Cancelar
            </button>
            <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-lg bg-cancha text-tiza cursor-pointer">
              Guardar socio
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Eliminar socio"
        message={`¿Deseas eliminar a "${deleteTarget?.name ?? ''}"?`}
        confirmLabel="Eliminar"
        danger
        onConfirm={() => {
          if (deleteTarget) onDeleteSocio(deleteTarget.id);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
