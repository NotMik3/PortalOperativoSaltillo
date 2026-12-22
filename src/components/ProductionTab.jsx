import React, { useMemo, useRef, useState } from 'react';
import PlanProduccionBuilderTab from './PlanProduccionBuilderTab';
import {
  ChevronDown,
  ChevronUp,
  UploadCloud,
  FileSpreadsheet,
  AlertCircle,
  Search,
  RefreshCw,
  Factory,
  PieChart as PieChartIcon,
  Filter,
  XCircle,
  Navigation,
} from 'lucide-react';

export default function ProductionTab({
  productionData = null,
  activeShift = null,
  manualGoalsByShift = null,
  onUpdateManualGoals,
  onFileLoaded,
  onPickWithHandle,
  onRefreshFromDisk,
  onClearExcel,
  error = '',
  fileName = '',
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [subView, setSubView] = useState('plan'); // 'plan' | 'crear_plan'
  const [search, setSearch] = useState('');
  const [shiftFilter, setShiftFilter] = useState('General');
  const [showSummary, setShowSummary] = useState(true);
  const [trackingMinimized, setTrackingMinimized] = useState(false);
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
    setShiftFilter('General');
    setColFilters({ ruta: '', cajas: '', piezas: '', refri: '' });
  };

  const hasActiveFilters =
    search.trim() !== '' ||
    (shiftFilter !== 'General' && shiftFilter !== 'TODOS') ||
    Object.values(colFilters).some((v) => v.trim() !== '');

  const routes = productionData?.routes || [];
  const shiftTotals = productionData?.shiftTotals || {
    '1er Turno': { cajas: 0, piezas: 0, refri: 0 },
    '2do Turno': { cajas: 0, piezas: 0, refri: 0 },
    '3er Turno': { cajas: 0, piezas: 0, refri: 0 },
  };
  const demand = productionData?.demand || { cajas: 0, piezas: 0, refri: 0, cellRef: 'N6' };
  const lastThree = productionData?.lastThreePainted || {
    cajas: [],
    piezas: [],
    refri: [],
    all: [],
  };

  const filteredRoutes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return routes.filter((r) => {
      if (shiftFilter !== 'TODOS' && shiftFilter !== 'General') {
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

  // Gráfica dinámica por área dependiendo de la Meta y el Surtido
  const areaPies = useMemo(() => {
    const isAllTurns = shiftFilter === 'General' || shiftFilter === 'TODOS';
    const areasMeta = [
      { key: 'cajas', label: 'Cajas' },
      { key: 'piezas', label: 'Piezas' },
      { key: 'refri', label: 'Refri' },
    ];
    const gByShift = manualGoalsByShift || {
      '1er Turno': { cajas: 0, piezas: 0, refri: 0 },
      '2do Turno': { cajas: 0, piezas: 0, refri: 0 },
      '3er Turno': { cajas: 0, piezas: 0, refri: 0 },
    };

    return areasMeta.map((ar) => {
      const realizado = isAllTurns
        ? (shiftTotals['1er Turno']?.[ar.key] || 0) +
          (shiftTotals['2do Turno']?.[ar.key] || 0) +
          (shiftTotals['3er Turno']?.[ar.key] || 0)
        : shiftTotals[shiftFilter]?.[ar.key] || 0;

      const metaVal = isAllTurns
        ? (Number(gByShift['1er Turno']?.[ar.key]) || 0) +
          (Number(gByShift['2do Turno']?.[ar.key]) || 0) +
          (Number(gByShift['3er Turno']?.[ar.key]) || 0)
        : Number(gByShift[shiftFilter]?.[ar.key]) || 0;

      const restante = Math.max(0, metaVal - realizado);
      const pctSurtido = metaVal > 0 ? ((realizado / metaVal) * 100).toFixed(1) : '0.0';
      const pctRestante = metaVal > 0 ? ((restante / metaVal) * 100).toFixed(1) : '0.0';

      return {
        key: ar.key,
        label: ar.label,
        realizado,
        restante,
        meta: metaVal,
        pctSurtido,
        pctRestante,
      };
    });
  }, [shiftFilter, shiftTotals, manualGoalsByShift]);

  const targetGoalShift =
    shiftFilter === 'General' || shiftFilter === 'TODOS' ? '1er Turno' : shiftFilter;
  const currentShiftGoals = (manualGoalsByShift && manualGoalsByShift[targetGoalShift]) || {
    cajas: 0,
    piezas: 0,
    refri: 0,
  };

  const handleGoalChange = (areaKey, valStr) => {
    if (!onUpdateManualGoals) return;
    const num = Math.max(0, Number(valStr) || 0);
    onUpdateManualGoals((prev) => {
      const base = prev || {
        '1er Turno': { cajas: 0, piezas: 0, refri: 0 },
        '2do Turno': { cajas: 0, piezas: 0, refri: 0 },
        '3er Turno': { cajas: 0, piezas: 0, refri: 0 },
      };
      return {
        ...base,
        [targetGoalShift]: {
          ...(base[targetGoalShift] || { cajas: 0, piezas: 0, refri: 0 }),
          [areaKey]: num,
        },
      };
    });
  };

  const hasData = routes.length > 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubView('plan')}
            aria-pressed={subView === 'plan'}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
              subView === 'plan'
                ? 'bg-oxxoRed text-white shadow-md ring-2 ring-oxxoRed/40'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            Avance de producción
          </button>

          <button
            type="button"
            onClick={() => setSubView('crear_plan')}
            aria-pressed={subView === 'crear_plan'}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
              subView === 'crear_plan'
                ? 'bg-oxxoRed text-white shadow-md ring-2 ring-oxxoRed/40'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            Crear plan
          </button>
        </div>
      </div>

      {subView === 'crear_plan' ? (
        <PlanProduccionBuilderTab />
      ) : (
        <>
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
          <div className="md:hidden text-center py-6 text-xs font-semibold text-slate-500 dark:text-slate-400">
            Sin archivo de Plan de producción cargado. La carga de archivos Excel está disponible desde computadora.
          </div>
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
            onClick={() => (onPickWithHandle ? onPickWithHandle(inputRef) : inputRef.current?.click())}
            className={`hidden md:block cursor-pointer border-2 border-dashed rounded-xl p-10 text-center transition ${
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
              Sube o arrastra aquí tu archivo EXCEL desde la carpeta compartida, si haces un cambio en tu archivo solo da clic en el botón Refresh, no es necesario volver a subir el archivo.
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
          {/* Tarjetas por Turno */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {['1er Turno', '2do Turno', '3er Turno'].map((turnKey, idx) => {
              const t = shiftTotals[turnKey] || { cajas: 0, piezas: 0, refri: 0 };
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
                    setShiftFilter((prev) => (prev === turnKey ? 'General' : turnKey))
                  }
                  className={`cursor-pointer rounded-xl border p-4 transition shadow-sm bg-white dark:bg-slate-900 ${
                    shiftFilter === turnKey
                      ? 'border-oxxoRed ring-2 ring-oxxoRed/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${dotClass}`} />
                      {turnKey}
                    </span>
                    <Factory className="w-4 h-4 text-slate-400" />
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-950 p-2 border border-slate-100 dark:border-slate-800">
                      <span className="block text-[10px] font-bold text-slate-400 uppercase">
                        Cajas
                      </span>
                      <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {t.cajas.toLocaleString('es-MX')}
                      </span>
                    </div>
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-950 p-2 border border-slate-100 dark:border-slate-800">
                      <span className="block text-[10px] font-bold text-slate-400 uppercase">
                        Piezas
                      </span>
                      <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {t.piezas.toLocaleString('es-MX')}
                      </span>
                    </div>
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-950 p-2 border border-slate-100 dark:border-slate-800">
                      <span className="block text-[10px] font-bold text-slate-400 uppercase">
                        Refri
                      </span>
                      <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {t.refri.toLocaleString('es-MX')}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Ruta en seguimiento (minimizables) */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">
                <Navigation className="w-4 h-4 text-oxxoRed" />
                Ruta en seguimiento
              </div>
              <button
                type="button"
                onClick={() => setTrackingMinimized((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
              >
                {trackingMinimized ? (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    <span>Expandir</span>
                  </>
                ) : (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    <span>Minimizar</span>
                  </>
                )}
              </button>
            </div>

            {!trackingMinimized && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {[
                  { key: 'cajas', label: 'Cajas', items: lastThree.cajas },
                  { key: 'piezas', label: 'Piezas', items: lastThree.piezas },
                  { key: 'refri', label: 'Refri', items: lastThree.refri },
                ].map((grp) => (
                  <div
                    key={grp.key}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-3 space-y-1.5"
                  >
                    <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                      {grp.label}
                    </div>
                    {grp.items.length === 0 ? (
                      <div className="text-[11px] text-slate-400 italic">Sin registros</div>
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
            )}
          </div>

          {/* Barra superior de controles */}
          <div className="rounded-xl overflow-hidden shadow-sm border border-slate-200 dark:border-slate-800">
            <div className="bg-oxxoRed text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {['1er Turno', '2do Turno', '3er Turno', 'General'].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setShiftFilter(opt)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                      shiftFilter === opt || (opt === 'General' && shiftFilter === 'TODOS')
                        ? 'bg-oxxoRed text-white shadow-md ring-2 ring-oxxoRed/40'
                        : 'bg-white/15 hover:bg-white/25 text-white'
                    }`}
                  >
                    {opt}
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
                  title={showSummary ? 'Ocultar Gráficas' : 'Ver Gráficas'}
                  aria-label={showSummary ? 'Ocultar Gráficas' : 'Ver Gráficas'}
                  className="group inline-flex items-center gap-0 hover:gap-1.5 bg-white/15 hover:bg-white/25 text-white border border-white/40 text-xs font-bold px-2.5 py-2 rounded-lg transition-all"
                >
                  <PieChartIcon className="w-4 h-4 shrink-0" />
                  <span className="max-w-0 overflow-hidden opacity-0 group-hover:max-w-xs group-hover:opacity-100 transition-all duration-200 whitespace-nowrap">
                    {showSummary ? 'Ocultar Gráficas' : 'Ver Gráficas'}
                  </span>
                </button>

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

                {onClearExcel && (
                  <button
                    type="button"
                    onClick={onClearExcel}
                    title="Quitar el Excel cargado"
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

          {/* Tabla centrada y ajustada al texto + Gráficas por área */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div
              className={`${
                showSummary ? 'lg:col-span-8' : 'lg:col-span-12'
              } flex justify-center`}
            >
              <div className="w-fit max-w-full bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="overflow-x-auto max-h-[68vh]">
                  <table className="w-auto table-auto text-center border-collapse text-xs">
                    <thead className="bg-oxxoDark text-white sticky top-0 z-10 select-none">
                      <tr>
                        <th className="py-2 px-3 font-bold text-center whitespace-nowrap">Ruta</th>
                        <th className="py-2 px-3 font-bold text-center whitespace-nowrap">Cajas</th>
                        <th className="py-2 px-3 font-bold text-center whitespace-nowrap">Piezas</th>
                        <th className="py-2 px-3 font-bold text-center whitespace-nowrap">Refri</th>
                      </tr>

                      {showColumnFilters && (
                        <tr className="bg-slate-800 border-t border-slate-600">
                          <th className="p-1">
                            <input
                              type="text"
                              value={colFilters.ruta}
                              onChange={(e) => handleColFilterChange('ruta', e.target.value)}
                              placeholder="Ruta..."
                              className="w-24 bg-white text-slate-800 rounded px-1.5 py-0.5 text-[11px] text-center font-normal focus:outline-none"
                            />
                          </th>
                          <th className="p-1">
                            <input
                              type="text"
                              value={colFilters.cajas}
                              onChange={(e) => handleColFilterChange('cajas', e.target.value)}
                              placeholder="Cajas..."
                              className="w-20 bg-white text-slate-800 rounded px-1.5 py-0.5 text-[11px] text-center font-normal focus:outline-none"
                            />
                          </th>
                          <th className="p-1">
                            <input
                              type="text"
                              value={colFilters.piezas}
                              onChange={(e) => handleColFilterChange('piezas', e.target.value)}
                              placeholder="Piezas..."
                              className="w-20 bg-white text-slate-800 rounded px-1.5 py-0.5 text-[11px] text-center font-normal focus:outline-none"
                            />
                          </th>
                          <th className="p-1">
                            <input
                              type="text"
                              value={colFilters.refri}
                              onChange={(e) => handleColFilterChange('refri', e.target.value)}
                              placeholder="Refri..."
                              className="w-20 bg-white text-slate-800 rounded px-1.5 py-0.5 text-[11px] text-center font-normal focus:outline-none"
                            />
                          </th>
                        </tr>
                      )}
                    </thead>

                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {filteredRoutes.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-8 px-6 text-center text-slate-400 text-sm">
                            No hay rutas que coincidan con el filtro seleccionado.
                          </td>
                        </tr>
                      ) : (
                        filteredRoutes.map((row) => {
                          const shiftColorStyle = (shiftName, hexCode) => {
                            if (shiftName === '1er Turno') {
                              return { backgroundColor: '#FFFF00', color: '#0f172a', fontWeight: 800 };
                            }
                            if (shiftName === '2do Turno') {
                              return { backgroundColor: '#00FF00', color: '#0f172a', fontWeight: 800 };
                            }
                            if (shiftName === '3er Turno') {
                              return { backgroundColor: '#00B0F0', color: '#0f172a', fontWeight: 800 };
                            }
                            if (hexCode && /^[0-9A-F]{6}$/.test(hexCode) && hexCode !== 'FFFFFF' && hexCode !== '000000') {
                              return { backgroundColor: `#${hexCode}`, color: '#0f172a', fontWeight: 800 };
                            }
                            return undefined;
                          };
                          return (
                            <tr
                              key={row.id}
                              className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                            >
                              <td className="py-1.5 px-3 text-center font-mono font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                                {row.ruta}
                              </td>
                              <td
                                style={shiftColorStyle(row.cajasShift, row.cajasHex)}
                                className="py-1.5 px-3 text-center font-mono text-slate-700 dark:text-slate-200 whitespace-nowrap"
                              >
                                {row.cajas.toLocaleString('es-MX')}
                              </td>
                              <td
                                style={shiftColorStyle(row.piezasShift, row.piezasHex)}
                                className="py-1.5 px-3 text-center font-mono text-slate-700 dark:text-slate-200 whitespace-nowrap"
                              >
                                {row.piezas.toLocaleString('es-MX')}
                              </td>
                              <td
                                style={shiftColorStyle(row.refriShift, row.refriHex)}
                                className="py-1.5 px-3 text-center font-mono text-slate-700 dark:text-slate-200 whitespace-nowrap"
                              >
                                {row.refri.toLocaleString('es-MX')}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {showSummary && (
              <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="bg-oxxoDark text-white px-4 py-2.5 flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-2">
                    <PieChartIcon className="w-4 h-4 text-oxxoYellow" />
                    Gráficas en Pastel ({shiftFilter === 'TODOS' ? 'General' : shiftFilter})
                  </span>
                </div>

                <div className="p-4 grid grid-cols-1 gap-3">
                  {areaPies.map((pie) => {
                    const pctVal =
                      Number(pie.meta) > 0
                        ? Math.min(100, Math.max(0, (Number(pie.realizado) / Number(pie.meta)) * 100))
                        : 0;
                    const barClass = 'theme-gradient-bar';
                    return (
                      <div
                        key={pie.key}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-3 flex flex-col space-y-1.5"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-extrabold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                            {pie.label} · Meta: {pie.meta.toLocaleString('es-MX')}
                          </span>
                          <span className="text-lg font-black text-emerald-600">
                            {pctVal.toFixed(0)}%
                          </span>
                        </div>
                        <div className="relative h-2 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${barClass}`}
                            style={{ width: `${pctVal}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] font-bold text-emerald-600">
                          <span>Surtido: {pie.realizado.toLocaleString('es-MX')}</span>
                          <span>({pie.pctSurtido}%)</span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          <span>Restante: {pie.restante.toLocaleString('es-MX')}</span>
                          <span>({pie.pctRestante}%)</span>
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
        </>
      )}
    </div>
  );
}