import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Store,
  DoorOpen,
  Search,
  Download,
  UserCheck,
  RefreshCw,
} from 'lucide-react';

export default function StoresTab({
  closedStores = [],
  openingsStores = [],
  onUpdateComment,
  onReloadExcelClick,
  fileName = '',
}) {
  const [subTab, setSubTab] = useState('cerradas'); // 'cerradas' | 'aperturas'
  const [search, setSearch] = useState('');
  const [notificadorFilter, setNotificadorFilter] = useState('TODOS');

  const notificadores = useMemo(() => {
    const names = new Set();
    closedStores.forEach((r) => {
      if (r.notifico) names.add(r.notifico);
    });
    openingsStores.forEach((r) => {
      if (r.notifico) names.add(r.notifico);
    });
    return ['TODOS', ...Array.from(names).sort((a, b) => a.localeCompare(b))];
  }, [closedStores, openingsStores]);

  const notificadorStats = useMemo(() => {
    if (notificadorFilter === 'TODOS') return null;
    const target = notificadorFilter.toLowerCase();
    const closedCount = closedStores.filter(
      (r) => String(r.notifico || '').toLowerCase() === target
    ).length;
    const openCount = openingsStores.filter(
      (r) => String(r.notifico || '').toLowerCase() === target
    ).length;
    return { closedCount, openCount };
  }, [notificadorFilter, closedStores, openingsStores]);

  const activeRows = subTab === 'cerradas' ? closedStores : openingsStores;

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeRows.filter((row) => {
      const matchesNotif =
        notificadorFilter === 'TODOS' ||
        String(row.notifico || '').toLowerCase() === notificadorFilter.toLowerCase();
      const matchesQuery =
        !q ||
        String(row.retek || '').toLowerCase().includes(q) ||
        String(row.tienda || '').toLowerCase().includes(q) ||
        String(row.notifico || '').toLowerCase().includes(q) ||
        String(row.comentario || '').toLowerCase().includes(q) ||
        String(row.estatus || '').toLowerCase().includes(q);
      return matchesNotif && matchesQuery;
    });
  }, [activeRows, search, notificadorFilter]);

  const handleExportStoresExcel = () => {
    const wb = XLSX.utils.book_new();

    const wsClosed = XLSX.utils.json_to_sheet(
      closedStores.map((r) => ({
        RETEK: r.retek,
        TIENDA: r.tienda,
        'FECHA DE AVISO': r.fechaAviso,
        NOTIFICO: r.notifico,
        COMENTARIO: r.comentario,
      }))
    );

    const wsOpen = XLSX.utils.json_to_sheet(
      openingsStores.map((r) => ({
        RETEK: r.retek,
        TIENDA: r.tienda,
        'FECHA AVISO': r.fechaAviso,
        NOTIFICO: r.notifico,
        'FECHA DE APERTURA': r.fechaApertura,
        ESTATUS: r.estatus,
        COMENTARIOS: r.comentario,
      }))
    );

    XLSX.utils.book_append_sheet(wb, wsClosed, 'TIENDAS CERRADAS');
    XLSX.utils.book_append_sheet(wb, wsOpen, 'APERTURAS');
    const today = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `Tiendas_Cerradas_Aperturas_${today}.xlsx`);
  };

  const hasData = closedStores.length > 0 || openingsStores.length > 0;

  return (
    <div className="space-y-4">
      {/* Barra superior: Sub-pestañas + Acciones desde Excel */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('cerradas')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition ${
              subTab === 'cerradas'
                ? 'bg-oxxoRed text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Store className="w-4 h-4" />
            1. Tiendas Cerradas ({closedStores.length})
          </button>

          <button
            type="button"
            onClick={() => setSubTab('aperturas')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition ${
              subTab === 'aperturas'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <DoorOpen className="w-4 h-4" />
            2. Aperturas ({openingsStores.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {fileName && (
            <span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-2.5 py-1 rounded">
              Fuente: {fileName}
            </span>
          )}
          <button
            type="button"
            onClick={onReloadExcelClick}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Actualizar desde Excel
          </button>
          {hasData && (
            <button
              type="button"
              onClick={handleExportStoresExcel}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar Excel
            </button>
          )}
        </div>
      </div>

      {/* Filtros: Buscador por RETEK/Tienda y persona que notifica */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por RETEK, tienda o comentario..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-oxxoRed"
            />
          </div>

          <div className="inline-flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-slate-500" />
            <select
              value={notificadorFilter}
              onChange={(e) => setNotificadorFilter(e.target.value)}
              aria-label="Filtrar por quien notificó"
              className="text-xs font-semibold border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-800 focus:outline-none focus:border-oxxoRed"
            >
              {notificadores.map((name) => (
                <option key={name} value={name}>
                  {name === 'TODOS' ? 'Notificó: Todos' : `Notificó: ${name}`}
                </option>
              ))}
            </select>
          </div>
        </div>

        {notificadorStats && (
          <div className="text-xs bg-amber-50 border border-amber-200 text-amber-900 px-3 py-1.5 rounded-lg font-semibold">
            {notificadorFilter}: <strong>{notificadorStats.closedCount}</strong> en cerradas ·{' '}
            <strong>{notificadorStats.openCount}</strong> en aperturas
          </div>
        )}
      </div>

      {/* Tabla directa sin agrupar por plaza */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-900 text-white uppercase tracking-wider text-[11px]">
                <th className="py-3 px-3 font-bold">RETEK</th>
                <th className="py-3 px-3 font-bold">Tienda</th>
                <th className="py-3 px-3 font-bold">Fecha de aviso</th>
                <th className="py-3 px-3 font-bold">Notificó</th>
                {subTab === 'aperturas' && (
                  <>
                    <th className="py-3 px-3 font-bold">Fecha apertura</th>
                    <th className="py-3 px-3 font-bold">Estatus</th>
                  </>
                )}
                <th className="py-3 px-3 font-bold min-w-[260px]">Comentario (editable)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={subTab === 'aperturas' ? 7 : 5}
                    className="py-10 px-4 text-center text-slate-500"
                  >
                    {hasData
                      ? 'No hay registros que coincidan con el filtro actual.'
                      : 'Sube tu archivo Excel (.xlsx) para cargar Tiendas Cerradas y Aperturas.'}
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50 transition">
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                      {row.retek || '—'}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-800">
                      <span>{row.tienda || '—'}</span>
                      {subTab === 'aperturas' && row.wasInClosedList && (
                        <span className="ml-2 inline-block bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-bold px-1.5 py-0.5 rounded">
                          Historial en cerradas
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                      {row.fechaAviso || '—'}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-800 whitespace-nowrap">
                      {row.notifico || '—'}
                    </td>
                    {subTab === 'aperturas' && (
                      <>
                        <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                          {row.fechaApertura || '—'}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                              String(row.estatus).toUpperCase() === 'ENTREGADA'
                                ? 'bg-emerald-100 text-emerald-800'
                                : String(row.estatus).toUpperCase() === 'PENDIENTE'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {row.estatus || '—'}
                          </span>
                        </td>
                      </>
                    )}
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        value={row.comentario || ''}
                        onChange={(e) => onUpdateComment(subTab, row.id, e.target.value)}
                        placeholder="Escribir comentario..."
                        className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-slate-50 focus:bg-white focus:outline-none focus:border-oxxoRed text-slate-800"
                      />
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
