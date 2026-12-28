import {
  AppState,
  BakedStock,
  CatalogItem,
  FulfillmentStatus,
  OrderItem,
  StockUnitKey,
  InventarioItem,
  PagoMovilInfo,
  Pedido,
  PlanSemanalItem,
  ProjectionState,
  Recipe,
  Socio,
} from '../types';
import {
  BRAND_VERSION,
  convertToBaseQty,
  DEFAULT_BCV,
  getBaseUnit,
  getMondayKey,
  getTodayISO,
  isHouseSalt,
  normalizeName,
  OFFICIAL_DEFAULT_IMAGES,
  OFFICIAL_PRICES_V2,
} from '../data/defaultState';

/**
 * Redondea un monto en bolívares siempre hacia arriba al múltiplo de 50 más cercano.
 */
export function ceil50(x: number): number {
  if (!Number.isFinite(x) || x <= 0) return 0;
  return Math.ceil(x / 50) * 50;
}

export function fmtUSD(n: number): string {
  const val = Number.isFinite(n) ? n : 0;
  return (
    '$' +
    val.toLocaleString('es-VE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

export function fmtBs(n: number): string {
  const val = Number.isFinite(n) ? n : 0;
  return (
    'Bs ' +
    ceil50(val).toLocaleString('es-VE', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })
  );
}

export function fmtBsExact(n: number): string {
  const val = Number.isFinite(n) ? n : 0;
  return (
    'Bs ' +
    val.toLocaleString('es-VE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

export const FULFILLMENT_ORDER: readonly FulfillmentStatus[] = [
  'confirmado',
  'en_produccion',
  'en_camino',
  'entregado',
] as const;

export const FULFILLMENT_LABELS: Record<FulfillmentStatus, string> = {
  confirmado: 'Confirmado',
  en_produccion: 'En producción',
  en_camino: 'En camino',
  entregado: 'Entregado',
};

export const TRAY_CAPACITIES = {
  chispitas: 48,
  craqueladas: 16,
  rellenas: 12,
  roles: 12,
  red_velvet: 12,
} as const;

export type TrayProductKey = keyof typeof TRAY_CAPACITIES;

export interface TrayRequirement {
  key: TrayProductKey;
  label: string;
  unitLabel: string;
  capacity: number;
  units: number;
  trays: number;
  leftoverSlots: number;
  fillPct: number;
  orderIds: string[];
  clients: string[];
}

export interface ProductionTraysSummary {
  confirmedOrders: Pedido[];
  requirements: TrayRequirement[];
  totalTrays: number;
  totalUnits: number;
}

export const PRODUCT_TRAY_BREAKDOWN: Record<string, Partial<Record<TrayProductKey, number>>> = {
  chispas: { chispitas: 5 },
  craqueladas: { craqueladas: 2 },
  rellena: { rellenas: 1 },
  rol: { roles: 1 },
  combo_recreo: { chispitas: 5, craqueladas: 1 },
  pack_post: { rellenas: 2 },
  caja_domingo: { roles: 2, chispitas: 5, craqueladas: 2 },
  red_velvet: { red_velvet: 1 },
  // Alias de pedidos QR
  chispitas: { chispitas: 5 },
  rol_canela: { roles: 1 },
  pack_post_entreno: { rellenas: 2 },
  grande_rellena: { rellenas: 1 },
};

const TRAY_META: Array<{ key: TrayProductKey; label: string; unitLabel: string }> = [
  { key: 'chispitas', label: 'Chispitas Clásicas', unitLabel: 'galletas' },
  { key: 'craqueladas', label: 'Craqueladas de Cacao', unitLabel: 'galletas' },
  { key: 'rellenas', label: 'Grandes Rellenas', unitLabel: 'galletas' },
  { key: 'roles', label: 'Roles de Canela', unitLabel: 'roles' },
  { key: 'red_velvet', label: 'Red Velvet Rellena', unitLabel: 'galletas' },
];

/**
 * Calcula las bandejas necesarias considerando únicamente pedidos en estado "confirmado".
 * Al pasar a "en_produccion", "en_camino" o "entregado", el pedido sale automáticamente de la tanda.
 */

export function resolveProductBreakdown(item: {
  catalogId?: string;
  name?: string;
}): Partial<Record<TrayProductKey, number>> | undefined {
  const id = (item.catalogId ?? '').trim().toLowerCase();
  if (id && PRODUCT_TRAY_BREAKDOWN[id]) {
    return PRODUCT_TRAY_BREAKDOWN[id];
  }
  const n = normalizeName(`${item.catalogId ?? ''} ${item.name ?? ''}`);
  if (n.includes('caja') && n.includes('domingo')) {
    return { roles: 2, chispitas: 5, craqueladas: 2 };
  }
  if (n.includes('post') || (n.includes('pack') && n.includes('entreno'))) {
    return { rellenas: 2 };
  }
  if (n.includes('combo') && n.includes('recreo')) {
    return { chispitas: 5, craqueladas: 1 };
  }
  if (n.includes('chisp')) {
    return { chispitas: 5 };
  }
  if (n.includes('craquel') || n.includes('crinkle')) {
    return { craqueladas: 2 };
  }
  if (n.includes('rellen') || n.includes('grande')) {
    return { rellenas: 1 };
  }
  if (n.includes('rol') || n.includes('canela')) {
    return { roles: 1 };
  }
  return undefined;
}

export function computeProductionTrays(pedidos: Pedido[]): ProductionTraysSummary {
  const confirmedOrders = pedidos.filter((p) => p.fulfillmentStatus === 'confirmado');

  const counts: Record<TrayProductKey, number> = {
    chispitas: 0,
    craqueladas: 0,
    rellenas: 0,
    roles: 0,
    red_velvet: 0,
  };
  const orderIdSets: Record<TrayProductKey, Set<string>> = {
    chispitas: new Set(),
    craqueladas: new Set(),
    rellenas: new Set(),
    roles: new Set(),
    red_velvet: new Set(),
  };
  const clientSets: Record<TrayProductKey, Set<string>> = {
    chispitas: new Set(),
    craqueladas: new Set(),
    rellenas: new Set(),
    roles: new Set(),
    red_velvet: new Set(),
  };

  for (const pedido of confirmedOrders) {
    for (const item of pedido.items) {
      if (item.qty <= 0) continue;
      const breakdown = resolveProductBreakdown(item);
      if (!breakdown) continue;
      for (const [k, perPack] of Object.entries(breakdown) as Array<[TrayProductKey, number]>) {
        if (!perPack) continue;
        counts[k] += perPack * item.qty;
        orderIdSets[k].add(pedido.id);
        clientSets[k].add(pedido.client);
      }
    }
  }

  const requirements: TrayRequirement[] = TRAY_META.map(({ key, label, unitLabel }) => {
    const capacity = TRAY_CAPACITIES[key];
    const units = Math.round(counts[key]);
    const trays = units > 0 ? Math.ceil(units / capacity) : 0;
    const totalCapacity = trays * capacity;
    const leftoverSlots = trays > 0 ? totalCapacity - units : 0;
    const fillPct = totalCapacity > 0 ? Math.round((units / totalCapacity) * 100) : 0;

    return {
      key,
      label,
      unitLabel,
      capacity,
      units,
      trays,
      leftoverSlots,
      fillPct,
      orderIds: Array.from(orderIdSets[key]),
      clients: Array.from(clientSets[key]),
    };
  });

  const totalTrays = requirements.reduce((acc, r) => acc + r.trays, 0);
  const totalUnits = requirements.reduce((acc, r) => acc + r.units, 0);

  return {
    confirmedOrders,
    requirements,
    totalTrays,
    totalUnits,
  };
}

/**
 * Migración no destructiva a Libro de Marca v2.0:
 * actualiza tasa BCV a 1000, precios oficiales y fotos por defecto,
 * conservando pedidos, inventario, recetas, socios, objetivos y fotos personalizadas.
 */
/** Clave canónica de receta: las versiones viejas guardaban los mismos
 * productos con IDs distintos, así que deduplicar solo por id duplicaba. */
function recipeCanonicalKey(recipe: Recipe): string {
  const id = normalizeName(recipe.id).replace(/[^a-z0-9]/g, '');
  const name = normalizeName(recipe.name);
  if (id.includes('redvelvet') || name.includes('red velvet')) return 'red_velvet';
  if (id.includes('ganache') || name.includes('ganache')) return 'ganache';
  if (id.includes('craquelada') || name.includes('craquelada')) return 'craqueladas';
  if (id.includes('rol') || name.includes('roles de canela') || name.includes('rol de canela')) return 'roles';
  if (id.includes('chisp') || name.includes('galletas normales') || name.includes('chispas')) return 'chispas';
  return `id:${recipe.id}`;
}

/** Una receta por producto: prefiere la oficial (id de defaults) y conserva
 * las notas que el usuario haya escrito en la copia vieja. Recetas propias
 * no oficiales se conservan tal cual. */
function dedupeRecipes(recipes: Recipe[], defaultRecipes: Recipe[]): Recipe[] {
  const officialIds = new Set(defaultRecipes.map((r) => r.id));
  const byKey = new Map<string, Recipe>();
  const order: string[] = [];
  for (const recipe of recipes) {
    const key = recipeCanonicalKey(recipe);
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, recipe);
      order.push(key);
      continue;
    }
    const keepOfficial = officialIds.has(recipe.id) && !officialIds.has(existing.id);
    const kept = keepOfficial ? recipe : existing;
    const dropped = keepOfficial ? existing : recipe;
    byKey.set(key, {
      ...kept,
      notes: kept.notes?.trim() ? kept.notes : dropped.notes,
    });
  }
  return order.map((key) => byKey.get(key)!);
}

const ORPHAN_CATALOG_IDS = new Set(['prod_rec_284188']);
const SEED_PROVIDERS = new Set(['Makro','Abasto La Plaza','Distribuidora Central','Casa Pastelera','Empaques Express','Avícola Norte']);
const SEED_BRANDS = new Set(['Llanera','Mary','Savoy Pro','Granja Real','Mazeite','Robin Hood','Campestre','Saf-Instant','Iberia','Paisana','Kraft Pro','Nestlé','El Rey']);
const OFFICIAL_RECIPE_IDS = new Set(['rec_chispas','rec_craqueladas','rec_roles','rec_ganache']);

function dedupeCatalog(catalog: CatalogItem[], defaultCatalog: CatalogItem[]): CatalogItem[] {
  const officialIds = new Set(defaultCatalog.map((c) => c.id));
  const byKey = new Map<string, CatalogItem>();
  const order: string[] = [];
  for (const item of catalog) {
    if (ORPHAN_CATALOG_IDS.has(item.id)) continue;
    const key = officialIds.has(item.id) ? item.id : `id:${item.id}`;
    if (!byKey.has(key)) order.push(key);
    if (!byKey.has(key) || officialIds.has(item.id)) byKey.set(key, item);
  }
  return order.map((key) => byKey.get(key)!);
}


const FIX_28DIC = 'factura-dispro-00066924-chispitas-cuarto-2026-12-28';
/** 28 dic 2026: factura Dispro gotas Kron 250 g (Bs 3.160,14) ya cargada por
 * Sebastián (+250 g) y tanda 1/4 de Chispitas hecha sin restar por el bloqueo
 * de la sal. Resta 1/4 de la receta oficial una sola vez; sal no se descuenta. */
function applyFix28Dic(state: AppState): { state: AppState; did: boolean } {
  if ((state.appliedFixes ?? []).includes(FIX_28DIC)) return { state, did: false };
  const inv = state.inventario ?? [];
  const qtyOf = (name: string) => inv.filter((i) => normalizeName(i.name) === name).reduce((a, i) => a + i.qty, 0);
  const alreadyLogged = (state.recetasRealizadas ?? []).some((r) => r.date === '2026-12-28' && r.recipeId === 'rec_chispas' && Math.abs(r.batches - 0.25) < 0.001);
  // Solo si el estado es el de antes de restar (gotas 250 recién compradas, Mavesa 125).
  if (alreadyLogged || qtyOf('gotas de chocolate negro') < 250 || qtyOf('margarina mavesa') < 125) {
    return { state: { ...state, appliedFixes: [...(state.appliedFixes ?? []), FIX_28DIC] }, did: true };
  }
  const deduct: Record<string, number> = {
    'margarina mavesa': 125, 'azucar blanca': 50, 'azucar morena': 50,
    'levadura': 2.5, 'maicena': 5, 'huevos': 0.75, 'vainilla': 3,
    'harina': 225, 'gotas de chocolate negro': 125, 'bicarbonato de sodio': 1.25,
    'bolsas celofan 8x12': 8.25,
  };
  const movements = [...(state.invMovements ?? [])];
  const inventario = inv.map((item) => {
    const key = normalizeName(item.name);
    let next = { ...item };
    if (key === 'gotas de chocolate negro') {
      next = { ...next, costPerBaseBs: Math.round((3160.14 / 250) * 10000) / 10000, provider: 'Dispro Alimentos', brand: 'Kron', updatedAt: '2026-12-28' };
    }
    const d = deduct[key];
    if (d) {
      next = { ...next, qty: Math.max(0, Math.round((next.qty - d) * 100) / 100), updatedAt: '2026-12-28' };
      movements.unshift({ id: `mov_fix28_${key.replace(/[^a-z0-9]+/g, '_')}`, date: '2026-12-28', itemName: item.name, delta: -d, unit: item.unit, reason: 'Producción: Galletas Normales (Chispas) (x0.25)', type: 'salida' as const });
    }
    return next;
  });
  return {
    did: true,
    state: {
      ...state,
      appliedFixes: [...(state.appliedFixes ?? []), FIX_28DIC],
      inventario,
      invMovements: movements.slice(0, 80),
      recetasRealizadas: [
        { id: 'rr_20261228_cuarto', date: '2026-12-28', recipeId: 'rec_chispas', recipeName: 'Galletas Normales (Chispas)', batches: 0.25, costUsd: 3.71 },
        ...(state.recetasRealizadas ?? []),
      ],
    },
  };
}

/** 28 dic 2026: colorante Red Velvet en ml (Sebastián): 4 ml masa completa,
 * escala proporcional (1/4 = 1 ml). Coincide con inventario en ml.
 * No toca pedidos ni stock horneado. */
function applyColoranteMlFix(state: AppState): { state: AppState; did: boolean } {
  let did = false;
  const recipes = (state.recipes ?? []).map((r) => {
    if (r.id !== 'rec_red_velvet') return r;
    const ingredients = (r.ingredients ?? []).map((i) => {
      if (normalizeName(i.name) !== 'colorante rojo') return i;
      if (i.unit === 'ml' && i.usedQty === 4) return i;
      did = true;
      return { ...i, pkgQty: 4, usedQty: 4, unit: 'ml' as const };
    });
    const notes = (r.notes ?? '').includes('Colorante rojo: 4 ml')
      ? r.notes
      : `${r.notes ?? ''} Colorante rojo: 4 ml en la masa completa (Sebastián 28/12/2026); escala proporcional, 1/4 de tanda = 1 ml.`.trim();
    if (notes !== r.notes) did = true;
    return { ...r, ingredients, notes };
  });
  const inventario = (state.inventario ?? []).map((item) => {
    if (normalizeName(item.name) !== 'colorante rojo' || item.unit === 'ml') return item;
    did = true;
    return { ...item, unit: 'ml' as const };
  });
  return did ? { state: { ...state, recipes, inventario }, did } : { state, did };
}

export function migrateStateToV2(
  state: AppState,
  defaultCatalog: CatalogItem[],
  defaultRecipes: Recipe[] = []
): { state: AppState; didMigrate: boolean } {
  const fix28 = applyFix28Dic(state);
  state = fix28.state;
  const coloranteFix = applyColoranteMlFix(state);
  state = coloranteFix.state;
  const dedupedCatalog = dedupeCatalog(state.catalog, defaultCatalog);
  const dedupedRecipes = dedupeRecipes(state.recipes ?? [], defaultRecipes);
  const hadDuplicates =
    dedupedCatalog.length !== state.catalog.length ||
    dedupedRecipes.length !== (state.recipes ?? []).length;
  const catalogIds = new Set(dedupedCatalog.map((c) => c.id));
  const missingCatalog = defaultCatalog.filter((c) => !catalogIds.has(c.id));
  const recipeKeys = new Set(dedupedRecipes.map(recipeCanonicalKey));
  const missingRecipes = defaultRecipes.filter((r) => !recipeKeys.has(recipeCanonicalKey(r)));
  const officialLabels: [string, string, string] = ['Reinversión', 'Ahorro USDT', 'Personal'];
  const labelsOld = JSON.stringify(state.splitLabels) !== JSON.stringify(officialLabels);
  const needsFulfillmentBackfill = state.pedidos.some((p) => !p.fulfillmentStatus);
  const hasOrphanCatalog = state.catalog.some((c) => ORPHAN_CATALOG_IDS.has(c.id));
  const hasOrphanOrderItems = state.pedidos.some((p) => p.items?.some((i) => ORPHAN_CATALOG_IDS.has(i.catalogId)));
  const seedRecipeIds = new Set((state.recipes ?? []).filter((r) => OFFICIAL_RECIPE_IDS.has(r.id) && (r.ingredients?.some((i) => SEED_PROVIDERS.has(i.provider) || SEED_BRANDS.has(i.brand)) || (r.id === 'rec_roles' && !(r.notes ?? '').includes('fermentación principal')) || ((r.id === 'rec_chispas' || r.id === 'rec_craqueladas') && r.bakeTemp !== '180 °C') || (r.id === 'rec_ganache' && !(r.notes ?? '').includes('25 min con horno precalentado')))).map((r) => r.id));
  const needsBrandUpdate = (state.brandVersion ?? 0) < BRAND_VERSION;
  const needsGrandeFoto = dedupedCatalog.some((c) => c.id === 'rellena' && c.defaultImage !== OFFICIAL_DEFAULT_IMAGES.rellena);
  if (!fix28.did && !coloranteFix.did && !needsGrandeFoto && !needsBrandUpdate && !needsFulfillmentBackfill && !missingCatalog.length && !missingRecipes.length && !labelsOld && !hadDuplicates && !hasOrphanCatalog && !hasOrphanOrderItems && !seedRecipeIds.size) {
    return { state, didMigrate: false };
  }
  const defaultMap = new Map(defaultCatalog.map((c) => [c.id, c]));
  const today = getTodayISO();
  const nextCatalog = dedupedCatalog.map((item) => {
    const def = defaultMap.get(item.id);
    return {
      ...item,
      name: def?.name ?? item.name,
      priceUsd: OFFICIAL_PRICES_V2[item.id] ?? item.priceUsd,
      costUsd: def?.costUsd ?? item.costUsd,
      defaultImage: Object.prototype.hasOwnProperty.call(OFFICIAL_DEFAULT_IMAGES, item.id)
        ? OFFICIAL_DEFAULT_IMAGES[item.id]
        : item.defaultImage,
      accentBg: def?.accentBg ?? item.accentBg,
    };
  });
  return {
    didMigrate: true,
    state: {
      ...state,
      bcv: DEFAULT_BCV,
      brandVersion: BRAND_VERSION,
      splitLabels: officialLabels,
      catalog: [...nextCatalog, ...missingCatalog],
      recipes: [...dedupedRecipes.map((r) => {
        if (!seedRecipeIds.has(r.id)) return r;
        const def = defaultRecipes.find((d) => d.id === r.id);
        return def ? { ...def, notes: r.notes?.trim() && !/45 min|tibios|Congelar bolitas|Temperatura \[PENDIENTE\]|Ganache 310 g/.test(r.notes) ? r.notes : def.notes } : r;
      }), ...missingRecipes],
      bakedStock: { ...EMPTY_BAKED_STOCK, ...(state.bakedStock ?? {}) },
      pedidos: state.pedidos.map((ped) => {
        const items = (ped.items ?? []).map((i) => ORPHAN_CATALOG_IDS.has(i.catalogId)
          ? { ...i, catalogId: 'red_velvet', name: 'Red Velvet Rellena', unitCostUsd: 0.96 }
          : i);
        const costUsd = Math.round(items.reduce((a, i) => a + i.qty * i.unitCostUsd, 0) * 100) / 100;
        const base = { ...ped, items, costUsd };
        return ped.fulfillmentStatus ? base : { ...base, fulfillmentStatus: 'confirmado' as FulfillmentStatus, statusUpdatedAt: ped.statusUpdatedAt ?? today };
      }),
    },
  };
}

/**
 * Reinicio semanal automático cada lunes:
 * limpia comprasChecked, comprasAddedToInv y reinicia paidThisWeekUsd y pendingReset en los socios.
 */
export function applyWeeklyResetIfNeeded(state: AppState, now: Date = new Date()): {
  state: AppState;
  didReset: boolean;
} {
  const currentMonday = getMondayKey(now);
  if (state.weekKey === currentMonday) {
    return { state, didReset: false };
  }
  return {
    didReset: true,
    state: {
      ...state,
      weekKey: currentMonday,
      comprasChecked: {},
      comprasAddedToInv: {},
      socios: state.socios.map((s) => ({
        ...s,
        paidThisWeekUsd: 0,
        pendingReset: true,
      })),
    },
  };
}

export interface IngredientCostLine {
  id: string;
  name: string;
  usedQty: number;
  unit: string;
  costBs: number;
  costUsd: number;
  provider: string;
  brand: string;
}

export function calcRecipeTotals(recipe: Recipe, bcv: number, multiplier = 1): {
  totalBs: number;
  totalUsd: number;
  costPerUnitBs: number;
  costPerUnitUsd: number;
  lines: IngredientCostLine[];
} {
  const safeBcv = bcv > 0 ? bcv : 1;
  const safeMult = multiplier > 0 ? multiplier : 1;
  const lines: IngredientCostLine[] = recipe.ingredients.map((ing) => {
    const unitPrice = ing.pkgQty > 0 ? ing.pkgPriceBs / ing.pkgQty : 0;
    const scaledUsed = ing.usedQty * safeMult;
    const costBs = unitPrice * scaledUsed;
    return {
      id: ing.id,
      name: ing.name,
      usedQty: scaledUsed,
      unit: ing.unit,
      costBs,
      costUsd: costBs / safeBcv,
      provider: ing.provider,
      brand: ing.brand,
    };
  });

  const totalBs = lines.reduce((acc, l) => acc + l.costBs, 0);
  const totalUsd = totalBs / safeBcv;
  const effectiveYield = Math.max(1, recipe.yieldUnits * safeMult);

  return {
    totalBs,
    totalUsd,
    costPerUnitBs: totalBs / effectiveYield,
    costPerUnitUsd: totalUsd / effectiveYield,
    lines,
  };
}

export function syncCatalogCosts(
  catalog: CatalogItem[],
  recipes: Recipe[],
  bcv: number
): CatalogItem[] {
  const recipeCostMap = new Map<string, number>();
  for (const r of recipes) {
    recipeCostMap.set(r.id, calcRecipeTotals(r, bcv, 1).costPerUnitUsd);
  }

  // First pass: base products
  const updated = catalog.map((item) => {
    if (item.isCombo) return item;
    let cost = item.costUsd;
    if (item.recipeId && recipeCostMap.has(item.recipeId)) {
      cost = recipeCostMap.get(item.recipeId)! * (item.recipeYieldShare ?? 1);
    }
    if (item.extraRecipeId && recipeCostMap.has(item.extraRecipeId)) {
      cost += recipeCostMap.get(item.extraRecipeId)! * (item.extraRecipeShare ?? 1);
    }
    return {
      ...item,
      costUsd: Math.round(cost * 100) / 100,
    };
  });

  // Second pass: combos composed of base products
  const baseMap = new Map<string, CatalogItem>();
  updated.forEach((c) => baseMap.set(c.id, c));

  return updated.map((item) => {
    if (!item.isCombo || !item.comboComponents?.length) return item;
    const sum = item.comboComponents.reduce((acc, comp) => {
      const ref = baseMap.get(comp.catalogId);
      return acc + (ref ? ref.costUsd * comp.qty : 0);
    }, 0);
    return {
      ...item,
      costUsd: Math.round(sum * 100) / 100,
    };
  });
}

export function calcSocioCommissionForOrder(pedido: Pedido, socio: Socio | undefined): number {
  if (!socio) return 0;
  if (socio.commissionType === 'pct') {
    return (pedido.totalUsd * socio.commissionValue) / 100;
  }
  return socio.commissionValue;
}

export function computeSocioStats(socios: Socio[], pedidos: Pedido[]) {
  return socios.map((socio) => {
    const linkedOrders = pedidos.filter((p) => p.socioId === socio.id);
    const paidOrders = linkedOrders.filter((p) => p.status === 'pagado');
    const pendingOrders = linkedOrders.filter((p) => p.status === 'pendiente');

    const totalEarnedUsd = paidOrders.reduce(
      (acc, p) => acc + calcSocioCommissionForOrder(p, socio),
      0
    );
    const pendingFromOrdersUsd = pendingOrders.reduce(
      (acc, p) => acc + calcSocioCommissionForOrder(p, socio),
      0
    );
    const balanceOwedUsd = Math.max(0, totalEarnedUsd - socio.paidThisWeekUsd);
    const totalSalesUsd = linkedOrders.reduce((acc, p) => acc + p.totalUsd, 0);

    return {
      socio,
      ordersCount: linkedOrders.length,
      paidOrdersCount: paidOrders.length,
      totalSalesUsd,
      totalEarnedUsd,
      pendingFromOrdersUsd,
      balanceOwedUsd,
    };
  });
}

export function computeFinancialSummary(
  pedidos: Pedido[],
  socios: Socio[],
  splits: [number, number, number],
  deductPartners: boolean
) {
  const revenueUsd = pedidos.reduce((acc, p) => acc + p.totalUsd, 0);
  const paidRevenueUsd = pedidos
    .filter((p) => p.status === 'pagado')
    .reduce((acc, p) => acc + p.totalUsd, 0);
  const pendingRevenueUsd = revenueUsd - paidRevenueUsd;
  const costUsd = pedidos.reduce((acc, p) => acc + p.costUsd, 0);

  const socioMap = new Map<string, Socio>();
  socios.forEach((s) => socioMap.set(s.id, s));

  const partnerCommissionsUsd = pedidos.reduce((acc, p) => {
    if (!p.socioId) return acc;
    return acc + calcSocioCommissionForOrder(p, socioMap.get(p.socioId));
  }, 0);

  const grossProfitUsd = revenueUsd - costUsd;
  const netProfitUsd = deductPartners
    ? grossProfitUsd - partnerCommissionsUsd
    : grossProfitUsd;

  const totalSplitPct = splits[0] + splits[1] + splits[2];
  const norm = totalSplitPct > 0 ? totalSplitPct : 100;
  const distributable = Math.max(0, netProfitUsd);

  const splitAmountsUsd: [number, number, number] = [
    distributable * (splits[0] / norm),
    distributable * (splits[1] / norm),
    distributable * (splits[2] / norm),
  ];

  const marginPct = revenueUsd > 0 ? (netProfitUsd / revenueUsd) * 100 : 0;

  return {
    revenueUsd,
    paidRevenueUsd,
    pendingRevenueUsd,
    costUsd,
    partnerCommissionsUsd,
    grossProfitUsd,
    netProfitUsd,
    marginPct,
    splitAmountsUsd,
    totalSplitPct,
  };
}

export interface ShoppingListItem {
  key: string; // normalized ingredient name + base unit
  name: string;
  baseUnit: 'g' | 'ml' | 'uds';
  neededBaseQty: number;
  inStockBaseQty: number;
  missingBaseQty: number;
  estimatedCostBs: number;
  estimatedCostUsd: number;
  provider: string;
  brand: string;
  recipesUsedIn: string[];
}

export function computeShoppingList(
  plan: PlanSemanalItem[],
  recipes: Recipe[],
  inventario: InventarioItem[],
  bcv: number
): ShoppingListItem[] {
  const safeBcv = bcv > 0 ? bcv : 1;
  const recipeMap = new Map<string, Recipe>();
  recipes.forEach((r) => recipeMap.set(r.id, r));

  // Build stock map normalized
  const stockMap = new Map<string, { qty: number; unit: 'g' | 'ml' | 'uds' }>();
  for (const inv of inventario) {
    const base = convertToBaseQty(inv.qty, inv.unit);
    const key = `${normalizeName(inv.name)}__${base.unit}`;
    const existing = stockMap.get(key);
    if (existing) {
      existing.qty += base.qty;
    } else {
      stockMap.set(key, { qty: base.qty, unit: base.unit });
    }
  }

  const agg = new Map<string, ShoppingListItem>();

  for (const entry of plan) {
    if (entry.batches <= 0) continue;
    const recipe = recipeMap.get(entry.recipeId);
    if (!recipe) continue;

    for (const ing of recipe.ingredients) {
      if (isHouseSalt(ing.name)) continue; // sal de casa: no se compra ni bloquea
      const usedBase = convertToBaseQty(ing.usedQty * entry.batches, ing.unit);
      const pkgBase = convertToBaseQty(ing.pkgQty, ing.unit);
      const key = `${normalizeName(ing.name)}__${usedBase.unit}`;
      const costPerBase = pkgBase.qty > 0 ? ing.pkgPriceBs / pkgBase.qty : 0;
      const inStock = stockMap.get(key)?.qty ?? 0;

      const existing = agg.get(key);
      if (existing) {
        existing.neededBaseQty += usedBase.qty;
        existing.missingBaseQty = Math.max(0, existing.neededBaseQty - existing.inStockBaseQty);
        existing.estimatedCostBs = existing.missingBaseQty * costPerBase;
        existing.estimatedCostUsd = existing.estimatedCostBs / safeBcv;
        if (!existing.recipesUsedIn.includes(recipe.name)) {
          existing.recipesUsedIn.push(recipe.name);
        }
      } else {
        const missing = Math.max(0, usedBase.qty - inStock);
        const estBs = missing * costPerBase;
        agg.set(key, {
          key,
          name: ing.name,
          baseUnit: usedBase.unit,
          neededBaseQty: usedBase.qty,
          inStockBaseQty: inStock,
          missingBaseQty: missing,
          estimatedCostBs: estBs,
          estimatedCostUsd: estBs / safeBcv,
          provider: ing.provider,
          brand: ing.brand,
          recipesUsedIn: [recipe.name],
        });
      }
    }
  }

  return Array.from(agg.values()).sort((a, b) => {
    if ((a.missingBaseQty > 0) !== (b.missingBaseQty > 0)) {
      return a.missingBaseQty > 0 ? -1 : 1;
    }
    return b.estimatedCostBs - a.estimatedCostBs;
  });
}

export function calcMaxBatchesForRecipe(
  recipe: Recipe,
  inventario: InventarioItem[]
): { maxBatches: number; limitingIngredient: string | null } {
  if (!recipe.ingredients.length) return { maxBatches: 0, limitingIngredient: null };

  const stockMap = new Map<string, number>();
  for (const inv of inventario) {
    const base = convertToBaseQty(inv.qty, inv.unit);
    const key = `${normalizeName(inv.name)}__${base.unit}`;
    stockMap.set(key, (stockMap.get(key) ?? 0) + base.qty);
  }

  let minBatches = Infinity;
  let limiting: string | null = null;

  for (const ing of recipe.ingredients) {
    if (ing.usedQty <= 0 || isHouseSalt(ing.name)) continue;
    const reqBase = convertToBaseQty(ing.usedQty, ing.unit);
    const key = `${normalizeName(ing.name)}__${reqBase.unit}`;
    const avail = stockMap.get(key) ?? 0;
    const possible = Math.floor(avail / reqBase.qty);
    if (possible < minBatches) {
      minBatches = possible;
      limiting = ing.name;
    }
  }

  if (!Number.isFinite(minBatches)) return { maxBatches: 0, limitingIngredient: null };
  return { maxBatches: Math.max(0, minBatches), limitingIngredient: limiting };
}

export function checkRecipeStock(
  recipe: Recipe,
  inventario: InventarioItem[],
  batches: number
): { ok: boolean; shortages: Array<{ name: string; needed: number; available: number; unit: 'g' | 'ml' | 'uds' }> } {
  const stockMap = new Map<string, number>();
  for (const inv of inventario) {
    const base = convertToBaseQty(inv.qty, inv.unit);
    const key = `${normalizeName(inv.name)}__${base.unit}`;
    stockMap.set(key, (stockMap.get(key) ?? 0) + base.qty);
  }

  const shortages: Array<{ name: string; needed: number; available: number; unit: 'g' | 'ml' | 'uds' }> = [];

  for (const ing of recipe.ingredients) {
    if (isHouseSalt(ing.name)) continue; // sal de casa: nunca bloquea
    const reqBase = convertToBaseQty(ing.usedQty * batches, ing.unit);
    const key = `${normalizeName(ing.name)}__${reqBase.unit}`;
    const avail = stockMap.get(key) ?? 0;
    if (avail + 0.0001 < reqBase.qty) {
      shortages.push({
        name: ing.name,
        needed: reqBase.qty,
        available: avail,
        unit: getBaseUnit(ing.unit),
      });
    }
  }

  return { ok: shortages.length === 0, shortages };
}

export function buildWhatsAppMessage(
  pedido: Pedido,
  pagoMovilInfo: PagoMovilInfo,
  bcv: number
): { text: string; url: string } {
  const safeBcv = bcv > 0 ? bcv : pedido.bcvAtOrder || 1;
  const totalBs = ceil50(pedido.totalUsd * safeBcv);
  const lines: string[] = [
    `*Ke Rikura · Club Horno & Cancha*`,
    `Confirmación de pedido #${pedido.id.replace('ped_', '')}`,
    `Cliente: ${pedido.client}`,
    `Zona: ${pedido.zone}`,
    ``,
    `*Detalle del pedido:*`,
    ...pedido.items.map(
      (i) => `• ${i.qty}x ${i.name} — ${fmtUSD(i.qty * i.unitPriceUsd)}`
    ),
    ``,
    `*Total USD:* ${fmtUSD(pedido.totalUsd)}`,
    `*Total Bs (BCV ${safeBcv.toFixed(2)}):* Bs ${totalBs.toLocaleString('es-VE')}`,
    `Estado del pedido: ${FULFILLMENT_LABELS[pedido.fulfillmentStatus ?? 'confirmado']}`,
    `Estado de pago: ${pedido.status === 'pagado' ? 'PAGADO' : 'PENDIENTE DE PAGO'}`,
  ];

  if (pedido.status === 'pendiente') {
    lines.push(
      ``,
      `*Datos de Pago Móvil:*`,
      `Banco: ${pagoMovilInfo.banco}`,
      `Teléfono: ${pagoMovilInfo.telefono}`,
      `Cédula/RIF: ${pagoMovilInfo.cedula}`,
      `Monto exacto: Bs ${totalBs.toLocaleString('es-VE')}`
    );
  }

  lines.push(``, `¡Gracias por apoyar nuestro emprendimiento artesanal!`);

  const text = lines.join('\n');
  const cleanPhone = (pedido.phone || '').replace(/[^\d]/g, '');
  let waPhone = cleanPhone;
  if (cleanPhone.startsWith('0') && cleanPhone.length === 11) {
    waPhone = '58' + cleanPhone.slice(1);
  }
  const url = `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`;
  return { text, url };
}

export function computeProjection(
  proj: ProjectionState,
  catalog: CatalogItem[],
  bcv: number
) {
  const scopeMultiplier =
    proj.scope === 'univ' ? 1 : proj.scope === 'club' ? 1.15 : 0.9;

  let weeklyRevenueUsd = 0;
  let weeklyCostUsd = 0;
  let totalUnits = 0;

  for (const item of catalog) {
    const rawQty = proj.qty[item.id] ?? 0;
    const qty = Math.round(rawQty * scopeMultiplier);
    weeklyRevenueUsd += qty * item.priceUsd;
    weeklyCostUsd += qty * item.costUsd;
    totalUnits += qty;
  }

  const grossProfitUsd = weeklyRevenueUsd - weeklyCostUsd;
  const bcvShareUsd = weeklyRevenueUsd * (proj.bcvPct / 100);
  const bcvShareBs = ceil50(bcvShareUsd * bcv);
  const cashShareUsd = weeklyRevenueUsd - bcvShareUsd;

  let partnerPayoutUsd = 0;
  if (proj.scheme === 'pct20') {
    partnerPayoutUsd = Math.max(0, grossProfitUsd) * 0.2;
  } else if (proj.scheme === 'pct25') {
    partnerPayoutUsd = Math.max(0, grossProfitUsd) * 0.25;
  } else if (proj.scheme === 'fixed050') {
    partnerPayoutUsd = totalUnits * 0.5;
  } else {
    partnerPayoutUsd = Math.max(0, grossProfitUsd) * 0.5;
  }

  const netWeeklyProfitUsd = grossProfitUsd - partnerPayoutUsd;
  const months = proj.chartView === '3m' ? 3 : proj.chartView === '6m' ? 6 : 12;

  const series = Array.from({ length: months }, (_, i) => {
    const growthFactor = 1 + i * 0.06;
    const rev = weeklyRevenueUsd * 4 * growthFactor;
    const cost = weeklyCostUsd * 4 * growthFactor;
    const net = Math.max(0, (grossProfitUsd - partnerPayoutUsd) * 4 * growthFactor);
    return {
      label: `Mes ${i + 1}`,
      revenueUsd: Math.round(rev * 100) / 100,
      costUsd: Math.round(cost * 100) / 100,
      netUsd: Math.round(net * 100) / 100,
    };
  });

  return {
    scopeMultiplier,
    totalUnits,
    weeklyRevenueUsd,
    weeklyCostUsd,
    grossProfitUsd,
    partnerPayoutUsd,
    netWeeklyProfitUsd,
    bcvShareUsd,
    bcvShareBs,
    cashShareUsd,
    goalProgressPct:
      proj.weeklyGoalUsd > 0
        ? Math.min(200, (weeklyRevenueUsd / proj.weeklyGoalUsd) * 100)
        : 0,
    series,
  };
}

export function loadStateFromStorage(): { state: AppState | null; error: boolean } {
  try {
    const raw = window.localStorage.getItem('kerikura_app_v3_clean');
    if (!raw) return { state: null, error: false };
    const parsed = JSON.parse(raw) as AppState;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.catalog)) {
      return { state: null, error: false };
    }
    return { state: parsed, error: false };
  } catch {
    return { state: null, error: true };
  }
}

export function saveStateToStorage(state: AppState): boolean {
  try {
    window.localStorage.setItem('kerikura_app_v3_clean', JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export const EMPTY_BAKED_STOCK: BakedStock = {
  chispitas: 0,
  craqueladas: 0,
  rellenas: 0,
  roles: 0,
  red_velvet: 0,
};

export const STOCK_META: Array<{
  key: StockUnitKey;
  label: string;
  shortLabel: string;
  unitLabel: string;
}> = [
  { key: 'chispitas', label: 'Chispitas Clásicas', shortLabel: 'Chispitas', unitLabel: 'galletas' },
  { key: 'craqueladas', label: 'Craqueladas de Cacao', shortLabel: 'Craqueladas', unitLabel: 'galletas' },
  { key: 'rellenas', label: 'Grandes Rellenas', shortLabel: 'Rellenas', unitLabel: 'galletas' },
  { key: 'roles', label: 'Roles de Canela', shortLabel: 'Roles', unitLabel: 'roles' },
  { key: 'red_velvet', label: 'Red Velvet Rellena', shortLabel: 'Red Velvet', unitLabel: 'galletas' },
];

export function calcOrderBakedUnits(items: OrderItem[]): BakedStock {
  const needed: BakedStock = { chispitas: 0, craqueladas: 0, rellenas: 0, roles: 0, red_velvet: 0 };
  for (const item of items) {
    if (item.qty <= 0) continue;
    const breakdown = resolveProductBreakdown(item);
    if (!breakdown) continue;
    for (const [k, perPack] of Object.entries(breakdown) as Array<[StockUnitKey, number]>) {
      if (perPack) needed[k] += perPack * item.qty;
    }
  }
  return needed;
}

interface StockBundleRule {
  id: string;
  label: string;
  desc: string;
  needs: Partial<Record<StockUnitKey, number>>;
  priceFallbackUsd: number;
}

const STOCK_BUNDLE_RULES: StockBundleRule[] = [
  {
    id: 'caja_domingo',
    label: 'Caja Vecino de Domingo',
    desc: '2 roles + 5 chispitas + 2 craqueladas',
    needs: { roles: 2, chispitas: 5, craqueladas: 2 },
    priceFallbackUsd: 9.0,
  },
  {
    id: 'pack_post',
    label: 'Pack Post-Entreno',
    desc: '2 grandes rellenas',
    needs: { rellenas: 2 },
    priceFallbackUsd: 3.5,
  },
  {
    id: 'combo_recreo',
    label: 'Combo Recreo',
    desc: '5 chispitas + 1 craquelada',
    needs: { chispitas: 5, craqueladas: 1 },
    priceFallbackUsd: 2.5,
  },
  {
    id: 'chispas',
    label: 'Paquete Chispitas Clásicas',
    desc: '5 galletas/paq',
    needs: { chispitas: 5 },
    priceFallbackUsd: 2.0,
  },
  {
    id: 'craqueladas',
    label: 'Paquete Craqueladas de Cacao',
    desc: '2 galletas/paq',
    needs: { craqueladas: 2 },
    priceFallbackUsd: 2.5,
  },
  {
    id: 'rellena',
    label: 'Grande Rellena (individual)',
    desc: '1 galleta rellena',
    needs: { rellenas: 1 },
    priceFallbackUsd: 2.5,
  },
  {
    id: 'rol',
    label: 'Rol de Canela (individual)',
    desc: '1 rol de canela',
    needs: { roles: 1 },
    priceFallbackUsd: 3.0,
  },
];

function maxCanBuild(stock: BakedStock, needs: Partial<Record<StockUnitKey, number>>): number {
  let max = Infinity;
  for (const [k, req] of Object.entries(needs) as Array<[StockUnitKey, number]>) {
    if (!req || req <= 0) continue;
    const avail = Math.max(0, stock[k] ?? 0);
    max = Math.min(max, Math.floor(avail / req));
  }
  return max === Infinity ? 0 : max;
}

export function computeBakedStockSummary(stock: BakedStock, mode: 'combos' | 'paquetes') {
  const safeStock: BakedStock = {
    chispitas: Math.max(0, stock.chispitas ?? 0),
    craqueladas: Math.max(0, stock.craqueladas ?? 0),
    rellenas: Math.max(0, stock.rellenas ?? 0),
    roles: Math.max(0, stock.roles ?? 0),
    red_velvet: Math.max(0, stock.red_velvet ?? 0),
  };

  const armables = STOCK_BUNDLE_RULES.map((r) => ({
    ...r,
    count: maxCanBuild(safeStock, r.needs),
  }));

  const priorityOrder =
    mode === 'combos'
      ? ['caja_domingo', 'pack_post', 'combo_recreo', 'chispas', 'craqueladas', 'rellena', 'rol']
      : ['chispas', 'craqueladas', 'rellena', 'rol', 'caja_domingo', 'pack_post', 'combo_recreo'];

  const pool: BakedStock = { ...safeStock };
  const recommended: Array<StockBundleRule & { count: number }> = [];

  for (const id of priorityOrder) {
    const rule = STOCK_BUNDLE_RULES.find((r) => r.id === id);
    if (!rule) continue;
    const count = maxCanBuild(pool, rule.needs);
    if (count > 0) {
      recommended.push({ ...rule, count });
      for (const [k, req] of Object.entries(rule.needs) as Array<[StockUnitKey, number]>) {
        if (req) pool[k] = Math.max(0, pool[k] - req * count);
      }
    }
  }

  return {
    armables,
    recommended,
    leftovers: pool,
  };
}
