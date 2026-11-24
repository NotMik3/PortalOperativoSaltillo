import React, { useMemo, useRef, useState } from 'react';
import {
  UploadCloud,
  FileSpreadsheet,
  AlertCircle,
  Search,
  RefreshCw,
  Factory,
  BarChart3,
  Filter,
  XCircle,
  Navigation,
} from 'lucide-react';

export default function ProductionTab({
  productionData = null,
  onFileLoaded,
  error = '',
  fileName = '',
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [search, setSearch] = useState('');
  const [shiftFilter, setShiftFilter] = useState('TODOS');
  const [showSummary, setShowSummary] = useState(true);
  const [showColumnFilters, setShowColumnFilters] = useState(true);
  const [colFilters, setColFilters] = useState({
    ruta: '',
    cajas: '',
    piezas: '',
    refri: '',
  });

  const handleFiles = (files) => {
    if (!files || files.length === 0) return;
    if (onFileLoaded) onFileLoaded(files[0]);
  };

  const handleColFilterChange = (col, val) => {
    setColFilters((prev) => ({ ...prev, [col]: val }));
  };

  const clearAllFilters = () => {
    setSearch('');
    setShiftFilter('TODOS');
    setColFilters({ ruta: '', cajas: '', piezas: '', refri: '' });
  };

  const hasActiveFilters =
    search.trim() !== '' ||
    shiftFilter !== 'TODOS' ||
    Object.values(colFilters).some((v) => v.trim() !== '');

  const routes = productionData?.routes || [];
  const shiftTotals = productionData?.shiftTotals || {
    '1er Turno': { cajas: 0, piezas: 0, refri: 0 },
    '2do Turno': { cajas: 0, piezas: 0, refri: 0 },
    '3er Turno': { cajas: 0, piezas: 0, refri: 0 },
  };
  const realizedTotals = productionData?.areaTotals || { cajas: 0, piezas: 0, refri: 0 };
  const remainingTotals = productionData?.remainingTotals || { cajas: 0, piezas: 0, refri: 0 };
  const demand = productionData?.demand || { cajas: 0, piezas: 0, refri: 0, cellRef: 'N6' };
  const detCols = productionData?.detectedColumns || {
    ruta: 'E',
    cajas: 'G',
    piezas: 'H',
    refri: 'I',
  };
  const lastThree = productionData?.lastThreePainted || {
    cajas: [],
    piezas: [],
    refri: [],
    all: [],
  };

  const filteredRoutes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return routes.filter((r) => {
      if (shiftFilter !== 'TODOS') {
        const matchesShift =
          r.cajasShift === shiftFilter ||
          r.piezasShift === shiftFilter ||
          r.refriShift === shiftFilter;
        if (!matchesShift) return false;
      }
      if (q && !String(r.ruta || '').toLowerCase().includes(q)) return false;
      if (
        colFilters.ruta &&
        !String(r.ruta || '').toLowerCase().includes(colFilters.ruta.toLowerCase())
      ) {
        return false;
      }
      if (colFilters.cajas && !String(r.cajas).includes(colFilters.cajas)) return false;
      if (colFilters.piezas && !String(r.piezas).includes(colFilters.piezas)) return false;
      if (colFilters.refri && !String(r.refri).includes(colFilters.refri)) return false;
      return true;
    });
  }, [routes, search, shiftFilter, colFilters]);

  const areaChartRows = useMemo(() => {
    const t1 = shiftTotals['1er Turno'] || { cajas: 0, piezas: 0, refri: 0 };
    const t2 = shiftTotals['2do Turno'] || { cajas: 0, piezas: 0, refri: 0 };
    const t3 = shiftTotals['3er Turno'] || { cajas: 0, piezas: 0, refri: 0 };

    return [
      {
        area: `Cajas (Col ${detCols.cajas})`,
        realizado: realizedTotals.cajas || 0,
        demanda: demand.cajas || 0,
        restante: remainingTotals.cajas || 0,
        t1: t1.cajas,
        t2: t2.cajas,
        t3: t3.cajas,
      },
      {
        area: `Piezas (Col ${detCols.piezas})`,
        realizado: realizedTotals.piezas || 0,
        demanda: demand.piezas || 0,
        restante: remainingTotals.piezas || 0,
        t1: t1.piezas,
        t2: t2.piezas,
        t3: t3.piezas,
      },
      {
        area: `Refri (Col ${detCols.refri})`,
        realizado: realizedTotals.refri || 0,
        demanda: demand.refri || 0,
        restante: remainingTotals.refri || 0,
        t1: t1.refri,
        t2: t2.refri,
        t3: t3.refri,
      },
    ];
  }, [shiftTotals, realizedTotals, remainingTotals, demand, detCols]);

  const maxAreaVal = useMemo(() => {
    const vals = areaChartRows.flatMap((x) => [x.realizado, x.demanda]);
    return Math.max(...vals, 1);
  }, [areaChartRows]);

  const hasData = routes.length > 0;
  const totalDemandAll = (demand.cajas || 0) + (demand.piezas || 0) + (demand.refri || 0);
  const totalRealizedAll =
    (realizedTotals.cajas || 0) + (realizedTotals.piezas || 0) + (realizedTotals.refri || 0);
  const totalRemainingAll =
    (remainingTotals.cajas || 0) + (remainingTotals.piezas || 0) + (remainingTotals.refri || 0);

  return (
    <div className="space-y-5">
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,.xlsm"
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {!hasData ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 p-6 transition-colors">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFiles(e.dataTransfer.files);
            }}
            onClick={() => inputRef.current?.click()}
            className={`cursor-pointer border-2 border-dashed rounded-xl p-10 text-center transition ${
              dragging
                ? 'border-oxxoRed bg-red-50/70 dark:bg-red-950/30'
                : 'border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950/70 hover:border-oxxoRed dark:hover:border-oxxoYellow hover:bg-slate-50 dark:hover:bg-slate-900'
            }`}
          >
            <div className="mx-auto w-14 h-14 rounded-full bg-red-50 dark:bg-red-950/70 text-oxxoRed dark:text-oxxoYellow flex items-center justify-center mb-4">
              <UploadCloud className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
              Sube tu archivo de Plan de producción
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-lg mx-auto">
              Arrastra aquí tu archivo <span className="font-semibold">.xlsx</span> con rutas y áreas
              pintadas por turno (Amarillo 255,255,0 · Verde 0,255,0 · Azul 0,176,240) y cuadro de{' '}
              <strong>Demanda</strong>.
            </p>
            <button
              type="button"
              className="mt-5 inline-flex items-center gap-2 bg-oxxoRed hover:bg-red-700 text-white font-semibold text-sm px-5 py-2.5 rounded-lg transition shadow-sm"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Seleccionar archivo Excel
            </button>
          </div>

          {error && (
            <div className="mt-4 flex items-start gap-2.5 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 px-4 py-3 rounded-lg text-sm">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-oxxoRed" />
              <div>
                <p className="font-semibold">Error al procesar el archivo</p>
                <p>{error}</p>
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Tarjetas de Totales por Turno + Restante por Surtir */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {['1er Turno', '2do Turno', '3er Turno'].map((turnKey, idx) => {
              const t = shiftTotals[turnKey] || { cajas: 0, piezas: 0, refri: 0 };
              const turnSum = t.cajas + t.piezas + t.refri;
              const dotClass =
                idx === 0
                  ? 'bg-yellow-400'
                  : idx === 1
                  ? 'bg-emerald-500'
                  : 'bg-sky-500';
              return (
                <div
                  key={turnKey}
                  onClick={() =>
                    setShiftFilter((prev) => (prev === turnKey ? 'TODOS' : turnKey))
                  }
                  className={`cursor-pointer rounded-xl border p-4 transition shadow-sm bg-white dark:bg-slate-900 ${
                    shiftFilter === turnKey
                      ? 'border-oxxoRed ring-2 ring-oxxoRed/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${dotClass}`} />
                      {turnKey} (Realizado)
                    </span>
                    <Factory className="w-4 h-4 text-slate-400" />
                  </div>
                  <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
                    {turnSum.toLocaleString('es-MX')}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Cajas: {t.cajas.toLocaleString('es-MX')} · Piezas:{' '}
                    {t.piezas.toLocaleString('es-MX')} · Refri: {t.refri.toLocaleString('es-MX')}
                  </p>
                </div>
              );
            })}

            {/* Tarjeta de Restante por Surtir (Demanda - Realizado) */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Restante por Surtir
                </span>
                <FileSpreadsheet className="w-4 h-4 text-oxxoYellow" />
              </div>
              <div className="text-2xl font-extrabold text-oxxoRed mt-1">
                {totalRemainingAll.toLocaleString('es-MX')}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Cajas: {(remainingTotals.cajas || 0).toLocaleString('es-MX')} · Piezas:{' '}
                {(remainingTotals.piezas || 0).toLocaleString('es-MX')} · Refri:{' '}
                {(remainingTotals.refri || 0).toLocaleString('es-MX')}
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">
                Realizado: {totalRealizedAll.toLocaleString('es-MX')} / Demanda:{' '}
                {totalDemandAll.toLocaleString('es-MX')} ({demand.cellRef || 'N6'})
              </p>
            </div>
          </div>

          {/* Ruta en surtimiento al momento: últimos 3 cuadros pintados por área */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">
                <Navigation className="w-4 h-4 text-oxxoRed" />
                Ruta en surtimiento al momento (Últimos 3 cuadros pintados)
              </div>
              {lastThree.all.length > 0 && (
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  Ruta actual: {lastThree.all[lastThree.all.length - 1].ruta} (
                  {lastThree.all[lastThree.all.length - 1].area} ·{' '}
                  {lastThree.all[lastThree.all.length - 1].turno})
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                { key: 'cajas', label: `Cajas (Col ${detCols.cajas})`, items: lastThree.cajas },
                { key: 'piezas', label: `Piezas (Col ${detCols.piezas})`, items: lastThree.piezas },
                { key: 'refri', label: `Refri (Col ${detCols.refri})`, items: lastThree.refri },
              ].map((grp) => (
                <div
                  key={grp.key}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-3 space-y-1.5"
                >
                  <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                    {grp.label}
                  </div>
                  {grp.items.length === 0 ? (
                    <div className="text-[11px] text-slate-400 italic">Sin cuadros pintados</div>
                  ) : (
                    <div className="space-y-1">
                      {grp.items.map((pt, i) => (
                        <div
                          key={`${grp.key}-${pt.row}-${i}`}
                          className="flex items-center justify-between text-xs bg-white dark:bg-slate-900 px-2.5 py-1 rounded border border-slate-100 dark:border-slate-800"
                        >
                          <span className="font-mono font-bold text-slate-800 dark:text-slate-100">
                            {pt.ruta}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {pt.valor.toLocaleString('es-MX')} · {pt.turno}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Barra superior de controles */}
          <div className="rounded-xl overflow-hidden shadow-sm border border-slate-200 dark:border-slate-800">
            <div className="bg-oxxoRed text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {['TODOS', '1er Turno', '2do Turno', '3er Turno'].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setShiftFilter(opt)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                      shiftFilter === opt
                        ? 'bg-oxxoYellow text-slate-900 shadow-sm'
                        : 'bg-white/15 hover:bg-white/25 text-white'
                    }`}
                  >
                    {opt === 'TODOS' ? `Todos (${routes.length})` : opt}
                  </button>
                ))}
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

                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 bg-white text-oxxoRed hover:bg-red-50 text-xs font-bold px-3 py-2 rounded-lg transition shadow-sm"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Actualizar Excel
                </button>
              </div>
            </div>

            <div className="bg-oxxoDark text-white px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <span>
                  Rutas mostradas: <strong className="text-oxxoYellow">{filteredRoutes.length}</strong>{' '}
                  de {routes.length}
                </span>
                {fileName && <span className="text-slate-300">Archivo: {fileName}</span>}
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
                  placeholder="Buscar ruta..."
                  className="w-full bg-white text-slate-800 rounded-md pl-8 pr-3 py-1 text-xs focus:outline-none"
                />
              </div>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-xl text-xs font-semibold">
              {error}
            </div>
          )}

          {/* Tabla de Rutas + Resumen/Gráfica por Área vs Demanda y Restante */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div
              className={`${
                showSummary ? 'lg:col-span-8' : 'lg:col-span-12'
              } bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden`}
            >
              <div className="overflow-x-auto max-h-[68vh]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-oxxoDark text-white sticky top-0 z-10 select-none">
                    <tr>
                      <th className="py-2.5 px-3 font-bold">Ruta (Col {detCols.ruta})</th>
                      <th className="py-2.5 px-3 font-bold text-right">Cajas (Col {detCols.cajas})</th>
                      <th className="py-2.5 px-3 font-bold text-right">Piezas (Col {detCols.piezas})</th>
                      <th className="py-2.5 px-3 font-bold text-right">Refri (Col {detCols.refri})</th>
                      <th className="py-2.5 px-3 font-bold text-right">Total Pintado</th>
                    </tr>

                    {showColumnFilters && (
                      <tr className="bg-slate-800 border-t border-slate-600">
                        <th className="p-1.5">
                          <input
                            type="text"
                            value={colFilters.ruta}
                            onChange={(e) => handleColFilterChange('ruta', e.target.value)}
                            placeholder="Filtrar ruta..."
                            className="w-full bg-white text-slate-800 rounded px-2 py-1 text-[11px] font-normal focus:outline-none"
                          />
                        </th>
                        <th className="p-1.5">
                          <input
                            type="text"
                            value={colFilters.cajas}
                            onChange={(e) => handleColFilterChange('cajas', e.target.value)}
                            placeholder="Cajas..."
                            className="w-full bg-white text-slate-800 rounded px-2 py-1 text-[11px] font-normal text-right focus:outline-none"
                          />
                        </th>
                        <th className="p-1.5">
                          <input
                            type="text"
                            value={colFilters.piezas}
                            onChange={(e) => handleColFilterChange('piezas', e.target.value)}
                            placeholder="Piezas..."
                            className="w-full bg-white text-slate-800 rounded px-2 py-1 text-[11px] font-normal text-right focus:outline-none"
                          />
                        </th>
                        <th className="p-1.5">
                          <input
                            type="text"
                            value={colFilters.refri}
                            onChange={(e) => handleColFilterChange('refri', e.target.value)}
                            placeholder="Refri..."
                            className="w-full bg-white text-slate-800 rounded px-2 py-1 text-[11px] font-normal text-right focus:outline-none"
                          />
                        </th>
                        <th className="p-1.5"></th>
                      </tr>
                    )}
                  </thead>

                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredRoutes.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-slate-400 text-sm">
                          No hay rutas que coincidan con el filtro seleccionado.
                        </td>
                      </tr>
                    ) : (
                      filteredRoutes.map((row) => (
                        <tr
                          key={row.id}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                        >
                          <td className="py-2 px-3 font-mono font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                            {row.ruta}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-slate-700 dark:text-slate-200 whitespace-nowrap">
                            {row.cajas.toLocaleString('es-MX')}
                            {row.cajasShift !== 'Sin color válido' && (
                              <span className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                {row.cajasShift}
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-slate-700 dark:text-slate-200 whitespace-nowrap">
                            {row.piezas.toLocaleString('es-MX')}
                            {row.piezasShift !== 'Sin color válido' && (
                              <span className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                {row.piezasShift}
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-slate-700 dark:text-slate-200 whitespace-nowrap">
                            {row.refri.toLocaleString('es-MX')}
                            {row.refriShift !== 'Sin color válido' && (
                              <span className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                {row.refriShift}
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-right font-bold text-slate-900 dark:text-white whitespace-nowrap">
                            {row.totalRuta.toLocaleString('es-MX')}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {showSummary && (
              <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="bg-oxxoDark text-white px-4 py-2.5 flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-oxxoYellow" />
                    Realizado vs Demanda y Restante
                  </span>
                </div>

                <div className="p-4 space-y-4">
                  {areaChartRows.map((item) => {
                    const pctRealizado = Math.round((item.realizado / maxAreaVal) * 100);
                    const pctDemanda = Math.round((item.demanda / maxAreaVal) * 100);
                    return (
                      <div key={item.area} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="text-slate-800 dark:text-slate-100">{item.area}</span>
                          <span className="text-slate-600 dark:text-slate-300">
                            {item.realizado.toLocaleString('es-MX')} /{' '}
                            {item.demanda.toLocaleString('es-MX')}
                          </span>
                        </div>
                        <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-oxxoRed rounded-full transition-all duration-300"
                            style={{ width: `${Math.max(pctRealizado, 4)}%` }}
                          />
                        </div>
                        <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-oxxoYellow rounded-full transition-all duration-300"
                            style={{ width: `${Math.max(pctDemanda, 4)}%` }}
                          />
                        </div>
                        <div className="text-[11px] font-semibold text-oxxoRed flex justify-between">
                          <span>Restante por surtir:</span>
                          <span>{item.restante.toLocaleString('es-MX')}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex justify-between">
                          <span>1er: {item.t1.toLocaleString('es-MX')}</span>
                          <span>2do: {item.t2.toLocaleString('es-MX')}</span>
                          <span>3er: {item.t3.toLocaleString('es-MX')}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
