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
    splitLabels: ['Reinversión', 'Operativo', 'Utilidad Socios'],
    deductPartners: true,
    brandVersion: BRAND_VERSION,
    catalog: [
      {
        id: 'chispas',
        name: 'Chispas Clásicas',
        desc: 'Paq. 5 uds (75 g)',
        priceUsd: OFFICIAL_PRICES_V2.chispas,
        costUsd: 0.65,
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
        costUsd: 1.08,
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
        costUsd: 1.45,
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
        costUsd: 0.91,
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
        costUsd: 1.19,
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
        costUsd: 1.83,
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
        costUsd: 4.63,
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
        costUsd: 1.01,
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
        bakeTemp: '180 °C',
        bakeTime: '11-13 min',
        notes: 'Refrigerar la masa al menos 45 min antes de hornear para mantener grosor.',
        ingredients: [
          { id: 'ing_ch_1', name: 'Harina de Trigo Todo Uso', pkgPriceBs: 1650, pkgQty: 1000, usedQty: 1100, unit: 'g', provider: 'Makro', brand: 'Mary' },
          { id: 'ing_ch_2', name: 'Mantequilla sin Sal', pkgPriceBs: 4100, pkgQty: 500, usedQty: 520, unit: 'g', provider: 'Distribuidora Central', brand: 'Llanera' },
          { id: 'ing_ch_3', name: 'Azúcar Morena', pkgPriceBs: 1850, pkgQty: 1000, usedQty: 480, unit: 'g', provider: 'Abasto La Plaza', brand: 'Montalbán' },
          { id: 'ing_ch_4', name: 'Azúcar Blanca', pkgPriceBs: 1550, pkgQty: 1000, usedQty: 320, unit: 'g', provider: 'Abasto La Plaza', brand: 'Montalbán' },
          { id: 'ing_ch_5', name: 'Huevos', pkgPriceBs: 6200, pkgQty: 30, usedQty: 8, unit: 'uds', provider: 'Avícola Norte', brand: 'Granja Real' },
          { id: 'ing_ch_6', name: 'Chispas de Chocolate Bitter', pkgPriceBs: 8900, pkgQty: 1000, usedQty: 750, unit: 'g', provider: 'Casa Pastelera', brand: 'Savoy Pro' },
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
        bakeTemp: '175 °C',
        bakeTime: '10-12 min',
        notes: 'Rebozar primero en azúcar blanca y luego generosamente en azúcar glass.',
        ingredients: [
          { id: 'ing_cr_1', name: 'Cacao en Polvo Puro', pkgPriceBs: 5600, pkgQty: 500, usedQty: 140, unit: 'g', provider: 'Casa Pastelera', brand: 'El Rey' },
          { id: 'ing_cr_2', name: 'Harina de Trigo Todo Uso', pkgPriceBs: 1650, pkgQty: 1000, usedQty: 260, unit: 'g', provider: 'Makro', brand: 'Mary' },
          { id: 'ing_cr_3', name: 'Azúcar Blanca', pkgPriceBs: 1550, pkgQty: 1000, usedQty: 340, unit: 'g', provider: 'Abasto La Plaza', brand: 'Montalbán' },
          { id: 'ing_cr_4', name: 'Azúcar Glass (Nevazúcar)', pkgPriceBs: 2450, pkgQty: 500, usedQty: 180, unit: 'g', provider: 'Casa Pastelera', brand: 'Nevazúcar' },
          { id: 'ing_cr_5', name: 'Aceite Vegetal', pkgPriceBs: 2800, pkgQty: 1000, usedQty: 110, unit: 'ml', provider: 'Makro', brand: 'Mazeite' },
          { id: 'ing_cr_6', name: 'Huevos', pkgPriceBs: 6200, pkgQty: 30, usedQty: 4, unit: 'uds', provider: 'Avícola Norte', brand: 'Granja Real' },
          { id: 'ing_cr_7', name: 'Polvo de Hornear', pkgPriceBs: 1950, pkgQty: 250, usedQty: 12, unit: 'g', provider: 'Casa Pastelera', brand: 'Royal' },
          { id: 'ing_cr_8', name: 'Bolsas Celofán + Etiqueta', pkgPriceBs: 2900, pkgQty: 50, usedQty: 8, unit: 'uds', provider: 'Empaques Express', brand: 'Estándar' },
        ],
      },
      {
        id: 'rec_roles',
        name: 'Roles de Canela',
        yieldLabel: 'Rinde 12 roles con frosting',
        yieldUnits: 12,
        yieldUnitName: 'rol',
        bakeTemp: '185 °C',
        bakeTime: '20-23 min',
        notes: 'Aplicar el frosting con los roles aún tibios para que penetre las espirales.',
        ingredients: [
          { id: 'ing_ro_1', name: 'Harina de Trigo Panadera', pkgPriceBs: 1850, pkgQty: 1000, usedQty: 650, unit: 'g', provider: 'Makro', brand: 'Robin Hood' },
          { id: 'ing_ro_2', name: 'Leche Líquida Completa', pkgPriceBs: 1900, pkgQty: 1000, usedQty: 320, unit: 'ml', provider: 'Abasto La Plaza', brand: 'Campestre' },
          { id: 'ing_ro_3', name: 'Mantequilla sin Sal', pkgPriceBs: 4100, pkgQty: 500, usedQty: 180, unit: 'g', provider: 'Distribuidora Central', brand: 'Llanera' },
          { id: 'ing_ro_4', name: 'Levadura Instantánea', pkgPriceBs: 3400, pkgQty: 500, usedQty: 14, unit: 'g', provider: 'Casa Pastelera', brand: 'Saf-Instant' },
          { id: 'ing_ro_5', name: 'Canela Molida', pkgPriceBs: 3200, pkgQty: 200, usedQty: 35, unit: 'g', provider: 'Casa Pastelera', brand: 'Iberia' },
          { id: 'ing_ro_6', name: 'Azúcar Morena', pkgPriceBs: 1850, pkgQty: 1000, usedQty: 220, unit: 'g', provider: 'Abasto La Plaza', brand: 'Montalbán' },
          { id: 'ing_ro_7', name: 'Queso Crema', pkgPriceBs: 4900, pkgQty: 300, usedQty: 240, unit: 'g', provider: 'Distribuidora Central', brand: 'Paisana' },
          { id: 'ing_ro_8', name: 'Azúcar Glass (Nevazúcar)', pkgPriceBs: 2450, pkgQty: 500, usedQty: 220, unit: 'g', provider: 'Casa Pastelera', brand: 'Nevazúcar' },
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
          { id: 'ing_ga_1', name: 'Chocolate de Cobertura Bitter', pkgPriceBs: 9800, pkgQty: 1000, usedQty: 200, unit: 'g', provider: 'Casa Pastelera', brand: 'El Rey' },
          { id: 'ing_ga_2', name: 'Crema de Leche', pkgPriceBs: 4300, pkgQty: 500, usedQty: 120, unit: 'ml', provider: 'Distribuidora Central', brand: 'Nestlé' },
          { id: 'ing_ga_3', name: 'Mantequilla sin Sal', pkgPriceBs: 4100, pkgQty: 500, usedQty: 25, unit: 'g', provider: 'Distribuidora Central', brand: 'Llanera' },
        ],
      },
    ],
    pedidos: [
      {
        id: 'ped_101',
        date: getDateOffsetISO(3),
        dayLabel: getDayLabelFromISO(getDateOffsetISO(3)),
        client: 'Valeria Méndez',
        phone: '0414-2345678',
        zone: 'Cancha Deportiva',
        items: [
          { catalogId: 'pack_post', name: 'Pack Post-Entreno', qty: 2, unitPriceUsd: 3.5, unitCostUsd: 1.83 },
          { catalogId: 'rol', name: 'Rol de Canela', qty: 2, unitPriceUsd: 3.0, unitCostUsd: 1.45 },
        ],
        totalUsd: 13.0,
        costUsd: 6.56,
        bcvAtOrder: DEFAULT_BCV,
        method: 'Pago Móvil',
        status: 'pagado',
        fulfillmentStatus: 'entregado',
        statusUpdatedAt: getDateOffsetISO(2),
        socioId: 'soc_1',
        notes: 'Entregar al salir de práctica.',
      },
      {
        id: 'ped_102',
        date: getDateOffsetISO(2),
        dayLabel: getDayLabelFromISO(getDateOffsetISO(2)),
        client: 'Carlos Herrera',
        phone: '0424-8891122',
        zone: 'Universidad',
        items: [
          { catalogId: 'combo_recreo', name: 'Combo Recreo', qty: 3, unitPriceUsd: 2.5, unitCostUsd: 1.19 },
          { catalogId: 'chispas', name: 'Chispas Clásicas', qty: 4, unitPriceUsd: 2.0, unitCostUsd: 0.65 },
        ],
        totalUsd: 15.5,
        costUsd: 6.17,
        bcvAtOrder: DEFAULT_BCV,
        method: 'Efectivo USD',
        status: 'pagado',
        fulfillmentStatus: 'en_camino',
        statusUpdatedAt: today,
        socioId: 'soc_2',
        notes: 'Billete de $20, llevar cambio.',
      },
      {
        id: 'ped_103',
        date: getDateOffsetISO(1),
        dayLabel: getDayLabelFromISO(getDateOffsetISO(1)),
        client: 'Familia Rodríguez',
        phone: '0412-5554321',
        zone: 'Los Palos Grandes',
        items: [
          { catalogId: 'caja_domingo', name: 'Caja Vecino de Domingo', qty: 2, unitPriceUsd: 9.0, unitCostUsd: 4.63 },
          { catalogId: 'craqueladas', name: 'Craqueladas de Cacao', qty: 2, unitPriceUsd: 2.5, unitCostUsd: 1.08 },
        ],
        totalUsd: 23.0,
        costUsd: 11.42,
        bcvAtOrder: DEFAULT_BCV,
        method: 'Pago Móvil',
        status: 'pendiente',
        fulfillmentStatus: 'confirmado',
        statusUpdatedAt: getDateOffsetISO(1),
        socioId: 'soc_1',
        notes: 'Confirmar comprobante antes del despacho.',
      },
      {
        id: 'ped_104',
        date: today,
        dayLabel: getDayLabelFromISO(today),
        client: 'Sofía Gómez',
        phone: '0416-7723401',
        zone: 'Club Horno & Cancha',
        items: [
          { catalogId: 'rol', name: 'Rol de Canela', qty: 3, unitPriceUsd: 3.0, unitCostUsd: 1.45 },
          { catalogId: 'rellena', name: 'Grande Rellena', qty: 3, unitPriceUsd: 2.5, unitCostUsd: 0.91 },
        ],
        totalUsd: 16.5,
        costUsd: 7.08,
        bcvAtOrder: DEFAULT_BCV,
        method: 'Pago Móvil',
        status: 'pendiente',
        fulfillmentStatus: 'confirmado',
        statusUpdatedAt: today,
        socioId: 'soc_2',
        notes: 'Sin nueces encima.',
      },
    ],
    socios: [
      {
        id: 'soc_1',
        name: 'Diego Torres',
        role: 'Repartidor · Zona Club y Este',
        phone: '0414-9001122',
        commissionType: 'pct',
        commissionValue: 10,
        paidThisWeekUsd: 1.3,
        pendingReset: false,
      },
      {
        id: 'soc_2',
        name: 'Andrea Salas',
        role: 'Promotora · Universidad',
        phone: '0424-3334455',
        commissionType: 'fixed',
        commissionValue: 0.75,
        paidThisWeekUsd: 0,
        pendingReset: false,
      },
    ],
    entregas: [
      {
        id: 'ent_1',
        date: today,
        window: '10:30 AM - 11:30 AM',
        zone: 'Los Palos Grandes',
        client: 'Familia Rodríguez',
        summary: '2x Caja Vecino · 2x Craqueladas',
        socioId: 'soc_1',
        done: false,
      },
      {
        id: 'ent_2',
        date: today,
        window: '4:30 PM - 5:30 PM',
        zone: 'Club Horno & Cancha',
        client: 'Sofía Gómez',
        summary: '3x Rol · 3x Grande Rellena',
        socioId: 'soc_2',
        done: false,
      },
    ],
    horneado: [
      { id: 'hor_1', day: 'Lun', recipeId: 'rec_chispas', batches: 1, timeSlot: '08:00 AM', status: 'listo' },
      { id: 'hor_2', day: 'Mié', recipeId: 'rec_roles', batches: 2, timeSlot: '09:30 AM', status: 'en_horno' },
      { id: 'hor_3', day: 'Vie', recipeId: 'rec_craqueladas', batches: 2, timeSlot: '02:00 PM', status: 'planificado' },
      { id: 'hor_4', day: 'Dom', recipeId: 'rec_ganache', batches: 1, timeSlot: '07:30 AM', status: 'planificado' },
    ],
    objetivos: [
      {
        id: 'obj_1',
        title: 'Grabar Reel de roles recién glaseados',
        desc: 'Mostrar el vapor y el frosting derritiéndose para la promo del fin de semana.',
        category: 'Marca y Redes',
        priority: 'Alta',
        done: false,
        dueDate: getDateOffsetISO(-3),
        createdAt: getDateOffsetISO(4),
      },
      {
        id: 'obj_2',
        title: 'Revisar precios tras ajuste de tasa BCV',
        desc: 'Confirmar que el redondeo ceil50 mantenga margen superior al 50% en combos.',
        category: 'Finanzas y Precios',
        priority: 'Alta',
        done: true,
        dueDate: today,
        createdAt: getDateOffsetISO(6),
      },
      {
        id: 'obj_3',
        title: 'Negociar saco de 25 kg de harina con Makro',
        desc: 'Reducir el costo unitario por paquete en al menos 12% para la próxima tanda.',
        category: 'Operaciones',
        priority: 'Media',
        done: false,
        dueDate: getDateOffsetISO(-5),
        createdAt: getDateOffsetISO(3),
      },
      {
        id: 'obj_4',
        title: 'Diseñar sticker QR para cajas de domingo',
        desc: 'Enlazar directo al catálogo y WhatsApp de Ke Rikura.',
        category: 'Marca y Redes',
        priority: 'Baja',
        done: false,
        dueDate: getDateOffsetISO(-10),
        createdAt: getDateOffsetISO(2),
      },
    ],
    comprasChecked: {},
    comprasAddedToInv: {},
    inventario: [
      { id: 'inv_1', name: 'Harina de Trigo Todo Uso', qty: 3500, unit: 'g', minQty: 1500, costPerBaseBs: 1.65, provider: 'Makro', brand: 'Mary', updatedAt: today },
      { id: 'inv_2', name: 'Harina de Trigo Panadera', qty: 2000, unit: 'g', minQty: 1000, costPerBaseBs: 1.85, provider: 'Makro', brand: 'Robin Hood', updatedAt: today },
      { id: 'inv_3', name: 'Mantequilla sin Sal', qty: 900, unit: 'g', minQty: 500, costPerBaseBs: 8.2, provider: 'Distribuidora Central', brand: 'Llanera', updatedAt: today },
      { id: 'inv_4', name: 'Azúcar Morena', qty: 1200, unit: 'g', minQty: 600, costPerBaseBs: 1.85, provider: 'Abasto La Plaza', brand: 'Montalbán', updatedAt: today },
      { id: 'inv_5', name: 'Azúcar Blanca', qty: 1500, unit: 'g', minQty: 700, costPerBaseBs: 1.55, provider: 'Abasto La Plaza', brand: 'Montalbán', updatedAt: today },
      { id: 'inv_6', name: 'Huevos', qty: 24, unit: 'uds', minQty: 12, costPerBaseBs: 206.67, provider: 'Avícola Norte', brand: 'Granja Real', updatedAt: today },
      { id: 'inv_7', name: 'Chispas de Chocolate Bitter', qty: 400, unit: 'g', minQty: 500, costPerBaseBs: 8.9, provider: 'Casa Pastelera', brand: 'Savoy Pro', updatedAt: today },
      { id: 'inv_8', name: 'Cacao en Polvo Puro', qty: 350, unit: 'g', minQty: 200, costPerBaseBs: 11.2, provider: 'Casa Pastelera', brand: 'El Rey', updatedAt: today },
      { id: 'inv_9', name: 'Azúcar Glass (Nevazúcar)', qty: 650, unit: 'g', minQty: 300, costPerBaseBs: 4.9, provider: 'Casa Pastelera', brand: 'Nevazúcar', updatedAt: today },
      { id: 'inv_10', name: 'Queso Crema', qty: 300, unit: 'g', minQty: 250, costPerBaseBs: 16.33, provider: 'Distribuidora Central', brand: 'Paisana', updatedAt: today },
      { id: 'inv_11', name: 'Leche Líquida Completa', qty: 1000, unit: 'ml', minQty: 500, costPerBaseBs: 1.9, provider: 'Abasto La Plaza', brand: 'Campestre', updatedAt: today },
      { id: 'inv_12', name: 'Canela Molida', qty: 120, unit: 'g', minQty: 50, costPerBaseBs: 16.0, provider: 'Casa Pastelera', brand: 'Iberia', updatedAt: today },
      { id: 'inv_13', name: 'Chocolate de Cobertura Bitter', qty: 500, unit: 'g', minQty: 250, costPerBaseBs: 9.8, provider: 'Casa Pastelera', brand: 'El Rey', updatedAt: today },
      { id: 'inv_14', name: 'Crema de Leche', qty: 200, unit: 'ml', minQty: 250, costPerBaseBs: 8.6, provider: 'Distribuidora Central', brand: 'Nestlé', updatedAt: today },
      { id: 'inv_15', name: 'Bolsas Celofán + Etiqueta', qty: 45, unit: 'uds', minQty: 25, costPerBaseBs: 58.0, provider: 'Empaques Express', brand: 'Estándar', updatedAt: today },
      { id: 'inv_16', name: 'Cajas Individuales Rol', qty: 18, unit: 'uds', minQty: 12, costPerBaseBs: 208.0, provider: 'Empaques Express', brand: 'Kraft Pro', updatedAt: today },
    ],
    invMovements: [
      { id: 'mov_1', date: getDateOffsetISO(2), itemName: 'Harina de Trigo Todo Uso', delta: 2000, unit: 'g', reason: 'Compra semanal Makro', type: 'entrada' },
      { id: 'mov_2', date: getDateOffsetISO(1), itemName: 'Chispas de Chocolate Bitter', delta: -500, unit: 'g', reason: 'Lote Galletas Normales', type: 'salida' },
    ],
    recetasRealizadas: [
      { id: 'rr_1', date: getDateOffsetISO(3), recipeId: 'rec_chispas', recipeName: 'Galletas Normales (Chispas)', batches: 1, costUsd: 16.82 },
    ],
    pruebasLog: [
      {
        id: 'pru_1',
        date: getDateOffsetISO(4),
        recipeId: 'rec_roles',
        recipeName: 'Roles de Canela',
        notes: 'Se subió 10% el queso crema en el frosting; textura mucho más estable fuera de nevera.',
        rating: 5,
      },
    ],
    planSemanalRecetas: [
      { recipeId: 'rec_chispas', batches: 1 },
      { recipeId: 'rec_roles', batches: 1 },
      { recipeId: 'rec_craqueladas', batches: 1 },
    ],
    historialSemanas: [
      {
        id: 'his_1',
        weekKey: getMondayKey(new Date(Date.now() - 21 * 86400000)),
        savedAt: getDateOffsetISO(15),
        label: 'Sem -3',
        revenueUsd: 118.5,
        costUsd: 56.2,
        netProfitUsd: 51.4,
        goalUsd: 140,
        bcv: 912.4,
        ordersCount: 9,
      },
      {
        id: 'his_2',
        weekKey: getMondayKey(new Date(Date.now() - 14 * 86400000)),
        savedAt: getDateOffsetISO(8),
        label: 'Sem -2',
        revenueUsd: 146.0,
        costUsd: 68.4,
        netProfitUsd: 64.9,
        goalUsd: 150,
        bcv: 928.1,
        ordersCount: 12,
      },
      {
        id: 'his_3',
        weekKey: getMondayKey(new Date(Date.now() - 7 * 86400000)),
        savedAt: getDateOffsetISO(2),
        label: 'Sem -1',
        revenueUsd: 162.5,
        costUsd: 75.8,
        netProfitUsd: 72.1,
        goalUsd: 160,
        bcv: 935.2,
        ordersCount: 14,
      },
    ],
    pagoMovilInfo: {
      banco: 'Banesco (0134)',
      telefono: '0414-0001234',
      cedula: 'V-26.543.210',
    },
    bakedStock: { chispitas: 0, craqueladas: 0, rellenas: 0, roles: 0 },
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
