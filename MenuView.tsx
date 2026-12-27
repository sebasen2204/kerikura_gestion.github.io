import React, { useRef, useState } from 'react';
import { Camera, Copy, MessageCircle, PackagePlus, Plus, RefreshCw, Upload, Trash2 } from 'lucide-react';
import { AppState, CatalogItem } from '../types';
import { fmtBs, fmtUSD } from '../utils/bakeryLogic';
import { Modal } from '../components/Modal';

interface MenuViewProps {
  state: AppState;
  onSyncCostsFromRecipes: () => void;
  onUpdatePrice: (id: string, priceUsd: number) => void;
  onUploadPhoto: (id: string, base64: string) => void;
  onRemovePhoto: (id: string) => void;
  onAddCatalogItem: (item: CatalogItem) => void;
  onToast: (msg: string, kind?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const MenuView: React.FC<MenuViewProps> = ({
  state,
  onSyncCostsFromRecipes,
  onUpdatePrice,
  onUploadPhoto,
  onRemovePhoto,
  onAddCatalogItem,
  onToast,
}) => {
  const [filterCat, setFilterCat] = useState<'Todos' | 'Galletas' | 'Roles' | 'Combos'>('Todos');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const fileRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [showProdModal, setShowProdModal] = useState(false);
  const [prodName, setProdName] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodCat, setProdCat] = useState<'Galletas' | 'Roles'>('Galletas');
  const [prodPrice, setProdPrice] = useState('2.5');
  const [prodCost, setProdCost] = useState('1.1');

  const [showComboModal, setShowComboModal] = useState(false);
  const [comboName, setComboName] = useState('');
  const [comboDesc, setComboDesc] = useState('');
  const [comboPrice, setComboPrice] = useState('5.0');
  const [comboParts, setComboParts] = useState<Record<string, number>>({});

  const [showWaModal, setShowWaModal] = useState(false);

  const waMenuText = [
    '*MENU KE RIKURA · Club Horno & Cancha*',
    `Tasa ref.: ${state.bcv.toFixed(0)} Bs/$`,
    '',
    ...state.catalog.map(
      (c) => `• *${c.name}* — ${fmtUSD(c.priceUsd)} (${fmtBs(c.priceUsd * state.bcv)})`
    ),
    '',
    'Haz tu pedido aqui: https://sebasen2204.github.io/kerikura.github.io/',
  ].join('\n');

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
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowProdModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cereza hover:bg-cereza/90 text-tiza px-3.5 py-2 text-xs font-semibold cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Nuevo producto
          </button>
          <button
            type="button"
            onClick={() => { setComboParts({}); setShowComboModal(true); }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-naranja hover:bg-naranja/90 text-tiza px-3.5 py-2 text-xs font-semibold cursor-pointer"
          >
            <PackagePlus className="h-3.5 w-3.5" />
            Nuevo combo
          </button>
          <button
            type="button"
            onClick={() => setShowWaModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] hover:bg-[#1ebe5a] text-cacao px-3.5 py-2 text-xs font-bold cursor-pointer"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            Menú WhatsApp
          </button>
          <button
            type="button"
            onClick={onSyncCostsFromRecipes}
            className="inline-flex items-center gap-2 rounded-lg bg-cacao hover:bg-cacao/90 text-dorado px-4 py-2 text-xs font-semibold shadow-sm cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Recalcular costos
          </button>
        </div>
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

      {/* Nuevo Producto Modal */}
      <Modal
        open={showProdModal}
        title="Nuevo producto en el Menú"
        onClose={() => setShowProdModal(false)}
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!prodName.trim()) return;
            onAddCatalogItem({
              id: `prod_${Date.now().toString().slice(-6)}`,
              name: prodName.trim(),
              desc: prodDesc.trim() || 'Recién horneado artesanal',
              priceUsd: Math.max(0.25, parseFloat(prodPrice) || 2.5),
              costUsd: Math.max(0, parseFloat(prodCost) || 1.0),
              isCombo: false,
              accentBg: prodCat === 'Roles' ? '#2C1816' : '#FCBF49',
              category: prodCat,
            });
            setProdName('');
            setProdDesc('');
            setShowProdModal(false);
          }}
          className="space-y-3"
        >
          <input
            type="text"
            required
            value={prodName}
            onChange={(e) => setProdName(e.target.value)}
            placeholder="Nombre del producto"
            className="w-full rounded-lg border border-cacao/20 px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={prodDesc}
            onChange={(e) => setProdDesc(e.target.value)}
            placeholder="Descripción corta"
            className="w-full rounded-lg border border-cacao/20 px-3 py-2 text-xs"
          />
          <div className="grid grid-cols-3 gap-2">
            <select
              value={prodCat}
              onChange={(e) => setProdCat(e.target.value as 'Galletas' | 'Roles')}
              className="rounded-lg border border-cacao/20 px-2 py-2 text-xs"
            >
              <option value="Galletas">Galletas</option>
              <option value="Roles">Roles</option>
            </select>
            <input
              type="number"
              step="0.25"
              value={prodPrice}
              onChange={(e) => setProdPrice(e.target.value)}
              placeholder="Precio USD"
              className="rounded-lg border border-cacao/20 px-2 py-2 text-xs"
            />
            <input
              type="number"
              step="0.05"
              value={prodCost}
              onChange={(e) => setProdCost(e.target.value)}
              placeholder="Costo USD"
              className="rounded-lg border border-cacao/20 px-2 py-2 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowProdModal(false)} className="px-3 py-2 rounded-lg border border-cacao/20 text-xs font-semibold cursor-pointer">
              Cancelar
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-cereza text-tiza text-xs font-semibold cursor-pointer">
              Agregar al Menú
            </button>
          </div>
        </form>
      </Modal>

      {/* Nuevo Combo Modal */}
      <Modal
        open={showComboModal}
        title="Nuevo combo"
        subtitle="Elige qué productos incluye"
        onClose={() => setShowComboModal(false)}
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!comboName.trim()) return;
            const components = Object.entries(comboParts)
              .filter(([, q]) => q > 0)
              .map(([catalogId, qty]) => ({ catalogId, qty }));
            const costSum = components.reduce((acc, comp) => {
              const ref = state.catalog.find((c) => c.id === comp.catalogId);
              return acc + (ref ? ref.costUsd * comp.qty : 0);
            }, 0);
            onAddCatalogItem({
              id: `combo_${Date.now().toString().slice(-6)}`,
              name: comboName.trim(),
              desc: comboDesc.trim() || 'Combo especial Ke Rikura',
              priceUsd: Math.max(0.5, parseFloat(comboPrice) || 5),
              costUsd: Math.round(costSum * 100) / 100,
              isCombo: true,
              comboComponents: components,
              accentBg: '#2D6A4F',
              category: 'Combos',
            });
            setComboName('');
            setComboDesc('');
            setComboParts({});
            setShowComboModal(false);
          }}
          className="space-y-3"
        >
          <input
            type="text"
            required
            value={comboName}
            onChange={(e) => setComboName(e.target.value)}
            placeholder="Nombre del combo (ej: Caja Cancha)"
            className="w-full rounded-lg border border-cacao/20 px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={comboDesc}
            onChange={(e) => setComboDesc(e.target.value)}
            placeholder="Descripción"
            className="w-full rounded-lg border border-cacao/20 px-3 py-2 text-xs"
          />
          <div className="space-y-1.5 max-h-44 overflow-y-auto">
            {state.catalog.filter((c) => !c.isCombo).map((c) => (
              <div key={c.id} className="flex items-center justify-between text-xs border border-cacao/10 rounded-lg px-2.5 py-1.5">
                <span className="font-semibold truncate">{c.name}</span>
                <input
                  type="number"
                  min={0}
                  value={comboParts[c.id] ?? 0}
                  onChange={(e) =>
                    setComboParts((prev) => ({ ...prev, [c.id]: Math.max(0, parseInt(e.target.value, 10) || 0) }))
                  }
                  className="w-14 rounded border border-cacao/20 px-1.5 py-0.5 text-right font-bold"
                />
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between gap-2 text-xs">
            <label className="inline-flex items-center gap-1.5 font-semibold">
              Precio USD:
              <input
                type="number"
                step="0.25"
                value={comboPrice}
                onChange={(e) => setComboPrice(e.target.value)}
                className="w-20 rounded border border-cacao/20 px-2 py-1 text-right font-bold"
              />
            </label>
            <button type="submit" className="px-4 py-2 rounded-lg bg-naranja text-tiza text-xs font-semibold cursor-pointer">
              Crear combo
            </button>
          </div>
        </form>
      </Modal>

      {/* Menú WhatsApp Modal */}
      <Modal
        open={showWaModal}
        title="Menú listo para WhatsApp"
        subtitle="Copia y pégalo en tus estados o chats"
        onClose={() => setShowWaModal(false)}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-3">
          <textarea
            readOnly
            rows={10}
            value={waMenuText}
            className="w-full rounded-xl border border-cacao/20 bg-crema/50 p-3 text-xs font-mono text-cacao"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(waMenuText);
                onToast('Menú copiado para WhatsApp', 'success');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#25D366] text-cacao text-xs font-bold cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              Copiar Menú
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
