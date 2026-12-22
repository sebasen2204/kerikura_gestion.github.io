import React, { useMemo } from 'react';
import { Camera, Plus, Minus, Target, Trash2 } from 'lucide-react';
import { ChartConfiguration } from 'chart.js';
import {
  AppState,
  HistorialSemana,
  ProjectionChartView,
  ProjectionScheme,
  ProjectionScope,
} from '../types';
import { computeFinancialSummary, computeProjection, fmtBs, fmtUSD } from '../utils/bakeryLogic';
import { getTodayISO } from '../data/defaultState';
import { ChartCanvas } from '../components/ChartCanvas';

interface ProyeccionViewProps {
  state: AppState;
  onUpdateProj: (updater: (prev: AppState['proj']) => AppState['proj']) => void;
  onSaveSnapshot: (snap: HistorialSemana) => void;
  onDeleteSnapshot: (id: string) => void;
}

export const ProyeccionView: React.FC<ProyeccionViewProps> = ({
  state,
  onUpdateProj,
  onSaveSnapshot,
  onDeleteSnapshot,
}) => {
  const proj = state.proj;
  const result = useMemo(
    () => computeProjection(proj, state.catalog, state.bcv),
    [proj, state.catalog, state.bcv]
  );

  const currentActual = useMemo(
    () =>
      computeFinancialSummary(
        state.pedidos,
        state.socios,
        state.splits,
        state.deductPartners
      ),
    [state.pedidos, state.socios, state.splits, state.deductPartners]
  );

  const chartConfig: ChartConfiguration = useMemo(
    () => ({
      type: 'line',
      data: {
        labels: result.series.map((s) => s.label),
        datasets: [
          {
            label: 'Ingresos Proyectados ($)',
            data: result.series.map((s) => s.revenueUsd),
            borderColor: '#2D6A4F',
            backgroundColor: 'rgba(45, 106, 79, 0.12)',
            fill: true,
            tension: 0.3,
          },
          {
            label: 'Costos ($)',
            data: result.series.map((s) => s.costUsd),
            borderColor: '#F77F00',
            backgroundColor: 'rgba(247, 127, 0, 0.08)',
            fill: false,
            tension: 0.3,
          },
          {
            label: 'Ganancia Neta ($)',
            data: result.series.map((s) => s.netUsd),
            borderColor: '#D62828',
            backgroundColor: 'rgba(214, 40, 40, 0.10)',
            fill: true,
            tension: 0.3,
          },
        ],
      },
      options: {
        plugins: {
          legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } },
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: 'rgba(44,24,22,0.08)' },
            ticks: { callback: (v) => `$${v}` },
          },
          x: { grid: { display: false } },
        },
      },
    }),
    [result.series]
  );

  const historyChartConfig: ChartConfiguration = useMemo(
    () => ({
      type: 'bar',
      data: {
        labels: state.historialSemanas.map((h) => h.label),
        datasets: [
          {
            label: 'Ingreso Real ($)',
            data: state.historialSemanas.map((h) => h.revenueUsd),
            backgroundColor: '#2C1816',
            borderRadius: 6,
          },
          {
            label: 'Meta ($)',
            data: state.historialSemanas.map((h) => h.goalUsd),
            backgroundColor: '#FCBF49',
            borderRadius: 6,
          },
        ],
      },
      options: {
        plugins: {
          legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } },
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: 'rgba(44,24,22,0.08)' },
            ticks: { callback: (v) => `$${v}` },
          },
          x: { grid: { display: false } },
        },
      },
    }),
    [state.historialSemanas]
  );

  const handleSaveCurrentSnapshot = () => {
    const snap: HistorialSemana = {
      id: `his_${Date.now().toString().slice(-6)}`,
      weekKey: state.weekKey,
      savedAt: getTodayISO(),
      label: `Sem ${state.weekKey.slice(5)}`,
      revenueUsd: Math.round(currentActual.revenueUsd * 100) / 100,
      costUsd: Math.round(currentActual.costUsd * 100) / 100,
      netProfitUsd: Math.round(currentActual.netProfitUsd * 100) / 100,
      goalUsd: proj.weeklyGoalUsd,
      bcv: state.bcv,
      ordersCount: state.pedidos.length,
    };
    onSaveSnapshot(snap);
  };

  return (
    <div className="space-y-6">
      {/* Header controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-cacao">
            Simulador y Proyección Financiera
          </h2>
          <p className="text-xs text-cacao/65">
            Ajusta cantidades semanales, porcentaje BCV y esquema de socios en tiempo real.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSaveCurrentSnapshot}
          className="inline-flex items-center gap-2 rounded-lg bg-cancha hover:bg-cancha/90 text-tiza px-4 py-2 text-xs sm:text-sm font-semibold shadow-sm cursor-pointer"
        >
          <Camera className="h-4 w-4" />
          Guardar snapshot de la semana actual
        </button>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-cacao/10 p-4 shadow-sm">
          <p className="text-xs text-cacao/65 font-medium">Venta Semanal Proyectada</p>
          <p className="mt-1 font-display text-2xl font-bold text-cacao tabular-nums">
            {fmtUSD(result.weeklyRevenueUsd)}
          </p>
          <p className="text-xs text-cancha font-semibold tabular-nums">
            {fmtBs(result.weeklyRevenueUsd * state.bcv)}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-cacao/10 p-4 shadow-sm">
          <p className="text-xs text-cacao/65 font-medium">Costo Proyectado</p>
          <p className="mt-1 font-display text-2xl font-bold text-naranja tabular-nums">
            {fmtUSD(result.weeklyCostUsd)}
          </p>
          <p className="text-xs text-cacao/60 tabular-nums">
            {result.totalUnits} uds/semana (x{result.scopeMultiplier.toFixed(2)})
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-cacao/10 p-4 shadow-sm">
          <p className="text-xs text-cacao/65 font-medium">Pago Socios (Esquema)</p>
          <p className="mt-1 font-display text-2xl font-bold text-cereza tabular-nums">
            {fmtUSD(result.partnerPayoutUsd)}
          </p>
          <p className="text-xs text-cacao/60 tabular-nums">
            BCV ({proj.bcvPct}%): {fmtUSD(result.bcvShareUsd)} · Divisas: {fmtUSD(result.cashShareUsd)}
          </p>
        </div>
        <div className="rounded-2xl bg-cacao text-tiza border border-dorado/40 p-4 shadow-sm">
          <p className="text-xs text-tiza/75 font-medium">Utilidad Neta Proyectada</p>
          <p className="mt-1 font-display text-2xl font-bold text-dorado tabular-nums">
            {fmtUSD(result.netWeeklyProfitUsd)}
          </p>
          <p className="text-xs text-tiza/80 tabular-nums">
            Mensual est.: {fmtUSD(result.netWeeklyProfitUsd * 4)}
          </p>
        </div>
      </div>

      {/* Controls & Product Qty Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-2xl bg-white border border-cacao/10 p-5 shadow-sm space-y-4">
          <h3 className="font-display text-base font-semibold text-cacao">
            Unidades por Semana
          </h3>
          <div className="space-y-2.5">
            {state.catalog.map((item) => {
              const q = proj.qty[item.id] ?? 0;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-crema/55 border border-cacao/10 px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-cacao truncate">{item.name}</p>
                    <p className="text-[11px] text-cacao/60 tabular-nums">
                      PVP {fmtUSD(item.priceUsd)} · Costo {fmtUSD(item.costUsd)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProj((p) => ({
                          ...p,
                          qty: { ...p.qty, [item.id]: Math.max(0, (p.qty[item.id] ?? 0) - 1) },
                        }))
                      }
                      aria-label={`Restar ${item.name}`}
                      className="h-7 w-7 flex items-center justify-center rounded-md border border-cacao/20 bg-white hover:bg-cacao/5 cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <input
                      type="number"
                      min={0}
                      aria-label={`Cantidad proyectada ${item.name}`}
                      value={q}
                      onChange={(e) => {
                        const next = Math.max(0, parseInt(e.target.value, 10) || 0);
                        onUpdateProj((p) => ({ ...p, qty: { ...p.qty, [item.id]: next } }));
                      }}
                      className="w-12 rounded-md border border-cacao/20 bg-white py-1 text-center text-xs font-bold tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProj((p) => ({
                          ...p,
                          qty: { ...p.qty, [item.id]: (p.qty[item.id] ?? 0) + 1 },
                        }))
                      }
                      aria-label={`Sumar ${item.name}`}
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

        <div className="lg:col-span-7 space-y-5">
          {/* Parameters */}
          <div className="rounded-2xl bg-white border border-cacao/10 p-5 shadow-sm space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="flex items-center justify-between text-xs font-semibold text-cacao mb-1.5" htmlFor="bcv-pct">
                  <span>Porcentaje cobrado en Bs (BCV)</span>
                  <span className="tabular-nums text-cancha">{proj.bcvPct}%</span>
                </label>
                <input
                  id="bcv-pct"
                  type="range"
                  min={0}
                  max={100}
                  value={proj.bcvPct}
                  onChange={(e) =>
                    onUpdateProj((p) => ({ ...p, bcvPct: parseInt(e.target.value, 10) }))
                  }
                  className="w-full accent-cancha"
                />
                <p className="mt-1 text-[11px] text-cacao/60 tabular-nums">
                  {fmtBs(result.bcvShareBs)} por cobrar vía Pago Móvil / Bs
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-cacao mb-1.5" htmlFor="weekly-goal">
                  Meta semanal de ingresos ($)
                </label>
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-dorado shrink-0" />
                  <input
                    id="weekly-goal"
                    type="number"
                    min={10}
                    step={5}
                    value={proj.weeklyGoalUsd}
                    onChange={(e) =>
                      onUpdateProj((p) => ({
                        ...p,
                        weeklyGoalUsd: Math.max(1, parseFloat(e.target.value) || 0),
                      }))
                    }
                    className="w-full rounded-lg border border-dorado bg-crema/40 px-3 py-1.5 text-sm font-bold tabular-nums"
                  />
                </div>
                <p className="mt-1 text-[11px] text-cacao/60 tabular-nums">
                  Proyección vs meta: {Math.round(result.goalProgressPct)}%
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-semibold text-cacao/70 mb-1" htmlFor="proj-scheme">
                  Esquema de reparto
                </label>
                <select
                  id="proj-scheme"
                  value={proj.scheme}
                  onChange={(e) =>
                    onUpdateProj((p) => ({ ...p, scheme: e.target.value as ProjectionScheme }))
                  }
                  className="w-full rounded-lg border border-cacao/20 bg-white px-2.5 py-2 text-xs font-semibold"
                >
                  <option value="pct20">20% de utilidad</option>
                  <option value="pct25">25% de utilidad</option>
                  <option value="fixed050">$0,50 fijo por unidad</option>
                  <option value="equal">50 / 50 equitativo</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-cacao/70 mb-1" htmlFor="proj-scope">
                  Escenario / Audiencia
                </label>
                <select
                  id="proj-scope"
                  value={proj.scope}
                  onChange={(e) =>
                    onUpdateProj((p) => ({ ...p, scope: e.target.value as ProjectionScope }))
                  }
                  className="w-full rounded-lg border border-cacao/20 bg-white px-2.5 py-2 text-xs font-semibold"
                >
                  <option value="univ">Universidad (1.0x)</option>
                  <option value="club">Club Horno &amp; Cancha (1.15x)</option>
                  <option value="vecinos">Vecinos base (0.9x)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-cacao/70 mb-1" htmlFor="proj-horizon">
                  Horizonte del gráfico
                </label>
                <select
                  id="proj-horizon"
                  value={proj.chartView}
                  onChange={(e) =>
                    onUpdateProj((p) => ({
                      ...p,
                      chartView: e.target.value as ProjectionChartView,
                    }))
                  }
                  className="w-full rounded-lg border border-cacao/20 bg-white px-2.5 py-2 text-xs font-semibold"
                >
                  <option value="3m">3 meses</option>
                  <option value="6m">6 meses</option>
                  <option value="12m">12 meses</option>
                </select>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-cacao/10 p-5 shadow-sm">
            <h3 className="font-display text-base font-semibold text-cacao mb-3">
              Curva de Crecimiento ({proj.chartView})
            </h3>
            <ChartCanvas
              config={chartConfig}
              heightClass="h-64"
              ariaLabel="Proyección de ingresos, costos y utilidad neta"
              testId="chart-projection"
            />
          </div>
        </div>
      </div>

      {/* Historical Snapshots Comparison */}
      <section className="rounded-2xl bg-white border border-cacao/10 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 className="font-display text-base font-semibold text-cacao">
            Historial de Semanas vs Meta ({fmtUSD(proj.weeklyGoalUsd)})
          </h3>
          <span className="text-xs text-cacao/65 tabular-nums">
            Semana actual en curso: {fmtUSD(currentActual.revenueUsd)} (
            {Math.round((currentActual.revenueUsd / Math.max(1, proj.weeklyGoalUsd)) * 100)}%)
          </span>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <ChartCanvas
            config={historyChartConfig}
            heightClass="h-56"
            ariaLabel="Comparativa de semanas guardadas contra la meta semanal"
          />
          <div className="divide-y divide-cacao/10 overflow-y-auto max-h-56">
            {state.historialSemanas.length === 0 ? (
              <p className="text-sm text-cacao/60 py-6 text-center">
                Aún no hay snapshots guardados.
              </p>
            ) : (
              state.historialSemanas.map((h) => {
                const pct = h.goalUsd > 0 ? Math.round((h.revenueUsd / h.goalUsd) * 100) : 0;
                return (
                  <div key={h.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-cacao">
                        {h.label} · {h.ordersCount} pedidos
                      </p>
                      <p className="text-[11px] text-cacao/60 tabular-nums">
                        {h.savedAt} · BCV {h.bcv.toFixed(2)} · Meta {fmtUSD(h.goalUsd)} ({pct}%)
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <p className="text-sm font-bold text-cancha tabular-nums">
                          {fmtUSD(h.revenueUsd)}
                        </p>
                        <p className="text-[11px] text-cacao/60 tabular-nums">
                          Neto {fmtUSD(h.netProfitUsd)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteSnapshot(h.id)}
                        aria-label={`Eliminar snapshot ${h.label}`}
                        className="p-1.5 rounded-lg text-cacao/45 hover:text-cereza hover:bg-cereza/10 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
