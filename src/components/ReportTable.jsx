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
  'theme-gradient-bar',
  'theme-gradient-bar-alt',
];

export default function ReportTable({
  title,
  rows,
  includeUda = false,
  commentsCatalog = DEFAULT_COMMENTS_CATALOG,
  chartableComments = [],
  userChartComment = '',
  uda5List = [],
  posibleUdaList = [],
  onUpdateComment,
  onBulkUpdateComments,
  activeArea = 'piezas',
  onSelectArea,
  counts = { piezas: 0, refri: 0, cajas: 0 },
  onReloadExcelClick,
  onRefreshFromDiskClick,
  onClearExcelClick,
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

  const isUdaItemRow = (r) => {
    const code = String(r?.item || '').trim();
    const tag = String(r?.uda || '').trim().toUpperCase();
    const inCfg =
      (uda5List || []).some((x) => String(x).trim() === code) ||
      (posibleUdaList || []).some((x) => String(x).trim() === code);
    return tag === 'UDA5' || tag === 'UDA' || tag === 'POSIBLE UDA' || inCfg;
  };

  // Suma de "sumaTotal" para conteo de líneas eliminadas (en Refri no contabiliza UDAs)
  const totalEliminatedLines = useMemo(
    () =>
      rows.reduce((acc, r) => {
        if (includeUda && isUdaItemRow(r)) return acc;
        return acc + (Number(r.sumaTotal) || 0);
      }, 0),
    [rows, includeUda, uda5List, posibleUdaList]
  );

  const grandTotal = useMemo(
    () =>
      processedRows.reduce((acc, r) => {
        if (includeUda && isUdaItemRow(r)) return acc;
        return acc + (Number(r.sumaTotal) || 0);
      }, 0),
    [processedRows, includeUda, uda5List, posibleUdaList]
  );

  // Ítems que impactaron con su porcentaje (excluye UDA5)
  const impactedItems = useMemo(() => {
    const uda5Set = new Set((uda5List || []).map((x) => String(x).trim()));
    const map = new Map();
    for (const r of rows) {
      const code = String(r.item || 'SIN ITEM').trim();
      const tag = String(r.uda || '').trim().toUpperCase();
      if (tag === 'UDA5' || uda5Set.has(code)) continue;
      const qty = Number(r.sumaTotal) || 0;
      if (!map.has(code)) {
        map.set(code, { item: code, producto: r.producto || '', totalLineas: qty });
      } else {
        map.get(code).totalLineas += qty;
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.totalLineas - a.totalLineas)
      .map((it) => ({
        ...it,
        pct:
          totalEliminatedLines > 0
            ? ((it.totalLineas / totalEliminatedLines) * 100).toFixed(1)
            : '0.0',
      }));
  }, [rows, totalEliminatedLines]);

  const availableCommentChoices = useMemo(() => {
    const set = new Set(commentsCatalog);
    rows.forEach((r) => {
      if (r.comentario) set.add(r.comentario);
    });
    return Array.from(set);
  }, [commentsCatalog, rows]);

  // 1. Gráfica por usuario (filtra por `userChartComment` si está configurado, o muestra todos los usuarios con comentario/líneas)
  const userChartSeries = useMemo(() => {
    const targetComm = String(userChartComment || '').trim().toLowerCase();

    const userMap = new Map();
    for (const r of rows) {
      const rowComm = String(r.comentario || '').trim().toLowerCase();
      if (targetComm) {
        if (rowComm !== targetComm) continue;
      } else if (!rowComm) {
        continue;
      }
      if (Array.isArray(r.rawRecords) && r.rawRecords.length > 0) {
        for (const rec of r.rawRecords) {
          const uName = String(rec.usuario || 'Sin usuario').trim() || 'Sin usuario';
          userMap.set(uName, (userMap.get(uName) || 0) + (Number(rec.lines) || 1));
        }
      } else if (r.userLines && Object.keys(r.userLines).length > 0) {
        for (const [uName, cnt] of Object.entries(r.userLines)) {
          userMap.set(uName, (userMap.get(uName) || 0) + (Number(cnt) || 0));
        }
      } else {
        const uName = String(r.usuario || 'Sin usuario').trim() || 'Sin usuario';
        userMap.set(uName, (userMap.get(uName) || 0) + (Number(r.sumaTotal) || 0));
      }
    }

    const entries = Array.from(userMap.entries()).sort((a, b) => b[1] - a[1]);
    const totalForComm = entries.reduce((acc, [, v]) => acc + v, 0);

    return entries.map(([uName, val]) => ({
      id: `user-${uName}`,
      label: uName,
      value: val,
      pct: totalForComm > 0 ? ((val / totalForComm) * 100).toFixed(1) : '0.0',
    }));
  }, [userChartComment, rows]);

  const maxUserSeriesVal = useMemo(() => {
    if (userChartSeries.length === 0) return 1;
    return Math.max(...userChartSeries.map((s) => s.value), 1);
  }, [userChartSeries]);

  // 2. Gráfica general: usa los comentarios elegidos en Configuración, o automáticamente todos los comentarios asignados en la tabla
  const generalChartSeries = useMemo(() => {
    const chosen = Array.isArray(chartableComments)
      ? chartableComments.map((rawOpt) => String(rawOpt || '').trim()).filter(Boolean)
      : [];

    if (chosen.length > 0) {
      return chosen.map((opt) => {
        const val = rows
          .filter((r) => String(r.comentario || '').trim().toLowerCase() === opt.toLowerCase())
          .reduce((acc, r) => acc + (Number(r.sumaTotal) || 0), 0);
        const pct =
          totalEliminatedLines > 0
            ? ((val / totalEliminatedLines) * 100).toFixed(1)
            : '0.0';
        return {
          id: `gen-${opt}`,
          label: opt,
          value: val,
          pct,
        };
      });
    }

    const autoMap = new Map();
    for (const r of rows) {
      const c = String(r.comentario || '').trim();
      if (!c) continue;
      autoMap.set(c, (autoMap.get(c) || 0) + (Number(r.sumaTotal) || 0));
    }

    return Array.from(autoMap.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([opt, val]) => ({
        id: `gen-${opt}`,
        label: opt,
        value: val,
        pct:
          totalEliminatedLines > 0
            ? ((val / totalEliminatedLines) * 100).toFixed(1)
            : '0.0',
      }));
  }, [chartableComments, rows, totalEliminatedLines]);

  const maxGeneralSeriesVal = useMemo(() => {
    if (generalChartSeries.length === 0) return 1;
    return Math.max(...generalChartSeries.map((s) => s.value), 1);
  }, [generalChartSeries]);

  const maxImpactedVal = useMemo(() => {
    if (impactedItems.length === 0) return 1;
    return Math.max(...impactedItems.map((i) => i.totalLineas), 1);
  }, [impactedItems]);

  // 4. Gráfica automática de UDA (UDA5) y 5. Gráfica automática de Posible UDA
  const { udaChartItems, posibleUdaChartItems } = useMemo(() => {
    const udaSet = new Set((uda5List || []).map((x) => String(x).trim()));
    const posibleSet = new Set((posibleUdaList || []).map((x) => String(x).trim()));
    const uMap = new Map();
    const pMap = new Map();

    for (const r of rows) {
      const code = String(r.item || 'SIN ITEM').trim();
      const qty = Number(r.sumaTotal) || 0;
      const tag = String(r.uda || '').trim().toUpperCase();
      const isU = tag === 'UDA5' || tag === 'UDA' || udaSet.has(code);
      const isP = !isU && (tag === 'POSIBLE UDA' || posibleSet.has(code));

      if (isU) {
        if (!uMap.has(code)) {
          uMap.set(code, { item: code, producto: r.producto || '', totalLineas: qty });
        } else {
          uMap.get(code).totalLineas += qty;
        }
      } else if (isP) {
        if (!pMap.has(code)) {
          pMap.set(code, { item: code, producto: r.producto || '', totalLineas: qty });
        } else {
          pMap.get(code).totalLineas += qty;
        }
      }
    }

    const uList = Array.from(uMap.values())
      .sort((a, b) => b.totalLineas - a.totalLineas)
      .map((it) => ({
        ...it,
        pct: totalEliminatedLines > 0 ? ((it.totalLineas / totalEliminatedLines) * 100).toFixed(1) : '0.0',
      }));

    const pList = Array.from(pMap.values())
      .sort((a, b) => b.totalLineas - a.totalLineas)
      .map((it) => ({
        ...it,
        pct: totalEliminatedLines > 0 ? ((it.totalLineas / totalEliminatedLines) * 100).toFixed(1) : '0.0',
      }));

    return { udaChartItems: uList, posibleUdaChartItems: pList };
  }, [rows, uda5List, posibleUdaList, totalEliminatedLines]);

  const maxUdaChartVal = useMemo(
    () => (udaChartItems.length > 0 ? Math.max(...udaChartItems.map((i) => i.totalLineas), 1) : 1),
    [udaChartItems]
  );

  const maxPosibleUdaChartVal = useMemo(
    () =>
      posibleUdaChartItems.length > 0
        ? Math.max(...posibleUdaChartItems.map((i) => i.totalLineas), 1)
        : 1,
    [posibleUdaChartItems]
  );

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
                  ? 'bg-oxxoRed text-white shadow-md ring-2 ring-oxxoRed/40'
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
                  ? 'bg-oxxoRed text-white shadow-md ring-2 ring-oxxoRed/40'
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
                  ? 'bg-oxxoRed text-white shadow-md ring-2 ring-oxxoRed/40'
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
                  ? 'bg-oxxoRed text-white shadow-md ring-2 ring-oxxoRed/40'
                  : 'bg-white/15 hover:bg-white/25 text-white border-white/40'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              Filtros
            </button>

            <button
              type="button"
              onClick={() => setShowSummary((prev) => !prev)}
              title={showSummary ? 'Ocultar Gráfica' : 'Ver Gráfica'}
              aria-label={showSummary ? 'Ocultar Gráfica' : 'Ver Gráfica'}
              className="group inline-flex items-center gap-0 hover:gap-1.5 bg-white/15 hover:bg-white/25 text-white border border-white/40 text-xs font-bold px-2.5 py-2 rounded-lg transition-all"
            >
              <BarChart3 className="w-4 h-4 shrink-0" />
              <span className="max-w-0 overflow-hidden opacity-0 group-hover:max-w-xs group-hover:opacity-100 transition-all duration-200 whitespace-nowrap">
                {showSummary ? 'Ocultar Gráfica' : 'Ver Gráfica'}
              </span>
            </button>

            {onRefreshFromDiskClick && (
              <button
                type="button"
                onClick={onRefreshFromDiskClick}
                title="Actualizar Excel desde su última ubicación"
                aria-label="Actualizar Excel"
                className="group hidden md:inline-flex items-center gap-0 hover:gap-1.5 bg-oxxoYellow text-slate-900 hover:opacity-90 text-xs font-extrabold px-2.5 py-2 rounded-lg transition-all shadow-sm"
              >
                <RefreshCw className="w-4 h-4 shrink-0" />
                <span className="max-w-0 overflow-hidden opacity-0 group-hover:max-w-xs group-hover:opacity-100 transition-all duration-200 whitespace-nowrap">Actualizar</span>
              </button>
            )}

            {onClearExcelClick && (
              <button
                type="button"
                onClick={onClearExcelClick}
                title="Quitar el Excel cargado"
                aria-label="Quitar Excel"
                className="group hidden md:inline-flex items-center gap-0 hover:gap-1.5 bg-black/25 hover:bg-black/40 text-white text-xs font-bold px-2.5 py-2 rounded-lg transition-all"
              >
                <XCircle className="w-4 h-4 shrink-0" />
                <span className="max-w-0 overflow-hidden opacity-0 group-hover:max-w-xs group-hover:opacity-100 transition-all duration-200 whitespace-nowrap">Quitar Excel</span>
              </button>
            )}

            {onExportExcelClick && (
              <button
                type="button"
                onClick={onExportExcelClick}
                title="Exportar reporte a Excel"
                aria-label="Exportar Excel"
                className="group hidden md:inline-flex items-center gap-0 hover:gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-2.5 py-2 rounded-lg transition-all shadow-sm"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span className="max-w-0 overflow-hidden opacity-0 group-hover:max-w-xs group-hover:opacity-100 transition-all duration-200 whitespace-nowrap">Exportar Excel</span>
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
                          <option value="POSIBLE UDA">POSIBLE UDA</option>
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
                              <span
                                className={`inline-block font-bold px-2 py-0.5 rounded text-[11px] ${
                                  row.uda === 'UDA5'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-sky-100 text-sky-800'
                                }`}
                              >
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

        </div>

        {/* 3 gráficas diferentes: 1) Gráfica por usuario, 2) Gráfica general, 3) Gráfico de ítems que más impactaron */}
        {showSummary && (
          <div className="lg:col-span-4 space-y-4">
            {/* 1. Gráfica por usuario */}
            <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="bg-oxxoDark text-white px-4 py-2.5 flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-oxxoYellow" />
                  Gráfica por usuario
                </span>
                <span className="text-[11px] font-normal text-slate-300 truncate max-w-[140px]">
                  {userChartComment || 'Sin comentario'}
                </span>
              </div>
              <div className="p-4 space-y-3">
                {userChartSeries.length === 0 ? (
                  <div className="text-center py-4 text-xs text-slate-400">
                    Elige en <strong>Configuración → Faltante operativo</strong> qué comentario graficar por usuario.
                  </div>
                ) : (
                  userChartSeries.map((uItem, idx) => {
                    const widthPct = Math.round((uItem.value / maxUserSeriesVal) * 100);
                    const barColor = BAR_COLORS[idx % BAR_COLORS.length];
                    return (
                      <div key={uItem.id} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-700 dark:text-slate-200 truncate pr-2">
                            {uItem.label}
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white whitespace-nowrap">
                            {uItem.value.toLocaleString('es-MX')}{' '}
                            <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                              ({uItem.pct}%)
                            </span>
                          </span>
                        </div>
                        <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${barColor} rounded-full transition-all duration-300`}
                            style={{ width: `${Math.max(widthPct, 5)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* 2. Gráfica general (suma del total del ítem dependiendo el comentario) */}
            <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="bg-oxxoDark text-white px-4 py-2.5 flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-oxxoYellow" />
                  Gráfica general
                </span>
                <span className="text-[11px] font-normal text-slate-300">
                  Total: {totalEliminatedLines.toLocaleString('es-MX')}
                </span>
              </div>
              <div className="p-4 space-y-3">
                {generalChartSeries.length === 0 ? (
                  <div className="text-center py-4 text-xs text-slate-400">
                    Elige en <strong>Configuración → Faltante operativo</strong> los comentarios a graficar.
                  </div>
                ) : (
                  generalChartSeries.map((gItem, idx) => {
                    const widthPct = Math.round((gItem.value / maxGeneralSeriesVal) * 100);
                    const barColor = BAR_COLORS[idx % BAR_COLORS.length];
                    return (
                      <div key={gItem.id} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-700 dark:text-slate-200 truncate pr-2">
                            {gItem.label}
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white whitespace-nowrap">
                            {gItem.value.toLocaleString('es-MX')}{' '}
                            <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                              ({gItem.pct}%)
                            </span>
                          </span>
                        </div>
                        <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${barColor} rounded-full transition-all duration-300`}
                            style={{ width: `${Math.max(widthPct, 5)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* 3. Gráfico de ítems que más impactaron */}
            <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="bg-oxxoDark text-white px-4 py-2.5 flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-2">
                  <ListChecks className="w-4 h-4 text-oxxoYellow" />
                  Gráfico de ítems que más impactaron
                </span>
              </div>
              <div className="p-4 space-y-2.5 max-h-64 overflow-y-auto">
                {impactedItems.length === 0 ? (
                  <div className="text-center py-4 text-xs text-slate-400">
                    Sin ítems registrados.
                  </div>
                ) : (
                  impactedItems.map((it) => {
                    const relPct = Math.round((it.totalLineas / maxImpactedVal) * 100);
                    return (
                      <div
                        key={it.item}
                        onClick={() => handleColFilterChange('item', it.item)}
                        className="cursor-pointer space-y-1 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-slate-800 dark:text-slate-100 truncate pr-2">
                            {it.item} · <span className="font-sans font-normal">{it.producto}</span>
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white whitespace-nowrap">
                            {it.totalLineas.toLocaleString('es-MX')} ({it.pct}%)
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full theme-gradient-bar rounded-full transition-all duration-300"
                            style={{ width: `${Math.max(relPct, 5)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* 4. Gráfica automática UDA (no se muestra en Piezas) */}
            {activeArea !== 'piezas' && includeUda && (
              <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="bg-oxxoDark text-white px-4 py-2.5 flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-amber-400" />
                    Gráfica UDA (Detección automática)
                  </span>
                  <span className="text-[11px] font-normal text-slate-300">
                    {udaChartItems.length} ítems
                  </span>
                </div>
                <div className="p-4 space-y-2.5 max-h-56 overflow-y-auto">
                  {udaChartItems.length === 0 ? (
                    <div className="text-center py-4 text-xs text-slate-400">
                      Sin ítems UDA detectados en esta área.
                    </div>
                  ) : (
                    udaChartItems.map((it) => {
                      const relPct = Math.round((it.totalLineas / maxUdaChartVal) * 100);
                      return (
                        <div
                          key={`uda-ch-${it.item}`}
                          onClick={() => handleColFilterChange('item', it.item)}
                          className="cursor-pointer space-y-1 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-slate-800 dark:text-slate-100 truncate pr-2">
                              {it.item} · <span className="font-sans font-normal">{it.producto}</span>
                            </span>
                            <span className="font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap">
                              {it.totalLineas.toLocaleString('es-MX')} ({it.pct}%)
                            </span>
                          </div>
                          <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className="h-full theme-gradient-bar rounded-full transition-all duration-300"
                              style={{ width: `${Math.max(relPct, 5)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* 5. Gráfica automática Posible UDA (no se muestra en Piezas) */}
            {activeArea !== 'piezas' && includeUda && (
            <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="bg-oxxoDark text-white px-4 py-2.5 flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-sky-400" />
                  Gráfica Posible UDA (Detección automática)
                </span>
                <span className="text-[11px] font-normal text-slate-300">
                  {posibleUdaChartItems.length} ítems
                </span>
              </div>
              <div className="p-4 space-y-2.5 max-h-56 overflow-y-auto">
                {posibleUdaChartItems.length === 0 ? (
                  <div className="text-center py-4 text-xs text-slate-400">
                    Sin ítems Posible UDA detectados en esta área.
                  </div>
                ) : (
                  posibleUdaChartItems.map((it) => {
                    const relPct = Math.round((it.totalLineas / maxPosibleUdaChartVal) * 100);
                    return (
                      <div
                        key={`puda-ch-${it.item}`}
                        onClick={() => handleColFilterChange('item', it.item)}
                        className="cursor-pointer space-y-1 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-slate-800 dark:text-slate-100 truncate pr-2">
                            {it.item} · <span className="font-sans font-normal">{it.producto}</span>
                          </span>
                          <span className="font-bold text-sky-600 dark:text-sky-400 whitespace-nowrap">
                            {it.totalLineas.toLocaleString('es-MX')} ({it.pct}%)
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full theme-gradient-bar-alt rounded-full transition-all duration-300"
                            style={{ width: `${Math.max(relPct, 5)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
