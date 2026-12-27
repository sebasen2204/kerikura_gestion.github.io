import React, { useMemo, useState } from 'react';
import {
  Cookie,
  Flame,
  Minus,
  Package,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AppState, BakedStock, StockUnitKey } from '../types';
import {
  computeBakedStockSummary,
  EMPTY_BAKED_STOCK,
  fmtBs,
  fmtUSD,
  STOCK_META,
  TRAY_CAPACITIES,
} from '../utils/bakeryLogic';

interface StockRealizadoViewProps {
  state: AppState;
  onAdjustBakedStock: (key: StockUnitKey, delta: number, reason: string) => void;
  onSetBakedStock: (next: BakedStock, reason: string) => void;
  onClearBakedMovements: () => void;
  onNavigateToProduction: () => void;
}

const SAMPLE_STOCK: BakedStock = {
  chispitas: 48,
  craqueladas: 16,
  rellenas: 12,
  roles: 12,
  red_velvet: 12,
};

const BUNDLE_DEFS: Array<{
  id: string;
  name: string;
  desc: string;
  needs: Partial<Record<StockUnitKey, number>>;
  priceFallbackUsd: number;
}> = [
  {
    id: 'caja_domingo',
    name: 'Caja Vecino de Domingo',
    desc: '2 roles + 5 chispitas + 2 craqueladas',
    needs: { roles: 2, chispitas: 5, craqueladas: 2 },
    priceFallbackUsd: 9.0,
  },
  {
    id: 'pack_post',
    name: 'Pack Post-Entreno',
    desc: '2 grandes rellenas',
    needs: { rellenas: 2 },
    priceFallbackUsd: 3.5,
  },
  {
    id: 'combo_recreo',
    name: 'Combo Recreo',
    desc: '5 chispitas + 1 craquelada',
    needs: { chispitas: 5, craqueladas: 1 },
    priceFallbackUsd: 2.5,
  },
  {
    id: 'chispas',
    name: 'Paquete Chispitas Clásicas',
    desc: '5 galletas por paquete',
    needs: { chispitas: 5 },
    priceFallbackUsd: 2.0,
  },
  {
    id: 'craqueladas',
    name: 'Paquete Craqueladas de Cacao',
    desc: '2 galletas por paquete',
    needs: { craqueladas: 2 },
    priceFallbackUsd: 2.5,
  },
  {
    id: 'rellena',
    name: 'Grande Rellena (individual)',
    desc: '1 galleta rellena',
    needs: { rellenas: 1 },
    priceFallbackUsd: 2.5,
  },
  {
    id: 'red_velvet',
    name: 'Red Velvet Rellena (individual)',
    desc: '1 galleta rellena de queso crema',
    needs: { red_velvet: 1 },
    priceFallbackUsd: 3.0,
  },
  {
    id: 'rol',
    name: 'Rol de Canela (individual)',
    desc: '1 rol de canela',
    needs: { roles: 1 },
    priceFallbackUsd: 3.0,
  },
];

export const StockRealizadoView: React.FC<StockRealizadoViewProps> = ({
  state,
  onAdjustBakedStock,
  onSetBakedStock,
  onClearBakedMovements,
  onNavigateToProduction,
}) => {
  const stock: BakedStock = state.bakedStock ?? EMPTY_BAKED_STOCK;
  const movements = state.bakedStockMovements ?? [];

  const [distMode, setDistMode] = useState<'combos' | 'paquetes'>('combos');
  const [simQty, setSimQty] = useState<Record<string, number>>({});

  const summary = useMemo(
    () => computeBakedStockSummary(stock, distMode),
    [stock, distMode]
  );

  const catalogPriceMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of state.catalog) {
      map.set(c.id, c.priceUsd);
    }
    return map;
  }, [state.catalog]);

  const totalUnits = stock.chispitas + stock.craqueladas + stock.rellenas + stock.roles + (stock.red_velvet ?? 0);

  const simResult = useMemo(() => {
    const used: BakedStock = { chispitas: 0, craqueladas: 0, rellenas: 0, roles: 0, red_velvet: 0 };
    let revenueUsd = 0;
    for (const def of BUNDLE_DEFS) {
      const q = simQty[def.id] ?? 0;
      if (q <= 0) continue;
      const price = catalogPriceMap.get(def.id) ?? def.priceFallbackUsd;
      revenueUsd += price * q;
      for (const [k, n] of Object.entries(def.needs) as Array<[StockUnitKey, number]>) {
        used[k] += (n ?? 0) * q;
      }
    }
    const remaining: BakedStock = {
      chispitas: stock.chispitas - used.chispitas,
      craqueladas: stock.craqueladas - used.craqueladas,
      rellenas: stock.rellenas - used.rellenas,
      roles: stock.roles - used.roles,
      red_velvet: (stock.red_velvet ?? 0) - used.red_velvet,
    };
    const hasDeficit = Object.values(remaining).some((v) => v < 0);
    return { used, remaining, revenueUsd, hasDeficit };
  }, [simQty, stock, catalogPriceMap]);

  const updateDirectValue = (key: StockUnitKey, raw: string) => {
    const num = Math.max(0, Math.round(Number(raw) || 0));
    const delta = num - stock[key];
    if (delta === 0) return;
    onAdjustBakedStock(key, delta, 'Ajuste manual en Stock Realizado');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-cacao">
            Stock Realizado
          </h2>
          <p className="text-xs text-cacao/65">
            Controla tus galletas y roles ya horneados. Cada <strong className="text-cacao">+ Nuevo Pedido</strong> o <strong className="text-cancha">Pedido QR</strong> descuenta automáticamente de aquí.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSetBakedStock(SAMPLE_STOCK, 'Ejemplo de 1 tanda por producto')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-dorado/90 hover:bg-dorado text-cacao px-3 py-2 text-xs font-bold shadow-sm cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Cargar ejemplo
          </button>
          <button
            type="button"
            onClick={() => onSetBakedStock(EMPTY_BAKED_STOCK, 'Limpieza de Stock Realizado')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cacao/20 bg-white hover:bg-cereza/10 hover:text-cereza text-cacao px-3 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Poner en 0
          </button>
          <button
            type="button"
            onClick={onNavigateToProduction}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cacao hover:bg-cacao/90 text-dorado px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Flame className="h-3.5 w-3.5" />
            Ir a Producción
          </button>
        </div>
      </div>

      {/* KPI Stock Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {STOCK_META.map((meta) => {
          const current = stock[meta.key] ?? 0;
          const traySize = TRAY_CAPACITIES[meta.key];
          return (
            <div
              key={meta.key}
              className="rounded-2xl bg-white border border-cacao/10 hover:border-dorado/80 p-4 shadow-sm flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-display text-sm font-bold text-cacao leading-tight">
                    {meta.label}
                  </p>
                  <p className="text-[11px] text-cacao/55">
                    {traySize} {meta.unitLabel}/bandeja
                  </p>
                </div>
                <Cookie className={`h-4 w-4 shrink-0 ${current > 0 ? 'text-naranja' : 'text-cacao/30'}`} />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onAdjustBakedStock(meta.key, -1, 'Salida manual (-1)')}
                  disabled={current <= 0}
                  aria-label={`Restar 1 ${meta.label}`}
                  className="h-9 w-9 rounded-lg border border-cacao/20 bg-crema/60 hover:bg-cereza/15 hover:text-cereza disabled:opacity-40 flex items-center justify-center cursor-pointer"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <input
                  type="number"
                  min={0}
                  value={current}
                  aria-label={`Cantidad de ${meta.label}`}
                  onChange={(e) => updateDirectValue(meta.key, e.target.value)}
                  className="w-full text-center font-display text-2xl font-bold text-cacao bg-crema/40 border border-cacao/15 rounded-lg py-1 tabular-nums focus:border-dorado focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => onAdjustBakedStock(meta.key, 1, 'Entrada manual (+1)')}
                  aria-label={`Sumar 1 ${meta.label}`}
                  className="h-9 w-9 rounded-lg border border-cancha/30 bg-cancha/10 hover:bg-cancha hover:text-tiza text-cancha flex items-center justify-center cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  onAdjustBakedStock(
                    meta.key,
                    traySize,
                    `+1 bandeja horneada (${traySize} ${meta.unitLabel})`
                  )
                }
                className="w-full rounded-lg bg-cacao/5 hover:bg-dorado/30 border border-cacao/10 py-1.5 text-[11px] font-bold text-cacao cursor-pointer"
              >
                +1 bandeja ({traySize} {meta.unitLabel})
              </button>
            </div>
          );
        })}
      </section>

      {/* Armables & Distribución Recomendada */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-2xl bg-white border border-cacao/10 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-cacao">
                ¿Qué puedes armar ahora?
              </h3>
              <p className="text-xs text-cacao/60">
                Máximo armable si usas todo tu stock ({totalUnits} unidades) en un solo producto o combo.
              </p>
            </div>
            <Package className="h-5 w-5 text-naranja shrink-0" />
          </div>

          <div className="space-y-2">
            {summary.armables.map((item) => (
              <div
                key={item.id}
                className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 ${
                  item.count > 0
                    ? 'bg-crema/60 border-dorado/60'
                    : 'bg-tiza/40 border-cacao/10 opacity-65'
                }`}
              >
                <div>
                  <p className="text-xs font-bold text-cacao">{item.label}</p>
                  <p className="text-[11px] text-cacao/60">{item.desc}</p>
                </div>
                <span
                  className={`font-display text-xl font-bold tabular-nums shrink-0 ${
                    item.count > 0 ? 'text-cancha' : 'text-cacao/35'
                  }`}
                >
                  {item.count}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl bg-cacao text-tiza border border-dorado/40 p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold text-dorado">
                Distribución recomendada
              </h3>
              <p className="text-xs text-tiza/70">
                Valor estimado:{' '}
                <strong className="text-dorado">
                  {fmtUSD(
                    summary.recommended.reduce(
                      (acc, r) => acc + r.count * (catalogPriceMap.get(r.id) ?? r.priceFallbackUsd),
                      0
                    )
                  )}
                </strong>{' '}
                (
                {fmtBs(
                  summary.recommended.reduce(
                    (acc, r) => acc + r.count * (catalogPriceMap.get(r.id) ?? r.priceFallbackUsd),
                    0
                  ) * state.bcv
                )}
                )
              </p>
            </div>
            <div className="inline-flex rounded-lg bg-tiza/10 p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setDistMode('combos')}
                className={`px-2.5 py-1 rounded-md cursor-pointer ${
                  distMode === 'combos' ? 'bg-dorado text-cacao' : 'text-tiza/80 hover:text-tiza'
                }`}
              >
                Combos primero
              </button>
              <button
                type="button"
                onClick={() => setDistMode('paquetes')}
                className={`px-2.5 py-1 rounded-md cursor-pointer ${
                  distMode === 'paquetes' ? 'bg-dorado text-cacao' : 'text-tiza/80 hover:text-tiza'
                }`}
              >
                Paquetes
              </button>
            </div>
          </div>

          {summary.recommended.length === 0 ? (
            <div className="rounded-xl bg-tiza/10 border border-tiza/15 p-5 text-center text-xs text-tiza/75">
              Carga unidades arriba (o pulsa <strong>Cargar ejemplo</strong>) para ver cómo repartir tu horneada.
            </div>
          ) : (
            <div className="space-y-2">
              {summary.recommended.map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-xl bg-tiza/10 border border-tiza/15 px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-xs font-bold text-tiza">{rec.label}</p>
                    <p className="text-[11px] text-tiza/65">{rec.desc}</p>
                  </div>
                  <span className="font-display text-xl font-bold text-dorado tabular-nums">
                    ×{rec.count}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 border-t border-tiza/15">
            <p className="text-[11px] font-semibold text-tiza/70 mb-1.5">
              Sobrantes sueltos:
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              {STOCK_META.map((m) => (
                <div key={m.key} className="rounded-lg bg-tiza/10 px-2 py-1.5">
                  <p className="text-[10px] text-tiza/65 truncate">{m.shortLabel}</p>
                  <p className="font-display text-sm font-bold text-tiza tabular-nums">
                    {summary.leftovers[m.key]}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Simulador Rápido de Reparto */}
      <section className="rounded-2xl bg-white border border-cacao/10 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold text-cacao">
              Simulador rápido de reparto
            </h3>
            <p className="text-xs text-cacao/60">
              Prueba combinaciones sin descontar de tu stock real.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSimQty({})}
            className="text-xs font-semibold text-cereza hover:underline cursor-pointer"
          >
            Reiniciar simulador
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {BUNDLE_DEFS.map((def) => {
            const q = simQty[def.id] ?? 0;
            const price = catalogPriceMap.get(def.id) ?? def.priceFallbackUsd;
            return (
              <div
                key={def.id}
                className="rounded-xl border border-cacao/10 bg-crema/40 px-3 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-cacao truncate">{def.name}</p>
                  <p className="text-[11px] text-cacao/60 truncate">
                    {def.desc} · {fmtUSD(price)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setSimQty((prev) => ({
                        ...prev,
                        [def.id]: Math.max(0, (prev[def.id] ?? 0) - 1),
                      }))
                    }
                    className="h-7 w-7 rounded-md border border-cacao/20 bg-white flex items-center justify-center cursor-pointer"
                    aria-label={`Quitar ${def.name}`}
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-6 text-center text-xs font-bold tabular-nums">{q}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setSimQty((prev) => ({
                        ...prev,
                        [def.id]: (prev[def.id] ?? 0) + 1,
                      }))
                    }
                    className="h-7 w-7 rounded-md bg-cacao text-dorado flex items-center justify-center cursor-pointer"
                    aria-label={`Agregar ${def.name}`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div
          className={`rounded-xl p-3.5 border flex flex-wrap items-center justify-between gap-3 ${
            simResult.hasDeficit
              ? 'bg-cereza/10 border-cereza/35'
              : 'bg-cancha/10 border-cancha/30'
          }`}
        >
          <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
            <span className="font-bold text-cacao">Restante estimado:</span>
            {STOCK_META.map((m) => {
              const rem = simResult.remaining[m.key];
              return (
                <span
                  key={m.key}
                  className={`font-semibold ${rem < 0 ? 'text-cereza' : 'text-cancha'}`}
                >
                  {m.shortLabel}: {rem >= 0 ? rem : `${rem} (faltan)`}
                </span>
              );
            })}
          </div>
          <div className="text-right tabular-nums">
            <span className="text-[11px] text-cacao/60 mr-2">Venta simulada:</span>
            <strong className="font-display text-base text-cacao">
              {fmtUSD(simResult.revenueUsd)}
            </strong>{' '}
            <span className="text-xs font-semibold text-cancha">
              ({fmtBs(simResult.revenueUsd * state.bcv)})
            </span>
          </div>
        </div>
      </section>

      {/* Movimientos recientes */}
      <section className="rounded-2xl bg-white border border-cacao/10 p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-cacao">
            Últimos movimientos de stock realizado
          </h3>
          {movements.length > 0 && (
            <button
              type="button"
              onClick={onClearBakedMovements}
              className="inline-flex items-center gap-1 text-xs font-semibold text-cacao/60 hover:text-cereza cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Limpiar historial
            </button>
          )}
        </div>

        {movements.length === 0 ? (
          <p className="text-xs text-cacao/55 py-2">
            Todavía no hay movimientos registrados. Se guardan automáticamente al ajustar stock, sumar bandejas o recibir pedidos.
          </p>
        ) : (
          <div className="divide-y divide-cacao/10 max-h-64 overflow-y-auto">
            {movements.slice(0, 25).map((mov) => {
              const meta = STOCK_META.find((m) => m.key === mov.key);
              return (
                <div
                  key={mov.id}
                  className="py-2 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-cacao truncate">
                      {meta?.label ?? mov.key}{' '}
                      <span className="font-normal text-cacao/60">· {mov.reason}</span>
                    </p>
                    <p className="text-[11px] text-cacao/50">{mov.date}</p>
                  </div>
                  <span
                    className={`font-bold tabular-nums shrink-0 ${
                      mov.delta >= 0 ? 'text-cancha' : 'text-cereza'
                    }`}
                  >
                    {mov.delta >= 0 ? `+${mov.delta}` : mov.delta}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
