export type TabId =
  | 'dashboard'
  | 'proyeccion'
  | 'menu'
  | 'recetas'
  | 'compras'
  | 'inventario'
  | 'stock'
  | 'pedidos'
  | 'produccion'
  | 'pagos'
  | 'socios'
  | 'objetivos';

export type UnitType = 'g' | 'kg' | 'ml' | 'l' | 'uds';

export type SyncStatus = 'idle' | 'saving' | 'synced' | 'error' | 'offline' | 'conflict';

export interface ComboComponent {
  catalogId: string;
  qty: number;
}

export interface CatalogItem {
  id: string;
  name: string;
  desc: string;
  priceUsd: number;
  costUsd: number;
  isCombo: boolean;
  recipeId?: string;
  recipeYieldShare?: number; // e.g., 1 for 1 unit/pack, 1 for 15g ganache share
  extraRecipeId?: string;
  extraRecipeShare?: number;
  comboComponents?: ComboComponent[];
  defaultImage?: string;
  accentBg: string;
  category: 'Galletas' | 'Roles' | 'Combos';
}

export interface RecipeIngredient {
  id: string;
  name: string;
  pkgPriceBs: number;
  pkgQty: number;
  usedQty: number;
  unit: UnitType;
  provider: string;
  brand: string;
}

export interface Recipe {
  id: string;
  name: string;
  yieldLabel: string;
  yieldUnits: number;
  yieldUnitName: string;
  bakeTemp: string;
  bakeTime: string;
  notes: string;
  ingredients: RecipeIngredient[];
}

export interface OrderItem {
  catalogId: string;
  name: string;
  qty: number;
  unitPriceUsd: number;
  unitCostUsd: number;
}

export type OrderStatus = 'pendiente' | 'pagado';
export type FulfillmentStatus = 'confirmado' | 'en_produccion' | 'en_camino' | 'entregado';
export type PaymentMethod = 'Pago Móvil' | 'Efectivo USD' | 'Zelle' | 'Mixto';

export interface PaymentReport {
  method: PaymentMethod | 'Pagar al entregar';
  reported: boolean;
  status: 'reportado' | 'pendiente';
  reference?: string;
  amount?: number;
  currency?: 'Bs' | 'USD';
  bank?: string;
  phone?: string;
  proofUrl?: string;
  reportedAt?: string;
}

export interface Pedido {
  id: string;
  date: string; // YYYY-MM-DD
  dayLabel: string; // Lun, Mar, etc.
  client: string;
  phone: string;
  zone: string;
  items: OrderItem[];
  totalUsd: number;
  costUsd: number;
  bcvAtOrder: number;
  method: PaymentMethod;
  status: OrderStatus;
  fulfillmentStatus: FulfillmentStatus;
  statusUpdatedAt?: string;
  socioId?: string;
  notes?: string;
  paymentReport?: PaymentReport;
}

export interface Socio {
  id: string;
  name: string;
  role: string;
  phone: string;
  commissionType: 'pct' | 'fixed';
  commissionValue: number; // percentage (e.g., 10) or USD per order (e.g., 0.5)
  paidThisWeekUsd: number;
  pendingReset: boolean;
}

export interface Entrega {
  id: string;
  date: string;
  window: string;
  zone: string;
  client: string;
  summary: string;
  socioId: string;
  done: boolean;
}

export interface HorneadoSlot {
  id: string;
  day: string;
  recipeId: string;
  batches: number;
  timeSlot: string;
  status: 'planificado' | 'en_horno' | 'listo';
}

export type ObjetivoCategory = 'Marca y Redes' | 'Finanzas y Precios' | 'Operaciones';
export type ObjetivoPriority = 'Alta' | 'Media' | 'Baja';

export interface Objetivo {
  id: string;
  title: string;
  desc: string;
  category: ObjetivoCategory;
  priority: ObjetivoPriority;
  done: boolean;
  dueDate: string;
  createdAt: string;
}

export interface InventarioItem {
  id: string;
  name: string;
  qty: number;
  unit: UnitType;
  minQty: number;
  costPerBaseBs: number;
  provider: string;
  brand: string;
  updatedAt: string;
}

export interface InvMovement {
  id: string;
  date: string;
  itemName: string;
  delta: number;
  unit: UnitType;
  reason: string;
  type: 'entrada' | 'salida' | 'ajuste';
}

export interface RecetaRealizadaLog {
  id: string;
  date: string;
  recipeId: string;
  recipeName: string;
  batches: number;
  costUsd: number;
}

export interface PruebaLog {
  id: string;
  date: string;
  recipeId: string;
  recipeName: string;
  notes: string;
  rating: number; // 1-5
}

export interface PlanSemanalItem {
  recipeId: string;
  batches: number;
}

export interface HistorialSemana {
  id: string;
  weekKey: string;
  savedAt: string;
  label: string;
  revenueUsd: number;
  costUsd: number;
  netProfitUsd: number;
  goalUsd: number;
  bcv: number;
  ordersCount: number;
}

export interface PagoMovilInfo {
  banco: string;
  telefono: string;
  cedula: string;
}

export type ProjectionScheme = 'pct20' | 'pct25' | 'fixed050' | 'equal';
export type ProjectionScope = 'univ' | 'club' | 'vecinos';
export type ProjectionChartView = '3m' | '6m' | '12m';

export interface ProjectionState {
  qty: Record<string, number>;
  bcvPct: number;
  scheme: ProjectionScheme;
  scope: ProjectionScope;
  chartView: ProjectionChartView;
  weeklyGoalUsd: number;
}

export type StockUnitKey = 'chispitas' | 'craqueladas' | 'rellenas' | 'roles' | 'red_velvet';

export type BakedStock = Record<StockUnitKey, number>;

export interface BakedStockMovement {
  id: string;
  date: string;
  key: StockUnitKey;
  delta: number;
  reason: string;
  type: 'entrada' | 'salida' | 'ajuste';
}

export interface AppState {
  weekKey: string;
  bcv: number;
  splits: [number, number, number];
  splitLabels: [string, string, string];
  deductPartners: boolean;
  catalog: CatalogItem[];
  recipes: Recipe[];
  pedidos: Pedido[];
  socios: Socio[];
  entregas: Entrega[];
  horneado: HorneadoSlot[];
  objetivos: Objetivo[];
  comprasChecked: Record<string, boolean>;
  comprasAddedToInv: Record<string, boolean>;
  inventario: InventarioItem[];
  invMovements: InvMovement[];
  bakedStock?: BakedStock;
  bakedStockMovements?: BakedStockMovement[];
  recetasRealizadas: RecetaRealizadaLog[];
  pruebasLog: PruebaLog[];
  planSemanalRecetas: PlanSemanalItem[];
  historialSemanas: HistorialSemana[];
  pagoMovilInfo: PagoMovilInfo;
  customPhotos: Record<string, string>;
  proj: ProjectionState;
  brandVersion?: number;
  appliedFixes?: string[];
}
