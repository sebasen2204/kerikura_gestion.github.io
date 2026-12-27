import React, { useMemo, useState } from 'react';
import { Check, Minus, PackagePlus, Plus, Trash2 } from 'lucide-react';
import { AppState } from '../types';
import {
  computeShoppingList,
  fmtBsExact,
  fmtUSD,
  ShoppingListItem,
} from '../utils/bakeryLogic';
import { formatBaseQty } from '../data/defaultState';

interface ComprasViewProps {
  state: AppState;
  onUpdatePlanBatches: (recipeId: string, delta: number) => void;
  onClearPlan: () => void;
  onToggleChecked: (key: string) => void;
  onSendToInventory: (item: ShoppingListItem) => void;
  onSendAllCheckedToInventory: (items: ShoppingListItem[]) => void;
}

export const ComprasView: React.FC<ComprasViewProps> = ({
  state,
  onUpdatePlanBatches,
  onClearPlan,
  onToggleChecked,
  onSendToInventory,
  onSendAllCheckedToInventory,
}) => {
  const [scaleMult, setScaleMult] = useState(1);

  const scaledPlan = useMemo(
    () =>
      state.planSemanalRecetas.map((p) => ({
        ...p,
        batches: p.batches * scaleMult,
      })),
    [state.planSemanalRecetas, scaleMult]
  );

  const shoppingList = useMemo(
    () =>
      computeShoppingList(
        scaledPlan,
        state.recipes,
        state.inventario,
        state.bcv
      ),
    [scaledPlan, state.recipes, state.inventario, state.bcv]
  );

  const missingItems = shoppingList.filter((i) => i.missingBaseQty > 0);
  const totalMissingUsd = missingItems.reduce((a, i) => a + i.estimatedCostUsd, 0);
  const totalMissingBs = missingItems.reduce((a, i) => a + i.estimatedCostBs, 0);

  const pendingToAdd = missingItems.filter(
    (i) => state.comprasChecked[i.key] && !state.comprasAddedToInv[i.key]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-cacao">
            Lista Inteligente de Compras
          </h2>
          <p className="text-xs text-cacao/65">
            Calculada automáticamente desde tu plan semanal vs stock actual · Reinicio automático cada lunes.
          </p>
        </div>
        {pendingToAdd.length > 0 && (
          <button
            type="button"
            onClick={() => onSendAllCheckedToInventory(pendingToAdd)}
            className="inline-flex items-center gap-2 rounded-lg bg-cancha hover:bg-cancha/90 text-tiza px-4 py-2 text-xs sm:text-sm font-semibold shadow-sm cursor-pointer"
          >
            <PackagePlus className="h-4 w-4" />
            Comprar marcados ({pendingToAdd.length}) → Inventario
          </button>
        )}
      </div>

      {/* Weekly Recipe Plan Selector */}
      <section className="rounded-2xl bg-white border border-cacao/10 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-base font-semibold text-cacao">
              Plan Semanal de Recetas
            </h3>
            <div className="inline-flex items-center gap-1 flex-wrap">
              {[
                { label: '1/4', val: 0.25 },
                { label: '1/3', val: 1 / 3 },
                { label: '1/2', val: 0.5 },
                { label: '×1', val: 1 },
                { label: '×2', val: 2 },
                { label: '×3', val: 3 },
                { label: '×4', val: 4 },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setScaleMult(opt.val)}
                  className={`px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer border transition-colors ${
                    Math.abs(scaleMult - opt.val) < 0.001
                      ? 'bg-cacao text-dorado border-cacao'
                      : 'bg-crema/60 text-cacao border-cacao/15 hover:bg-dorado/25'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={onClearPlan}
            className="inline-flex items-center gap-1 text-xs font-semibold text-cereza hover:underline cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Limpiar plan
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {state.recipes.map((r) => {
            const batches =
              state.planSemanalRecetas.find((p) => p.recipeId === r.id)?.batches ?? 0;
            return (
              <div
                key={r.id}
                className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${
                  batches > 0
                    ? 'border-dorado bg-dorado/15'
                    : 'border-cacao/15 bg-crema/40'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-cacao truncate">{r.name}</p>
                  <p className="text-[11px] text-cacao/60 truncate">{r.yieldLabel}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onUpdatePlanBatches(r.id, -1)}
                    aria-label={`Quitar lote de ${r.name}`}
                    className="h-7 w-7 flex items-center justify-center rounded-md border border-cacao/20 bg-white hover:bg-cacao/5 cursor-pointer"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="w-6 text-center text-xs font-bold tabular-nums">{batches}</span>
                  <button
                    type="button"
                    onClick={() => onUpdatePlanBatches(r.id, 1)}
                    aria-label={`Agregar lote de ${r.name}`}
                    className="h-7 w-7 flex items-center justify-center rounded-md bg-cacao text-tiza hover:bg-cacao/85 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Budget Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl bg-white border border-cacao/10 p-4">
          <p className="text-xs text-cacao/65">Insumos faltantes</p>
          <p className="font-display text-2xl font-bold text-cereza tabular-nums">
            {missingItems.length}
          </p>
          <p className="text-[11px] text-cacao/60">de {shoppingList.length} totales requeridos</p>
        </div>
        <div className="rounded-xl bg-white border border-cacao/10 p-4">
          <p className="text-xs text-cacao/65">Presupuesto estimado USD</p>
          <p className="font-display text-2xl font-bold text-cacao tabular-nums">
            {fmtUSD(totalMissingUsd)}
          </p>
        </div>
        <div className="rounded-xl bg-white border border-cacao/10 p-4">
          <p className="text-xs text-cacao/65">Presupuesto estimado Bs</p>
          <p className="font-display text-2xl font-bold text-cancha tabular-nums">
            {fmtBsExact(totalMissingBs)}
          </p>
        </div>
      </div>

      {/* Checklist Table */}
      <section className="rounded-2xl bg-white border border-cacao/10 shadow-sm overflow-hidden">
        {shoppingList.length === 0 ? (
          <div className="p-8 text-center text-sm text-cacao/65">
            Agrega al menos 1 lote en el Plan Semanal arriba para generar automáticamente tu lista de compras.
          </div>
        ) : (
          <div className="divide-y divide-cacao/10">
            {shoppingList.map((item) => {
              const checked = !!state.comprasChecked[item.key];
              const added = !!state.comprasAddedToInv[item.key];
              const hasShortage = item.missingBaseQty > 0;

              return (
                <div
                  key={item.key}
                  className={`p-3.5 sm:px-5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 transition-colors ${
                    added
                      ? 'bg-cancha/8'
                      : checked
                        ? 'bg-crema/60'
                        : 'hover:bg-crema/30'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      disabled={!hasShortage || added}
                      onClick={() => onToggleChecked(item.key)}
                      aria-label={`Marcar ${item.name} como comprado`}
                      className={`mt-0.5 h-5 w-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40 ${
                        checked || added
                          ? 'bg-cancha border-cancha text-tiza'
                          : 'border-cacao/30 bg-white'
                      }`}
                    >
                      {(checked || added) && <Check className="h-3.5 w-3.5" />}
                    </button>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-semibold text-cacao ${
                          added || checked ? 'line-through opacity-70' : ''
                        }`}
                      >
                        {item.name}
                      </p>
                      <p className="text-[11px] text-cacao/65">
                        {item.provider} · {item.brand} · Necesitas{' '}
                        <span className="font-semibold tabular-nums">
                          {formatBaseQty(item.neededBaseQty, item.baseUnit)}
                        </span>{' '}
                        · En stock:{' '}
                        <span className="tabular-nums">
                          {formatBaseQty(item.inStockBaseQty, item.baseUnit)}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 ml-8 sm:ml-0">
                    {hasShortage ? (
                      <>
                        <div className="text-right">
                          <p className="text-xs font-bold text-cereza tabular-nums">
                            Comprar {formatBaseQty(item.missingBaseQty, item.baseUnit)}
                          </p>
                          <p className="text-[11px] text-cacao/65 tabular-nums">
                            {fmtUSD(item.estimatedCostUsd)} · {fmtBsExact(item.estimatedCostBs)}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={added}
                          onClick={() => onSendToInventory(item)}
                          className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                            added
                              ? 'bg-cancha/15 text-cancha cursor-default'
                              : 'bg-cacao text-tiza hover:bg-cacao/90'
                          }`}
                        >
                          <PackagePlus className="h-3.5 w-3.5" />
                          {added ? 'En inventario' : 'Al inventario'}
                        </button>
                      </>
                    ) : (
                      <span className="text-xs font-semibold text-cancha">Stock cubierto</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
