import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CheckSquare,
  ClipboardList,
  Cloud,
  Cookie,
  CreditCard,
  Flame,
  LayoutDashboard,
  Package,
  Plus,
  ShoppingCart,
  TrendingUp,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { SyncStatus, TabId } from '../types';
import { PRODUCT_IMAGES } from '../data/defaultState';
import { PWAInstallButton } from './PWAInstallButton';

export const TABS: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'proyeccion', label: 'Proyección', icon: TrendingUp },
  { id: 'menu', label: 'Menú', icon: UtensilsCrossed },
  { id: 'recetas', label: 'Recetas', icon: BookOpen },
  { id: 'compras', label: 'Compras', icon: ShoppingCart },
  { id: 'inventario', label: 'Inventario', icon: Package },
  { id: 'stock', label: 'Stock Realizado', icon: Cookie },
  { id: 'pedidos', label: 'Pedidos', icon: ClipboardList },
  { id: 'produccion', label: 'Producción', icon: Flame },
  { id: 'pagos', label: 'Pagos', icon: CreditCard },
  { id: 'socios', label: 'Socios', icon: Users },
  { id: 'objetivos', label: 'Objetivos', icon: CheckSquare },
];

interface HeaderProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  bcv: number;
  onBcvChange: (val: number) => void;
  syncStatus: SyncStatus;
  onOpenSync: () => void;
  onOpenNewOrder: () => void;
  confirmedOrdersCount: number;
  pendingOrdersCount: number;
  lowStockCount: number;
  bakedStockCount?: number;
  onToast: (msg: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onTabChange,
  bcv,
  onBcvChange,
  syncStatus,
  onOpenSync,
  onOpenNewOrder,
  confirmedOrdersCount,
  pendingOrdersCount,
  lowStockCount,
  bakedStockCount = 0,
  onToast,
}) => {
  const [logoError, setLogoError] = useState(false);

  const syncLabel =
    syncStatus === 'saving'
      ? 'Guardando...'
      : syncStatus === 'synced'
        ? 'Sincronizado'
        : syncStatus === 'conflict'
          ? 'Conflicto Sync'
          : syncStatus === 'error'
            ? 'Error Sync'
          : syncStatus === 'offline'
            ? 'Sin conexión'
            : 'Sync / Respaldo';

  const syncClass =
    syncStatus === 'synced'
      ? 'bg-cancha/30 border-cancha/70 text-tiza'
      : syncStatus === 'error' || syncStatus === 'conflict'
        ? 'bg-cereza/35 border-cereza/70 text-tiza'
        : syncStatus === 'saving'
          ? 'bg-dorado/25 border-dorado/70 text-dorado'
          : 'bg-tiza/10 border-tiza/25 text-tiza hover:bg-tiza/20';

  return (
    <header className="sticky top-0 z-40 bg-cacao text-tiza border-b-4 border-dorado shadow-md">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-2 pb-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4">
          {/* Logo + Title + Club badge */}
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-full overflow-hidden border-2 border-dorado bg-tiza shrink-0 flex items-center justify-center">
              {!logoError ? (
                <img
                  src={PRODUCT_IMAGES.logo}
                  alt="Logo Ke Rikura"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <BarChart3 className="h-4 w-4 text-dorado" />
              )}
            </div>
            <div className="min-w-0 flex flex-col sm:flex-row sm:items-center sm:gap-2">
              <h1 className="font-display text-base sm:text-xl font-bold leading-none tracking-tight text-tiza whitespace-nowrap">
                Ke Rikura
              </h1>
              <span className="mt-0.5 sm:mt-0 inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] sm:text-[11px] font-semibold bg-cancha text-tiza whitespace-nowrap w-fit">
                Club Horno &amp; Cancha
              </span>
            </div>
          </div>

          {/* Right Controls: BCV + Install + Sync + New Order */}
          <div className="flex items-center gap-1.5 sm:gap-2 ml-auto">
            <label
              className="flex items-center gap-1 rounded-lg bg-tiza/10 border border-dorado/65 px-2 py-1 text-xs shrink-0"
              title="Tasa BCV en Bolívares por Dólar"
            >
              <span className="font-semibold text-dorado whitespace-nowrap text-[11px]">BCV</span>
              <input
                type="number"
                step="0.01"
                min="1"
                aria-label="Tasa BCV en bolívares por dólar"
                value={bcv}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  if (Number.isFinite(val) && val > 0) onBcvChange(val);
                }}
                className="w-[72px] sm:w-24 bg-transparent text-tiza font-bold tabular-nums text-right focus:outline-none focus:ring-1 focus:ring-dorado rounded px-0.5"
              />
              <span className="text-[10px] text-tiza/70 hidden sm:inline">Bs/$</span>
            </label>

            <PWAInstallButton onToast={onToast} />

            <button
              type="button"
              onClick={onOpenSync}
              className={`flex items-center gap-1 rounded-lg border px-2 sm:px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${syncClass}`}
              aria-label="Abrir sincronización y respaldo"
            >
              <Cloud className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden md:inline">{syncLabel}</span>
              <span className="md:hidden">
                {syncStatus === 'idle' ? 'Sync' : syncLabel}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenNewOrder}
              className="flex items-center gap-1 rounded-lg bg-cereza hover:bg-cereza/90 text-tiza px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-semibold shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Nuevo Pedido</span>
              <span className="sm:hidden">Pedido</span>
            </button>
          </div>
        </div>

        {/* 10 Horizontally Scrollable Tabs */}
        <nav
          aria-label="Secciones principales"
          className="mt-1.5 -mx-3 px-3 sm:mx-0 sm:px-0 overflow-x-auto no-scrollbar"
        >
          <div className="flex items-center gap-1 min-w-max pb-0.5" role="tablist">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              const alertCount =
                tab.id === 'pedidos'
                  ? confirmedOrdersCount
                  : tab.id === 'pagos'
                    ? pendingOrdersCount
                    : tab.id === 'inventario'
                      ? lowStockCount
                      : tab.id === 'stock'
                        ? bakedStockCount
                        : 0;

              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onTabChange(tab.id)}
                  className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-dorado text-cacao shadow-sm'
                      : 'text-tiza/80 hover:text-tiza hover:bg-tiza/10'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{tab.label}</span>
                  {alertCount > 0 && (
                    <span
                      className={`ml-0.5 inline-flex items-center justify-center min-w-[17px] h-[17px] px-1 rounded-full text-[10px] font-bold tabular-nums ${
                        isActive ? 'bg-cacao text-dorado' : tab.id === 'stock' ? 'bg-cancha text-tiza' : 'bg-cereza text-tiza'
                      }`}
                    >
                      {alertCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </header>
  );
};
