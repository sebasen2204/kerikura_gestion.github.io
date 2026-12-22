import React, { useRef, useState } from 'react';
import { Camera, RefreshCw, Upload, Trash2 } from 'lucide-react';
import { AppState, CatalogItem } from '../types';
import { fmtBs, fmtUSD } from '../utils/bakeryLogic';

interface MenuViewProps {
  state: AppState;
  onSyncCostsFromRecipes: () => void;
  onUpdatePrice: (id: string, priceUsd: number) => void;
  onUploadPhoto: (id: string, base64: string) => void;
  onRemovePhoto: (id: string) => void;
  onToast: (msg: string, kind?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const MenuView: React.FC<MenuViewProps> = ({
  state,
  onSyncCostsFromRecipes,
  onUpdatePrice,
  onUploadPhoto,
  onRemovePhoto,
  onToast,
}) => {
  const [filterCat, setFilterCat] = useState<'Todos' | 'Galletas' | 'Roles' | 'Combos'>('Todos');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const fileRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const visibleItems =
    filterCat === 'Todos'
      ? state.catalog
      : state.catalog.filter((c) => c.category === filterCat);

  const handlePhotoSelect = (item: CatalogItem, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_800_000) {
      onToast('La imagen supera 1.8 MB. Usa una foto más ligera para proteger localStorage.', 'warning');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      onUploadPhoto(item.id, String(reader.result));
      setFailedImages((prev) => ({ ...prev, [item.id]: false }));
      onToast(`Foto actualizada para ${item.name}`, 'success');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-cacao">Menú y Precios</h2>
          <p className="text-xs text-cacao/65">
            Todos los montos en Bs se redondean con ceil50 a tasa BCV {state.bcv.toFixed(2)} Bs/$.
          </p>
        </div>
        <button
          type="button"
          onClick={onSyncCostsFromRecipes}
          className="inline-flex items-center gap-2 rounded-lg bg-cacao hover:bg-cacao/90 text-dorado px-4 py-2 text-xs sm:text-sm font-semibold shadow-sm cursor-pointer"
        >
          <RefreshCw className="h-4 w-4" />
          Recalcular costos desde Recetas
        </button>
      </div>

      {/* Category Filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {(['Todos', 'Galletas', 'Roles', 'Combos'] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilterCat(cat)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              filterCat === cat
                ? 'bg-cacao text-tiza'
                : 'bg-white border border-cacao/15 text-cacao/75 hover:bg-dorado/20'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {visibleItems.map((item) => {
          const customImg = state.customPhotos[item.id];
          const src = customImg || item.defaultImage;
          const profit = item.priceUsd - item.costUsd;
          const marginPct = item.priceUsd > 0 ? (profit / item.priceUsd) * 100 : 0;

          return (
            <article
              key={item.id}
              className="rounded-2xl bg-white border border-cacao/10 overflow-hidden shadow-sm flex flex-col"
            >
              <div
                className="relative aspect-[4/3] w-full overflow-hidden flex items-center justify-center"
                style={{ backgroundColor: item.accentBg }}
              >
                {src && !failedImages[item.id] ? (
                  <img
                    src={src}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                    }
                    className="h-full w-full object-cover"
                  />
                ) : (
                  (() => {
                    const bg = (item.accentBg || '#2C1816').toUpperCase();
                    const isBright = bg === '#FCBF49' || bg === '#F77F00' || bg === '#FBE8C8' || bg === '#F7E7CE';
                    const textMain = isBright ? 'text-cacao' : 'text-tiza';
                    const textSub = isBright ? 'text-cacao/75' : 'text-tiza/80';
                    const ringCls = isBright ? 'bg-cacao/10 border-cacao/20' : 'bg-tiza/15 border-tiza/25';
                    return (
                      <div className={`w-full h-full flex flex-col items-center justify-center px-6 text-center gap-2 ${textMain}`}>
                        <span className={`text-[10px] font-bold uppercase tracking-widest ${textSub}`}>
                          {item.category} · Ke Rikura
                        </span>
                        <div className={`h-11 w-11 rounded-full border flex items-center justify-center ${ringCls}`}>
                          <Camera className="h-5 w-5" />
                        </div>
                        <p className="font-display text-lg font-bold leading-tight">
                          {item.name}
                        </p>
                        <p className={`text-xs font-semibold ${textSub}`}>
                          Foto próxima sesión
                        </p>
                      </div>
                    );
                  })()
                )}

                <div className="absolute bottom-2 right-2 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => fileRefs.current[item.id]?.click()}
                    aria-label={`Subir foto para ${item.name}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-cacao/85 hover:bg-cacao text-tiza px-2.5 py-1.5 text-[11px] font-semibold backdrop-blur-xs cursor-pointer"
                  >
                    <Upload className="h-3 w-3" />
                    Foto
                  </button>
                  {customImg && (
                    <button
                      type="button"
                      onClick={() => onRemovePhoto(item.id)}
                      aria-label={`Restaurar foto original de ${item.name}`}
                      className="rounded-lg bg-cereza/90 hover:bg-cereza text-tiza p-1.5 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                  <input
                    ref={(el) => {
                      fileRefs.current[item.id] = el;
                    }}
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePhotoSelect(item, e)}
                    className="hidden"
                  />
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-cacao/55">
                      {item.category}
                      {item.isCombo ? ' · Combo' : ''}
                    </p>
                    <h3 className="font-display text-lg font-bold text-cacao leading-tight">
                      {item.name}
                    </h3>
                    <p className="text-xs text-cacao/70 mt-0.5">{item.desc}</p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-cacao/10 flex items-end justify-between gap-3">
                  <div>
                    <label
                      htmlFor={`price-${item.id}`}
                      className="block text-[11px] font-medium text-cacao/60"
                    >
                      Precio USD (editable)
                    </label>
                    <div className="flex items-center gap-1 mt-0.5">
                      <span className="font-display text-lg font-bold text-cacao">$</span>
                      <input
                        id={`price-${item.id}`}
                        type="number"
                        step="0.10"
                        min="0.10"
                        value={item.priceUsd}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          if (Number.isFinite(val) && val > 0) onUpdatePrice(item.id, val);
                        }}
                        className="w-20 rounded-md border border-dorado/70 bg-crema/50 px-2 py-0.5 font-display text-lg font-bold text-cacao tabular-nums focus:outline-none focus:ring-2 focus:ring-dorado/50"
                      />
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-cacao/60">Precio Bs (ceil50)</p>
                    <p className="font-display text-lg font-bold text-cancha tabular-nums">
                      {fmtBs(item.priceUsd * state.bcv)}
                    </p>
                  </div>
                </div>

                <div className="mt-3 rounded-xl bg-crema/70 border border-cacao/10 px-3 py-2 flex items-center justify-between text-xs tabular-nums">
                  <span className="text-cacao/70">
                    Costo: <strong className="text-cacao">{fmtUSD(item.costUsd)}</strong>
                  </span>
                  <span className={marginPct >= 50 ? 'text-cancha font-bold' : 'text-naranja font-bold'}>
                    Margen {marginPct.toFixed(0)}% ({fmtUSD(profit)})
                  </span>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
