import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CalendarPlus,
  CheckCircle2,
  Edit3,
  FileDown,
  FlaskConical,
  ListChecks,
  Plus,
  Save,
  Scale,
  Trash2,
  UtensilsCrossed,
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
  onAddRecipe: (recipe: Recipe, alsoAddToMenu: boolean, menuPriceUsd?: number) => void;
  onCreateMenuFromRecipe: (recipe: Recipe) => void;
  onAddToPlan: (recipeId: string, batches: number) => void;
  onExecuteRecipe: (recipe: Recipe, batches: number) => void;
  onAddPrueba: (prueba: PruebaLog) => void;
  onDeletePrueba: (id: string) => void;
  onToast: (msg: string, kind?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const RecetasView: React.FC<RecetasViewProps> = ({
  state,
  onUpdateRecipe,
  onAddRecipe,
  onCreateMenuFromRecipe,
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

  // Extra modals: Conversiones, Importar, Nueva Receta, Elegir Varias
  const [showConvModal, setShowConvModal] = useState(false);
  const [convType, setConvType] = useState<'taza_g' | 'l_g' | 'ml_g'>('taza_g');
  const [convInvert, setConvInvert] = useState(false);
  const [convInput, setConvInput] = useState('1');

  const [showImportModal, setShowImportModal] = useState(false);
  const [importName, setImportName] = useState('');
  const [importYield, setImportYield] = useState('12');
  const [importText, setImportText] = useState('');
  const [importToMenu, setImportToMenu] = useState(false);

  const [showNewRecipeModal, setShowNewRecipeModal] = useState(false);
  const [newRecName, setNewRecName] = useState('');
  const [newRecYield, setNewRecYield] = useState('12');
  const [newRecUnitName, setNewRecUnitName] = useState('galletas');
  const [newRecTemp, setNewRecTemp] = useState('180 °C');
  const [newRecTime, setNewRecTime] = useState('12-14 min');
  const [newRecToMenu, setNewRecToMenu] = useState(true);
  const [newRecPriceUsd, setNewRecPriceUsd] = useState('2.5');

  const [showMultiModal, setShowMultiModal] = useState(false);
  const [multiSelected, setMultiSelected] = useState<Record<string, boolean>>({});
  const [multiBatches, setMultiBatches] = useState(1);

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
        <div className="flex flex-wrap items-center gap-1.5">
          {!editMode ? (
            <>
              <button
                type="button"
                onClick={() => setShowNewRecipeModal(true)}
                className="inline-flex items-center gap-1 rounded-lg bg-cereza hover:bg-cereza/90 text-tiza px-3 py-2 text-xs font-semibold cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Nueva receta
              </button>
              <button
                type="button"
                onClick={() => setShowImportModal(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-cacao/20 bg-white px-3 py-2 text-xs font-semibold hover:bg-crema cursor-pointer"
              >
                <FileDown className="h-3.5 w-3.5" />
                Importar receta
              </button>
              <button
                type="button"
                onClick={() => setShowConvModal(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-cacao/20 bg-white px-3 py-2 text-xs font-semibold hover:bg-crema cursor-pointer"
              >
                <Scale className="h-3.5 w-3.5" />
                Conversiones
              </button>
              <button
                type="button"
                onClick={() => {
                  const init: Record<string, boolean> = {};
                  state.recipes.forEach((r) => { init[r.id] = false; });
                  setMultiSelected(init);
                  setShowMultiModal(true);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-naranja/40 bg-naranja/10 text-naranja px-3 py-2 text-xs font-semibold hover:bg-naranja/20 cursor-pointer"
              >
                <ListChecks className="h-3.5 w-3.5" />
                Elegir varias
              </button>
              <button
                type="button"
                onClick={() => onCreateMenuFromRecipe(activeRecipe)}
                className="inline-flex items-center gap-1 rounded-lg border border-dorado bg-dorado/20 text-cacao px-3 py-2 text-xs font-semibold hover:bg-dorado/40 cursor-pointer"
              >
                <UtensilsCrossed className="h-3.5 w-3.5" />
                Crear en Menú
              </button>
              <button
                type="button"
                onClick={startEdit}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cacao/20 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-crema cursor-pointer"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Editar receta
              </button>
            </>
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
          <div className="flex items-center gap-1 flex-wrap">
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
                onClick={() => setMultiplier(opt.val)}
                className={`px-2 py-1.5 rounded-md text-[11px] font-bold cursor-pointer border transition-colors ${
                  Math.abs(multiplier - opt.val) < 0.001
                    ? 'bg-cacao text-dorado border-cacao'
                    : 'bg-crema/60 text-cacao border-cacao/15 hover:bg-dorado/25'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-1.5 rounded-lg bg-crema border border-dorado px-2.5 py-1.5 text-xs">
            <span className="font-semibold text-cacao">Lotes</span>
            <input
              type="number"
              min={0.25}
              max={20}
              step={0.25}
              aria-label="Multiplicador de lotes"
              value={Number(multiplier.toFixed(2))}
              onChange={(e) => setMultiplier(Math.max(0.25, parseFloat(e.target.value) || 1))}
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

      {/* Conversiones Modal */}
      <Modal
        open={showConvModal}
        title="Conversiones de cocina"
        subtitle="Equivalencias rápidas para pesar ingredientes"
        onClose={() => setShowConvModal(false)}
        maxWidthClass="max-w-sm"
      >
        {(() => {
          const factor = convType === 'taza_g' ? 120 : convType === 'l_g' ? 1000 : 1;
          const [unitA, unitB] =
            convType === 'taza_g' ? ['tazas', 'g'] : convType === 'l_g' ? ['L', 'g'] : ['ml', 'g'];
          const num = parseFloat(convInput) || 0;
          const res = convInvert ? num / factor : num * factor;
          const fromU = convInvert ? unitB : unitA;
          const toU = convInvert ? unitA : unitB;
          return (
            <div className="space-y-4">
              <div className="flex gap-1.5">
                {[
                  { id: 'taza_g' as const, label: 'Taza ↔ g' },
                  { id: 'l_g' as const, label: 'L ↔ g' },
                  { id: 'ml_g' as const, label: 'ml ↔ g' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setConvType(t.id)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${
                      convType === t.id ? 'bg-cacao text-dorado border-cacao' : 'bg-white border-cacao/15'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  step="any"
                  value={convInput}
                  onChange={(e) => setConvInput(e.target.value)}
                  className="flex-1 rounded-lg border border-cacao/20 px-3 py-2 text-sm font-bold tabular-nums"
                />
                <span className="text-xs font-bold text-cacao w-10">{fromU}</span>
                <button
                  type="button"
                  onClick={() => setConvInvert((v) => !v)}
                  className="p-2 rounded-lg border border-dorado bg-dorado/20 text-cacao cursor-pointer"
                  title="Invertir"
                >
                  <ArrowLeftRight className="h-4 w-4" />
                </button>
              </div>
              <div className="rounded-xl bg-cacao text-dorado p-3 text-center">
                <p className="text-[11px] text-tiza/75">Equivale aproximadamente a:</p>
                <p className="font-display text-2xl font-bold tabular-nums">
                  {res.toFixed(convType === 'taza_g' && convInvert ? 2 : 1)} {toU}
                </p>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Importar Receta Modal */}
      <Modal
        open={showImportModal}
        title="Importar receta desde texto"
        subtitle="Escribe un ingrediente por línea (ej: Harina 250 g)"
        onClose={() => setShowImportModal(false)}
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!importName.trim() || !importText.trim()) return;
            const parsedIngs: RecipeIngredient[] = importText
              .split('\n')
              .map((line) => line.trim())
              .filter(Boolean)
              .map((line, idx) => {
                const m = line.match(/^(.+?)\s+(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l|uds|ud)?$/i);
                const name = m ? m[1].trim() : line;
                const usedQty = m ? parseFloat(m[2].replace(',', '.')) : 100;
                const rawU = (m?.[3] || 'g').toLowerCase();
                const unit: UnitType =
                  rawU === 'kg' || rawU === 'g' || rawU === 'ml' || rawU === 'l' ? rawU : 'uds';
                return {
                  id: `ing_imp_${Date.now()}_${idx}`,
                  name,
                  pkgPriceBs: 1000,
                  pkgQty: unit === 'uds' ? 12 : 1000,
                  usedQty,
                  unit,
                  provider: 'Dispro',
                  brand: 'Estándar',
                };
              });
            const y = Math.max(1, parseInt(importYield, 10) || 12);
            const rec: Recipe = {
              id: `rec_${Date.now().toString().slice(-6)}`,
              name: importName.trim(),
              yieldLabel: `Rinde ${y} uds`,
              yieldUnits: y,
              yieldUnitName: 'galletas',
              bakeTemp: '180 °C',
              bakeTime: '12 min',
              notes: 'Importada desde texto',
              ingredients: parsedIngs,
            };
            onAddRecipe(rec, importToMenu, 2.5);
            setSelectedId(rec.id);
            setImportName('');
            setImportText('');
            setShowImportModal(false);
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-3 gap-2">
            <input
              type="text"
              required
              value={importName}
              onChange={(e) => setImportName(e.target.value)}
              placeholder="Nombre (ej: Red Velvet)"
              className="col-span-2 rounded-lg border border-cacao/20 px-3 py-2 text-xs"
            />
            <input
              type="number"
              min={1}
              value={importYield}
              onChange={(e) => setImportYield(e.target.value)}
              placeholder="Rinde"
              className="rounded-lg border border-cacao/20 px-3 py-2 text-xs"
            />
          </div>
          <textarea
            required
            rows={5}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={"Harina de trigo 250 g\nMargarina Mavesa 115 g\nAzúcar 150 g"}
            className="w-full rounded-lg border border-cacao/20 px-3 py-2 text-xs"
          />
          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => {
                setImportName('Galletas Red Velvet');
                setImportYield('12');
                setImportText('Harina de trigo 250 g\nCacao en polvo 15 g\nMargarina Mavesa 115 g\nAzúcar blanca 100 g\nAzúcar morena 100 g\nHuevo 1 uds\nColorante rojo 10 ml');
              }}
              className="text-naranja font-semibold hover:underline cursor-pointer"
            >
              Cargar ejemplo Red Velvet
            </button>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={importToMenu}
                onChange={(e) => setImportToMenu(e.target.checked)}
              />
              Añadir al Menú
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowImportModal(false)}
              className="px-3 py-2 rounded-lg border border-cacao/20 text-xs font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-cancha text-tiza text-xs font-semibold cursor-pointer"
            >
              Importar
            </button>
          </div>
        </form>
      </Modal>

      {/* Nueva Receta Modal */}
      <Modal
        open={showNewRecipeModal}
        title="Nueva receta"
        subtitle="Crea una receta desde cero"
        onClose={() => setShowNewRecipeModal(false)}
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newRecName.trim()) return;
            const y = Math.max(1, parseInt(newRecYield, 10) || 12);
            const rec: Recipe = {
              id: `rec_${Date.now().toString().slice(-6)}`,
              name: newRecName.trim(),
              yieldLabel: `Rinde ${y} ${newRecUnitName}`,
              yieldUnits: y,
              yieldUnitName: newRecUnitName.trim() || 'galletas',
              bakeTemp: newRecTemp.trim() || '180 °C',
              bakeTime: newRecTime.trim() || '12 min',
              notes: '',
              ingredients: [
                {
                  id: `ing_${Date.now()}`,
                  name: 'Harina de trigo',
                  pkgPriceBs: 1500,
                  pkgQty: 1000,
                  usedQty: 250,
                  unit: 'g',
                  provider: 'Dispro',
                  brand: 'Estándar',
                },
              ],
            };
            onAddRecipe(rec, newRecToMenu, parseFloat(newRecPriceUsd) || 2.5);
            setSelectedId(rec.id);
            setNewRecName('');
            setShowNewRecipeModal(false);
          }}
          className="space-y-3"
        >
          <input
            type="text"
            required
            value={newRecName}
            onChange={(e) => setNewRecName(e.target.value)}
            placeholder="Nombre de la receta"
            className="w-full rounded-lg border border-cacao/20 px-3 py-2 text-xs"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={1}
              value={newRecYield}
              onChange={(e) => setNewRecYield(e.target.value)}
              placeholder="Unidades"
              className="rounded-lg border border-cacao/20 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={newRecUnitName}
              onChange={(e) => setNewRecUnitName(e.target.value)}
              placeholder="Unidad (ej: galletas)"
              className="rounded-lg border border-cacao/20 px-3 py-2 text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={newRecTemp}
              onChange={(e) => setNewRecTemp(e.target.value)}
              placeholder="Temp. (180 °C)"
              className="rounded-lg border border-cacao/20 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={newRecTime}
              onChange={(e) => setNewRecTime(e.target.value)}
              placeholder="Tiempo (12 min)"
              className="rounded-lg border border-cacao/20 px-3 py-2 text-xs"
            />
          </div>
          <div className="flex items-center justify-between gap-2 text-xs">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={newRecToMenu}
                onChange={(e) => setNewRecToMenu(e.target.checked)}
              />
              Crear también en Menú
            </label>
            {newRecToMenu && (
              <input
                type="number"
                step="0.25"
                min={0.5}
                value={newRecPriceUsd}
                onChange={(e) => setNewRecPriceUsd(e.target.value)}
                className="w-24 rounded-lg border border-cacao/20 px-2 py-1 text-right text-xs"
                placeholder="Precio USD"
              />
            )}
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowNewRecipeModal(false)}
              className="px-3 py-2 rounded-lg border border-cacao/20 text-xs font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-cereza text-tiza text-xs font-semibold cursor-pointer"
            >
              Crear receta
            </button>
          </div>
        </form>
      </Modal>

      {/* Elegir Varias Modal */}
      <Modal
        open={showMultiModal}
        title="Elegir varias recetas"
        subtitle="Agrégalas todas de una vez al Plan Semanal"
        onClose={() => setShowMultiModal(false)}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-3">
          <div className="space-y-1.5 max-h-60 overflow-y-auto">
            {state.recipes.map((r) => (
              <label
                key={r.id}
                className="flex items-center gap-2.5 rounded-lg border border-cacao/15 bg-crema/40 px-3 py-2 text-xs cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={!!multiSelected[r.id]}
                  onChange={(e) =>
                    setMultiSelected((prev) => ({ ...prev, [r.id]: e.target.checked }))
                  }
                />
                <span className="font-semibold text-cacao">{r.name}</span>
                <span className="text-cacao/55 ml-auto text-[11px]">{r.yieldLabel}</span>
              </label>
            ))}
          </div>
          <div className="flex items-center justify-between text-xs">
            <label className="inline-flex items-center gap-2">
              <span className="font-semibold">Lotes por receta:</span>
              <input
                type="number"
                min={0.5}
                step={0.5}
                value={multiBatches}
                onChange={(e) => setMultiBatches(Math.max(0.5, parseFloat(e.target.value) || 1))}
                className="w-16 rounded border border-cacao/20 px-2 py-1 text-right font-bold"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                const chosen = state.recipes.filter((r) => multiSelected[r.id]);
                if (chosen.length === 0) return;
                chosen.forEach((r) => onAddToPlan(r.id, multiBatches));
                setShowMultiModal(false);
              }}
              className="px-4 py-2 rounded-lg bg-naranja text-tiza text-xs font-semibold cursor-pointer"
            >
              Agregar al Plan Semanal
            </button>
          </div>
        </div>
      </Modal>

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
