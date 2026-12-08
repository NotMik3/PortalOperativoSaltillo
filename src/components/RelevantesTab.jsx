import React, { useState } from 'react';
import {
  Megaphone,
  Plus,
  Trash2,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Info,
} from 'lucide-react';

const PRIORITIES = [
  { id: 'alta', label: 'Alta / Crítico', badge: 'bg-red-600 text-white' },
  { id: 'media', label: 'Media / Seguimiento', badge: 'bg-amber-500 text-slate-900' },
  { id: 'informativo', label: 'Informativo', badge: 'bg-sky-600 text-white' },
];

export default function RelevantesTab({
  relevantesList = [],
  onAddRelevante,
  onToggleRelevante,
  onDeleteRelevante,
}) {
  const [titulo, setTitulo] = useState('');
  const [detalle, setDetalle] = useState('');
  const [prioridad, setPrioridad] = useState('alta');
  const [responsable, setResponsable] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!titulo.trim()) return;
    if (onAddRelevante) {
      onAddRelevante({
        id: `rel-${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        titulo: titulo.trim(),
        detalle: detalle.trim(),
        prioridad,
        responsable: responsable.trim(),
        activo: true,
        createdAt: new Date().toISOString(),
      });
    }
    setTitulo('');
    setDetalle('');
    setResponsable('');
  };

  const activos = relevantesList.filter((r) => r.activo !== false);
  const cerrados = relevantesList.filter((r) => r.activo === false);

  return (
    <div className="space-y-5">
      {/* Encabezado */}
      <div className="rounded-xl overflow-hidden shadow-sm border border-slate-200 dark:border-slate-800">
        <div className="bg-oxxoRed text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
            <Megaphone className="w-4 h-4 text-oxxoYellow" />
            <span>Coordinación · Temas Relevantes para Dashboard</span>
          </div>
          <div className="text-xs font-bold">
            Activos en Dashboard: <span className="text-oxxoYellow">{activos.length}</span>
          </div>
        </div>
      </div>

      {/* Formulario de alta */}
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3"
      >
        <div className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-100">
          Dar de alta tema relevante
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 text-xs">
          <input
            type="text"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder="Título del tema relevante (ej. Auditoría inventario Refri 14:00 hrs)..."
            className="md:col-span-5 px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-oxxoRed"
          />

          <input
            type="text"
            value={detalle}
            onChange={(e) => setDetalle(e.target.value)}
            placeholder="Detalle / acción o instrucción..."
            className="md:col-span-3 px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-oxxoRed"
          />

          <select
            value={prioridad}
            onChange={(e) => setPrioridad(e.target.value)}
            className="md:col-span-2 px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 font-bold"
          >
            {PRIORITIES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>

          <button
            type="submit"
            className="md:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg font-extrabold bg-oxxoRed hover:bg-red-700 text-white transition shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Publicar
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <input
            type="text"
            value={responsable}
            onChange={(e) => setResponsable(e.target.value)}
            placeholder="Responsable / área (opcional)..."
            className="w-full sm:w-72 px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-oxxoRed"
          />
        </div>
      </form>

      {/* Lista de temas relevantes activos */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="bg-oxxoDark text-white px-4 py-2.5 text-xs font-bold flex items-center justify-between">
          <span>Temas Relevantes Activos ({activos.length})</span>
          <span className="text-slate-300 text-[11px]">Visibles automáticamente en el Dashboard</span>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {activos.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              No hay temas relevantes activos. Da de alta uno arriba para proyectarlo en el Dashboard.
            </div>
          ) : (
            activos.map((item) => {
              const pObj = PRIORITIES.find((p) => p.id === item.prioridad) || PRIORITIES[1];
              const PIcon = item.prioridad === 'alta' ? AlertTriangle : item.prioridad === 'informativo' ? Info : Clock;
              return (
                <div
                  key={item.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${pObj.badge}`}>
                        <PIcon className="w-3 h-3" />
                        {pObj.label}
                      </span>
                      <span className="text-sm font-black text-slate-900 dark:text-white">
                        {item.titulo}
                      </span>
                      {item.responsable && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {item.responsable}
                        </span>
                      )}
                    </div>
                    {item.detalle && (
                      <p className="text-xs text-slate-600 dark:text-slate-300">{item.detalle}</p>
                    )}
                    <div className="text-[10px] text-slate-400">
                      Registrado: {new Date(item.createdAt).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' })}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleRelevante && onToggleRelevante(item.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Cerrar / Ocultar
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRelevante && onDeleteRelevante(item.id)}
                      title="Eliminar"
                      className="p-2 text-slate-400 hover:text-red-600 rounded-lg transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Historial de cerrados */}
      {cerrados.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden opacity-85">
          <div className="bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 px-4 py-2 text-xs font-bold">
            Temas Cerrados ({cerrados.length})
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
            {cerrados.map((item) => (
              <div key={item.id} className="px-4 py-2.5 flex items-center justify-between gap-2">
                <span className="line-through text-slate-500">{item.titulo}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleRelevante && onToggleRelevante(item.id)}
                    className="text-oxxoRed font-bold hover:underline"
                  >
                    Reactivar
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteRelevante && onDeleteRelevante(item.id)}
                    className="text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
