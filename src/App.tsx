import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  BakedStock,
  BakedStockMovement,
  Entrega,
  FulfillmentStatus,
  HistorialSemana,
  HorneadoSlot,
  InventarioItem,
  Objetivo,
  PagoMovilInfo,
  Pedido,
  PruebaLog,
  Recipe,
  Socio,
  StockUnitKey,
  SyncStatus,
  TabId,
} from './types';
import {
  convertToBaseQty,
  createDefaultState,
  getTodayISO,
  isHouseSalt,
  normalizeName,
  SYNC_URL_KEY,
} from './data/defaultState';
import {
  applyWeeklyResetIfNeeded,
  calcOrderBakedUnits,
  calcRecipeTotals,
  EMPTY_BAKED_STOCK,
  checkRecipeStock,
  FULFILLMENT_LABELS,
  loadStateFromStorage,
  migrateStateToV2,
  saveStateToStorage,
  ShoppingListItem,
  syncCatalogCosts,
} from './utils/bakeryLogic';
import { pushQROrderStatus } from './utils/qrOrdersSync';
import {
  DbConflictError,
  DbSyncMeta,
  hashState,
  loadDbSyncKey,
  loadDbSyncMeta,
  pullDbState,
  pullLegacy,
  pushDbState,
  pushLegacy,
  saveDbSyncKey,
  saveDbSyncMeta,
} from './utils/dbSync';
import { Header } from './components/Header';
import { NewOrderModal } from './components/NewOrderModal';
import { OrderConfirmModal } from './components/OrderConfirmModal';
import { SyncModal } from './components/SyncModal';
import { ToastContainer, ToastItem, ToastKind } from './components/ToastContainer';
import { OfflineIndicator } from './components/PWAInstallButton';
import { DashboardView } from './views/DashboardView';
import { ProyeccionView } from './views/ProyeccionView';
import { MenuView } from './views/MenuView';
import { RecetasView } from './views/RecetasView';
import { ComprasView } from './views/ComprasView';
import { InventarioView } from './views/InventarioView';
import { StockRealizadoView } from './views/StockRealizadoView';
import { PedidosView } from './views/PedidosView';
import { ProduccionView } from './views/ProduccionView';
import { PagosView } from './views/PagosView';
import { SociosView } from './views/SociosView';
import { ObjetivosView } from './views/ObjetivosView';

function initInitialState(): { state: AppState; didReset: boolean; didMigrate: boolean } {
  const { state: stored } = loadStateFromStorage();
  const base = stored ?? createDefaultState();
  // Ensure any newly introduced default fields exist safely
  const defaults = createDefaultState();
  const merged: AppState = {
    ...defaults,
    ...base,
    splitLabels: base.splitLabels ?? defaults.splitLabels,
    bakedStock: { ...EMPTY_BAKED_STOCK, ...(base.bakedStock ?? {}) },
    bakedStockMovements: Array.isArray(base.bakedStockMovements) ? base.bakedStockMovements : [],
    pagoMovilInfo: { ...defaults.pagoMovilInfo, ...(base.pagoMovilInfo ?? {}) },
    proj: { ...defaults.proj, ...(base.proj ?? {}) },
  };
  const migrated = migrateStateToV2(merged, defaults.catalog, defaults.recipes);
  const reset = applyWeeklyResetIfNeeded(migrated.state);
  return { state: reset.state, didReset: reset.didReset, didMigrate: Boolean(stored && migrated.didMigrate) };
}

export default function App() {
  const initialLoadRef = useRef<{ state: AppState; didReset: boolean; didMigrate: boolean } | null>(null);
  if (!initialLoadRef.current) {
    initialLoadRef.current = initInitialState();
  }
  const [state, setState] = useState<AppState>(() => initialLoadRef.current!.state);
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [showNewOrder, setShowNewOrder] = useState(false);
  const [confirmOrder, setConfirmOrder] = useState<Pedido | null>(null);
  const [showSync, setShowSync] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [syncUrl, setSyncUrl] = useState<string>(() => {
    try {
      return window.localStorage.getItem(SYNC_URL_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() =>
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'idle'
  );
  const [qrSyncErrors, setQrSyncErrors] = useState<Record<string, string>>({});
  const [syncKey, setSyncKey] = useState<string>(() => loadDbSyncKey());
  const [syncMeta, setSyncMeta] = useState<DbSyncMeta>(() => loadDbSyncMeta());
  const [syncConflict, setSyncConflict] = useState(false);
  const stateRef = useRef(state);
  stateRef.current = state;
  const metaRef = useRef(syncMeta);
  metaRef.current = syncMeta;
  const syncReadyRef = useRef(false);
  const syncBusyRef = useRef(false);

  const pushToast = useCallback((message: string, kind: ToastKind = 'info') => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Persist every state change to localStorage
  useEffect(() => {
    const ok = saveStateToStorage(state);
    if (!ok) {
      pushToast('Almacenamiento lleno: intenta eliminar fotos muy pesadas.', 'warning');
    }
  }, [state, pushToast]);

  // Notify if automatic Monday weekly reset or v2 migration ran on load
  useEffect(() => {
    if (initialLoadRef.current?.didMigrate) {
      pushToast('Precios oficiales y tasa BCV 1.000 Bs/$ actualizados conservando tus pedidos.', 'info');
    }
    if (initialLoadRef.current?.didReset) {
      pushToast('Nuevo lunes detectado: listas semanales y saldos reiniciados.', 'info');
    }
  }, [pushToast]);

  // Online / offline sync status reflection
  useEffect(() => {
    const onOff = () => setSyncStatus('offline');
    const onOn = () => setSyncStatus((prev) => (prev === 'offline' ? 'idle' : prev));
    window.addEventListener('offline', onOff);
    window.addEventListener('online', onOn);
    return () => {
      window.removeEventListener('offline', onOff);
      window.removeEventListener('online', onOn);
    };
  }, []);

  const updateSyncMeta = (meta: DbSyncMeta) => {
    metaRef.current = meta;
    setSyncMeta(meta);
    saveDbSyncMeta(meta);
  };

  const saveSyncConfig = (url: string, key: string) => {
    setSyncUrl(url);
    setSyncKey(key);
    saveDbSyncKey(key);
    try {
      if (url) window.localStorage.setItem(SYNC_URL_KEY, url);
      else window.localStorage.removeItem(SYNC_URL_KEY);
    } catch {
      // ignore storage errors
    }
    syncReadyRef.current = false;
    if (url && key) void pullFromCloud(url, key, { auto: true });
  };

  const applyRemoteState = (data: AppState, version: number, updatedAt: string) => {
    const defaults = createDefaultState();
    const migrated = migrateStateToV2(data, defaults.catalog, defaults.recipes);
    const next = applyWeeklyResetIfNeeded(migrated.state).state;
    setState(next);
    updateSyncMeta({
      version,
      updatedAt,
      lastSyncAt: new Date().toISOString(),
      hash: hashState(next),
    });
    setSyncConflict(false);
    setSyncStatus('synced');
  };

  const pushToCloud = async (
    url: string,
    key = syncKey,
    opts: { force?: boolean; silent?: boolean } = {}
  ) => {
    if (!navigator.onLine) {
      setSyncStatus('offline');
      if (!opts.silent) pushToast('Sin conexión para sincronizar.', 'warning');
      return;
    }
    if (syncBusyRef.current) return;
    syncBusyRef.current = true;
    setSyncStatus('saving');
    try {
      const current = stateRef.current;
      if (key) {
        const result = await pushDbState(url, key, current, metaRef.current.version, opts.force);
        updateSyncMeta({
          version: result.version,
          updatedAt: result.updatedAt,
          lastSyncAt: new Date().toISOString(),
          hash: hashState(current),
        });
        setSyncConflict(false);
      } else {
        await pushLegacy(url, current);
      }
      setSyncStatus('synced');
      if (!opts.silent) pushToast('Datos sincronizados con Google Sheets', 'success');
    } catch (err) {
      if (err instanceof DbConflictError) {
        setSyncConflict(true);
        setSyncStatus('conflict');
        pushToast('Conflicto: la nube cambió desde otro aparato. Abre Sync / Respaldo para elegir.', 'warning');
      } else {
        setSyncStatus('error');
        if (!opts.silent) {
          pushToast(err instanceof Error ? err.message : 'Error al subir datos.', 'error');
        }
      }
    } finally {
      syncBusyRef.current = false;
    }
  };

  const pullFromCloud = async (
    url: string,
    key = syncKey,
    opts: { auto?: boolean; force?: boolean } = {}
  ) => {
    if (!navigator.onLine) {
      setSyncStatus('offline');
      if (!opts.auto) pushToast('Sin conexión para cargar datos.', 'warning');
      return;
    }
    if (syncBusyRef.current) return;
    syncBusyRef.current = true;
    setSyncStatus('saving');
    try {
      const result = key ? await pullDbState(url, key) : await pullLegacy(url);
      const localDirty = metaRef.current.hash !== '' && hashState(stateRef.current) !== metaRef.current.hash;
      if (
        opts.auto &&
        !opts.force &&
        localDirty &&
        result.version > metaRef.current.version
      ) {
        setSyncConflict(true);
        setSyncStatus('conflict');
        pushToast('Conflicto: este aparato y la nube cambiaron. Abre Sync / Respaldo para elegir.', 'warning');
        return;
      }
      applyRemoteState(result.state, result.version, result.updatedAt);
      if (!opts.auto) pushToast('Estado cargado desde Google Sheets', 'success');
    } catch (err) {
      setSyncStatus('error');
      if (!opts.auto) {
        pushToast(err instanceof Error ? err.message : 'No se pudo cargar desde la nube.', 'error');
      }
    } finally {
      syncBusyRef.current = false;
      syncReadyRef.current = true;
    }
  };

  // Bajada automática al abrir y al volver a la app (enfocar / visible / online).
  // En iPad/teléfono la app suele quedar en segundo plano sin recargar:
  // sin esto, el pedido nuevo no aparece hasta tocar «Cargar desde la nube».
  useEffect(() => {
    if (!syncUrl || !syncKey) {
      syncReadyRef.current = true;
      return;
    }
    let lastPull = 0;
    const pullThrottled = () => {
      const now = Date.now();
      if (now - lastPull < 8000 || syncBusyRef.current) return;
      lastPull = now;
      void pullFromCloud(syncUrl, syncKey, { auto: true });
    };
    pullThrottled();
    const onVisible = () => { if (document.visibilityState === 'visible') pullThrottled(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', pullThrottled);
    window.addEventListener('online', pullThrottled);
    window.addEventListener('pageshow', pullThrottled);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', pullThrottled);
      window.removeEventListener('online', pullThrottled);
      window.removeEventListener('pageshow', pullThrottled);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncUrl, syncKey]);

  // Subida automática con debounce tras cambios locales
  useEffect(() => {
    if (!syncUrl || !syncKey || syncConflict) return;
    if (!syncReadyRef.current) return;
    if (hashState(state) === metaRef.current.hash) return;
    const timer = window.setTimeout(() => {
      void pushToCloud(syncUrl, syncKey, { silent: true });
    }, 2500);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, syncUrl, syncKey, syncConflict]);

  const applyOrderDeductionToBakedStock = (
    prevStock: BakedStock,
    prevMovs: BakedStockMovement[],
    pedido: Pedido,
    labelPrefix: string
  ): { nextStock: BakedStock; nextMovs: BakedStockMovement[]; hadShortage: boolean } => {
    const needed = calcOrderBakedUnits(pedido.items);
    const today = getTodayISO();
    const nextStock: BakedStock = { ...EMPTY_BAKED_STOCK, ...prevStock };
    const nextMovs: BakedStockMovement[] = [...prevMovs];
    let hadShortage = false;

    for (const key of ['chispitas', 'craqueladas', 'rellenas', 'roles'] as StockUnitKey[]) {
      const qty = needed[key];
      if (!qty || qty <= 0) continue;
      if (nextStock[key] > 0 && nextStock[key] < qty) hadShortage = true;
      if (nextStock[key] === 0) hadShortage = true;
      const deducted = Math.min(nextStock[key], qty);
      nextStock[key] = Math.max(0, nextStock[key] - qty);
      if (deducted > 0) {
        nextMovs.unshift({
          id: `bmov_${Date.now()}_${key}_${Math.random().toString(36).slice(2, 5)}`,
          date: today,
          key,
          delta: -deducted,
          reason: `${labelPrefix}: ${pedido.client}`,
          type: 'salida',
        });
      }
    }

    return { nextStock, nextMovs: nextMovs.slice(0, 80), hadShortage };
  };

  // --- Handlers ---
  const handleCreateOrder = (pedido: Pedido, addDelivery: boolean) => {
    let shortageDetected = false;
    const prevStock = state.bakedStock ?? EMPTY_BAKED_STOCK;
    const needed = calcOrderBakedUnits(pedido.items);
    if (
      (needed.chispitas > 0 && prevStock.chispitas < needed.chispitas) ||
      (needed.craqueladas > 0 && prevStock.craqueladas < needed.craqueladas) ||
      (needed.rellenas > 0 && prevStock.rellenas < needed.rellenas) ||
      (needed.roles > 0 && prevStock.roles < needed.roles)
    ) {
      shortageDetected = true;
    }

    setState((prev) => {
      const nextEntregas: Entrega[] = addDelivery
        ? [
            {
              id: `ent_${Date.now().toString().slice(-5)}`,
              date: pedido.date,
              window: 'Por confirmar',
              zone: pedido.zone,
              client: pedido.client,
              summary: pedido.items.map((i) => `${i.qty}x ${i.name}`).join(' · '),
              socioId: pedido.socioId ?? '',
              done: false,
            },
            ...prev.entregas,
          ]
        : prev.entregas;

      const { nextStock, nextMovs } = applyOrderDeductionToBakedStock(
        prev.bakedStock ?? EMPTY_BAKED_STOCK,
        prev.bakedStockMovements ?? [],
        pedido,
        'Pedido'
      );

      return {
        ...prev,
        pedidos: [pedido, ...prev.pedidos],
        entregas: nextEntregas,
        bakedStock: nextStock,
        bakedStockMovements: nextMovs,
      };
    });
    setConfirmOrder(pedido);
    if (shortageDetected && (prevStock.chispitas + prevStock.craqueladas + prevStock.rellenas + prevStock.roles) > 0) {
      pushToast(`Pedido de ${pedido.client} guardado (falta stock realizado por hornear)`, 'warning');
    } else {
      pushToast(`Pedido de ${pedido.client} guardado en Confirmado`, 'success');
    }
  };

  const handleAdjustBakedStock = (key: StockUnitKey, delta: number, reason: string) => {
    setState((prev) => {
      const current = prev.bakedStock ?? EMPTY_BAKED_STOCK;
      const nextVal = Math.max(0, (current[key] ?? 0) + delta);
      const actualDelta = nextVal - (current[key] ?? 0);
      if (actualDelta === 0) return prev;
      return {
        ...prev,
        bakedStock: { ...current, [key]: nextVal },
        bakedStockMovements: [
          {
            id: `bmov_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            date: getTodayISO(),
            key,
            delta: actualDelta,
            reason,
            type: actualDelta >= 0 ? ('entrada' as const) : ('salida' as const),
          },
          ...(prev.bakedStockMovements ?? []),
        ].slice(0, 80),
      };
    });
  };

  const handleSetBakedStock = (next: BakedStock, reason: string) => {
    setState((prev) => {
      const today = getTodayISO();
      const prevStock = prev.bakedStock ?? EMPTY_BAKED_STOCK;
      const movs: BakedStockMovement[] = [...(prev.bakedStockMovements ?? [])];
      for (const key of ['chispitas', 'craqueladas', 'rellenas', 'roles'] as StockUnitKey[]) {
        const delta = (next[key] ?? 0) - (prevStock[key] ?? 0);
        if (delta !== 0) {
          movs.unshift({
            id: `bmov_${Date.now()}_${key}_${Math.random().toString(36).slice(2, 5)}`,
            date: today,
            key,
            delta,
            reason,
            type: 'ajuste',
          });
        }
      }
      return {
        ...prev,
        bakedStock: { ...next },
        bakedStockMovements: movs.slice(0, 80),
      };
    });
    pushToast(reason, 'info');
  };

  const handleToggleOrderStatus = (id: string) => {
    setState((prev) => ({
      ...prev,
      pedidos: prev.pedidos.map((p) =>
        p.id === id
          ? { ...p, status: p.status === 'pendiente' ? 'pagado' : 'pendiente' }
          : p
      ),
    }));
    pushToast('Estado de pago actualizado', 'success');
  };

  const handleUpdateFulfillmentStatus = (id: string, fulfillmentStatus: FulfillmentStatus) => {
    const today = getTodayISO();
    setState((prev) => ({
      ...prev,
      pedidos: prev.pedidos.map((p) =>
        p.id === id ? { ...p, fulfillmentStatus, statusUpdatedAt: today } : p
      ),
    }));
    setConfirmOrder((prev) =>
      prev && prev.id === id ? { ...prev, fulfillmentStatus, statusUpdatedAt: today } : prev
    );
    if (fulfillmentStatus === 'entregado') {
      pushToast('Pedido entregado y retirado automáticamente de Producción', 'success');
    } else if (fulfillmentStatus === 'confirmado') {
      pushToast('Pedido en Confirmado: agregado a bandejas de Producción', 'info');
    } else {
      pushToast(`Pedido movido a "${FULFILLMENT_LABELS[fulfillmentStatus]}"`, 'success');
    }
    if (id.startsWith('ped_qr_')) {
      const targetOrder = state.pedidos.find((p) => p.id === id);
      void pushQROrderStatus(id, fulfillmentStatus, targetOrder?.notes).then((res) => {
        if (res.ok) {
          setQrSyncErrors((prev) => {
            if (!prev[id]) return prev;
            const next = { ...prev };
            delete next[id];
            return next;
          });
          pushToast(`Cliente actualizado: "${res.estado}"`, 'success');
        } else {
          const msg = res.error || 'Error al actualizar estado.';
          setQrSyncErrors((prev) => ({ ...prev, [id]: msg }));
          pushToast(`No se pudo avisar al cliente: ${msg}`, 'error');
        }
      });
    }
  };

  const handleImportQROrders = (incoming: Pedido[]): { added: number; updated: number } => {
    const existingMap = new Map(state.pedidos.map((p) => [p.id, p]));
    const freshCount = incoming.filter((p) => !existingMap.has(p.id)).length;
    const updatedCount = incoming.filter((p) => {
      const cur = existingMap.get(p.id);
      return cur && (cur.fulfillmentStatus !== p.fulfillmentStatus || JSON.stringify(cur.paymentReport ?? null) !== JSON.stringify(p.paymentReport ?? null));
    }).length;

    if (freshCount === 0 && updatedCount === 0) {
      return { added: 0, updated: 0 };
    }

    setState((prev) => {
      const incomingMap = new Map(incoming.map((p) => [p.id, p]));
      const prevIds = new Set(prev.pedidos.map((p) => p.id));
      const toAdd = incoming.filter((p) => !prevIds.has(p.id));

      const syncedExisting = prev.pedidos.map((p) => {
        const inc = incomingMap.get(p.id);
        if (!inc) return p;
        if (inc.fulfillmentStatus !== p.fulfillmentStatus || inc.paymentReport) {
          return {
            ...p,
            fulfillmentStatus: inc.fulfillmentStatus,
            method: inc.method,
            paymentReport: inc.paymentReport ?? p.paymentReport,
            notes: inc.notes ?? p.notes,
          };
        }
        return p;
      });

      let nextStock = prev.bakedStock ?? EMPTY_BAKED_STOCK;
      let nextMovs = prev.bakedStockMovements ?? [];
      for (const order of toAdd) {
        if (order.fulfillmentStatus !== 'entregado') {
          const res = applyOrderDeductionToBakedStock(nextStock, nextMovs, order, 'Pedido QR');
          nextStock = res.nextStock;
          nextMovs = res.nextMovs;
        }
      }

      const newEntregas: Entrega[] = toAdd.map((pedido, idx) => ({
        id: `ent_qr_${Date.now().toString().slice(-5)}_${idx}`,
        date: pedido.date,
        window: 'Por confirmar',
        zone: pedido.zone,
        client: pedido.client,
        summary: pedido.items.map((i) => `${i.qty}x ${i.name}`).join(' · '),
        socioId: pedido.socioId ?? '',
        done: pedido.fulfillmentStatus === 'entregado',
      }));

      return {
        ...prev,
        pedidos: [...toAdd, ...syncedExisting],
        entregas: [...newEntregas, ...prev.entregas],
        bakedStock: nextStock,
        bakedStockMovements: nextMovs,
      };
    });

    return { added: freshCount, updated: updatedCount };
  };

  const handleDeleteOrder = (id: string) => {
    setState((prev) => ({
      ...prev,
      pedidos: prev.pedidos.filter((p) => p.id !== id),
    }));
    setConfirmOrder((prev) => (prev && prev.id === id ? null : prev));
    pushToast('Pedido eliminado', 'info');
  };

  const handleSyncCatalogCosts = () => {
    setState((prev) => ({
      ...prev,
      catalog: syncCatalogCosts(prev.catalog, prev.recipes, prev.bcv),
    }));
    pushToast('Costos del menú recalculados desde Recetas', 'success');
  };

  const handleAddCatalogItem = (item: AppState['catalog'][number]) => {
    setState((prev) => ({
      ...prev,
      catalog: [...prev.catalog, item],
    }));
    pushToast(`"${item.name}" agregado al Menú`, 'success');
  };

  const handleAddRecipe = (recipe: Recipe, alsoAddToMenu: boolean, menuPriceUsd = 2.5) => {
    setState((prev) => {
      const nextRecipes = [...prev.recipes, recipe];
      let nextCatalog = prev.catalog;
      if (alsoAddToMenu) {
        const totals = calcRecipeTotals(recipe, prev.bcv, 1);
        nextCatalog = [
          ...prev.catalog,
          {
            id: `prod_${recipe.id}`,
            name: recipe.name,
            desc: recipe.yieldLabel,
            priceUsd: menuPriceUsd,
            costUsd: Math.round(totals.costPerUnitUsd * 100) / 100,
            isCombo: false,
            recipeId: recipe.id,
            recipeYieldShare: 1,
            accentBg: '#FCBF49',
            category: recipe.name.toLowerCase().includes('rol') ? 'Roles' : 'Galletas',
          },
        ];
      }
      return { ...prev, recipes: nextRecipes, catalog: nextCatalog };
    });
    pushToast(
      alsoAddToMenu
        ? `Receta "${recipe.name}" creada y agregada al Menú`
        : `Receta "${recipe.name}" creada`,
      'success'
    );
  };

  const handleCreateMenuFromRecipe = (recipe: Recipe) => {
    const exists = state.catalog.some((c) => c.recipeId === recipe.id || normalizeName(c.name) === normalizeName(recipe.name));
    if (exists) {
      pushToast(`"${recipe.name}" ya está en el Menú`, 'info');
      return;
    }
    const totals = calcRecipeTotals(recipe, state.bcv, 1);
    handleAddCatalogItem({
      id: `prod_${recipe.id}`,
      name: recipe.name,
      desc: recipe.yieldLabel,
      priceUsd: 2.5,
      costUsd: Math.round(totals.costPerUnitUsd * 100) / 100,
      isCombo: false,
      recipeId: recipe.id,
      recipeYieldShare: 1,
      accentBg: '#FCBF49',
      category: recipe.name.toLowerCase().includes('rol') ? 'Roles' : 'Galletas',
    });
  };

  const handleLoadBaseFromRecipes = () => {
    let addedCount = 0;
    const today = getTodayISO();
    setState((prev) => {
      const nextInv = [...prev.inventario];
      const existingKeys = new Set(
        nextInv.map((i) => {
          const b = convertToBaseQty(i.qty, i.unit);
          return `${normalizeName(i.name)}__${b.unit}`;
        })
      );
      for (const r of prev.recipes) {
        for (const ing of r.ingredients) {
          if (isHouseSalt(ing.name)) continue; // sal de casa: no va a inventario
          const b = convertToBaseQty(ing.usedQty, ing.unit);
          const key = `${normalizeName(ing.name)}__${b.unit}`;
          if (existingKeys.has(key)) continue;
          existingKeys.add(key);
          addedCount += 1;
          nextInv.push({
            id: `inv_base_${Date.now()}_${addedCount}`,
            name: ing.name,
            qty: 0,
            unit: b.unit,
            minQty: b.unit === 'uds' ? 3 : 200,
            costPerBaseBs: ing.pkgQty > 0 ? ing.pkgPriceBs / ing.pkgQty : 0,
            provider: ing.provider || 'General',
            brand: ing.brand || 'Estándar',
            updatedAt: today,
          });
        }
      }
      return { ...prev, inventario: nextInv };
    });
    if (addedCount > 0) {
      pushToast(`Se agregaron ${addedCount} insumo(s) base desde Recetas`, 'success');
    } else {
      pushToast('Todo al día: todos los ingredientes base ya están en Inventario', 'info');
    }
  };

  const handleUpdateRecipe = (updated: Recipe) => {
    setState((prev) => {
      const recipes = prev.recipes.map((r) => (r.id === updated.id ? updated : r));
      const catalog = syncCatalogCosts(prev.catalog, recipes, prev.bcv);
      return { ...prev, recipes, catalog };
    });
  };

  const handleAddToPlan = (recipeId: string, batches: number) => {
    setState((prev) => {
      const existing = prev.planSemanalRecetas.find((p) => p.recipeId === recipeId);
      const nextPlan = existing
        ? prev.planSemanalRecetas.map((p) =>
            p.recipeId === recipeId ? { ...p, batches: p.batches + batches } : p
          )
        : [...prev.planSemanalRecetas, { recipeId, batches }];
      return { ...prev, planSemanalRecetas: nextPlan };
    });
    pushToast(`+${batches} lote(s) agregado(s) al Plan Semanal`, 'success');
  };

  const handleUpdatePlanBatches = (recipeId: string, delta: number) => {
    setState((prev) => {
      const existing = prev.planSemanalRecetas.find((p) => p.recipeId === recipeId);
      if (!existing && delta > 0) {
        return {
          ...prev,
          planSemanalRecetas: [...prev.planSemanalRecetas, { recipeId, batches: delta }],
        };
      }
      const nextPlan = prev.planSemanalRecetas
        .map((p) =>
          p.recipeId === recipeId ? { ...p, batches: Math.max(0, p.batches + delta) } : p
        )
        .filter((p) => p.batches > 0);
      return { ...prev, planSemanalRecetas: nextPlan };
    });
  };

  const handleExecuteRecipe = (recipe: Recipe, batches: number) => {
    const check = checkRecipeStock(recipe, state.inventario, batches);
    if (!check.ok) {
      pushToast(
        `Stock insuficiente: faltan ${check.shortages.map((s) => s.name).slice(0, 3).join(', ')}.`,
        'error'
      );
      return;
    }

    const totals = calcRecipeTotals(recipe, state.bcv, batches);
    const today = getTodayISO();

    setState((prev) => {
      const nextInv = prev.inventario.map((inv) => ({ ...inv }));
      const newMovements = [...prev.invMovements];

      for (const ing of recipe.ingredients) {
        if (isHouseSalt(ing.name)) continue; // sal de casa: no se descuenta
        const reqBase = convertToBaseQty(ing.usedQty * batches, ing.unit);
        const key = `${normalizeName(ing.name)}__${reqBase.unit}`;
        const idx = nextInv.findIndex((i) => {
          const b = convertToBaseQty(i.qty, i.unit);
          return `${normalizeName(i.name)}__${b.unit}` === key;
        });
        if (idx >= 0) {
          nextInv[idx].qty = Math.max(0, Math.round((nextInv[idx].qty - reqBase.qty) * 100) / 100);
          nextInv[idx].updatedAt = today;
          newMovements.unshift({
            id: `mov_${Date.now()}_${idx}`,
            date: today,
            itemName: nextInv[idx].name,
            delta: -Math.round(reqBase.qty * 100) / 100,
            unit: reqBase.unit,
            reason: `Producción: ${recipe.name} (x${batches})`,
            type: 'salida',
          });
        }
      }

      return {
        ...prev,
        inventario: nextInv,
        invMovements: newMovements.slice(0, 80),
        recetasRealizadas: [
          {
            id: `rr_${Date.now().toString().slice(-6)}`,
            date: today,
            recipeId: recipe.id,
            recipeName: recipe.name,
            batches,
            costUsd: Math.round(totals.totalUsd * 100) / 100,
          },
          ...prev.recetasRealizadas,
        ],
      };
    });

    pushToast(`Receta realizada: descontado stock para ${batches} lote(s) de ${recipe.name}`, 'success');
  };

  const applyShoppingItemToInventory = (prev: AppState, item: ShoppingListItem): AppState => {
    if (prev.comprasAddedToInv[item.key] || item.missingBaseQty <= 0) return prev;
    const today = getTodayISO();
    const qtyToAdd = Math.round(item.missingBaseQty * 100) / 100;
    const idx = prev.inventario.findIndex((inv) => {
      const b = convertToBaseQty(inv.qty, inv.unit);
      return `${normalizeName(inv.name)}__${b.unit}` === item.key;
    });

    const nextInv = [...prev.inventario];
    if (idx >= 0) {
      nextInv[idx] = {
        ...nextInv[idx],
        qty: Math.round((nextInv[idx].qty + qtyToAdd) * 100) / 100,
        updatedAt: today,
      };
    } else {
      nextInv.push({
        id: `inv_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        name: item.name,
        qty: qtyToAdd,
        unit: item.baseUnit,
        minQty: item.baseUnit === 'uds' ? 10 : 250,
        costPerBaseBs: item.missingBaseQty > 0 ? item.estimatedCostBs / item.missingBaseQty : 0,
        provider: item.provider,
        brand: item.brand,
        updatedAt: today,
      });
    }

    return {
      ...prev,
      inventario: nextInv,
      comprasChecked: { ...prev.comprasChecked, [item.key]: true },
      comprasAddedToInv: { ...prev.comprasAddedToInv, [item.key]: true },
      invMovements: [
        {
          id: `mov_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          date: today,
          itemName: item.name,
          delta: qtyToAdd,
          unit: item.baseUnit,
          reason: 'Compra semanal ingresada',
          type: 'entrada' as const,
        },
        ...prev.invMovements,
      ].slice(0, 80),
    };
  };

  const handleSendShoppingItem = (item: ShoppingListItem) => {
    setState((prev) => applyShoppingItemToInventory(prev, item));
    pushToast(`${item.name} ingresado al inventario`, 'success');
  };

  const handleSendAllCheckedShopping = (items: ShoppingListItem[]) => {
    setState((prev) => items.reduce((acc, item) => applyShoppingItemToInventory(acc, item), prev));
    pushToast(`${items.length} insumo(s) ingresados al inventario sin duplicados`, 'success');
  };

  const handleSaveInventoryItem = (saved: InventarioItem, reason: string) => {
    setState((prev) => {
      const idx = prev.inventario.findIndex((i) => i.id === saved.id);
      const nextInv = [...prev.inventario];
      let delta = saved.qty;
      if (idx >= 0) {
        delta = Math.round((saved.qty - nextInv[idx].qty) * 100) / 100;
        nextInv[idx] = saved;
      } else {
        nextInv.push(saved);
      }

      return {
        ...prev,
        inventario: nextInv,
        invMovements: [
          {
            id: `mov_${Date.now().toString().slice(-6)}`,
            date: getTodayISO(),
            itemName: saved.name,
            delta,
            unit: saved.unit,
            reason,
            type: (delta >= 0 ? 'entrada' : 'salida') as 'entrada' | 'salida',
          },
          ...prev.invMovements,
        ].slice(0, 80),
      };
    });
    pushToast(`Insumo "${saved.name}" guardado`, 'success');
  };

  const handleAdjustStock = (id: string, delta: number, reason: string) => {
    setState((prev) => {
      const target = prev.inventario.find((i) => i.id === id);
      if (!target) return prev;
      const nextQty = Math.max(0, Math.round((target.qty + delta) * 100) / 100);
      return {
        ...prev,
        inventario: prev.inventario.map((i) =>
          i.id === id ? { ...i, qty: nextQty, updatedAt: getTodayISO() } : i
        ),
        invMovements: [
          {
            id: `mov_${Date.now().toString().slice(-6)}`,
            date: getTodayISO(),
            itemName: target.name,
            delta,
            unit: target.unit,
            reason,
            type: (delta >= 0 ? 'entrada' : 'salida') as 'entrada' | 'salida',
          },
          ...prev.invMovements,
        ].slice(0, 80),
      };
    });
  };

  const confirmedOrdersCount = state.pedidos.filter(
    (p) => (p.fulfillmentStatus ?? 'confirmado') === 'confirmado'
  ).length;
  const pendingOrdersCount = state.pedidos.filter((p) => p.status === 'pendiente').length;
  const lowStockCount = state.inventario.filter((i) => i.qty <= i.minQty).length;
  const bakedStockCount =
    (state.bakedStock?.chispitas ?? 0) +
    (state.bakedStock?.craqueladas ?? 0) +
    (state.bakedStock?.rellenas ?? 0) +
    (state.bakedStock?.roles ?? 0);

  return (
    <div className="min-h-screen flex flex-col bg-crema text-cacao">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        bcv={state.bcv}
        onBcvChange={(val) => setState((prev) => ({ ...prev, bcv: val }))}
        syncStatus={syncStatus}
        onOpenSync={() => setShowSync(true)}
        onOpenNewOrder={() => setShowNewOrder(true)}
        confirmedOrdersCount={confirmedOrdersCount}
        pendingOrdersCount={pendingOrdersCount}
        lowStockCount={lowStockCount}
        bakedStockCount={bakedStockCount}
        onToast={(msg) => pushToast(msg, 'success')}
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-6 pb-16">
        {activeTab === 'dashboard' && (
          <DashboardView
            state={state}
            onUpdateSplits={(splits) => setState((prev) => ({ ...prev, splits }))}
            onToggleDeductPartners={(deductPartners) =>
              setState((prev) => ({ ...prev, deductPartners }))
            }
            onNavigate={setActiveTab}
            onOpenNewOrder={() => setShowNewOrder(true)}
          />
        )}

        {activeTab === 'proyeccion' && (
          <ProyeccionView
            state={state}
            onUpdateProj={(updater) =>
              setState((prev) => ({ ...prev, proj: updater(prev.proj) }))
            }
            onSaveSnapshot={(snap: HistorialSemana) => {
              setState((prev) => ({
                ...prev,
                historialSemanas: [...prev.historialSemanas, snap],
              }));
              pushToast('Snapshot semanal guardado en historial', 'success');
            }}
            onDeleteSnapshot={(id) => {
              setState((prev) => ({
                ...prev,
                historialSemanas: prev.historialSemanas.filter((h) => h.id !== id),
              }));
              pushToast('Snapshot eliminado', 'info');
            }}
          />
        )}

        {activeTab === 'menu' && (
          <MenuView
            state={state}
            onSyncCostsFromRecipes={handleSyncCatalogCosts}
            onUpdatePrice={(id, priceUsd) =>
              setState((prev) => ({
                ...prev,
                catalog: prev.catalog.map((c) =>
                  c.id === id ? { ...c, priceUsd: Math.round(priceUsd * 100) / 100 } : c
                ),
              }))
            }
            onUploadPhoto={(id, base64) =>
              setState((prev) => ({
                ...prev,
                customPhotos: { ...prev.customPhotos, [id]: base64 },
              }))
            }
            onRemovePhoto={(id) =>
              setState((prev) => {
                const next = { ...prev.customPhotos };
                delete next[id];
                return { ...prev, customPhotos: next };
              })
            }
            onAddCatalogItem={handleAddCatalogItem}
            onToast={pushToast}
          />
        )}

        {activeTab === 'recetas' && (
          <RecetasView
            state={state}
            onUpdateRecipe={handleUpdateRecipe}
            onAddRecipe={handleAddRecipe}
            onCreateMenuFromRecipe={handleCreateMenuFromRecipe}
            onAddToPlan={handleAddToPlan}
            onExecuteRecipe={handleExecuteRecipe}
            onAddPrueba={(prueba: PruebaLog) => {
              setState((prev) => ({ ...prev, pruebasLog: [prueba, ...prev.pruebasLog] }));
              pushToast('Prueba agregada a la bitácora', 'success');
            }}
            onDeletePrueba={(id) => {
              setState((prev) => ({
                ...prev,
                pruebasLog: prev.pruebasLog.filter((p) => p.id !== id),
              }));
              pushToast('Prueba eliminada', 'info');
            }}
            onToast={pushToast}
          />
        )}

        {activeTab === 'compras' && (
          <ComprasView
            state={state}
            onUpdatePlanBatches={handleUpdatePlanBatches}
            onClearPlan={() => {
              setState((prev) => ({ ...prev, planSemanalRecetas: [] }));
              pushToast('Plan semanal limpiado', 'info');
            }}
            onToggleChecked={(key) =>
              setState((prev) => ({
                ...prev,
                comprasChecked: {
                  ...prev.comprasChecked,
                  [key]: !prev.comprasChecked[key],
                },
              }))
            }
            onSendToInventory={handleSendShoppingItem}
            onSendAllCheckedToInventory={handleSendAllCheckedShopping}
          />
        )}

        {activeTab === 'inventario' && (
          <InventarioView
            state={state}
            onSaveItem={handleSaveInventoryItem}
            onDeleteItem={(id) => {
              setState((prev) => ({
                ...prev,
                inventario: prev.inventario.filter((i) => i.id !== id),
              }));
              pushToast('Insumo eliminado', 'info');
            }}
            onAdjustStock={handleAdjustStock}
            onLoadBaseFromRecipes={handleLoadBaseFromRecipes}
          />
        )}

        {activeTab === 'stock' && (
          <StockRealizadoView
            state={state}
            onAdjustBakedStock={handleAdjustBakedStock}
            onSetBakedStock={handleSetBakedStock}
            onClearBakedMovements={() => {
              setState((prev) => ({ ...prev, bakedStockMovements: [] }));
              pushToast('Historial de Stock Realizado limpiado', 'info');
            }}
            onNavigateToProduction={() => setActiveTab('produccion')}
          />
        )}

        {activeTab === 'pedidos' && (
          <PedidosView
            state={state}
            onUpdateFulfillmentStatus={handleUpdateFulfillmentStatus}
            onViewConfirm={(pedido) => setConfirmOrder(pedido)}
            onDeleteOrder={handleDeleteOrder}
            onNavigateToProduction={() => setActiveTab('produccion')}
            onImportQROrders={handleImportQROrders}
            qrSyncErrors={qrSyncErrors}
            onRetryQRSync={(id) => {
              const order = state.pedidos.find((p) => p.id === id);
              if (order) handleUpdateFulfillmentStatus(id, order.fulfillmentStatus ?? 'confirmado');
            }}
            onToast={pushToast}
          />
        )}

        {activeTab === 'produccion' && (
          <ProduccionView
            state={state}
            onAddHorneado={(slot: HorneadoSlot) => {
              setState((prev) => ({ ...prev, horneado: [...prev.horneado, slot] }));
              pushToast('Tanda de horneado programada', 'success');
            }}
            onCycleHorneadoStatus={(id) =>
              setState((prev) => ({
                ...prev,
                horneado: prev.horneado.map((h) => {
                  if (h.id !== id) return h;
                  const nextStatus =
                    h.status === 'planificado'
                      ? 'en_horno'
                      : h.status === 'en_horno'
                        ? 'listo'
                        : 'planificado';
                  return { ...h, status: nextStatus };
                }),
              }))
            }
            onDeleteHorneado={(id) => {
              setState((prev) => ({
                ...prev,
                horneado: prev.horneado.filter((h) => h.id !== id),
              }));
              pushToast('Tanda eliminada', 'info');
            }}
            onAddEntrega={(entrega: Entrega) => {
              setState((prev) => ({ ...prev, entregas: [entrega, ...prev.entregas] }));
              pushToast('Entrega agendada', 'success');
            }}
            onToggleEntrega={(id) =>
              setState((prev) => ({
                ...prev,
                entregas: prev.entregas.map((e) =>
                  e.id === id ? { ...e, done: !e.done } : e
                ),
              }))
            }
            onDeleteEntrega={(id) => {
              setState((prev) => ({
                ...prev,
                entregas: prev.entregas.filter((e) => e.id !== id),
              }));
              pushToast('Entrega eliminada', 'info');
            }}
            onUpdateFulfillmentStatus={handleUpdateFulfillmentStatus}
            onNavigateToPedidos={() => setActiveTab('pedidos')}
          />
        )}

        {activeTab === 'pagos' && (
          <PagosView
            state={state}
            onUpdatePagoMovil={(pagoMovilInfo: PagoMovilInfo) =>
              setState((prev) => ({ ...prev, pagoMovilInfo }))
            }
            onToggleOrderStatus={handleToggleOrderStatus}
            onDeleteOrder={handleDeleteOrder}
            onViewConfirm={(pedido) => setConfirmOrder(pedido)}
            onToast={pushToast}
          />
        )}

        {activeTab === 'socios' && (
          <SociosView
            state={state}
            onSaveSocio={(socio: Socio) => {
              setState((prev) => ({ ...prev, socios: [...prev.socios, socio] }));
              pushToast(`Socio "${socio.name}" agregado`, 'success');
            }}
            onDeleteSocio={(id) => {
              setState((prev) => ({
                ...prev,
                socios: prev.socios.filter((s) => s.id !== id),
              }));
              pushToast('Socio eliminado', 'info');
            }}
            onSettleSocio={(id, totalEarnedUsd) => {
              setState((prev) => ({
                ...prev,
                socios: prev.socios.map((s) =>
                  s.id === id
                    ? { ...s, paidThisWeekUsd: Math.round(totalEarnedUsd * 100) / 100, pendingReset: false }
                    : s
                ),
              }));
              pushToast('Saldo semanal del socio liquidado', 'success');
            }}
            onResetSocioWeek={(id) => {
              setState((prev) => ({
                ...prev,
                socios: prev.socios.map((s) =>
                  s.id === id ? { ...s, paidThisWeekUsd: 0, pendingReset: true } : s
                ),
              }));
              pushToast('Semana reiniciada para el socio', 'info');
            }}
          />
        )}

        {activeTab === 'objetivos' && (
          <ObjetivosView
            state={state}
            onSaveObjetivo={(obj: Objetivo) => {
              setState((prev) => {
                const exists = prev.objetivos.some((o) => o.id === obj.id);
                return {
                  ...prev,
                  objetivos: exists
                    ? prev.objetivos.map((o) => (o.id === obj.id ? obj : o))
                    : [obj, ...prev.objetivos],
                };
              });
              pushToast(`Objetivo "${obj.title}" guardado`, 'success');
            }}
            onToggleObjetivo={(id) =>
              setState((prev) => ({
                ...prev,
                objetivos: prev.objetivos.map((o) =>
                  o.id === id ? { ...o, done: !o.done } : o
                ),
              }))
            }
            onDeleteObjetivo={(id) => {
              setState((prev) => ({
                ...prev,
                objetivos: prev.objetivos.filter((o) => o.id !== id),
              }));
              pushToast('Objetivo eliminado', 'info');
            }}
          />
        )}
      </main>

      <footer className="border-t border-cacao/10 bg-tiza/70 py-3 px-4 text-center text-xs text-cacao/60">
        Ke Rikura · Club Horno &amp; Cancha · Semana {state.weekKey} · Datos guardados en tu dispositivo
      </footer>

      <NewOrderModal
        open={showNewOrder}
        onClose={() => setShowNewOrder(false)}
        state={state}
        onCreateOrder={handleCreateOrder}
      />

      <OrderConfirmModal
        pedido={confirmOrder}
        pagoMovilInfo={state.pagoMovilInfo}
        bcv={state.bcv}
        onClose={() => setConfirmOrder(null)}
        onToast={pushToast}
      />

      <SyncModal
        open={showSync}
        onClose={() => setShowSync(false)}
        state={state}
        syncUrl={syncUrl}
        syncKey={syncKey}
        syncMeta={syncMeta}
        syncConflict={syncConflict}
        syncStatus={syncStatus}
        onSaveSyncConfig={saveSyncConfig}
        onPullFromCloud={(url, key, force) => pullFromCloud(url, key, { force })}
        onPushToCloud={(url, key, force) => pushToCloud(url, key, { force })}
        onImportState={(newState) => {
          const defaults = createDefaultState();
          const migrated = migrateStateToV2(newState, defaults.catalog, defaults.recipes);
          setState(applyWeeklyResetIfNeeded(migrated.state).state);
        }}
        onManualWeeklyReset={() => {
          setState((prev) => ({
            ...prev,
            comprasChecked: {},
            comprasAddedToInv: {},
            socios: prev.socios.map((s) => ({ ...s, paidThisWeekUsd: 0, pendingReset: true })),
          }));
          pushToast('Cierre semanal ejecutado', 'success');
        }}
        onResetAllData={() => {
          setState(createDefaultState());
          pushToast('Datos restaurados a valores iniciales', 'info');
        }}
        onToast={pushToast}
      />

      <OfflineIndicator />
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
