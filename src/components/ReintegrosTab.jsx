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
} from 'lucide-react';
import { calcElapsedFromDate } from '../utils/reintegrosProcessor';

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
        return { ...r, elapsed };
      })
      .sort((a, b) => (b.elapsed.hours || 0) - (a.elapsed.hours || 0));
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return enrichedRows;
    return enrichedRows.filter(
      (r) =>
        String(r.retek || '').toLowerCase().includes(q) ||
        String(r.tienda || '').toLowerCase().includes(q) ||
        String(r.motivo || '').toLowerCase().includes(q) ||
        String(r.comentario || '').toLowerCase().includes(q)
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
      MOTIVO: r.motivo,
      ESTATUS: r.estatus,
      COMENTARIO: r.comentario,
    }));
    const ws = XLSX.utils.json_to_sheet(
      sheetData.length > 0
        ? sheetData
        : [{ RETEK: '', TIENDA: '', FECHA: new Date().toISOString().slice(0, 10), MOTIVO: '', ESTATUS: 'PENDIENTE', COMENTARIO: '' }]
    );
    XLSX.utils.book_append_sheet(wb, ws, 'REINTEGROS');
    const today = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `Tiendas_Pendientes_Reintegrar_${today}.xlsx`);
  };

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
            <span>Tiendas Pendientes por Reintegrar ({rows.length})</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onRefreshFromDisk && (
              <button
                type="button"
                onClick={() => onRefreshFromDisk(inputRef)}
                title="Actualizar desde Excel guardado"
                className="inline-flex items-center gap-1.5 bg-oxxoYellow text-slate-900 hover:opacity-90 text-xs font-extrabold px-3 py-2 rounded-lg transition shadow-sm"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh
              </button>
            )}

            <button
              type="button"
              onClick={() => (onPickWithHandle ? onPickWithHandle(inputRef) : inputRef.current?.click())}
              className="inline-flex items-center gap-1.5 bg-white text-oxxoRed hover:bg-red-50 text-xs font-bold px-3 py-2 rounded-lg transition shadow-sm"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              {reintegroData?.sourceFile ? 'Cambiar Excel' : 'Vincular Excel'}
            </button>

            {onClearExcel && (reintegroData?.sourceFile || rows.length > 0) && (
              <button
                type="button"
                onClick={onClearExcel}
                className="inline-flex items-center gap-1.5 bg-black/25 hover:bg-black/40 text-white text-xs font-bold px-3 py-2 rounded-lg transition"
              >
                <XCircle className="w-3.5 h-3.5" />
                Limpiar
              </button>
            )}

            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-2 rounded-lg transition shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar Excel
            </button>
          </div>
        </div>

        <div className="bg-oxxoDark text-white px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span>
            Archivo Excel:{' '}
            <strong className="text-oxxoYellow">
              {reintegroData?.sourceFile || 'Sin archivo vinculado (puedes vincular un Excel o agregar filas manualmente)'}
            </strong>
          </span>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar RETEK o tienda..."
              className="w-full bg-white text-slate-800 rounded-md pl-8 pr-3 py-1 text-xs focus:outline-none"
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 px-4 py-3 rounded-lg text-xs font-semibold">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-oxxoRed" />
          <span>{error}</span>
        </div>
      )}

      {/* Alta rápida manual */}
      <form
        onSubmit={handleAddManual}
        className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3"
      >
        <div className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-100">
          Agregar tienda pendiente por reintegrar
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
          <input
            type="text"
            value={newRetek}
            onChange={(e) => setNewRetek(e.target.value)}
            placeholder="RETEK"
            className="px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 focus:outline-none focus:border-oxxoRed"
          />
          <input
            type="text"
            value={newTienda}
            onChange={(e) => setNewTienda(e.target.value)}
            placeholder="Nombre de tienda"
            className="px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 focus:outline-none focus:border-oxxoRed"
          />
          <input
            type="date"
            value={newFecha}
            onChange={(e) => setNewFecha(e.target.value)}
            className="px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 font-mono focus:outline-none focus:border-oxxoRed"
          />
          <input
            type="text"
            value={newMotivo}
            onChange={(e) => setNewMotivo(e.target.value)}
            placeholder="Motivo"
            className="px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 focus:outline-none focus:border-oxxoRed"
          />
          <input
            type="text"
            value={newComentario}
            onChange={(e) => setNewComentario(e.target.value)}
            placeholder="Comentario"
            className="px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 focus:outline-none focus:border-oxxoRed"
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

      {/* Zona de arrastre de Excel */}
      {rows.length === 0 && (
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
          className={`cursor-pointer border-2 border-dashed rounded-xl p-8 text-center bg-white dark:bg-slate-900 transition ${
            dragging
              ? 'border-oxxoRed bg-red-50/60 dark:bg-red-950/30'
              : 'border-slate-300 dark:border-slate-700 hover:border-oxxoRed'
          }`}
        >
          <UploadCloud className="w-7 h-7 mx-auto text-oxxoRed mb-2" />
          <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
            Sube o arrastra aquí tu archivo Excel de Tiendas pendientes por reintegrar
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Columnas esperadas: <strong>RETEK</strong>, <strong>TIENDA</strong>, <strong>FECHA</strong>, <strong>MOTIVO</strong>, <strong>ESTATUS</strong>, <strong>COMENTARIO</strong>.
          </p>
        </div>
      )}

      {/* Tabla principal */}
      {rows.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto max-h-[65vh]">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-oxxoDark text-white sticky top-0 z-10">
                <tr>
                  <th className="py-2.5 px-3 font-bold">RETEK</th>
                  <th className="py-2.5 px-3 font-bold">Tienda</th>
                  <th className="py-2.5 px-3 font-bold">Fecha registro</th>
                  <th className="py-2.5 px-3 font-bold">Tiempo pendiente</th>
                  <th className="py-2.5 px-3 font-bold">Motivo</th>
                  <th className="py-2.5 px-3 font-bold">Estatus</th>
                  <th className="py-2.5 px-3 font-bold">Comentario</th>
                  <th className="py-2.5 px-3 font-bold text-center">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredRows.map((row) => {
                  const isCritical = row.elapsed.days >= 3;
                  const isWarn = row.elapsed.days >= 1 && row.elapsed.days < 3;
                  return (
                    <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="py-2 px-3 font-mono font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                        {row.retek || '—'}
                      </td>
                      <td className="py-2 px-3 font-semibold text-slate-800 dark:text-slate-100">
                        {row.tienda || '—'}
                      </td>
                      <td className="py-2 px-3 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {row.fechaPendiente || '—'}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded font-mono text-[11px] font-extrabold ${
                            isCritical
                              ? 'bg-red-600 text-white animate-pulse'
                              : isWarn
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-sky-100 text-sky-800'
                          }`}
                        >
                          <Clock className="w-3 h-3" />
                          {row.elapsed.label}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-slate-600 dark:text-slate-300">
                        {row.motivo || '—'}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <input
                          type="text"
                          value={row.estatus || ''}
                          onChange={(e) => handleUpdateRow(row.id, { estatus: e.target.value })}
                          className="w-28 px-2 py-1 text-xs font-bold rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          value={row.comentario || ''}
                          onChange={(e) => handleUpdateRow(row.id, { comentario: e.target.value })}
                          placeholder="Agregar comentario..."
                          className="w-full min-w-[180px] px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </td>
                      <td className="py-2 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(row.id)}
                          title="Quitar tienda"
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
