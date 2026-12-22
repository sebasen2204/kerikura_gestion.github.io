import React, { useMemo } from 'react';
import {
  ArrowRight,
  DollarSign,
  PieChart,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { ChartConfiguration } from 'chart.js';
import { AppState, TabId } from '../types';
import {
  computeFinancialSummary,
  computeSocioStats,
  fmtBs,
  fmtUSD,
} from '../utils/bakeryLogic';
import { ChartCanvas } from '../components/ChartCanvas';

interface DashboardViewProps {
  state: AppState;
  onUpdateSplits: (splits: [number, number, number]) => void;
  onToggleDeductPartners: (deduct: boolean) => void;
  onNavigate: (tab: TabId) => void;
  onOpenNewOrder: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  onUpdateSplits,
  onToggleDeductPartners,
  onNavigate,
  onOpenNewOrder,
}) => {
  const summary = useMemo(
    () =>
      computeFinancialSummary(
        state.pedidos,
        state.socios,
        state.splits,
        state.deductPartners
      ),
    [state.pedidos, state.socios, state.splits, state.deductPartners]
  );

  const socioStats = useMemo(
    () => computeSocioStats(state.socios, state.pedidos),
    [state.socios, state.pedidos]
  );

  const daysOrder = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  const dayChartConfig: ChartConfiguration = useMemo(() => {
    const revByDay = daysOrder.map((d) =>
      state.pedidos
        .filter((p) => p.dayLabel === d)
        .reduce((acc, p) => acc + p.totalUsd, 0)
    );
    const costByDay = daysOrder.map((d) =>
      state.pedidos
        .filter((p) => p.dayLabel === d)
        .reduce((acc, p) => acc + p.costUsd, 0)
    );
    return {
      type: 'bar',
      data: {
        labels: daysOrder,
        datasets: [
          {
            label: 'Ingresos ($)',
            data: revByDay,
            backgroundColor: '#2D6A4F',
            borderRadius: 6,
          },
          {
            label: 'Costos ($)',
            data: costByDay,
            backgroundColor: '#F77F00',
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
    };
  }, [state.pedidos]);

  const splitChartConfig: ChartConfiguration = useMemo(
    () => ({
      type: 'doughnut',
      data: {
        labels: state.splitLabels.map((lbl, i) => `${lbl} (${state.splits[i]}%)`),
        datasets: [
          {
            data: summary.splitAmountsUsd.map((v) => Math.max(0.01, Math.round(v * 100) / 100)),
            backgroundColor: ['#2C1816', '#F77F00', '#2D6A4F'],
            borderWidth: 2,
            borderColor: '#FAF9F6',
          },
        ],
      },
      options: {
        cutout: '62%',
        plugins: {
          legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } },
        },
      },
    }),
    [state.splitLabels, state.splits, summary.splitAmountsUsd]
  );

  const socioChartConfig: ChartConfiguration = useMemo(
    () => ({
      type: 'bar',
      data: {
        labels: socioStats.map((s) => s.socio.name.split(' ')[0]),
        datasets: [
          {
            label: 'Ventas ($)',
            data: socioStats.map((s) => Math.round(s.totalSalesUsd * 100) / 100),
            backgroundColor: '#FCBF49',
            borderRadius: 6,
          },
          {
            label: 'Comisión ganada ($)',
            data: socioStats.map((s) => Math.round(s.totalEarnedUsd * 100) / 100),
            backgroundColor: '#D62828',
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
    [socioStats]
  );

  const handleSplitChange = (idx: 0 | 1 | 2, val: string) => {
    const parsed = Math.max(0, Math.min(100, parseFloat(val) || 0));
    const next: [number, number, number] = [...state.splits] as [number, number, number];
    next[idx] = parsed;
    onUpdateSplits(next);
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-cacao/10 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-cacao/65">
            <span>Ingresos Totales</span>
            <DollarSign className="h-4 w-4 text-cancha" />
          </div>
          <p className="mt-2 font-display text-2xl sm:text-3xl font-bold text-cacao tabular-nums">
            {fmtUSD(summary.revenueUsd)}
          </p>
          <p className="mt-0.5 text-xs font-semibold text-cancha tabular-nums">
            {fmtBs(summary.revenueUsd * state.bcv)}
          </p>
          <p className="mt-2 text-[11px] text-cacao/60 tabular-nums">
            Cobrado {fmtUSD(summary.paidRevenueUsd)} · Por cobrar {fmtUSD(summary.pendingRevenueUsd)}
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-cacao/10 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-cacao/65">
            <span>Costo de Recetas</span>
            <Wallet className="h-4 w-4 text-naranja" />
          </div>
          <p className="mt-2 font-display text-2xl sm:text-3xl font-bold text-cacao tabular-nums">
            {fmtUSD(summary.costUsd)}
          </p>
          <p className="mt-0.5 text-xs font-semibold text-naranja tabular-nums">
            {fmtBs(summary.costUsd * state.bcv)}
          </p>
          <p className="mt-2 text-[11px] text-cacao/60 tabular-nums">
            {state.pedidos.length} pedidos registrados esta semana
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-cacao/10 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-cacao/65">
            <span>Ganancia Neta</span>
            <TrendingUp className="h-4 w-4 text-cancha" />
          </div>
          <p className="mt-2 font-display text-2xl sm:text-3xl font-bold text-cancha tabular-nums">
            {fmtUSD(summary.netProfitUsd)}
          </p>
          <p className="mt-0.5 text-xs font-semibold text-cacao/75 tabular-nums">
            {fmtBs(summary.netProfitUsd * state.bcv)}
          </p>
          <p className="mt-2 text-[11px] text-cacao/60 tabular-nums">
            Margen neto: {summary.marginPct.toLocaleString('es-VE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%
          </p>
        </div>

        <div className="rounded-2xl bg-cacao text-tiza border border-dorado/40 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-tiza/75">
            <span>Comisiones Socios</span>
            <Users className="h-4 w-4 text-dorado" />
          </div>
          <p className="mt-2 font-display text-2xl sm:text-3xl font-bold text-dorado tabular-nums">
            {fmtUSD(summary.partnerCommissionsUsd)}
          </p>
          <p className="mt-0.5 text-xs font-semibold text-tiza/85 tabular-nums">
            {fmtBs(summary.partnerCommissionsUsd * state.bcv)}
          </p>
          <p className="mt-2 text-[11px] text-tiza/65">
            {state.deductPartners ? 'Descontadas antes del reparto' : 'Excluidas del reparto'}
          </p>
        </div>
      </section>

      {/* Editable Profit Split Bar */}
      <section className="rounded-2xl bg-white border border-cacao/10 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <PieChart className="h-5 w-5 text-cancha" />
            <h2 className="font-display text-lg font-semibold text-cacao">
              Reparto de Ganancia Neta
            </h2>
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-cacao/80 cursor-pointer">
            <input
              type="checkbox"
              checked={state.deductPartners}
              onChange={(e) => onToggleDeductPartners(e.target.checked)}
              className="h-4 w-4 accent-cancha rounded"
            />
            <span>Descontar comisiones de socios antes de repartir</span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {([0, 1, 2] as const).map((i) => {
            const barColors = ['bg-cacao', 'bg-naranja', 'bg-cancha'];
            return (
              <div key={i} className="rounded-xl bg-crema/65 border border-cacao/10 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-cacao">{state.splitLabels[i]}</span>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      aria-label={`Porcentaje ${state.splitLabels[i]}`}
                      value={state.splits[i]}
                      onChange={(e) => handleSplitChange(i, e.target.value)}
                      className="w-14 rounded-md border border-dorado bg-white px-2 py-1 text-xs font-bold text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-dorado/50"
                    />
                    <span className="text-xs font-bold text-cacao/70">%</span>
                  </div>
                </div>
                <div className="mt-2.5 flex items-baseline justify-between gap-2">
                  <span className="font-display text-xl font-bold text-cacao tabular-nums">
                    {fmtUSD(summary.splitAmountsUsd[i])}
                  </span>
                  <span className="text-xs font-semibold text-cacao/65 tabular-nums">
                    {fmtBs(summary.splitAmountsUsd[i] * state.bcv)}
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full rounded-full bg-cacao/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${barColors[i]}`}
                    style={{
                      width: `${Math.min(100, (state.splits[i] / Math.max(1, summary.totalSplitPct)) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
        {summary.totalSplitPct !== 100 && (
          <p className="mt-3 text-xs font-medium text-naranja tabular-nums">
            Nota: los porcentajes suman {summary.totalSplitPct}%. El cálculo normaliza proporcionalmente al 100%.
          </p>
        )}
      </section>

      {/* 3 Chart.js Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white border border-cacao/10 p-4 shadow-sm">
          <h3 className="font-display text-sm font-semibold text-cacao mb-3">
            Ingresos vs Costos por Día
          </h3>
          <ChartCanvas
            config={dayChartConfig}
            heightClass="h-60"
            ariaLabel="Gráfico de barras de ingresos y costos por día"
            testId="chart-day-revenue"
          />
        </div>
        <div className="rounded-2xl bg-white border border-cacao/10 p-4 shadow-sm">
          <h3 className="font-display text-sm font-semibold text-cacao mb-3">
            Distribución del Reparto
          </h3>
          <ChartCanvas
            config={splitChartConfig}
            heightClass="h-60"
            ariaLabel="Gráfico circular de reparto de ganancia neta"
            testId="chart-split-mix"
          />
        </div>
        <div className="rounded-2xl bg-white border border-cacao/10 p-4 shadow-sm">
          <h3 className="font-display text-sm font-semibold text-cacao mb-3">
            Desempeño de Socios
          </h3>
          <ChartCanvas
            config={socioChartConfig}
            heightClass="h-60"
            ariaLabel="Gráfico de ventas y comisiones por socio"
            testId="chart-socios"
          />
        </div>
      </section>

      {/* Partner Quick Sync & Recent Orders */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white border border-cacao/10 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-base font-semibold text-cacao">
              Resumen de Socios
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('socios')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-cancha hover:underline cursor-pointer"
            >
              Liquidar socios
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {socioStats.length === 0 ? (
            <p className="text-sm text-cacao/60">Aún no hay socios registrados.</p>
          ) : (
            <div className="divide-y divide-cacao/10">
              {socioStats.map(({ socio, ordersCount, balanceOwedUsd, totalSalesUsd }) => (
                <div key={socio.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-cacao truncate">{socio.name}</p>
                    <p className="text-xs text-cacao/60 truncate">
                      {ordersCount} pedidos · Ventas {fmtUSD(totalSalesUsd)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-cereza tabular-nums">
                      {fmtUSD(balanceOwedUsd)}
                    </p>
                    <p className="text-[11px] text-cacao/60 tabular-nums">
                      {fmtBs(balanceOwedUsd * state.bcv)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white border border-cacao/10 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-base font-semibold text-cacao">
              Pedidos Recientes
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('pagos')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-cereza hover:underline cursor-pointer"
            >
              Ver todos
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {state.pedidos.length === 0 ? (
            <div className="py-6 text-center space-y-3">
              <p className="text-sm text-cacao/65">No hay pedidos registrados todavía.</p>
              <button
                type="button"
                onClick={onOpenNewOrder}
                className="px-4 py-2 rounded-lg bg-cereza text-tiza text-xs font-semibold cursor-pointer"
              >
                Registrar primer pedido
              </button>
            </div>
          ) : (
            <div className="divide-y divide-cacao/10">
              {state.pedidos.slice(0, 4).map((p) => (
                <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-cacao truncate">{p.client}</p>
                    <p className="text-xs text-cacao/60 truncate">
                      {p.dayLabel} · {p.zone} · {p.status === 'pagado' ? 'Pagado' : 'Pendiente'}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-cacao tabular-nums">
                      {fmtUSD(p.totalUsd)}
                    </p>
                    <p className="text-[11px] text-cancha font-medium tabular-nums">
                      {fmtBs(p.totalUsd * state.bcv)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
