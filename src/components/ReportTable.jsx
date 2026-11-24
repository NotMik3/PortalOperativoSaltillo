import React, { useState, useMemo } from 'react';
import {
  Search,
  BarChart3,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Filter,
  CheckSquare,
  XCircle,
  Layers,
  Snowflake,
  Package,
  RefreshCw,
  Download,
  ListChecks,
} from 'lucide-react';
import { DEFAULT_COMMENTS_CATALOG } from '../utils/lneProcessor';

const BAR_COLORS = [
  'bg-oxxoRed',
  'bg-emerald-600',
  'bg-amber-500',
  'bg-sky-600',
  'bg-purple-600',
  'bg-rose-500',
  'bg-slate-700',
];

export default function ReportTable({
  title,
  rows,
  includeUda = false,
  commentsCatalog = DEFAULT_COMMENTS_CATALOG,
  onUpdateComment,
  onBulkUpdateComments,
  activeArea = 'piezas',
  onSelectArea,
  counts = { piezas: 0, refri: 0, cajas: 0 },
  onReloadExcelClick,
  onExportExcelClick,
  isGeneralShift = false,
}) {
  const [search, setSearch] = useState('');
  const [showSummary, setShowSummary] = useState(true);

  const [sortConfig, setSortConfig] = useState({
    key: 'sumaTotal',
    direction: 'desc',
  });

  const [colFilters, setColFilters] = useState({
    item: '',
    producto: '',
    pivote: '',
    paqexist: '',
    uda: '',
    comentario: '',
  });
  const [showColumnFilters, setShowColumnFilters] = useState(true);

  const [selectedIds, setSelectedIds] = useState(new Set());
  const [bulkComment, setBulkComment] = useState('');

  // Comentarios seleccionados para graficar (vacío por defecto hasta que el usuario elija cuáles graficar)
  const [selectedChartComments, setSelectedChartComments] = useState(new Set());

  const handleSort = (key) => {
    setSortConfig((prev) => {
      if (prev.key === key) {
        return { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' };
      }
      return { key, direction: key === 'sumaTotal' ? 'desc' : 'asc' };
    });
  };

  const handleColFilterChange = (col, value) => {
    setColFilters((prev) => ({ ...prev, [col]: value }));
  };

  const clearAllFilters = () => {
    setSearch('');
    setColFilters({
      item: '',
      producto: '',
      pivote: '',
      paqexist: '',
      uda: '',
      comentario: '',
    });
  };

  const hasActiveFilters =
    search.trim() !== '' || Object.values(colFilters).some((v) => v.trim() !== '');

  const processedRows = useMemo(() => {
    const q = search.trim().toLowerCase();

    const filtered = rows.filter((r) => {
      if (q) {
        const matchesGlobal =
          r.item.toLowerCase().includes(q) ||
          r.producto.toLowerCase().includes(q) ||
          r.pivote.toLowerCase().includes(q) ||
          (r.uda && r.uda.toLowerCase().includes(q)) ||
          (r.comentario && r.comentario.toLowerCase().includes(q));
        if (!matchesGlobal) return false;
      }

      if (colFilters.item && !r.item.toLowerCase().includes(colFilters.item.toLowerCase())) {
        return false;
      }
      if (
        colFilters.producto &&
        !r.producto.toLowerCase().includes(colFilters.producto.toLowerCase())
      ) {
        return false;
      }
      if (colFilters.pivote && !r.pivote.toLowerCase().includes(colFilters.pivote.toLowerCase())) {
        return false;
      }
      if (
        colFilters.paqexist &&
        !String(r.paqexist).toLowerCase().includes(colFilters.paqexist.toLowerCase())
      ) {
        return false;
      }
      if (includeUda && colFilters.uda) {
        if (colFilters.uda === '__SIN_UDA__' && r.uda) return false;
        if (colFilters.uda !== '__SIN_UDA__' && r.uda !== colFilters.uda) return false;
      }
      if (colFilters.comentario) {
        if (colFilters.comentario === '__SIN_COMENTARIO__' && r.comentario) return false;
        if (
          colFilters.comentario !== '__SIN_COMENTARIO__' &&
          r.comentario !== colFilters.comentario
        ) {
          return false;
        }
      }

      return true;
    });

    if (!sortConfig.key) return filtered;

    return [...filtered].sort((a, b) => {
      const { key, direction } = sortConfig;
      const mult = direction === 'asc' ? 1 : -1;

      if (key === 'sumaTotal' || key === 'paqexist') {
        const numA = parseFloat(a[key]) || 0;
        const numB = parseFloat(b[key]) || 0;
        if (numA !== numB) return (numA - numB) * mult;
      }

      const strA = String(a[key] ?? '').toLowerCase();
      const strB = String(b[key] ?? '').toLowerCase();
      return strA.localeCompare(strB, 'es', { numeric: true }) * mult;
    });
  }, [rows, search, colFilters, sortConfig, includeUda]);

  // Total de líneas eliminadas sumando "sumaTotal"
  const totalEliminatedLines = useMemo(
    () => rows.reduce((acc, r) => acc + (Number(r.sumaTotal) || 0), 0),
    [rows]
  );

  const grandTotal = useMemo(
    () => processedRows.reduce((acc, r) => acc + (Number(r.sumaTotal) || 0), 0),
    [processedRows]
  );

  // Listado de ítems que impactaron (ordenados por impacto de sumaTotal)
  const impactedItems = useMemo(() => {
    const map = new Map();
    for (const r of rows) {
      const code = String(r.item || 'SIN ITEM').trim();
      const qty = Number(r.sumaTotal) || 0;
      if (!map.has(code)) {
        map.set(code, { item: code, producto: r.producto || '', totalLineas: qty });
      } else {
        map.get(code).totalLineas += qty;
      }
    }
    return Array.from(map.values()).sort((a, b) => b.totalLineas - a.totalLineas);
  }, [rows]);

  // Suma de "sumaTotal" por comentario homologado
  const commentSums = useMemo(() => {
    const counts = new Map();
    for (const row of rows) {
      const c = String(row.comentario || '').trim();
      if (!c) continue;
      counts.set(c, (counts.get(c) || 0) + (Number(row.sumaTotal) || 0));
    }
    return Array.from(counts.entries())
      .map(([comentario, totalLineas]) => ({ comentario, totalLineas }))
      .sort((a, b) => b.totalLineas - a.totalLineas);
  }, [rows]);

  const availableCommentChoices = useMemo(() => {
    const set = new Set(commentsCatalog);
    commentSums.forEach((c) => set.add(c.comentario));
    return Array.from(set);
  }, [commentsCatalog, commentSums]);

  const toggleChartComment = (commentName) => {
    setSelectedChartComments((prev) => {
      const next = new Set(prev);
      if (next.has(commentName)) next.delete(commentName);
      else next.add(commentName);
      return next;
    });
  };

  // Filas graficadas: solo los comentarios que el usuario haya marcado para graficar
  const chartedComments = useMemo(() => {
    if (selectedChartComments.size === 0) return [];
    const map = new Map(commentSums.map((c) => [c.comentario, c.totalLineas]));
    return Array.from(selectedChartComments).map((commentName) => ({
      comentario: commentName,
      totalLineas: map.get(commentName) || 0,
    }));
  }, [selectedChartComments, commentSums]);

  const maxChartVal = useMemo(() => {
    if (chartedComments.length === 0) return 1;
    return Math.max(...chartedComments.map((c) => c.totalLineas), 1);
  }, [chartedComments]);

  const allVisibleSelected =
    processedRows.length > 0 && processedRows.every((r) => selectedIds.has(r.id));

  const toggleSelectAllVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        processedRows.forEach((r) => next.delete(r.id));
      } else {
        processedRows.forEach((r) => next.add(r.id));
      }
      return next;
    });
  };

  const toggleSelectRow = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const applyBulkComment = () => {
    if (selectedIds.size === 0) return;
    onBulkUpdateComments(Array.from(selectedIds), bulkComment);
    setSelectedIds(new Set());
  };

  const renderSortIcon = (key) => {
    if (sortConfig.key !== key) {
      return <ArrowUpDown className="w-3 h-3 opacity-45 inline ml-1" />;
    }
    return sortConfig.direction === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-oxxoYellow inline ml-1" />
    ) : (
      <ArrowDown className="w-3 h-3 text-oxxoYellow inline ml-1" />
    );
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl overflow-hidden shadow-sm border border-slate-200 dark:border-slate-800">
        <div className="bg-oxxoRed text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onSelectArea && onSelectArea('piezas')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                activeArea === 'piezas'
                  ? 'bg-oxxoYellow text-slate-900 shadow-sm'
                  : 'bg-white/15 hover:bg-white/25 text-white'
              }`}
            >
              <Layers className="w-4 h-4" />
              LNE PIEZAS ({counts.piezas})
            </button>

            <button
              type="button"
              onClick={() => onSelectArea && onSelectArea('refri')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                activeArea === 'refri'
                  ? 'bg-oxxoYellow text-slate-900 shadow-sm'
                  : 'bg-white/15 hover:bg-white/25 text-white'
              }`}
            >
              <Snowflake className="w-4 h-4" />
              LNE REFRI ({counts.refri})
            </button>

            <button
              type="button"
              onClick={() => onSelectArea && onSelectArea('cajas')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                activeArea === 'cajas'
                  ? 'bg-oxxoYellow text-slate-900 shadow-sm'
                  : 'bg-white/15 hover:bg-white/25 text-white'
              }`}
            >
              <Package className="w-4 h-4" />
              LNE CAJAS ({counts.cajas})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowColumnFilters((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-lg border transition ${
                showColumnFilters
                  ? 'bg-oxxoYellow text-slate-900 border-oxxoYellow'
                  : 'bg-white/15 hover:bg-white/25 text-white border-white/40'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              Filtros
            </button>

            <button
              type="button"
              onClick={() => setShowSummary((prev) => !prev)}
              className="inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 text-white border border-white/40 text-xs font-bold px-3 py-2 rounded-lg transition"
            >
              <BarChart3 className="w-4 h-4" />
              {showSummary ? 'Ocultar Gráfica' : 'Ver Gráfica'}
            </button>

            {onReloadExcelClick && (
              <button
                type="button"
                onClick={onReloadExcelClick}
                className="inline-flex items-center gap-1.5 bg-white text-oxxoRed hover:bg-red-50 text-xs font-bold px-3 py-2 rounded-lg transition shadow-sm"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Actualizar Excel
              </button>
            )}

            {onExportExcelClick && (
              <button
                type="button"
                onClick={onExportExcelClick}
                className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-2 rounded-lg transition shadow-sm"
              >
                <Download className="w-3.5 h-3.5" />
                Exportar Excel
              </button>
            )}
          </div>
        </div>

        <div className="bg-oxxoDark text-white px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-bold text-red-100 uppercase tracking-wide">{title}</span>
            <span>
              Líneas eliminadas (Suma Total):{' '}
              <strong className="text-oxxoYellow">
                {totalEliminatedLines.toLocaleString('es-MX')}
              </strong>
            </span>
            <span>
              Filtrado:{' '}
              <strong className="text-oxxoYellow">{grandTotal.toLocaleString('es-MX')}</strong>
            </span>
            {isGeneralShift && (
              <span className="bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 px-2 py-0.5 rounded font-semibold">
                Acumulado 3 Turnos
              </span>
            )}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex items-center gap-1 text-amber-300 hover:text-white underline font-semibold"
              >
                <XCircle className="w-3.5 h-3.5" />
                Limpiar filtros
              </button>
            )}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Búsqueda rápida en toda la tabla..."
              className="w-full bg-white text-slate-800 rounded-md pl-8 pr-3 py-1 text-xs focus:outline-none"
            />
          </div>
        </div>
      </div>

      {selectedIds.size > 0 && (
        <div className="bg-amber-50 border-2 border-oxxoYellow rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
            <CheckSquare className="w-4 h-4 text-oxxoRed" />
            <span>
              {selectedIds.size}{' '}
              {selectedIds.size === 1 ? 'línea seleccionada' : 'líneas seleccionadas'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bulkComment}
              onChange={(e) => setBulkComment(e.target.value)}
              className="text-xs border border-slate-300 rounded-lg px-3 py-1.5 bg-white font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-oxxoRed"
            >
              <option value="">-- Elegir texto homologado (o limpiar) --</option>
              {availableCommentChoices.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={applyBulkComment}
              className="bg-oxxoRed hover:bg-red-700 text-white text-xs font-bold px-4 py-1.5 rounded-lg transition shadow-sm"
            >
              Aplicar a seleccionadas
            </button>

            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 px-2 py-1.5"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div
          className={`${
            showSummary ? 'lg:col-span-8' : 'lg:col-span-12'
          } bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden space-y-4`}
        >
          <div className="overflow-x-auto max-h-[56vh]">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-oxxoDark text-white sticky top-0 z-10 select-none">
                <tr>
                  <th className="py-2.5 px-2.5 w-8 text-center">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAllVisible}
                      title="Seleccionar todas las filas visibles"
                      className="rounded border-slate-400 text-oxxoRed focus:ring-oxxoRed cursor-pointer"
                    />
                  </th>
                  <th
                    onClick={() => handleSort('item')}
                    className="py-2.5 px-3 font-bold cursor-pointer hover:bg-slate-700 whitespace-nowrap"
                  >
                    Item {renderSortIcon('item')}
                  </th>
                  <th
                    onClick={() => handleSort('producto')}
                    className="py-2.5 px-3 font-bold cursor-pointer hover:bg-slate-700"
                  >
                    Producto {renderSortIcon('producto')}
                  </th>
                  <th
                    onClick={() => handleSort('pivote')}
                    className="py-2.5 px-3 font-bold cursor-pointer hover:bg-slate-700 whitespace-nowrap"
                  >
                    Pivote {renderSortIcon('pivote')}
                  </th>
                  <th
                    onClick={() => handleSort('paqexist')}
                    className="py-2.5 px-3 font-bold text-right cursor-pointer hover:bg-slate-700 whitespace-nowrap"
                  >
                    Paqexist {renderSortIcon('paqexist')}
                  </th>
                  {includeUda && (
                    <th
                      onClick={() => handleSort('uda')}
                      className="py-2.5 px-3 font-bold text-center cursor-pointer hover:bg-slate-700 whitespace-nowrap"
                    >
                      UDA {renderSortIcon('uda')}
                    </th>
                  )}
                  <th
                    onClick={() => handleSort('sumaTotal')}
                    className="py-2.5 px-3 font-bold text-right cursor-pointer hover:bg-slate-700 whitespace-nowrap"
                  >
                    Suma Total {renderSortIcon('sumaTotal')}
                  </th>
                  <th
                    onClick={() => handleSort('comentario')}
                    className="py-2.5 px-3 font-bold w-60 cursor-pointer hover:bg-slate-700"
                  >
                    Comentario {renderSortIcon('comentario')}
                  </th>
                </tr>

                {showColumnFilters && (
                  <tr className="bg-slate-800 border-t border-slate-600">
                    <th className="p-1.5"></th>
                    <th className="p-1.5">
                      <input
                        type="text"
                        value={colFilters.item}
                        onChange={(e) => handleColFilterChange('item', e.target.value)}
                        placeholder="Filtrar..."
                        className="w-full bg-white text-slate-800 rounded px-2 py-1 text-[11px] font-normal focus:outline-none"
                      />
                    </th>
                    <th className="p-1.5">
                      <input
                        type="text"
                        value={colFilters.producto}
                        onChange={(e) => handleColFilterChange('producto', e.target.value)}
                        placeholder="Filtrar producto..."
                        className="w-full bg-white text-slate-800 rounded px-2 py-1 text-[11px] font-normal focus:outline-none"
                      />
                    </th>
                    <th className="p-1.5">
                      <input
                        type="text"
                        value={colFilters.pivote}
                        onChange={(e) => handleColFilterChange('pivote', e.target.value)}
                        placeholder="Pasillo..."
                        className="w-full bg-white text-slate-800 rounded px-2 py-1 text-[11px] font-normal focus:outline-none"
                      />
                    </th>
                    <th className="p-1.5">
                      <input
                        type="text"
                        value={colFilters.paqexist}
                        onChange={(e) => handleColFilterChange('paqexist', e.target.value)}
                        placeholder="Exist..."
                        className="w-full bg-white text-slate-800 rounded px-2 py-1 text-[11px] font-normal text-right focus:outline-none"
                      />
                    </th>
                    {includeUda && (
                      <th className="p-1.5">
                        <select
                          value={colFilters.uda}
                          onChange={(e) => handleColFilterChange('uda', e.target.value)}
                          className="w-full bg-white text-slate-800 rounded px-1.5 py-1 text-[11px] font-normal focus:outline-none"
                        >
                          <option value="">Todos</option>
                          <option value="UDA5">UDA5</option>
                          <option value="__SIN_UDA__">Sin UDA</option>
                        </select>
                      </th>
                    )}
                    <th className="p-1.5"></th>
                    <th className="p-1.5">
                      <select
                        value={colFilters.comentario}
                        onChange={(e) => handleColFilterChange('comentario', e.target.value)}
                        className="w-full bg-white text-slate-800 rounded px-1.5 py-1 text-[11px] font-normal focus:outline-none"
                      >
                        <option value="">Todos</option>
                        <option value="__SIN_COMENTARIO__">Sin texto</option>
                        {availableCommentChoices.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </th>
                  </tr>
                )}
              </thead>

              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {processedRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={includeUda ? 8 : 7}
                      className="py-10 text-center text-slate-400 text-sm"
                    >
                      No hay registros que coincidan con los filtros seleccionados.
                    </td>
                  </tr>
                ) : (
                  processedRows.map((row) => {
                    const isSelected = selectedIds.has(row.id);
                    return (
                      <tr
                        key={row.id}
                        className={`transition-colors ${
                          isSelected
                            ? 'bg-amber-50/80 dark:bg-amber-950/30'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <td className="py-2 px-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectRow(row.id)}
                            className="rounded border-slate-300 text-oxxoRed focus:ring-oxxoRed cursor-pointer"
                          />
                        </td>
                        <td className="py-2 px-3 font-mono font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                          {row.item}
                        </td>
                        <td className="py-2 px-3 text-slate-700 dark:text-slate-200">
                          {row.producto}
                        </td>
                        <td className="py-2 px-3 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {row.pivote}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-700 dark:text-slate-200">
                          {row.paqexist}
                        </td>
                        {includeUda && (
                          <td className="py-2 px-3 text-center">
                            {row.uda ? (
                              <span className="inline-block bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded text-[11px]">
                                {row.uda}
                              </span>
                            ) : (
                              <span className="text-slate-300">-</span>
                            )}
                          </td>
                        )}
                        <td className="py-2 px-3 text-right font-bold text-slate-900 dark:text-white">
                          {(Number(row.sumaTotal) || 0).toLocaleString('es-MX')}
                        </td>
                        <td className="py-1.5 px-3">
                          <select
                            value={row.comentario || ''}
                            onChange={(e) => onUpdateComment(row.id, e.target.value)}
                            className={`w-full border rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-oxxoRed ${
                              row.comentario
                                ? 'border-emerald-300 bg-emerald-50/50 dark:bg-emerald-950/30 text-slate-800 dark:text-slate-100 font-medium'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            <option value="">-- Elegir texto homologado --</option>
                            {availableCommentChoices.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>

              {processedRows.length > 0 && (
                <tfoot className="bg-slate-100 dark:bg-slate-800 font-bold text-slate-800 dark:text-slate-100 border-t-2 border-slate-300 dark:border-slate-700">
                  <tr>
                    <td></td>
                    <td colSpan={includeUda ? 5 : 4} className="py-2.5 px-3">
                      Total líneas eliminadas (Suma Total)
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {grandTotal.toLocaleString('es-MX')}
                    </td>
                    <td className="py-2.5 px-3"></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {/* Listado de ítems que impactaron */}
          <div className="px-4 pb-4 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200 mb-2">
              <ListChecks className="w-4 h-4 text-oxxoRed" />
              Ítems que impactaron ({impactedItems.length})
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
              {impactedItems.map((it) => (
                <button
                  key={it.item}
                  type="button"
                  onClick={() => handleColFilterChange('item', it.item)}
                  title={`${it.producto} — ${it.totalLineas.toLocaleString('es-MX')} líneas`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono bg-slate-100 dark:bg-slate-800 hover:bg-oxxoRed hover:text-white text-slate-800 dark:text-slate-200 transition"
                >
                  <span className="font-bold">{it.item}</span>
                  <span className="text-[10px] opacity-75">
                    ({it.totalLineas.toLocaleString('es-MX')})
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Gráfica y selección de qué textos homologados graficar */}
        {showSummary && (
          <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="bg-oxxoDark text-white px-4 py-2.5 flex items-center justify-between text-xs font-bold">
              <span className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-oxxoYellow" />
                Gráfico de Líneas Eliminadas
              </span>
              <span className="text-[11px] font-normal text-slate-300">
                Total: {totalEliminatedLines.toLocaleString('es-MX')}
              </span>
            </div>

            <div className="p-4 space-y-4">
              {/* Selector de qué comentarios homologados graficar */}
              <div className="space-y-1.5">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Elige qué comentarios graficar:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {availableCommentChoices.map((cName) => {
                    const active = selectedChartComments.has(cName);
                    return (
                      <button
                        key={cName}
                        type="button"
                        onClick={() => toggleChartComment(cName)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                          active
                            ? 'bg-oxxoRed text-white border-oxxoRed'
                            : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-oxxoRed'
                        }`}
                      >
                        {cName}
                      </button>
                    );
                  })}
                </div>
              </div>

              {chartedComments.length === 0 ? (
                <div className="text-center py-6 text-xs text-slate-400 border-t border-slate-100 dark:border-slate-800">
                  Selecciona arriba el comentario homologado que deseas graficar.
                </div>
              ) : (
                <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                  {chartedComments.map((item, idx) => {
                    const pctOfMax = Math.round((item.totalLineas / maxChartVal) * 100);
                    const pctOfTotal =
                      totalEliminatedLines > 0
                        ? ((item.totalLineas / totalEliminatedLines) * 100).toFixed(1)
                        : '0.0';
                    const barColor = BAR_COLORS[idx % BAR_COLORS.length];

                    return (
                      <div key={item.comentario} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-700 dark:text-slate-200 truncate pr-2">
                            {item.comentario}
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white whitespace-nowrap">
                            {item.totalLineas.toLocaleString('es-MX')}{' '}
                            <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                              ({pctOfTotal}%)
                            </span>
                          </span>
                        </div>
                        <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${barColor} rounded-full transition-all duration-300`}
                            style={{ width: `${Math.max(pctOfMax, 5)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
