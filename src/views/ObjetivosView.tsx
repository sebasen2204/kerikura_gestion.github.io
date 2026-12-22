import React, { useMemo, useState } from 'react';
import { Check, Edit3, Plus, Trash2 } from 'lucide-react';
import { AppState, Objetivo, ObjetivoCategory, ObjetivoPriority } from '../types';
import { getTodayISO } from '../data/defaultState';
import { Modal } from '../components/Modal';

interface ObjetivosViewProps {
  state: AppState;
  onSaveObjetivo: (obj: Objetivo) => void;
  onToggleObjetivo: (id: string) => void;
  onDeleteObjetivo: (id: string) => void;
}

const CATEGORIES: ObjetivoCategory[] = [
  'Marca y Redes',
  'Finanzas y Precios',
  'Operaciones',
];

export const ObjetivosView: React.FC<ObjetivosViewProps> = ({
  state,
  onSaveObjetivo,
  onToggleObjetivo,
  onDeleteObjetivo,
}) => {
  const [catFilter, setCatFilter] = useState<'Todas' | ObjetivoCategory>('Todas');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Objetivo | null>(null);

  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [category, setCategory] = useState<ObjetivoCategory>('Marca y Redes');
  const [priority, setPriority] = useState<ObjetivoPriority>('Alta');
  const [dueDate, setDueDate] = useState(getTodayISO());

  const visible = useMemo(
    () =>
      catFilter === 'Todas'
        ? state.objetivos
        : state.objetivos.filter((o) => o.category === catFilter),
    [state.objetivos, catFilter]
  );

  const doneCount = state.objetivos.filter((o) => o.done).length;
  const pct =
    state.objetivos.length > 0
      ? Math.round((doneCount / state.objetivos.length) * 100)
      : 0;

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setDesc('');
    setCategory('Marca y Redes');
    setPriority('Alta');
    setDueDate(getTodayISO());
    setShowModal(true);
  };

  const openEdit = (obj: Objetivo) => {
    setEditing(obj);
    setTitle(obj.title);
    setDesc(obj.desc);
    setCategory(obj.category);
    setPriority(obj.priority);
    setDueDate(obj.dueDate);
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSaveObjetivo({
      id: editing?.id ?? `obj_${Date.now().toString().slice(-5)}`,
      title: title.trim(),
      desc: desc.trim(),
      category,
      priority,
      dueDate,
      done: editing?.done ?? false,
      createdAt: editing?.createdAt ?? getTodayISO(),
    });
    setShowModal(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-cacao">
            Objetivos y Tareas
          </h2>
          <p className="text-xs text-cacao/65 tabular-nums">
            Progreso global: {doneCount} de {state.objetivos.length} completados ({pct}%)
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-lg bg-cereza hover:bg-cereza/90 text-tiza px-4 py-2 text-xs sm:text-sm font-semibold shadow-sm cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Nuevo objetivo
        </button>
      </div>

      {/* Progress Bar */}
      <div className="h-2.5 w-full rounded-full bg-cacao/10 overflow-hidden">
        <div
          className="h-full rounded-full bg-cancha transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Category Filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {(['Todas', ...CATEGORIES] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCatFilter(cat)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              catFilter === cat
                ? 'bg-cacao text-dorado'
                : 'bg-white border border-cacao/15 text-cacao/75 hover:bg-dorado/20'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Tasks List */}
      <div className="space-y-3">
        {visible.length === 0 ? (
          <div className="rounded-2xl bg-white border border-cacao/10 p-8 text-center text-sm text-cacao/65">
            No hay objetivos en esta categoría.
          </div>
        ) : (
          visible.map((obj) => {
            const prioColor =
              obj.priority === 'Alta'
                ? 'text-cereza'
                : obj.priority === 'Media'
                  ? 'text-naranja'
                  : 'text-cancha';

            return (
              <article
                key={obj.id}
                className={`rounded-2xl border p-4 shadow-sm flex items-start justify-between gap-3 transition-colors ${
                  obj.done ? 'bg-cancha/5 border-cancha/25' : 'bg-white border-cacao/10'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => onToggleObjetivo(obj.id)}
                    aria-label={`Marcar objetivo ${obj.title}`}
                    className={`mt-0.5 h-5 w-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer ${
                      obj.done ? 'bg-cancha border-cancha text-tiza' : 'bg-white border-cacao/30'
                    }`}
                  >
                    {obj.done && <Check className="h-3.5 w-3.5" />}
                  </button>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-cacao/60">
                      {obj.category} ·{' '}
                      <span className={`font-semibold ${prioColor}`}>
                        Prioridad {obj.priority}
                      </span>{' '}
                      · Meta {obj.dueDate}
                    </p>
                    <h3
                      className={`font-display text-base font-bold text-cacao mt-0.5 ${
                        obj.done ? 'line-through opacity-60' : ''
                      }`}
                    >
                      {obj.title}
                    </h3>
                    {obj.desc && (
                      <p className="text-xs text-cacao/75 mt-1 leading-relaxed">{obj.desc}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(obj)}
                    aria-label={`Editar ${obj.title}`}
                    className="p-1.5 rounded-lg text-cacao/55 hover:bg-dorado/20 hover:text-cacao cursor-pointer"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteObjetivo(obj.id)}
                    aria-label={`Eliminar ${obj.title}`}
                    className="p-1.5 rounded-lg text-cacao/45 hover:bg-cereza/15 hover:text-cereza cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            );
          })
        )}
      </div>

      <Modal
        open={showModal}
        onClose={() => setShowModal(false)}
        title={editing ? 'Editar objetivo' : 'Nuevo objetivo'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold mb-1" htmlFor="obj-title">Título *</label>
            <input
              id="obj-title"
              required
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1" htmlFor="obj-desc">Descripción</label>
            <textarea
              id="obj-desc"
              rows={3}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1" htmlFor="obj-cat">Categoría</label>
              <select
                id="obj-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as ObjetivoCategory)}
                className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1" htmlFor="obj-prio">Prioridad</label>
              <select
                id="obj-prio"
                value={priority}
                onChange={(e) => setPriority(e.target.value as ObjetivoPriority)}
                className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm"
              >
                <option value="Alta">Alta</option>
                <option value="Media">Media</option>
                <option value="Baja">Baja</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1" htmlFor="obj-due">Fecha límite</label>
            <input
              id="obj-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-lg border border-cacao/20 bg-white px-3 py-2 text-sm tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-xs font-semibold rounded-lg border border-cacao/20 cursor-pointer">
              Cancelar
            </button>
            <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-lg bg-cancha text-tiza cursor-pointer">
              Guardar objetivo
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
