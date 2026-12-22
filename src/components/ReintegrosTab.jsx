import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  RotateCcw,
  RefreshCw,
  UploadCloud,
  FileSpreadsheet,
  AlertCircle,
  Download,
  XCircle,
  Plus,
  Trash2,
  Clock,
  Search,
  CheckSquare,
} from 'lucide-react';
import { calcElapsedFromDate } from '../utils/reintegrosProcessor';

const AREA_KEYS = [
  { key: 'cajas', label: 'Cajas' },
  { key: 'piezas', label: 'Piezas' },
  { key: 'refri', label: 'Refri' },
];

function normalizeRowAreas(r) {
  const isAllDone = String(r?.estatus || '').trim().toUpperCase() === 'REINTEGRADA';
  return {
    cajas: Boolean(r?.areas?.cajas ?? isAllDone),
    piezas: Boolean(r?.areas?.piezas ?? isAllDone),
    refri: Boolean(r?.areas?.refri ?? isAllDone),
  };
}

function getPendingAreasLabel(areasObj) {
  const pending = AREA_KEYS.filter((a) => !areasObj[a.key]).map((a) => a.label);
  return pending.length > 0 ? pending.join(', ') : 'Completo (3/3)';
}

export default function ReintegrosTab({
  reintegroData = { rows: [], sourceFile: '', updatedAt: '' },
  onUpdateReintegros,
  onFileLoaded,
  onPickWithHandle,
  onRefreshFromDisk,
  onClearExcel,
  error = '',
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [search, setSearch] = useState('');

  const [newRetek, setNewRetek] = useState('');
  const [newTienda, setNewTienda] = useState('');
  const [newFecha, setNewFecha] = useState(() => new Date().toISOString().slice(0, 10));
  const [newMotivo, setNewMotivo] = useState('');
  const [newComentario, setNewComentario] = useState('');

  const rows = Array.isArray(reintegroData?.rows) ? reintegroData.rows : [];

  const enrichedRows = useMemo(() => {
    return rows
      .map((r) => {
        const elapsed = calcElapsedFromDate(r.fechaPendiente, r.horaPendiente);
        const areas = normalizeRowAreas(r);
        const pendingAreas = AREA_KEYS.filter((a) => !areas[a.key]).map((a) => a.label);
        const allDone = pendingAreas.length === 0;
        return { ...r, elapsed, areas, pendingAreas, allDone };
      })
      .sort((a, b) => {
        if (a.allDone !== b.allDone) return a.allDone ? 1 : -1;
        return (b.elapsed.hours || 0) - (a.elapsed.hours || 0);
      });
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return enrichedRows;
    return enrichedRows.filter(
      (r) =>
        String(r.retek || '').toLowerCase().includes(q) ||
        String(r.tienda || '').toLowerCase().includes(q) ||
        String(r.motivo || '').toLowerCase().includes(q) ||
        String(r.comentario || '').toLowerCase().includes(q) ||
        getPendingAreasLabel(r.areas).toLowerCase().includes(q)
    );
  }, [enrichedRows, search]);

  const handleAddManual = (e) => {
    e.preventDefault();
    if (!newRetek.trim() && !newTienda.trim()) return;
    if (!onUpdateReintegros) return;
    const item = {
      id: `rein-m-${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      retek: newRetek.trim(),
      tienda: newTienda.trim(),
      fechaPendiente: newFecha,
      horaPendiente: '',
      motivo: newMotivo.trim(),
      estatus: 'PENDIENTE',
      areas: { cajas: false, piezas: false, refri: false },
      responsable: '',
      comentario: newComentario.trim(),
    };
    onUpdateReintegros((prev) => ({
      ...(prev || { rows: [], sourceFile: '' }),
      rows: [item, ...(prev?.rows || [])],
      updatedAt: new Date().toISOString(),
    }));
    setNewRetek('');
    setNewTienda('');
    setNewMotivo('');
    setNewComentario('');
  };

  const handleUpdateRow = (id, patch) => {
    if (!onUpdateReintegros) return;
    onUpdateReintegros((prev) => ({
      ...prev,
      rows: (prev?.rows || []).map((r) => (r.id === id ? { ...r, ...patch } : r)),
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleToggleArea = (row, areaKey) => {
    const currentAreas = normalizeRowAreas(row);
    const nextAreas = { ...currentAreas, [areaKey]: !currentAreas[areaKey] };
    const allChecked = nextAreas.cajas && nextAreas.piezas && nextAreas.refri;
    handleUpdateRow(row.id, {
      areas: nextAreas,
      estatus: allChecked ? 'REINTEGRADA' : 'PENDIENTE',
    });
  };

  const handleDeleteRow = (id) => {
    if (!onUpdateReintegros) return;
    onUpdateReintegros((prev) => ({
      ...prev,
      rows: (prev?.rows || []).filter((r) => r.id !== id),
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();
    const sheetData = enrichedRows.map((r) => ({
      RETEK: r.retek,
      TIENDA: r.tienda,
      FECHA: r.fechaPendiente,
      TIEMPO_PENDIENTE: r.elapsed.label,
      CAJAS_REINTEGRADO: r.areas.cajas ? 'SI' : 'NO',
      PIEZAS_REINTEGRADO: r.areas.piezas ? 'SI' : 'NO',
      REFRI_REINTEGRADO: r.areas.refri ? 'SI' : 'NO',
      FALTA_POR_REINTEGRAR: getPendingAreasLabel(r.areas),
      MOTIVO: r.motivo,
      ESTATUS: r.allDone ? 'REINTEGRADA' : 'PENDIENTE',
      COMENTARIO: r.comentario,
    }));
    const ws = XLSX.utils.json_to_sheet(
      sheetData.length > 0
        ? sheetData
        : [
            {
              RETEK: '',
              TIENDA: '',
              FECHA: new Date().toISOString().slice(0, 10),
              CAJAS_REINTEGRADO: 'NO',
              PIEZAS_REINTEGRADO: 'NO',
              REFRI_REINTEGRADO: 'NO',
              FALTA_POR_REINTEGRAR: 'Cajas, Piezas, Refri',
              MOTIVO: '',
              ESTATUS: 'PENDIENTE',
              COMENTARIO: '',
            },
          ]
    );
    XLSX.utils.book_append_sheet(wb, ws, 'REINTEGROS');
    const today = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `Tiendas_Pendientes_Reintegrar_${today}.xlsx`);
  };

  const pendingCount = enrichedRows.filter((r) => !r.allDone).length;

  return (
    <div className="space-y-5">
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,.xlsm,.csv"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.[0] && onFileLoaded) {
            onFileLoaded(e.target.files[0]);
            e.target.value = '';
          }
        }}
      />

      {/* Barra superior */}
      <div className="rounded-xl overflow-hidden shadow-sm border border-slate-200 dark:border-slate-800">
        <div className="bg-oxxoRed text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
            <RotateCcw className="w-4 h-4 text-oxxoYellow" />
            <span>Tiendas Pendientes por Reintegrar ({pendingCount} pendientes / {rows.length} total)</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onRefreshFromDisk && (
              <button
                type="button"
                onClick={() => onRefreshFromDisk(inputRef)}
                title="Actualizar Excel desde su última ubicación"
                aria-label="Actualizar Excel"
                className="group hidden md:inline-flex items-center gap-0 hover:gap-1.5 bg-oxxoYellow text-slate-900 hover:opacity-90 text-xs font-extrabold px-2.5 py-2 rounded-lg transition-all shadow-sm"
              >
                <RefreshCw className="w-4 h-4 shrink-0" />
                <span className="max-w-0 overflow-hidden opacity-0 group-hover:max-w-xs group-hover:opacity-100 transition-all duration-200 whitespace-nowrap">Actualizar</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleExportExcel}
              title="Exportar listado a Excel"
              aria-label="Exportar Excel"
              className="group hidden md:inline-flex items-center gap-0 hover:gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-2.5 py-2 rounded-lg transition-all shadow-sm"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span className="max-w-0 overflow-hidden opacity-0 group-hover:max-w-xs group-hover:opacity-100 transition-all duration-200 whitespace-nowrap">Exportar Excel</span>
            </button>

            {onClearExcel && (
              <button
                type="button"
                onClick={onClearExcel}
                title="Quitar Excel / Reiniciar listado"
                aria-label="Quitar Excel"
                className="group hidden md:inline-flex items-center gap-0 hover:gap-1.5 bg-black/25 hover:bg-black/40 text-white text-xs font-bold px-2.5 py-2 rounded-lg transition-all"
              >
                <XCircle className="w-4 h-4 shrink-0" />
                <span className="max-w-0 overflow-hidden opacity-0 group-hover:max-w-xs group-hover:opacity-100 transition-all duration-200 whitespace-nowrap">Quitar Excel</span>
              </button>
            )}
          </div>
        </div>

        <div className="bg-oxxoDark text-white px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span>
            Archivo: <strong className="text-oxxoYellow">{reintegroData?.sourceFile || 'Captura manual / sin archivo'}</strong>
          </span>
          <span className="text-slate-300">
            Marca <strong>Cajas</strong>, <strong>Piezas</strong> y <strong>Refri</strong> conforme se reintegren por RETEK
          </span>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 px-4 py-3 rounded-lg text-xs font-semibold">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-oxxoRed" />
          <span>{error}</span>
        </div>
      )}

      {/* Alta manual rápida */}
      <form
        onSubmit={handleAddManual}
        className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3"
      >
        <div className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">
          Agregar tienda pendiente por reintegrar (Cajas · Piezas · Refri)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
          <input
            type="text"
            value={newRetek}
            onChange={(e) => setNewRetek(e.target.value)}
            placeholder="RETEK"
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-bold"
          />
          <input
            type="text"
            value={newTienda}
            onChange={(e) => setNewTienda(e.target.value)}
            placeholder="Nombre de tienda"
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold"
          />
          <input
            type="date"
            value={newFecha}
            onChange={(e) => setNewFecha(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
          />
          <input
            type="text"
            value={newMotivo}
            onChange={(e) => setNewMotivo(e.target.value)}
            placeholder="Motivo"
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <input
            type="text"
            value={newComentario}
            onChange={(e) => setNewComentario(e.target.value)}
            placeholder="Comentario"
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Agregar
          </button>
        </div>
      </form>

      {/* Zona de carga Excel */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files?.[0] && onFileLoaded) onFileLoaded(e.dataTransfer.files[0]);
        }}
        onClick={() => (onPickWithHandle ? onPickWithHandle(inputRef) : inputRef.current?.click())}
        className={`hidden md:block cursor-pointer border-2 border-dashed rounded-xl p-5 text-center transition bg-white dark:bg-slate-900 ${
          dragging
            ? 'border-oxxoRed bg-red-50/70 dark:bg-red-950/30'
            : 'border-slate-300 dark:border-slate-700 hover:border-oxxoRed'
        }`}
      >
        <UploadCloud className="w-6 h-6 mx-auto text-oxxoRed mb-1.5" />
        <p className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
          Arrastra o haz clic para cargar el archivo Excel de tiendas por reintegrar
        </p>
      </div>

      {/* Tabla con control por área (Cajas, Piezas, Refri) y faltante por RETEK */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
            Seguimiento de reintegro por área y RETEK ({filteredRows.length})
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar RETEK, tienda o área..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
              <tr>
                <th className="py-2.5 px-3 font-bold">RETEK</th>
                <th className="py-2.5 px-3 font-bold">Tienda</th>
                <th className="py-2.5 px-3 font-bold">Áreas reintegradas (tacha)</th>
                <th className="py-2.5 px-3 font-bold">Falta por reintegrar</th>
                <th className="py-2.5 px-3 font-bold text-center">Tiempo</th>
                <th className="py-2.5 px-3 font-bold">Comentario</th>
                <th className="py-2.5 px-3 font-bold text-center">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No hay tiendas pendientes por reintegrar registradas.
                  </td>
                </tr>
              ) : (
                filteredRows.map((r) => (
                  <tr
                    key={r.id}
                    className={`transition ${
                      r.allDone
                        ? 'bg-emerald-50/40 dark:bg-emerald-950/15 opacity-80'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <td className="py-2.5 px-3 font-mono font-black text-slate-900 dark:text-white whitespace-nowrap">
                      <span className={r.allDone ? 'line-through text-slate-400' : ''}>
                        {r.retek || '—'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-100">
                      <span className={r.allDone ? 'line-through text-slate-400' : ''}>
                        {r.tienda || '—'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {AREA_KEYS.map((ak) => {
                          const checked = Boolean(r.areas?.[ak.key]);
                          return (
                            <label
                              key={`${r.id}-${ak.key}`}
                              className={`cursor-pointer inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-extrabold select-none transition ${
                                checked
                                  ? 'bg-emerald-100 dark:bg-emerald-950/60 border-emerald-500 text-emerald-900 dark:text-emerald-200'
                                  : 'bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-oxxoRed'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => handleToggleArea(r, ak.key)}
                                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                              />
                              <span className={checked ? 'line-through opacity-75' : ''}>
                                {ak.label}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {r.allDone ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-600 text-white">
                          <CheckSquare className="w-3 h-3" />
                          Reintegrado completo
                        </span>
                      ) : (
                        <span className="inline-block px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-800">
                          Falta: {r.pendingAreas.join(' · ')}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono text-[10px] font-extrabold ${
                          !r.allDone && r.elapsed.days >= 3
                            ? 'bg-red-600 text-white animate-pulse'
                            : !r.allDone && r.elapsed.days >= 1
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <Clock className="w-2.5 h-2.5" />
                        {r.elapsed.label}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <input
                        type="text"
                        value={r.comentario || ''}
                        onChange={(e) => handleUpdateRow(r.id, { comentario: e.target.value })}
                        placeholder="Agregar nota..."
                        className="w-full min-w-[140px] px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                      />
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleDeleteRow(r.id)}
                        title="Eliminar registro"
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
