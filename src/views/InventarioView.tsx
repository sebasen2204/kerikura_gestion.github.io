import React, { useMemo, useState } from 'react';
import { AlertTriangle, Cookie, Edit3, History, ListPlus, Package, Plus, Trash2 } from 'lucide-react';
import { AppState, InventarioItem, UnitType } from '../types';
import { calcMaxBatchesForRecipe, fmtBsExact } from '../utils/bakeryLogic';
import { convertToBaseQty, formatBaseQty, getTodayISO, normalizeName } from '../data/defaultState';
import { ConfirmDialog, Modal } from '../components/Modal';

interface InventarioViewProps {
  state: AppState;
  onSaveItem: (item: InventarioItem, reason: string) => void;
  onDeleteItem: (id: string) => void;
  onAdjustStock: (id: string, delta: number, reason: string) => void;
  onLoadBaseFromRecipes: () => void;
}

export const InventarioView: React.FC<InventarioViewProps> = ({
  state,
  onSaveItem,
  onDeleteItem,
  onAdjustStock,
  onLoadBaseFromRecipes,
}) => {
  const [search, setSearch] = useState('');
  const [onlyLow, setOnlyLow] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<InventarioItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InventarioItem | null>(null);
  const [whatCanMakeItem, setWhatCanMakeItem] = useState<InventarioItem | null>(null);

  // Modal fields
  const [name, setName] = useState('');
  const [qty, setQty] = useState('1000');
  const [unit, setUnit] = useState<UnitType>('g');
  const [minQty, setMinQty] = useState('500');
  const [costPerBaseBs, setCostPerBaseBs] = useState('2.5');
  const [provider, setProvider] = useState('');
  const [brand, setBrand] = useState('');
  const [reason, setReason] = useState('Ajuste de inventario');

  const maxBatchesList = useMemo(
    () =>
      state.recipes.map((recipe) => ({
        recipe,
        ...calcMaxBatchesForRecipe(recipe, state.inventario),
      })),
    [state.recipes, state.inventario]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.inventario.filter((item) => {
      if (onlyLow && item.qty > item.minQty) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.provider.toLowerCase().includes(q) ||
        item.brand.toLowerCase().includes(q)
      );
    });
  }, [state.inventario, search, onlyLow]);

  const lowCount = state.inventario.filter((i) => i.qty <= i.minQty).length;

  const openCreate = () => {
    setEditing(null);
    setName('');
    setQty('1');
    setUnit('kg');
    setMinQty('0.5');
    setCostPerBaseBs('1.8');
    setProvider('Makro');
    setBrand('');
    setReason('Compra inicial');
    setShowModal(true);
  };

  const openEdit = (item: InventarioItem) => {
    setEditing(item);
    setName(item.name);
    setQty(String(item.qty));
    setUnit(item.unit);
    setMinQty(String(item.minQty));
    setCostPerBaseBs(String(item.costPerBaseBs));
    setProvider(item.provider);
    setBrand(item.brand);
    setReason('Actualización manual');
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const base = convertToBaseQty(Math.max(0, parseFloat(qty) || 0), unit);
    const minBase = convertToBaseQty(Math.max(0, parseFloat(minQty) || 0), unit);

    const saved: InventarioItem = {
      id: editing?.id ?? `inv_${Date.now().toString().slice(-6)}`,
      name: name.trim(),
      qty: Math.round(base.qty * 100) / 100,
      unit: base.unit,
      minQty: Math.round(minBase.qty * 100) / 100,
      costPerBaseBs: Math.max(0, parseFloat(costPerBaseBs) || 0),
      provider: provider.trim() || 'General',
      brand: brand.trim() || 'Estándar',
      updatedAt: getTodayISO(),
    };

    onSaveItem(saved, reason.trim() || 'Ajuste manual');
    setShowModal(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-cacao">
            Inventario y Capacidad de Hornos
          </h2>
          <p className="text-xs text-cacao/65">
            Normaliza unidades automáticamente (kg → g, L → ml) y calcula cuántos lotes alcanza tu stock.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onLoadBaseFromRecipes}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cancha/40 bg-cancha/10 hover:bg-cancha/20 text-cancha px-3.5 py-2 text-xs sm:text-sm font-semibold cursor-pointer"
          >
            <ListPlus className="h-4 w-4" />
            Cargar lista base de recetas
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cereza hover:bg-cereza/90 text-tiza px-4 py-2 text-xs sm:text-sm font-semibold shadow-sm cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Nuevo insumo
          </button>
        </div>
      </div>

      {/* Max batches capacity cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {maxBatchesList.map(({ recipe, maxBatches, limitingIngredient }) => (
          <div
            key={recipe.id}
            className={`rounded-xl border p-3.5 ${
              maxBatches > 0
                ? 'bg-white border-cancha/30'
                : 'bg-cereza/5 border-cereza/30'
            }`}
          >
            <p className="text-xs font-semibold text-cacao truncate">{recipe.name}</p>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span
                className={`font-display text-2xl font-bold tabular-nums ${
                  maxBatches > 0 ? 'text-cancha' : 'text-cereza'
                }`}
              >
                {maxBatches}
              </span>
              <span className="text-xs text-cacao/65">lote(s) máx.</span>
            </div>
            <p className="mt-1 text-[11px] text-cacao/60 truncate">
              Limitante: {limitingIngredient ?? '—'}
            </p>
          </div>
        ))}
      </section>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar insumo, proveedor o marca..."
          aria-label="Buscar en inventario"
          className="flex-1 min-w-[220px] rounded-lg border border-cacao/20 bg-white px-3.5 py-2 text-sm focus:border-dorado focus:outline-none"
        />
        <button
          type="button"
          onClick={() => setOnlyLow((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
            onlyLow
              ? 'bg-cereza text-tiza border-cereza'
              : 'bg-white text-cacao border-cacao/20 hover:bg-crema'
          }`}
        >
          <AlertTriangle className="h-3.5 w-3.5" />
          Stock bajo ({lowCount})
        </button>
      </div>

      {/* Inventory Table */}
      <section className="rounded-2xl bg-white border border-cacao/10 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-crema text-cacao/80 font-semibold border-b border-cacao/10">
              <tr>
                <th className="px-4 py-3">Insumo</th>
                <th className="px-3 py-3">Proveedor / Marca</th>
                <th className="px-3 py-3 text-right">Stock Actual</th>
                <th className="px-3 py-3 text-right">Mínimo</th>
                <th className="px-3 py-3 text-right">Costo/Unidad Base</th>
                <th className="px-3 py-3">Estado</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cacao/10">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-cacao/60">
                    No se encontraron insumos con esos filtros.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const isLow = item.qty <= item.minQty;
                  const base = convertToBaseQty(item.qty, item.unit);
                  const minBase = convertToBaseQty(item.minQty, item.unit);
                  const step = base.unit === 'uds' ? 1 : 100;

                  return (
                    <tr key={item.id} className={isLow ? 'bg-cereza/5' : 'hover:bg-crema/35'}>
                      <td className="px-4 py-2.5 font-semibold text-cacao">
                        <div className="flex items-center gap-2">
                          <Package className="h-3.5 w-3.5 text-cacao/45 shrink-0" />
                          <span>{item.name}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-cacao/65">
                        {item.provider} · {item.brand}
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold tabular-nums text-cacao">
                        {formatBaseQty(base.qty, base.unit)}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-cacao/65">
                        {formatBaseQty(minBase.qty, minBase.unit)}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-cacao/70">
                        {fmtBsExact(item.costPerBaseBs)}/{base.unit}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`text-[11px] font-semibold ${
                            isLow ? 'text-cereza' : 'text-cancha'
                          }`}
                        >
                          {isLow ? 'Reponer' : 'Óptimo'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onAdjustStock(item.id, -step, 'Consumo rápido')}
                            title={`Restar ${step}${base.unit}`}
                            className="px-2 py-1 rounded border border-cacao/15 bg-white hover:bg-crema font-bold tabular-nums cursor-pointer"
                          >
                            -{step}
                          </button>
                          <button
                            type="button"
                            onClick={() => onAdjustStock(item.id, step, 'Ingreso rápido')}
                            title={`Sumar ${step}${base.unit}`}
                            className="px-2 py-1 rounded border border-cacao/15 bg-white hover:bg-crema font-bold tabular-nums cursor-pointer"
                          >
                            +{step}
                          </button>
                          <button
                            type="button"
                            onClick={() => setWhatCanMakeItem(item)}
                            title="¿Qué puedo hacer con este insumo?"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-dorado/60 bg-dorado/15 hover:bg-dorado/30 text-cacao font-semibold cursor-pointer whitespace-nowrap"
                          >
                            <Cookie className="h-3 w-3" />
                            ¿Qué hago?
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            aria-label={`Editar ${item.name}`}
                            className="p-1.5 rounded hover:bg-dorado/25 text-cacao/75 cursor-pointer"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            aria-label={`Eliminar ${item.name}`}
                            className="p-1.5 rounded hover:bg-cereza/15 text-cereza cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Movements Log */}
      <section className="rounded-2xl bg-white border border-cacao/10 p-5 shadow-sm">
        <div className="flex items-center gap-2 mb-3">
          <History className="h-4 w-4 text-cacao/70" />
          <h3 className="font-display text-base font-semibold text-cacao">
            Últimos Movimientos
          </h3>
        </div>
        {state.invMovements.length === 0 ? (
          <p className="text-xs text-cacao/60">Sin movimientos registrados.</p>
        ) : (
          <div className="divide-y divide-cacao/10 max-h-52 overflow-y-auto">
            {state.invMovements.slice(0, 15).map((m) => (
              <div key={m.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                <div>
                  <span className="font-semibold text-cacao">{m.itemName}</span>
                  <span className="text-cacao/60"> · {m.reason} · {m.date}</span>
                </div>
                <span
                  className={`font-bold tabular-nums shrink-0 ${
                    m.delta >= 0 ? 'text-cancha' : 'text-cereza'
                  }`}
                >
                  {m.delta >= 0 ? '+' : ''}
                  {m.delta} {m.unit}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <Modal
        open={showModal}
        onClose={() => setShowModal(false)}
        title={editing ? `Editar ${editing.name}` : 'Nuevo Insumo'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold mb-1" htmlFor="inv-name">
              Nombre del insumo *
            </label>
            <input
              id="inv-name"
              required
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-semibold mb-1" htmlFor="inv-qty">
                Cantidad
              </label>
              <input
                id="inv-qty"
                type="number"
                step="any"
                min="0"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="w-full rounded-lg border border-cacao/20 bg-white px-2.5 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" htmlFor="inv-unit">
                Unidad
              </label>
              <select
                id="inv-unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value as UnitType)}
                className="w-full rounded-lg border border-cacao/20 bg-white px-2 py-2 text-sm"
              >
                <option value="g">g</option>
                <option value="kg">kg (→ g)</option>
                <option value="ml">ml</option>
                <option value="l">L (→ ml)</option>
                <option value="uds">uds</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" htmlFor="inv-min">
                Stock mín.
              </label>
              <input
                id="inv-min"
                type="number"
                step="any"
                min="0"
                value={minQty}
                onChange={(e) => setMinQty(e.target.value)}
                className="w-full rounded-lg border border-cacao/20 bg-white px-2.5 py-2 text-sm tabular-nums"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold mb-1" htmlFor="inv-prov">
                Proveedor
              </label>
              <input
                id="inv-prov"
                type="text"
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" htmlFor="inv-brand">
                Marca
              </label>
              <input
                id="inv-brand"
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold mb-1" htmlFor="inv-cost">
                Costo Bs / ud base
              </label>
              <input
                id="inv-cost"
                type="number"
                step="0.01"
                min="0"
                value={costPerBaseBs}
                onChange={(e) => setCostPerBaseBs(e.target.value)}
                className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" htmlFor="inv-reason">
                Motivo del registro
              </label>
              <input
                id="inv-reason"
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-cacao/20 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-cancha text-tiza cursor-pointer"
            >
              Guardar insumo
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!whatCanMakeItem}
        title={whatCanMakeItem ? `¿Qué hago con ${whatCanMakeItem.name}?` : ''}
        subtitle={
          whatCanMakeItem
            ? `Stock disponible: ${formatBaseQty(whatCanMakeItem.qty, whatCanMakeItem.unit)}`
            : ''
        }
        onClose={() => setWhatCanMakeItem(null)}
        maxWidthClass="max-w-lg"
      >
        {whatCanMakeItem && (() => {
          const itemKey = `${normalizeName(whatCanMakeItem.name)}__${convertToBaseQty(whatCanMakeItem.qty, whatCanMakeItem.unit).unit}`;
          const itemBase = convertToBaseQty(whatCanMakeItem.qty, whatCanMakeItem.unit);
          const uses = state.recipes
            .map((r) => {
              const ing = r.ingredients.find((i) => {
                const b = convertToBaseQty(i.usedQty, i.unit);
                return `${normalizeName(i.name)}__${b.unit}` === itemKey;
              });
              if (!ing) return null;
              const reqBase = convertToBaseQty(ing.usedQty, ing.unit);
              const batchesThis = reqBase.qty > 0 ? Math.floor(itemBase.qty / reqBase.qty) : 0;
              const fullCheck = calcMaxBatchesForRecipe(r, state.inventario);
              return { recipe: r, reqBase, batchesThis, fullCheck };
            })
            .filter(Boolean) as Array<{
              recipe: typeof state.recipes[number];
              reqBase: { qty: number; unit: UnitType };
              batchesThis: number;
              fullCheck: ReturnType<typeof calcMaxBatchesForRecipe>;
            }>;

          if (uses.length === 0) {
            return (
              <p className="text-xs text-cacao/70 py-2">
                Este insumo no aparece en ninguna receta actual todavía.
              </p>
            );
          }

          return (
            <div className="space-y-2.5">
              {uses.map(({ recipe, reqBase, batchesThis, fullCheck }) => (
                <div
                  key={recipe.id}
                  className="rounded-xl border border-cacao/15 bg-crema/40 p-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-cacao">{recipe.name}</p>
                    <p className="text-[11px] text-cacao/65">
                      Usa {formatBaseQty(reqBase.qty, reqBase.unit)} por lote · Con todo el inventario:{' '}
                      <strong>{fullCheck.maxBatches} lote(s)</strong>
                      {fullCheck.limitingIngredient ? ` (limita: ${fullCheck.limitingIngredient})` : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`font-display text-lg font-bold tabular-nums ${
                        batchesThis > 0 ? 'text-cancha' : 'text-cereza'
                      }`}
                    >
                      {batchesThis}
                    </span>
                    <p className="text-[10px] text-cacao/60">lote(s) con este</p>
                  </div>
                </div>
              ))}
            </div>
          );
        })()}
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Eliminar insumo"
        message={`¿Deseas eliminar "${deleteTarget?.name ?? ''}" del inventario?`}
        confirmLabel="Eliminar"
        danger
        onConfirm={() => {
          if (deleteTarget) onDeleteItem(deleteTarget.id);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
