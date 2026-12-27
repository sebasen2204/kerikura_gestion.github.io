import { AppState, UnitType } from '../types';

export const STORAGE_KEY = 'kerikura_app_v3_clean';
export const SYNC_URL_KEY = 'ke_rikura_sync_url';
export const DEFAULT_BCV = 1000;
export const BRAND_VERSION = 2;

export const OFFICIAL_PRICES_V2: Record<string, number> = {
  chispas: 2.0,
  craqueladas: 2.5,
  rellena: 2.5,
  rol: 3.0,
  combo_recreo: 2.5,
  pack_post: 3.5,
  caja_domingo: 9.0,
  red_velvet: 3.0, // agregada 24/12/2026
};

export const PRODUCT_IMAGES = {
  logo: './assets/aistudio/IMG_8038_19955b2a.JPG',
  chispas: './assets/aistudio/IMG_0436_c5e68f78.JPG',
  rol: './assets/aistudio/IMG_0441_8f627250.JPG',
};

export const OFFICIAL_DEFAULT_IMAGES: Record<string, string | undefined> = {
  chispas: PRODUCT_IMAGES.chispas,
  rol: PRODUCT_IMAGES.rol,
  craqueladas: undefined,
  rellena: undefined,
  combo_recreo: undefined,
  pack_post: undefined,
  caja_domingo: undefined,
  red_velvet: undefined,
};

export function getMondayKey(date: Date = new Date()): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay(); // 0=Sun, 1=Mon, ...
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function getTodayISO(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function getDateOffsetISO(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

const DAY_NAMES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export function getDayLabelFromISO(iso: string): string {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3) return 'Lun';
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return DAY_NAMES[d.getDay()] || 'Lun';
}

export function normalizeName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

export function getBaseUnit(unit: UnitType): 'g' | 'ml' | 'uds' {
  if (unit === 'kg' || unit === 'g') return 'g';
  if (unit === 'l' || unit === 'ml') return 'ml';
  return 'uds';
}

export function convertToBaseQty(qty: number, unit: UnitType): { qty: number; unit: 'g' | 'ml' | 'uds' } {
  if (unit === 'kg') return { qty: qty * 1000, unit: 'g' };
  if (unit === 'l') return { qty: qty * 1000, unit: 'ml' };
  return { qty, unit };
}

export function formatBaseQty(qty: number, unit: 'g' | 'ml' | 'uds'): string {
  if (unit === 'g' && Math.abs(qty) >= 1000) {
    return `${(qty / 1000).toLocaleString('es-VE', { maximumFractionDigits: 2 })} kg`;
  }
  if (unit === 'ml' && Math.abs(qty) >= 1000) {
    return `${(qty / 1000).toLocaleString('es-VE', { maximumFractionDigits: 2 })} L`;
  }
  const rounded = Math.round(qty * 100) / 100;
  return `${rounded.toLocaleString('es-VE', { maximumFractionDigits: 2 })} ${unit}`;
}

export function createDefaultState(): AppState {
  const weekKey = getMondayKey();
  const today = getTodayISO();

  return {
    weekKey,
    bcv: DEFAULT_BCV,
    splits: [40, 35, 25],
    splitLabels: ['Reinversión', 'Ahorro USDT', 'Personal'],
    deductPartners: true,
    brandVersion: BRAND_VERSION,
    catalog: [
      {
        id: 'chispas',
        name: 'Chispitas Clásicas',
        desc: 'Paq. 5 uds (75 g)',
        priceUsd: OFFICIAL_PRICES_V2.chispas,
        costUsd: 0.45,
        isCombo: false,
        recipeId: 'rec_chispas',
        recipeYieldShare: 1,
        defaultImage: OFFICIAL_DEFAULT_IMAGES.chispas,
        accentBg: '#FBE8C8',
        category: 'Galletas',
      },
      {
        id: 'craqueladas',
        name: 'Craqueladas de Cacao',
        desc: 'Paq. 2 uds',
        priceUsd: OFFICIAL_PRICES_V2.craqueladas,
        costUsd: 0.63,
        isCombo: false,
        recipeId: 'rec_craqueladas',
        recipeYieldShare: 1,
        defaultImage: OFFICIAL_DEFAULT_IMAGES.craqueladas,
        accentBg: '#2C1816',
        category: 'Galletas',
      },
      {
        id: 'rol',
        name: 'Rol de Canela',
        desc: '1 ud con frosting',
        priceUsd: OFFICIAL_PRICES_V2.rol,
        costUsd: 1.03,
        isCombo: false,
        recipeId: 'rec_roles',
        recipeYieldShare: 1,
        defaultImage: OFFICIAL_DEFAULT_IMAGES.rol,
        accentBg: '#F7E7CE',
        category: 'Roles',
      },
      {
        id: 'rellena',
        name: 'Grande Rellena',
        desc: '1 ud + 15 g ganache',
        priceUsd: OFFICIAL_PRICES_V2.rellena,
        costUsd: 0.61,
        isCombo: false,
        recipeId: 'rec_chispas',
        recipeYieldShare: 0.92,
        extraRecipeId: 'rec_ganache',
        extraRecipeShare: 1,
        defaultImage: OFFICIAL_DEFAULT_IMAGES.rellena,
        accentBg: '#D62828',
        category: 'Galletas',
      },
      {
        id: 'combo_recreo',
        name: 'Combo Recreo',
        desc: '5 chispitas + 1 craquelada',
        priceUsd: OFFICIAL_PRICES_V2.combo_recreo,
        costUsd: 0.77,
        isCombo: true,
        comboComponents: [
          { catalogId: 'chispas', qty: 1 },
          { catalogId: 'craqueladas', qty: 0.5 },
        ],
        defaultImage: OFFICIAL_DEFAULT_IMAGES.combo_recreo,
        accentBg: '#F77F00',
        category: 'Combos',
      },
      {
        id: 'pack_post',
        name: 'Pack Post-Entreno',
        desc: '2 grandes rellenas',
        priceUsd: OFFICIAL_PRICES_V2.pack_post,
        costUsd: 1.22,
        isCombo: true,
        comboComponents: [{ catalogId: 'rellena', qty: 2 }],
        defaultImage: OFFICIAL_DEFAULT_IMAGES.pack_post,
        accentBg: '#2D6A4F',
        category: 'Combos',
      },
      {
        id: 'caja_domingo',
        name: 'Caja Vecino de Domingo',
        desc: '2 roles + 1 paq. chisp. + 1 paq. craq.',
        priceUsd: OFFICIAL_PRICES_V2.caja_domingo,
        costUsd: 3.14,
        isCombo: true,
        comboComponents: [
          { catalogId: 'rol', qty: 2 },
          { catalogId: 'chispas', qty: 1 },
          { catalogId: 'craqueladas', qty: 1 },
        ],
        defaultImage: OFFICIAL_DEFAULT_IMAGES.caja_domingo,
        accentBg: '#FCBF49',
        category: 'Combos',
      },
      {
        id: 'red_velvet',
        name: 'Red Velvet Rellena',
        desc: '1 ud (75 g + 15 g queso crema)', // agregada 24/12/2026 · 12/bandeja
        priceUsd: OFFICIAL_PRICES_V2.red_velvet,
        costUsd: 0.96,
        isCombo: false,
        recipeId: 'rec_red_velvet',
        recipeYieldShare: 1,
        defaultImage: OFFICIAL_DEFAULT_IMAGES.red_velvet,
        accentBg: '#9B1B30',
        category: 'Galletas',
      },
    ],
    recipes: [
      {
        id: 'rec_chispas',
        name: 'Galletas Normales (Chispas)',
        yieldLabel: 'Rinde 33 paquetes (5 uds/paq)',
        yieldUnits: 33,
        yieldUnitName: 'paq',
        bakeTemp: '[PENDIENTE]',
        bakeTime: '20 min',
        notes: 'Refrigerar la masa al menos 45 min antes de hornear para mantener grosor.',
        ingredients: [
          { id: 'ing_ch_1', name: 'Harina de Trigo Todo Uso', pkgPriceBs: 1650, pkgQty: 1000, usedQty: 900, unit: 'g', provider: 'Makro', brand: 'Mary' },
          { id: 'ing_ch_2', name: 'Margarina Mavesa', pkgPriceBs: 1783.1, pkgQty: 250, usedQty: 500, unit: 'g', provider: '', brand: 'Mavesa' },
          { id: 'ing_ch_3', name: 'Azúcar Morena', pkgPriceBs: 1850, pkgQty: 1000, usedQty: 200, unit: 'g', provider: 'Abasto La Plaza', brand: 'Montalbán' },
          { id: 'ing_ch_4', name: 'Azúcar Blanca', pkgPriceBs: 1550, pkgQty: 1000, usedQty: 200, unit: 'g', provider: '', brand: '' },
          { id: 'ing_ch_5', name: 'Huevos', pkgPriceBs: 6200, pkgQty: 30, usedQty: 3, unit: 'uds', provider: 'Avícola Norte', brand: 'Granja Real' },
          { id: 'ing_ch_6', name: 'Chispas de Chocolate Bitter', pkgPriceBs: 8900, pkgQty: 1000, usedQty: 500, unit: 'g', provider: 'Casa Pastelera', brand: 'Savoy Pro' },
          { id: 'ing_ch_7', name: 'Esencia de Vainilla', pkgPriceBs: 2100, pkgQty: 250, usedQty: 20, unit: 'ml', provider: 'Casa Pastelera', brand: 'McCormick' },
          { id: 'ing_ch_8', name: 'Bolsas Celofán + Etiqueta', pkgPriceBs: 2900, pkgQty: 50, usedQty: 33, unit: 'uds', provider: 'Empaques Express', brand: 'Estándar' },
        ],
      },
      {
        id: 'rec_craqueladas',
        name: 'Galletas Craqueladas de Cacao',
        yieldLabel: 'Rinde 16 galletas (8 paq. de 2 uds)',
        yieldUnits: 8,
        yieldUnitName: 'paq',
        bakeTemp: '[PENDIENTE]',
        bakeTime: '15 min',
        notes: 'Rebozar primero en azúcar blanca y luego generosamente en azúcar glass.',
        ingredients: [
          { id: 'ing_cr_1', name: 'Cacao en Polvo Puro', pkgPriceBs: 5600, pkgQty: 500, usedQty: 90, unit: 'g', provider: 'Casa Pastelera', brand: 'El Rey' },
          { id: 'ing_cr_2', name: 'Harina de Trigo Todo Uso', pkgPriceBs: 1650, pkgQty: 1000, usedQty: 180, unit: 'g', provider: 'Makro', brand: 'Mary' },
          { id: 'ing_cr_3', name: 'Azúcar Blanca', pkgPriceBs: 1550, pkgQty: 1000, usedQty: 300, unit: 'g', provider: 'Abasto La Plaza', brand: 'Montalbán' },
          { id: 'ing_cr_4', name: 'Azúcar Glass (Nevazúcar)', pkgPriceBs: 2450, pkgQty: 500, usedQty: 150, unit: 'g', provider: '', brand: '' },
          { id: 'ing_cr_5', name: 'Aceite Vegetal', pkgPriceBs: 2800, pkgQty: 1000, usedQty: 90, unit: 'ml', provider: 'Makro', brand: 'Mazeite' },
          { id: 'ing_cr_6', name: 'Huevos', pkgPriceBs: 6200, pkgQty: 30, usedQty: 3, unit: 'uds', provider: 'Avícola Norte', brand: 'Granja Real' },
          { id: 'ing_cr_7', name: 'Polvo de Hornear', pkgPriceBs: 1950, pkgQty: 250, usedQty: 7, unit: 'g', provider: '', brand: '' },
          { id: 'ing_cr_8', name: 'Bolsas Celofán + Etiqueta', pkgPriceBs: 2900, pkgQty: 50, usedQty: 3, unit: 'uds', provider: 'Empaques Express', brand: 'Estándar' },
        ],
      },
      {
        id: 'rec_roles',
        name: 'Roles de Canela',
        yieldLabel: 'Rinde 12 roles con frosting',
        yieldUnits: 12,
        yieldUnitName: 'rol',
        bakeTemp: '[PENDIENTE]',
        bakeTime: '[PENDIENTE]',
        notes: 'Aplicar el frosting con los roles aún tibios para que penetre las espirales.',
        ingredients: [
          { id: 'ing_ro_1', name: 'Harina de Trigo Panadera', pkgPriceBs: 1850, pkgQty: 1000, usedQty: 550, unit: 'g', provider: 'Makro', brand: 'Robin Hood' },
          { id: 'ing_ro_2', name: 'Leche Líquida Completa', pkgPriceBs: 1900, pkgQty: 1000, usedQty: 250, unit: 'ml', provider: 'Abasto La Plaza', brand: 'Campestre' },
          { id: 'ing_ro_3', name: 'Margarina Mavesa', pkgPriceBs: 1783.1, pkgQty: 250, usedQty: 170, unit: 'g', provider: '', brand: 'Mavesa' },
          { id: 'ing_ro_4', name: 'Levadura Instantánea', pkgPriceBs: 3400, pkgQty: 500, usedQty: 8, unit: 'g', provider: 'Casa Pastelera', brand: 'Saf-Instant' },
          { id: 'ing_ro_5', name: 'Canela Molida', pkgPriceBs: 3200, pkgQty: 200, usedQty: 80, unit: 'g', provider: 'Casa Pastelera', brand: 'Iberia' },
          { id: 'ing_ro_6', name: 'Azúcar Morena', pkgPriceBs: 1850, pkgQty: 1000, usedQty: 220, unit: 'g', provider: 'Abasto La Plaza', brand: 'Montalbán' },
          { id: 'ing_ro_7', name: 'Queso Crema', pkgPriceBs: 4900, pkgQty: 300, usedQty: 200, unit: 'g', provider: '', brand: '' },
          { id: 'ing_ro_8', name: 'Azúcar Glass (Nevazúcar)', pkgPriceBs: 2450, pkgQty: 500, usedQty: 150, unit: 'g', provider: '', brand: '' },
          { id: 'ing_ro_9', name: 'Cajas Individuales Rol', pkgPriceBs: 5200, pkgQty: 25, usedQty: 12, unit: 'uds', provider: 'Empaques Express', brand: 'Kraft Pro' },
        ],
      },
      {
        id: 'rec_red_velvet',
        name: 'Galletas Red Velvet Rellenas',
        yieldLabel: 'Rinde 32 uds (12 por bandeja)',
        yieldUnits: 32,
        yieldUnitName: 'uds',
        bakeTemp: '180 °C',
        bakeTime: '16-20 min',
        notes: 'Sin vinagre (actualizado 24/12/2026). Congelar bolitas de 15 g de queso crema y refrigerar masa armada mín. 1 hora. Rendimiento: 12 por bandeja.',
        ingredients: [
          { id: 'ing_rv_1', name: 'Margarina Mavesa', pkgPriceBs: 1783.1, pkgQty: 250, usedQty: 500, unit: 'g', provider: 'Dispro Alimentos', brand: 'Mavesa' },
          { id: 'ing_rv_2', name: 'Azúcar Blanca', pkgPriceBs: 2812.06, pkgQty: 1000, usedQty: 200, unit: 'g', provider: 'Farmatodo', brand: 'Montalbán' },
          { id: 'ing_rv_3', name: 'Azúcar Morena', pkgPriceBs: 5624.12, pkgQty: 1000, usedQty: 200, unit: 'g', provider: 'Farmatodo', brand: 'Montalbán' },
          { id: 'ing_rv_4', name: 'Harina Repostera', pkgPriceBs: 1090.73, pkgQty: 1000, usedQty: 855, unit: 'g', provider: 'Dispro Alimentos', brand: 'Aveiro' },
          { id: 'ing_rv_5', name: 'Cacao en Polvo', pkgPriceBs: 29057.97, pkgQty: 800, usedQty: 45, unit: 'g', provider: 'MercadoLibre', brand: 'KKO Real' },
          { id: 'ing_rv_6', name: 'Gotas Chocolate Blanco', pkgPriceBs: 3157.61, pkgQty: 250, usedQty: 400, unit: 'g', provider: 'Dispro Alimentos', brand: 'Kron' },
          { id: 'ing_rv_7', name: 'Colorante en Gel Rojo', pkgPriceBs: 2849.55, pkgQty: 1, usedQty: 1, unit: 'uds', provider: 'Dispro Alimentos', brand: 'Arte Sheila' },
          { id: 'ing_rv_8', name: 'Queso Crema (Relleno)', pkgPriceBs: 12148.11, pkgQty: 360, usedQty: 360, unit: 'g', provider: 'Farmatodo', brand: 'Bufikrim' },
          { id: 'ing_rv_9', name: 'Azúcar Glass (Relleno)', pkgPriceBs: 6561.48, pkgQty: 900, usedQty: 120, unit: 'g', provider: "Plaza's", brand: 'Montalbán' },
          { id: 'ing_rv_10', name: 'Maicena', pkgPriceBs: 4686.77, pkgQty: 400, usedQty: 20, unit: 'g', provider: 'Farmatodo', brand: 'Americana' },
          { id: 'ing_rv_11', name: 'Levadura', pkgPriceBs: 6561.48, pkgQty: 500, usedQty: 10, unit: 'g', provider: "Plaza's", brand: 'Aveiro' },
          { id: 'ing_rv_12', name: 'Huevos', pkgPriceBs: 6561.48, pkgQty: 30, usedQty: 3, unit: 'uds', provider: 'Emporium', brand: 'Estándar' },
          { id: 'ing_rv_13', name: 'Esencia de Vainilla', pkgPriceBs: 5624.12, pkgQty: 150, usedQty: 12, unit: 'ml', provider: 'Farmatodo', brand: 'McCormick' },
          { id: 'ing_rv_14', name: 'Bolsas Celofán 8x12', pkgPriceBs: 5624.12, pkgQty: 100, usedQty: 32, unit: 'uds', provider: 'MercadoLibre', brand: 'Estándar' },
        ],
      },
      {
        id: 'rec_ganache',
        name: 'Ganache (Grandes Rellenas)',
        yieldLabel: 'Rinde 310 g (15 g/galleta)',
        yieldUnits: 20,
        yieldUnitName: 'porción',
        bakeTemp: 'Baño María',
        bakeTime: '8-10 min',
        notes: 'Congelar bolitas de 15 g antes de encapsular en la masa de galleta grande.',
        ingredients: [
          { id: 'ing_ga_1', name: 'Gotas de Chocolate Negro', pkgPriceBs: 5800, pkgQty: 500, usedQty: 250, unit: 'g', provider: 'La Repostería de Guatire', brand: '' },
          { id: 'ing_ga_2', name: 'Margarina Mavesa', pkgPriceBs: 1783.1, pkgQty: 250, usedQty: 60, unit: 'g', provider: '', brand: 'Mavesa' },
        ],
      },
    ],
    pedidos: [],
    socios: [],
    entregas: [],
    horneado: [],
    objetivos: [],
    comprasChecked: {},
    comprasAddedToInv: {},
    inventario: [
      { id: 'inv_mavesa', name: 'Margarina Mavesa', qty: 0, unit: 'g', minQty: 500, costPerBaseBs: 7.13, provider: '', brand: 'Mavesa', updatedAt: today },
      { id: 'inv_queso_crema', name: 'Queso Crema', qty: 0, unit: 'g', minQty: 200, costPerBaseBs: 0, provider: '', brand: '', updatedAt: today },
      { id: 'inv_harina', name: 'Harina de Trigo', qty: 0, unit: 'g', minQty: 200, costPerBaseBs: 0, provider: '', brand: '', updatedAt: today },
      { id: 'inv_gotas_negras', name: 'Gotas de Chocolate Negro', qty: 0, unit: 'g', minQty: 100, costPerBaseBs: 11.6, provider: 'La Repostería de Guatire', brand: '', updatedAt: today },
      { id: 'inv_gotas_blancas', name: 'Gotas de Chocolate Blanco', qty: 0, unit: 'g', minQty: 100, costPerBaseBs: 11.6, provider: 'La Repostería de Guatire', brand: '', updatedAt: today },
      { id: 'inv_cacao', name: 'Cacao en Polvo', qty: 0, unit: 'g', minQty: 50, costPerBaseBs: 16.8, provider: 'La Repostería de Guatire', brand: 'Real', updatedAt: today },
      { id: 'inv_aceite', name: 'Aceite Vegetal', qty: 0, unit: 'ml', minQty: 100, costPerBaseBs: 0, provider: '', brand: '', updatedAt: today },
      { id: 'inv_leche', name: 'Leche Completa', qty: 0, unit: 'ml', minQty: 250, costPerBaseBs: 0, provider: '', brand: '', updatedAt: today },
      { id: 'inv_polvo', name: 'Polvo de Hornear', qty: 0, unit: 'g', minQty: 20, costPerBaseBs: 0, provider: '', brand: '', updatedAt: today },
      { id: 'inv_canela', name: 'Canela Molida', qty: 0, unit: 'g', minQty: 50, costPerBaseBs: 13.4, provider: 'La Repostería de Guatire', brand: '', updatedAt: today },
      { id: 'inv_huevos', name: 'Huevos', qty: 0, unit: 'uds', minQty: 12, costPerBaseBs: 0, provider: '', brand: '', updatedAt: today },
      { id: 'inv_cajas_rol', name: 'Cajas para Roles', qty: 0, unit: 'uds', minQty: 12, costPerBaseBs: 0, provider: '', brand: '', updatedAt: today },
    ],
    invMovements: [],
    recetasRealizadas: [],
    pruebasLog: [],
    planSemanalRecetas: [],
    historialSemanas: [],
    pagoMovilInfo: {
      banco: 'Banesco (0134)',
      telefono: '0414-0001234',
      cedula: 'V-26.543.210',
    },
    bakedStock: { chispitas: 0, craqueladas: 0, rellenas: 0, roles: 0, red_velvet: 0 },
    bakedStockMovements: [],
    customPhotos: {},
    proj: {
      qty: {
        chispas: 20,
        craqueladas: 12,
        rol: 16,
        rellena: 10,
        combo_recreo: 10,
        pack_post: 6,
        caja_domingo: 5,
      },
      bcvPct: 45,
      scheme: 'pct20',
      scope: 'univ',
      chartView: '3m',
      weeklyGoalUsd: 180,
    },
  };
}
