import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyWeeklyResetIfNeeded,
  buildWhatsAppMessage,
  calcMaxBatchesForRecipe,
  calcRecipeTotals,
  ceil50,
  checkRecipeStock,
  computeFinancialSummary,
  computeProductionTrays,
  computeProjection,
  computeShoppingList,
  fmtUSD,
  migrateStateToV2,
  syncCatalogCosts,
} from './bakeryLogic';
import {
  BRAND_VERSION,
  createDefaultState,
  DEFAULT_BCV,
  getMondayKey,
  OFFICIAL_PRICES_V2,
} from '../data/defaultState';

test('ceil50 rounds Bs values up to nearest multiple of 50', () => {
  assert.equal(ceil50(0), 0);
  assert.equal(ceil50(-10), 0);
  assert.equal(ceil50(1), 50);
  assert.equal(ceil50(50), 50);
  assert.equal(ceil50(51), 100);
  assert.equal(ceil50(939.56 * 1.5), 1450);
  assert.equal(ceil50(939.56 * 3.0), 2850);
});

test('fmtUSD formats currency cleanly', () => {
  const formatted = fmtUSD(12.5);
  assert.ok(formatted.startsWith('$'));
  assert.ok(formatted.includes('12'));
});

test('getMondayKey resolves Monday of the same week for Sunday and Wednesday', () => {
  // Wednesday Dec 23 2026 -> Monday Dec 21 2026
  const wed = new Date(2026, 11, 23);
  const mon = new Date(2026, 11, 21);
  const sun = new Date(2026, 11, 27);
  assert.equal(getMondayKey(wed), '2026-12-21');
  assert.equal(getMondayKey(mon), '2026-12-21');
  assert.equal(getMondayKey(sun), '2026-12-21');
});

test('applyWeeklyResetIfNeeded resets weekly fields on a new Monday', () => {
  const state = createDefaultState();
  state.weekKey = '2026-12-14';
  state.comprasChecked = { harina: true };
  state.comprasAddedToInv = { harina: true };
  state.socios[0].paidThisWeekUsd = 15;
  state.socios[0].pendingReset = false;

  const { state: updated, didReset } = applyWeeklyResetIfNeeded(state, new Date(2026, 11, 22));
  assert.equal(didReset, true);
  assert.equal(updated.weekKey, '2026-12-21');
  assert.deepEqual(updated.comprasChecked, {});
  assert.deepEqual(updated.comprasAddedToInv, {});
  assert.equal(updated.socios[0].paidThisWeekUsd, 0);
  assert.equal(updated.socios[0].pendingReset, true);

  const second = applyWeeklyResetIfNeeded(updated, new Date(2026, 11, 23));
  assert.equal(second.didReset, false);
});

test('calcRecipeTotals scales costs by multiplier and yield', () => {
  const state = createDefaultState();
  const rec = state.recipes[0];
  const single = calcRecipeTotals(rec, 939.56, 1);
  const double = calcRecipeTotals(rec, 939.56, 2);
  assert.ok(single.totalBs > 0);
  assert.ok(Math.abs(double.totalBs - single.totalBs * 2) < 0.01);
  assert.ok(Math.abs(double.costPerUnitUsd - single.costPerUnitUsd) < 0.001);
});

test('syncCatalogCosts recalculates base products and combos from recipes', () => {
  const state = createDefaultState();
  const synced = syncCatalogCosts(state.catalog, state.recipes, 939.56);
  assert.equal(synced.length, 7);
  const chispas = synced.find((c) => c.id === 'chispas')!;
  const craq = synced.find((c) => c.id === 'craqueladas')!;
  const comboRecreo = synced.find((c) => c.id === 'combo_recreo')!;
  assert.ok(chispas.costUsd > 0);
  assert.ok(Math.abs(comboRecreo.costUsd - (chispas.costUsd + craq.costUsd * 0.5)) < 0.02);
});

test('computeShoppingList aggregates planned ingredients and flags shortages', () => {
  const state = createDefaultState();
  const list = computeShoppingList(
    [{ recipeId: 'rec_chispas', batches: 2 }],
    state.recipes,
    state.inventario,
    state.bcv
  );
  const chispasIng = list.find((i) => i.name.includes('Chispas'));
  assert.ok(chispasIng);
  // Needs 1500g, stock is 400g -> missing 1100g
  assert.equal(chispasIng.neededBaseQty, 1500);
  assert.equal(chispasIng.inStockBaseQty, 400);
  assert.equal(chispasIng.missingBaseQty, 1100);
});

test('calcMaxBatchesForRecipe and checkRecipeStock respect stock limits', () => {
  const state = createDefaultState();
  const rec = state.recipes[0];
  const { maxBatches, limitingIngredient } = calcMaxBatchesForRecipe(rec, state.inventario);
  assert.equal(maxBatches, 0); // chispas 400g < 750g required
  assert.ok(limitingIngredient);

  const check = checkRecipeStock(rec, state.inventario, 1);
  assert.equal(check.ok, false);
  assert.ok(check.shortages.length > 0);
});

test('computeFinancialSummary distributes net profit according to splits and deductPartners', () => {
  const state = createDefaultState();
  const withDeduct = computeFinancialSummary(state.pedidos, state.socios, [40, 35, 25], true);
  const withoutDeduct = computeFinancialSummary(state.pedidos, state.socios, [40, 35, 25], false);
  assert.ok(withDeduct.netProfitUsd < withoutDeduct.netProfitUsd);
  const sumSplits = withDeduct.splitAmountsUsd.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sumSplits - withDeduct.netProfitUsd) < 0.01);
});

test('buildWhatsAppMessage generates valid encoded wa.me link with ceil50 Bs and Pago Movil', () => {
  const state = createDefaultState();
  const pendingOrder = state.pedidos.find((p) => p.status === 'pendiente')!;
  const msg = buildWhatsAppMessage(pendingOrder, state.pagoMovilInfo, 939.56);
  assert.ok(msg.url.startsWith('https://wa.me/584125554321?text='));
  assert.ok(msg.text.includes('Banesco'));
  assert.ok(msg.text.includes('Ke Rikura'));
});

test('computeProjection calculates multi-month series and scheme payout', () => {
  const state = createDefaultState();
  const res = computeProjection(state.proj, state.catalog, state.bcv);
  assert.equal(res.series.length, 3);
  assert.ok(res.weeklyRevenueUsd > 0);
  assert.ok(res.bcvShareBs % 50 === 0);
});

test('computeProductionTrays counts ONLY confirmado orders and expands combos with exact 48/16/12/12 capacities', () => {
  const state = createDefaultState();
  // Seeded pedidos:
  // ped_101 (entregado) -> must be ignored
  // ped_102 (en_camino) -> must be ignored
  // ped_103 (confirmado): 2x caja_domingo (4 roles, 10 chispitas, 4 craq) + 2x craqueladas (4 craq)
  // ped_104 (confirmado): 3x rol (3 roles) + 3x rellena (3 rellenas)
  const summary = computeProductionTrays(state.pedidos);
  assert.equal(summary.confirmedOrders.length, 2);

  const byKey = new Map(summary.requirements.map((r) => [r.key, r]));
  assert.equal(byKey.get('chispitas')!.units, 10);
  assert.equal(byKey.get('chispitas')!.capacity, 48);
  assert.equal(byKey.get('chispitas')!.trays, 1);
  assert.equal(byKey.get('chispitas')!.leftoverSlots, 38);

  assert.equal(byKey.get('craqueladas')!.units, 8);
  assert.equal(byKey.get('craqueladas')!.capacity, 16);
  assert.equal(byKey.get('craqueladas')!.trays, 1);
  assert.equal(byKey.get('craqueladas')!.leftoverSlots, 8);

  assert.equal(byKey.get('rellenas')!.units, 3);
  assert.equal(byKey.get('rellenas')!.capacity, 12);
  assert.equal(byKey.get('rellenas')!.trays, 1);
  assert.equal(byKey.get('rellenas')!.leftoverSlots, 9);

  assert.equal(byKey.get('roles')!.units, 7);
  assert.equal(byKey.get('roles')!.capacity, 12);
  assert.equal(byKey.get('roles')!.trays, 1);
  assert.equal(byKey.get('roles')!.leftoverSlots, 5);

  // Marking ped_104 as entregado removes it immediately from production trays
  const afterDeliver = computeProductionTrays(
    state.pedidos.map((p) => (p.id === 'ped_104' ? { ...p, fulfillmentStatus: 'entregado' } : p))
  );
  const byKeyAfter = new Map(afterDeliver.requirements.map((r) => [r.key, r]));
  assert.equal(afterDeliver.confirmedOrders.length, 1);
  assert.equal(byKeyAfter.get('rellenas')!.units, 0);
  assert.equal(byKeyAfter.get('rellenas')!.trays, 0);
  assert.equal(byKeyAfter.get('roles')!.units, 4);
  assert.equal(byKeyAfter.get('roles')!.trays, 1);
});

test('computeProductionTrays rounds trays up across capacity boundaries', () => {
  const base = createDefaultState();
  const res = computeProductionTrays([
    {
      ...base.pedidos[0],
      id: 'ped_test',
      fulfillmentStatus: 'confirmado',
      items: [
        { catalogId: 'chispas', name: 'Chispas Clásicas', qty: 10, unitPriceUsd: 2, unitCostUsd: 0.65 }, // 50 chispitas -> 2 trays of 48
        { catalogId: 'craqueladas', name: 'Craqueladas de Cacao', qty: 8, unitPriceUsd: 2.5, unitCostUsd: 1.08 }, // 16 craq -> exact 1 tray
        { catalogId: 'combo_recreo', name: 'Combo Recreo', qty: 1, unitPriceUsd: 2.5, unitCostUsd: 1.19 }, // +5 chispitas, +1 craq
        { catalogId: 'pack_post', name: 'Pack Post-Entreno', qty: 7, unitPriceUsd: 3.5, unitCostUsd: 1.83 }, // 14 rellenas -> 2 trays of 12
      ],
    },
  ]);
  const byKey = new Map(res.requirements.map((r) => [r.key, r]));
  assert.equal(byKey.get('chispitas')!.units, 55);
  assert.equal(byKey.get('chispitas')!.trays, 2);
  assert.equal(byKey.get('craqueladas')!.units, 17);
  assert.equal(byKey.get('craqueladas')!.trays, 2);
  assert.equal(byKey.get('rellenas')!.units, 14);
  assert.equal(byKey.get('rellenas')!.trays, 2);
});

test('migrateStateToV2 updates prices and BCV to 1000 while preserving orders and customPhotos', () => {
  const legacy = createDefaultState();
  legacy.brandVersion = 1;
  legacy.bcv = 939.56;
  legacy.customPhotos = { rol: 'data:image/png;base64,abc123' };
  legacy.catalog = legacy.catalog.map((c) => ({
    ...c,
    priceUsd: c.id === 'chispas' ? 1.5 : c.id === 'rellena' ? 2.0 : c.priceUsd,
    defaultImage: '/old/path.jpg',
  }));
  // Simulate legacy order missing fulfillmentStatus
  legacy.pedidos = [
    {
      ...legacy.pedidos[0],
      client: 'Cliente Existente',
      fulfillmentStatus: undefined as unknown as 'confirmado',
    },
  ];

  const defaults = createDefaultState();
  const { state: migrated, didMigrate } = migrateStateToV2(legacy, defaults.catalog);
  assert.equal(didMigrate, true);
  assert.equal(migrated.brandVersion, BRAND_VERSION);
  assert.equal(migrated.bcv, DEFAULT_BCV);
  assert.equal(migrated.catalog.find((c) => c.id === 'chispas')!.priceUsd, OFFICIAL_PRICES_V2.chispas);
  assert.equal(migrated.catalog.find((c) => c.id === 'rellena')!.priceUsd, OFFICIAL_PRICES_V2.rellena);
  assert.equal(migrated.catalog.find((c) => c.id === 'craqueladas')!.defaultImage, undefined);
  assert.equal(migrated.customPhotos.rol, 'data:image/png;base64,abc123');
  assert.equal(migrated.pedidos.length, 1);
  assert.equal(migrated.pedidos[0].client, 'Cliente Existente');
  assert.equal(migrated.pedidos[0].fulfillmentStatus, 'confirmado');

  // Re-running migration should be idempotent
  const second = migrateStateToV2(migrated, defaults.catalog);
  assert.equal(second.didMigrate, false);
});
