import React, { useMemo, useState } from 'react';
import {
  CalendarPlus,
  CheckCircle2,
  Edit3,
  FlaskConical,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { AppState, PruebaLog, Recipe, RecipeIngredient, UnitType } from '../types';
import {
  calcMaxBatchesForRecipe,
  calcRecipeTotals,
  checkRecipeStock,
  fmtBsExact,
  fmtUSD,
} from '../utils/bakeryLogic';
import { getTodayISO } from '../data/defaultState';
import { Modal } from '../components/Modal';

interface RecetasViewProps {
  state: AppState;
  onUpdateRecipe: (recipe: Recipe) => void;
  onAddToPlan: (recipeId: string, batches: number) => void;
  onExecuteRecipe: (recipe: Recipe, batches: number) => void;
  onAddPrueba: (prueba: PruebaLog) => void;
  onDeletePrueba: (id: string) => void;
  onToast: (msg: string, kind?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const RecetasView: React.FC<RecetasViewProps> = ({
  state,
  onUpdateRecipe,
  onAddToPlan,
  onExecuteRecipe,
  onAddPrueba,
  onDeletePrueba,
  onToast,
}) => {
  const [selectedId, setSelectedId] = useState(state.recipes[0]?.id ?? '');
  const [multiplier, setMultiplier] = useState(1);
  const [editMode, setEditMode] = useState(false);
  const [draftRecipe, setDraftRecipe] = useState<Recipe | null>(null);
  const [showPruebaModal, setShowPruebaModal] = useState(false);
  const [pruebaNotes, setPruebaNotes] = useState('');
  const [pruebaRating, setPruebaRating] = useState(5);

  const activeRecipe = useMemo(
    () => state.recipes.find((r) => r.id === selectedId) ?? state.recipes[0],
    [state.recipes, selectedId]
  );

  const displayRecipe = editMode && draftRecipe ? draftRecipe : activeRecipe;

  const totals = useMemo(
    () => calcRecipeTotals(displayRecipe, state.bcv, multiplier),
    [displayRecipe, state.bcv, multiplier]
  );

  const stockCheck = useMemo(
    () => checkRecipeStock(activeRecipe, state.inventario, multiplier),
    [activeRecipe, state.inventario, multiplier]
  );

  const maxInfo = useMemo(
    () => calcMaxBatchesForRecipe(activeRecipe, state.inventario),
    [activeRecipe, state.inventario]
  );

  const startEdit = () => {
    setDraftRecipe(JSON.parse(JSON.stringify(activeRecipe)) as Recipe);
    setEditMode(true);
  };

  const cancelEdit = () => {
    setEditMode(false);
    setDraftRecipe(null);
  };

  const saveEdit = () => {
    if (!draftRecipe) return;
    onUpdateRecipe(draftRecipe);
    setEditMode(false);
    setDraftRecipe(null);
    onToast('Receta actualizada y costos sincronizados', 'success');
  };

  const updateIngredient = (
    ingId: string,
    patch: Partial<RecipeIngredient>
  ) => {
    if (!draftRecipe) return;
    setDraftRecipe({
      ...draftRecipe,
      ingredients: draftRecipe.ingredients.map((i) =>
        i.id === ingId ? { ...i, ...patch } : i
      ),
    });
  };

  const addIngredient = () => {
    if (!draftRecipe) return;
    setDraftRecipe({
      ...draftRecipe,
      ingredients: [
        ...draftRecipe.ingredients,
        {
          id: `ing_${Date.now().toString().slice(-5)}`,
          name: 'Nuevo ingrediente',
          pkgPriceBs: 1000,
          pkgQty: 500,
          usedQty: 100,
          unit: 'g',
          provider: 'Abasto',
          brand: 'Genérica',
        },
      ],
    });
  };

  const removeIngredient = (ingId: string) => {
    if (!draftRecipe) return;
    setDraftRecipe({
      ...draftRecipe,
      ingredients: draftRecipe.ingredients.filter((i) => i.id !== ingId),
    });
  };

  const handleSavePrueba = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pruebaNotes.trim()) return;
    onAddPrueba({
      id: `pru_${Date.now().toString().slice(-5)}`,
      date: getTodayISO(),
      recipeId: activeRecipe.id,
      recipeName: activeRecipe.name,
      notes: pruebaNotes.trim(),
      rating: pruebaRating,
    });
    setPruebaNotes('');
    setPruebaRating(5);
    setShowPruebaModal(false);
  };

  const plannedForCurrent =
    state.planSemanalRecetas.find((p) => p.recipeId === activeRecipe.id)?.batches ?? 0;

  return (
    <div className="space-y-5">
      {/* Recipe selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 max-w-full">
          {state.recipes.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                setSelectedId(r.id);
                setEditMode(false);
                setDraftRecipe(null);
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeRecipe.id === r.id
                  ? 'bg-cacao text-dorado shadow-sm'
                  : 'bg-white border border-cacao/15 text-cacao/80 hover:bg-dorado/20'
              }`}
            >
              {r.name}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          {!editMode ? (
            <button
              type="button"
              onClick={startEdit}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cacao/20 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-crema cursor-pointer"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Editar receta
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={cancelEdit}
                className="rounded-lg border border-cacao/20 bg-white px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={saveEdit}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cancha text-tiza px-3.5 py-2 text-xs font-semibold cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                Guardar cambios
              </button>
            </>
          )}
        </div>
      </div>

      {/* Action Bar: Multiplier + Plan Semanal + Execute */}
      <section className="rounded-2xl bg-white border border-cacao/10 p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-bold text-cacao">{displayRecipe.name}</h2>
          <p className="text-xs text-cacao/65">
            {displayRecipe.yieldLabel} · {displayRecipe.bakeTemp} · {displayRecipe.bakeTime}
            {maxInfo.maxBatches > 0
              ? ` · Stock alcanza para ${maxInfo.maxBatches} lote(s)`
              : ` · Stock limitado por ${maxInfo.limitingIngredient ?? 'insumo'}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex items-center gap-1.5 rounded-lg bg-crema border border-dorado px-2.5 py-1.5 text-xs">
            <span className="font-semibold text-cacao">Lotes</span>
            <input
              type="number"
              min={0.5}
              max={20}
              step={0.5}
              aria-label="Multiplicador de lotes"
              value={multiplier}
              onChange={(e) => setMultiplier(Math.max(0.5, parseFloat(e.target.value) || 1))}
              className="w-14 bg-white rounded px-1.5 py-0.5 text-right font-bold tabular-nums border border-cacao/15"
            />
          </label>
          <button
            type="button"
            onClick={() => onAddToPlan(activeRecipe.id, multiplier)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-naranja text-tiza px-3.5 py-2 text-xs font-semibold hover:bg-naranja/90 cursor-pointer"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            Plan semanal ({plannedForCurrent})
          </button>
          <button
            type="button"
            onClick={() => onExecuteRecipe(activeRecipe, multiplier)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cancha text-tiza px-3.5 py-2 text-xs font-semibold hover:bg-cancha/90 cursor-pointer"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Realizar receta
          </button>
        </div>
      </section>

      {/* Summary Cost Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl bg-white border border-cacao/10 p-3.5">
          <p className="text-[11px] font-medium text-cacao/60">Costo total ({multiplier} lote)</p>
          <p className="font-display text-2xl font-bold text-cacao tabular-nums">
            {fmtUSD(totals.totalUsd)}
          </p>
          <p className="text-xs text-cacao/65 tabular-nums">{fmtBsExact(totals.totalBs)}</p>
        </div>
        <div className="rounded-xl bg-white border border-cacao/10 p-3.5">
          <p className="text-[11px] font-medium text-cacao/60">
            Costo por {displayRecipe.yieldUnitName}
          </p>
          <p className="font-display text-2xl font-bold text-cancha tabular-nums">
            {fmtUSD(totals.costPerUnitUsd)}
          </p>
          <p className="text-xs text-cacao/65 tabular-nums">
            {fmtBsExact(totals.costPerUnitBs)} / {displayRecipe.yieldUnitName}
          </p>
        </div>
        <div
          className={`rounded-xl border p-3.5 ${
            stockCheck.ok
              ? 'bg-cancha/10 border-cancha/30 text-cancha'
              : 'bg-cereza/10 border-cereza/30 text-cereza'
          }`}
        >
          <p className="text-[11px] font-semibold">Estado de Stock para {multiplier} lote(s)</p>
          <p className="font-display text-lg font-bold mt-0.5">
            {stockCheck.ok ? 'Stock suficiente' : `Faltan ${stockCheck.shortages.length} insumo(s)`}
          </p>
          {!stockCheck.ok && (
            <p className="text-[11px] text-cacao/75 truncate">
              {stockCheck.shortages.map((s) => s.name).join(', ')}
            </p>
          )}
        </div>
      </div>

      {/* Ingredients Table */}
      <section className="rounded-2xl bg-white border border-cacao/10 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-crema text-cacao/80 font-semibold border-b border-cacao/10">
              <tr>
                <th className="px-4 py-3">Ingrediente</th>
                <th className="px-3 py-3">Proveedor / Marca</th>
                <th className="px-3 py-3 text-right">Precio Paq. (Bs)</th>
                <th className="px-3 py-3 text-right">Cant. Paq.</th>
                <th className="px-3 py-3 text-right">Usado (x{multiplier})</th>
                <th className="px-3 py-3 text-right">Costo Bs</th>
                <th className="px-4 py-3 text-right">Costo USD</th>
                {editMode && <th className="px-3 py-3"></th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-cacao/10">
              {displayRecipe.ingredients.map((ing, idx) => {
                const line = totals.lines[idx];
                if (editMode) {
                  return (
                    <tr key={ing.id} className="bg-crema/20">
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          value={ing.name}
                          onChange={(e) => updateIngredient(ing.id, { name: e.target.value })}
                          className="w-40 rounded border border-cacao/20 bg-white px-2 py-1 text-xs"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex gap-1">
                          <input
                            type="text"
                            value={ing.provider}
                            placeholder="Proveedor"
                            onChange={(e) => updateIngredient(ing.id, { provider: e.target.value })}
                            className="w-24 rounded border border-cacao/20 bg-white px-1.5 py-1 text-xs"
                          />
                          <input
                            type="text"
                            value={ing.brand}
                            placeholder="Marca"
                            onChange={(e) => updateIngredient(ing.id, { brand: e.target.value })}
                            className="w-20 rounded border border-cacao/20 bg-white px-1.5 py-1 text-xs"
                          />
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          value={ing.pkgPriceBs}
                          onChange={(e) =>
                            updateIngredient(ing.id, {
                              pkgPriceBs: Math.max(0, parseFloat(e.target.value) || 0),
                            })
                          }
                          className="w-20 rounded border border-cacao/20 bg-white px-1.5 py-1 text-right tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          value={ing.pkgQty}
                          onChange={(e) =>
                            updateIngredient(ing.id, {
                              pkgQty: Math.max(0.01, parseFloat(e.target.value) || 1),
                            })
                          }
                          className="w-16 rounded border border-cacao/20 bg-white px-1.5 py-1 text-right tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <input
                            type="number"
                            value={ing.usedQty}
                            onChange={(e) =>
                              updateIngredient(ing.id, {
                                usedQty: Math.max(0, parseFloat(e.target.value) || 0),
                              })
                            }
                            className="w-16 rounded border border-cacao/20 bg-white px-1.5 py-1 text-right tabular-nums"
                          />
                          <select
                            value={ing.unit}
                            onChange={(e) =>
                              updateIngredient(ing.id, { unit: e.target.value as UnitType })
                            }
                            className="rounded border border-cacao/20 bg-white px-1 py-1 text-xs"
                          >
                            <option value="g">g</option>
                            <option value="kg">kg</option>
                            <option value="ml">ml</option>
                            <option value="l">l</option>
                            <option value="uds">uds</option>
                          </select>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums font-medium">
                        {fmtBsExact(line.costBs)}
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums font-semibold">
                        {fmtUSD(line.costUsd)}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeIngredient(ing.id)}
                          aria-label={`Eliminar ${ing.name}`}
                          className="p-1 text-cereza hover:bg-cereza/10 rounded cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr key={ing.id} className="hover:bg-crema/35">
                    <td className="px-4 py-2.5 font-semibold text-cacao">{ing.name}</td>
                    <td className="px-3 py-2.5 text-cacao/65">
                      {ing.provider} · {ing.brand}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {ing.pkgPriceBs.toLocaleString('es-VE')} Bs
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-cacao/70">
                      {ing.pkgQty} {ing.unit}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-semibold text-cacao">
                      {(Math.round(line.usedQty * 100) / 100).toLocaleString('es-VE')} {ing.unit}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-cacao/80">
                      {fmtBsExact(line.costBs)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-bold text-cancha">
                      {fmtUSD(line.costUsd)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {editMode && (
          <div className="p-3 bg-crema/40 border-t border-cacao/10">
            <button
              type="button"
              onClick={addIngredient}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-cacao hover:underline cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Agregar ingrediente
            </button>
          </div>
        )}
      </section>

      {/* Notes & Pruebas Log */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white border border-cacao/10 p-5 shadow-sm">
          <h3 className="font-display text-base font-semibold text-cacao mb-2">
            Notas de Horneado
          </h3>
          <p className="text-sm text-cacao/80 leading-relaxed">{displayRecipe.notes}</p>
        </div>

        <div className="rounded-2xl bg-white border border-cacao/10 p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FlaskConical className="h-4 w-4 text-naranja" />
              <h3 className="font-display text-base font-semibold text-cacao">
                Bitácora de Pruebas
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowPruebaModal(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-cacao text-tiza px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Registrar prueba
            </button>
          </div>
          <div className="divide-y divide-cacao/10 max-h-44 overflow-y-auto">
            {state.pruebasLog.length === 0 ? (
              <p className="text-xs text-cacao/60 py-3">Sin pruebas registradas aún.</p>
            ) : (
              state.pruebasLog.map((p) => (
                <div key={p.id} className="py-2.5 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-cacao">
                      {p.recipeName} · {p.date} · {'★'.repeat(p.rating)}
                    </p>
                    <p className="text-xs text-cacao/75 mt-0.5">{p.notes}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeletePrueba(p.id)}
                    aria-label="Eliminar prueba"
                    className="p-1 text-cacao/40 hover:text-cereza cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      <Modal
        open={showPruebaModal}
        onClose={() => setShowPruebaModal(false)}
        title={`Registrar prueba · ${activeRecipe.name}`}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSavePrueba} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1" htmlFor="pru-rating">
              Calificación (1 a 5)
            </label>
            <select
              id="pru-rating"
              value={pruebaRating}
              onChange={(e) => setPruebaRating(parseInt(e.target.value, 10))}
              className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm"
            >
              <option value={5}>5 estrellas — Excelente</option>
              <option value={4}>4 estrellas — Muy buena</option>
              <option value={3}>3 estrellas — Aceptable</option>
              <option value={2}>2 estrellas — Ajustar</option>
              <option value={1}>1 estrella — Descartar</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1" htmlFor="pru-notes">
              Observaciones de textura, sabor u horneado *
            </label>
            <textarea
              id="pru-notes"
              rows={3}
              required
              value={pruebaNotes}
              onChange={(e) => setPruebaNotes(e.target.value)}
              className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm"
              placeholder="Ej. 1 minuto menos de horno dejó el centro más suave..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowPruebaModal(false)}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-cacao/20 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-cancha text-tiza cursor-pointer"
            >
              Guardar en bitácora
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
