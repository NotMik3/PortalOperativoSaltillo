import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Award,
  Beer,
  Plus,
  Trash2,
  Store,
  DoorOpen,
  Search,
  Download,
  UserCheck,
  RefreshCw,
  UploadCloud,
  FileSpreadsheet,
  AlertCircle,
  BarChart3,
  Filter,
  XCircle,
} from 'lucide-react';
import {
  DEFAULT_STORES_COMMENTS_CATALOG,
  summarizeStoreComments,
} from '../utils/storesProcessor';

const BAR_COLORS = [
  'theme-gradient-bar',
  'theme-gradient-bar-alt',
];

export default function StoresTab({
  closedStores = [],
  openingsStores = [],
  beerStores = [],
  onAddBeerStore,
  onDeleteBeerStore,
  onUpdateBeerStore,
  topFneStores = [],
  onAddTopFneStore,
  onDeleteTopFneStore,
  onUpdateTopFneStore,
  storesCommentsCatalog = DEFAULT_STORES_COMMENTS_CATALOG,
  fneCommentsCatalog = DEFAULT_STORES_COMMENTS_CATALOG,
  onUpdateComment,
  onFileLoaded,
  onPickWithHandle,
  onRefreshFromDisk,
  error = '',
  fileName = '',
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const [subTab, setSubTab] = useState('cerradas'); // 'cerradas' | 'aperturas' | 'cerveza'
  const [beerRetek, setBeerRetek] = useState('');
  const [beerDescripcion, setBeerDescripcion] = useState('');
  const [beerEstatus, setBeerEstatus] = useState('');
  const [beerComentario, setBeerComentario] = useState('');
  const [fneRetek, setFneRetek] = useState('');
  const [fneDescripcion, setFneDescripcion] = useState('');
  const [fneEstatus, setFneEstatus] = useState('');
  const [fneComentario, setFneComentario] = useState('');
  const [search, setSearch] = useState('');
  const [notificadorFilter, setNotificadorFilter] = useState('TODOS');
  const [showSummary, setShowSummary] = useState(true);
  const [showColumnFilters, setShowColumnFilters] = useState(true);

  const [colFilters, setColFilters] = useState({
    retek: '',
    tienda: '',
    fechaAviso: '',
    notifico: '',
    fechaApertura: '',
    estatus: '',
    comentario: '',
  });

  const handleColFilterChange = (col, val) => {
    setColFilters((prev) => ({ ...prev, [col]: val }));
  };

  const clearAllFilters = () => {
    setSearch('');
    setNotificadorFilter('TODOS');
    setColFilters({
      retek: '',
      tienda: '',
      fechaAviso: '',
      notifico: '',
      fechaApertura: '',
      estatus: '',
      comentario: '',
    });
  };

  const hasActiveFilters =
    search.trim() !== '' ||
    notificadorFilter !== 'TODOS' ||
    Object.values(colFilters).some((v) => v.trim() !== '');

  const handleFiles = (files) => {
    if (!files || files.length === 0) return;
    if (onFileLoaded) onFileLoaded(files[0]);
  };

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

  const activeRows =
    subTab === 'cerradas'
      ? closedStores
      : subTab === 'aperturas'
      ? openingsStores
      : subTab === 'cerveza'
      ? beerStores
      : topFneStores;

  const allCommentOptions = useMemo(() => {
    const baseCatalog =
      subTab === 'top_fne'
        ? [...(fneCommentsCatalog || []), ...(storesCommentsCatalog || [])]
        : storesCommentsCatalog || [];
    const set = new Set(baseCatalog);
    activeRows.forEach((r) => {
      if (r.comentario) set.add(r.comentario);
    });
    return Array.from(set);
  }, [storesCommentsCatalog, fneCommentsCatalog, activeRows, subTab]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeRows.filter((row) => {
      const matchesNotif =
        notificadorFilter === 'TODOS' ||
        String(row.notifico || '').toLowerCase() === notificadorFilter.toLowerCase();
      if (!matchesNotif) return false;

      if (q) {
        const matchesQuery =
          String(row.retek || '').toLowerCase().includes(q) ||
          String(row.tienda || '').toLowerCase().includes(q) ||
          String(row.notifico || '').toLowerCase().includes(q) ||
          String(row.comentario || '').toLowerCase().includes(q) ||
          String(row.estatus || '').toLowerCase().includes(q);
        if (!matchesQuery) return false;
      }

      if (
        colFilters.retek &&
        !String(row.retek || '').toLowerCase().includes(colFilters.retek.toLowerCase())
      ) {
        return false;
      }
      if (
        colFilters.tienda &&
        !String(row.tienda || '').toLowerCase().includes(colFilters.tienda.toLowerCase())
      ) {
        return false;
      }
      if (
        colFilters.fechaAviso &&
        !String(row.fechaAviso || '').toLowerCase().includes(colFilters.fechaAviso.toLowerCase())
      ) {
        return false;
      }
      if (
        colFilters.notifico &&
        !String(row.notifico || '').toLowerCase().includes(colFilters.notifico.toLowerCase())
      ) {
        return false;
      }
      if (
        subTab === 'aperturas' &&
        colFilters.fechaApertura &&
        !String(row.fechaApertura || '')
          .toLowerCase()
          .includes(colFilters.fechaApertura.toLowerCase())
      ) {
        return false;
      }
      if (
        subTab === 'aperturas' &&
        colFilters.estatus &&
        !String(row.estatus || '').toLowerCase().includes(colFilters.estatus.toLowerCase())
      ) {
        return false;
      }
      if (colFilters.comentario) {
        if (colFilters.comentario === '__SIN_COMENTARIO__' && row.comentario) return false;
        if (
          colFilters.comentario !== '__SIN_COMENTARIO__' &&
          row.comentario !== colFilters.comentario
        ) {
          return false;
        }
      }

      return true;
    });
  }, [activeRows, search, notificadorFilter, colFilters, subTab]);

  const { list: commentSummary, sinComentario } = useMemo(
    () => summarizeStoreComments(activeRows),
    [activeRows]
  );

  const maxChartCount = useMemo(() => {
    if (commentSummary.length === 0) return 1;
    return Math.max(...commentSummary.map((c) => c.total));
  }, [commentSummary]);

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

  const hasExcelData = closedStores.length > 0 || openingsStores.length > 0;
  const totalStoresCount =
    closedStores.length + openingsStores.length + beerStores.length + topFneStores.length;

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

        <>
          {/* KPIs de tiendas enlistadas (Cerradas, Aperturas y Total) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div
              onClick={() => setSubTab('cerradas')}
              className={`cursor-pointer rounded-xl border p-4 transition shadow-sm ${
                subTab === 'cerradas'
                  ? 'border-oxxoRed bg-white dark:bg-slate-900 ring-2 ring-oxxoRed/20'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Tiendas Cerradas Enlistadas
                </span>
                <Store className="w-4 h-4 text-oxxoRed" />
              </div>
              <div className="text-2xl font-extrabold text-oxxoRed mt-1">{closedStores.length}</div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Clic para ver listado de cerradas
              </p>
            </div>

            <div
              onClick={() => setSubTab('aperturas')}
              className={`cursor-pointer rounded-xl border p-4 transition shadow-sm ${
                subTab === 'aperturas'
                  ? 'border-emerald-600 bg-white dark:bg-slate-900 ring-2 ring-emerald-600/20'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Aperturas Enlistadas
                </span>
                <DoorOpen className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-extrabold text-emerald-600 mt-1">
                {openingsStores.length}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Clic para ver listado de aperturas
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Total Tiendas Enlistadas
                </span>
                <FileSpreadsheet className="w-4 h-4 text-oxxoYellow" />
              </div>
              <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
                {totalStoresCount}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                {fileName ? `Archivo: ${fileName}` : 'Archivo cargado'}
              </p>
            </div>
          </div>

          {/* Barra superior de sub-pestañas y controles */}
          <div className="rounded-xl overflow-hidden shadow-sm border border-slate-200 dark:border-slate-800">
            <div className="bg-oxxoRed text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSubTab('cerradas')}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                    subTab === 'cerradas'
                      ? 'bg-oxxoYellow text-slate-900 shadow-sm'
                      : 'bg-white/15 hover:bg-white/25 text-white'
                  }`}
                >
                  <Store className="w-4 h-4" />
                  Tiendas Cerradas ({closedStores.length})
                </button>

                <button
                  type="button"
                  onClick={() => setSubTab('aperturas')}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                    subTab === 'aperturas'
                      ? 'bg-oxxoYellow text-slate-900 shadow-sm'
                      : 'bg-white/15 hover:bg-white/25 text-white'
                  }`}
                >
                  <DoorOpen className="w-4 h-4" />
                  Aperturas ({openingsStores.length})
                </button>

                <button
                  type="button"
                  onClick={() => setSubTab('cerveza')}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                    subTab === 'cerveza'
                      ? 'bg-oxxoYellow text-slate-900 shadow-sm'
                      : 'bg-white/15 hover:bg-white/25 text-white'
                  }`}
                >
                  <Beer className="w-4 h-4" />
                  Tiendas SAL300 ({beerStores.length})
                </button>

                <button
                  type="button"
                  onClick={() => setSubTab('top_fne')}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                    subTab === 'top_fne'
                      ? 'bg-oxxoYellow text-slate-900 shadow-sm'
                      : 'bg-white/15 hover:bg-white/25 text-white'
                  }`}
                >
                  <Award className="w-4 h-4" />
                  Tiendas TOP FNE ({topFneStores.length})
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

                {onRefreshFromDisk && (
                  <button
                    type="button"
                    onClick={() => onRefreshFromDisk(inputRef)}
                    title="Releer archivo desde su última ubicación"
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
                  <RefreshCw className="w-3.5 h-3.5" />
                  Cambiar Excel
                </button>

                <button
                  type="button"
                  onClick={handleExportStoresExcel}
                  className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-2 rounded-lg transition shadow-sm"
                >
                  <Download className="w-3.5 h-3.5" />
                  Exportar Excel
                </button>
              </div>
            </div>

            {/* Sub-barra de búsqueda rápida y filtro por Notificó */}
            <div className="bg-oxxoDark text-white px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <span>
                  Mostrando: <strong className="text-oxxoYellow">{filteredRows.length}</strong> de{' '}
                  {activeRows.length} tiendas
                </span>

                <div className="inline-flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-oxxoYellow" />
                  <select
                    value={notificadorFilter}
                    onChange={(e) => setNotificadorFilter(e.target.value)}
                    aria-label="Filtrar por quien notificó"
                    className="bg-slate-800 text-white border border-slate-600 rounded px-2 py-1 text-xs font-semibold focus:outline-none"
                  >
                    {notificadores.map((name) => (
                      <option key={name} value={name}>
                        {name === 'TODOS' ? 'Notificó: Todos' : `Notificó: ${name}`}
                      </option>
                    ))}
                  </select>
                </div>

                {notificadorStats && (
                  <span className="bg-amber-500/20 border border-amber-400/40 text-amber-200 px-2 py-0.5 rounded font-semibold">
                    {notificadorFilter}: {notificadorStats.closedCount} cerradas ·{' '}
                    {notificadorStats.openCount} aperturas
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
                  placeholder="Buscar RETEK, tienda o comentario..."
                  className="w-full bg-white text-slate-800 rounded-md pl-8 pr-3 py-1 text-xs focus:outline-none"
                />
              </div>
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2.5 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 px-4 py-3 rounded-lg text-sm">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-oxxoRed" />
              <div>
                <p className="font-semibold">Error al procesar el archivo</p>
                <p>{error}</p>
              </div>
            </div>
          )}

          {subTab === 'cerveza' && (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                <Beer className="w-4 h-4 text-amber-500" />
                Agregar tienda SAL300 sin cerveza
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                <input
                  type="text"
                  value={beerRetek}
                  onChange={(e) => setBeerRetek(e.target.value)}
                  placeholder="Retek"
                  className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-oxxoRed"
                />
                <input
                  type="text"
                  value={beerDescripcion}
                  onChange={(e) => setBeerDescripcion(e.target.value)}
                  placeholder="Descripción"
                  className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-oxxoRed"
                />
                <input
                  type="text"
                  value={beerEstatus}
                  onChange={(e) => setBeerEstatus(e.target.value)}
                  placeholder="Estatus"
                  className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-oxxoRed"
                />
                <input
                  type="text"
                  list="comments-list-cerveza"
                  value={beerComentario}
                  onChange={(e) => setBeerComentario(e.target.value)}
                  placeholder="Comentario"
                  className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-oxxoRed"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!beerRetek.trim() && !beerDescripcion.trim()) return;
                    if (onAddBeerStore) {
                      onAddBeerStore({
                        id: `beer-${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                        retek: beerRetek.trim(),
                        tienda: beerDescripcion.trim(),
                        estatus: beerEstatus.trim(),
                        comentario: beerComentario.trim(),
                      });
                    }
                    setBeerRetek('');
                    setBeerDescripcion('');
                    setBeerEstatus('');
                    setBeerComentario('');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Agregar
                </button>
              </div>
              <datalist id="comments-list-cerveza">
                {allCommentOptions.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
          )}

          {subTab === 'top_fne' && (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                <Award className="w-4 h-4 text-oxxoRed" />
                Agregar tienda TOP FNE
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                <input
                  type="text"
                  value={fneRetek}
                  onChange={(e) => setFneRetek(e.target.value)}
                  placeholder="Retek"
                  className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-oxxoRed"
                />
                <input
                  type="text"
                  value={fneDescripcion}
                  onChange={(e) => setFneDescripcion(e.target.value)}
                  placeholder="Descripción"
                  className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-oxxoRed"
                />
                <input
                  type="text"
                  value={fneEstatus}
                  onChange={(e) => setFneEstatus(e.target.value)}
                  placeholder="Estatus (ej. PENDIENTE / AUDITADA)"
                  className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-oxxoRed"
                />
                <input
                  type="text"
                  list="comments-list-top-fne"
                  value={fneComentario}
                  onChange={(e) => setFneComentario(e.target.value)}
                  placeholder="Comentario"
                  className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-oxxoRed"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!fneRetek.trim() && !fneDescripcion.trim()) return;
                    if (onAddTopFneStore) {
                      onAddTopFneStore({
                        id: `fne-${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                        retek: fneRetek.trim(),
                        tienda: fneDescripcion.trim(),
                        estatus: fneEstatus.trim(),
                        comentario: fneComentario.trim(),
                      });
                    }
                    setFneRetek('');
                    setFneDescripcion('');
                    setFneEstatus('');
                    setFneComentario('');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Agregar
                </button>
              </div>
              <datalist id="comments-list-top-fne">
                {allCommentOptions.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
          )}

          {!hasExcelData && subTab !== 'cerveza' && subTab !== 'top_fne' ? (
            <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 p-6">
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
                className={`cursor-pointer border-2 border-dashed rounded-xl p-10 text-center transition ${
                  dragging
                    ? 'border-oxxoRed bg-red-50/60 dark:bg-red-950/30'
                    : 'border-slate-300 dark:border-slate-700 hover:border-oxxoRed hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="mx-auto w-14 h-14 rounded-full bg-red-50 dark:bg-red-950/60 text-oxxoRed flex items-center justify-center mb-4">
                  <UploadCloud className="w-7 h-7" />
                </div>
                <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
                  Sube tu archivo de Tiendas Cerradas y Aperturas
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                  Arrastra aquí tu archivo <span className="font-semibold">.xlsx</span> con las hojas{' '}
                  <code className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-xs">
                    TIENDAS CERRADAS
                  </code>{' '}
                  y{' '}
                  <code className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-xs">
                    APERTURAS
                  </code>
                  .
                </p>
                <button
                  type="button"
                  className="mt-5 inline-flex items-center gap-2 bg-oxxoRed hover:bg-red-700 text-white font-semibold text-sm px-5 py-2.5 rounded-lg transition shadow-sm"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  Seleccionar archivo Excel
                </button>
              </div>
            </div>
          ) : (
            <>
          {/* Tabla + Gráfica por comentario homologado */}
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
                      <th className="py-2.5 px-3 font-bold whitespace-nowrap">Retek</th>
                      <th className="py-2.5 px-3 font-bold">
                        {subTab === 'cerveza' || subTab === 'top_fne' ? 'Descripción' : 'Tienda'}
                      </th>
                      {subTab !== 'cerveza' && subTab !== 'top_fne' && (
                        <>
                          <th className="py-2.5 px-3 font-bold whitespace-nowrap">Fecha de aviso</th>
                          <th className="py-2.5 px-3 font-bold whitespace-nowrap">Notificó</th>
                        </>
                      )}
                      {subTab === 'aperturas' && (
                        <>
                          <th className="py-2.5 px-3 font-bold whitespace-nowrap">
                            Fecha entrega
                          </th>
                          <th className="py-2.5 px-3 font-bold whitespace-nowrap">
                            Días para entrega
                          </th>
                          <th className="py-2.5 px-3 font-bold whitespace-nowrap">
                            Fecha apertura
                          </th>
                        </>
                      )}
                      {(subTab === 'aperturas' || subTab === 'cerveza' || subTab === 'top_fne') && (
                        <th className="py-2.5 px-3 font-bold whitespace-nowrap">Estatus</th>
                      )}
                      <th className="py-2.5 px-3 font-bold min-w-[230px]">Comentario</th>
                      {(subTab === 'cerveza' || subTab === 'top_fne') && (
                        <th className="py-2.5 px-3 font-bold text-center whitespace-nowrap">
                          Acción
                        </th>
                      )}
                    </tr>

                    {showColumnFilters && (
                      <tr className="bg-slate-800 border-t border-slate-600">
                        <th className="p-1.5">
                          <input
                            type="text"
                            value={colFilters.retek}
                            onChange={(e) => handleColFilterChange('retek', e.target.value)}
                            placeholder="Retek..."
                            className="w-full bg-white text-slate-800 rounded px-2 py-1 text-[11px] font-normal focus:outline-none"
                          />
                        </th>
                        <th className="p-1.5">
                          <input
                            type="text"
                            value={colFilters.tienda}
                            onChange={(e) => handleColFilterChange('tienda', e.target.value)}
                            placeholder={subTab === 'cerveza' || subTab === 'top_fne' ? 'Descripción...' : 'Filtrar tienda...'}
                            className="w-full bg-white text-slate-800 rounded px-2 py-1 text-[11px] font-normal focus:outline-none"
                          />
                        </th>
                        {subTab !== 'cerveza' && subTab !== 'top_fne' && (
                          <>
                            <th className="p-1.5">
                              <input
                                type="text"
                                value={colFilters.fechaAviso}
                                onChange={(e) => handleColFilterChange('fechaAviso', e.target.value)}
                                placeholder="Fecha..."
                                className="w-full bg-white text-slate-800 rounded px-2 py-1 text-[11px] font-normal focus:outline-none"
                              />
                            </th>
                            <th className="p-1.5">
                              <input
                                type="text"
                                value={colFilters.notifico}
                                onChange={(e) => handleColFilterChange('notifico', e.target.value)}
                                placeholder="Notificó..."
                                className="w-full bg-white text-slate-800 rounded px-2 py-1 text-[11px] font-normal focus:outline-none"
                              />
                            </th>
                          </>
                        )}
                        {subTab === 'aperturas' && (
                          <>
                            <th className="p-1.5"></th>
                            <th className="p-1.5"></th>
                            <th className="p-1.5">
                              <input
                                type="text"
                                value={colFilters.fechaApertura}
                                onChange={(e) =>
                                  handleColFilterChange('fechaApertura', e.target.value)
                                }
                                placeholder="Apertura..."
                                className="w-full bg-white text-slate-800 rounded px-2 py-1 text-[11px] font-normal focus:outline-none"
                              />
                            </th>
                          </>
                        )}
                        {(subTab === 'aperturas' || subTab === 'cerveza' || subTab === 'top_fne') && (
                          <th className="p-1.5">
                            <input
                              type="text"
                              value={colFilters.estatus}
                              onChange={(e) => handleColFilterChange('estatus', e.target.value)}
                              placeholder="Estatus..."
                              className="w-full bg-white text-slate-800 rounded px-2 py-1 text-[11px] font-normal focus:outline-none"
                            />
                          </th>
                        )}
                        <th className="p-1.5">
                          <select
                            value={colFilters.comentario}
                            onChange={(e) => handleColFilterChange('comentario', e.target.value)}
                            className="w-full bg-white text-slate-800 rounded px-1.5 py-1 text-[11px] font-normal focus:outline-none"
                          >
                            <option value="">Todos los comentarios</option>
                            <option value="__SIN_COMENTARIO__">-- Sin comentario --</option>
                            {allCommentOptions.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </th>
                        {(subTab === 'cerveza' || subTab === 'top_fne') && <th className="p-1.5"></th>}
                      </tr>
                    )}
                  </thead>

                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={subTab === 'aperturas' ? 9 : 5}
                          className="py-10 px-4 text-center text-slate-400 text-sm"
                        >
                          No hay registros que coincidan con los filtros seleccionados.
                        </td>
                      </tr>
                    ) : (
                      filteredRows.map((row) => {
                        const listId = `comments-list-${subTab}`;
                        return (
                          <tr
                            key={row.id}
                            className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                          >
                            <td className="py-2 px-3 font-mono font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                              {row.retek || '—'}
                            </td>
                            <td className="py-2 px-3 font-medium text-slate-700 dark:text-slate-200">
                              <span>{row.tienda || '—'}</span>
                              {subTab === 'aperturas' && row.wasInClosedList && (
                                <span className="ml-2 inline-block bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-bold px-1.5 py-0.5 rounded">
                                  En cerradas
                                </span>
                              )}
                            </td>
                            {subTab !== 'cerveza' && subTab !== 'top_fne' && (
                              <>
                                <td className="py-2 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                  {row.fechaAviso || '—'}
                                </td>
                                <td className="py-2 px-3 font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                                  {row.notifico || '—'}
                                </td>
                              </>
                            )}
                            {subTab === 'aperturas' && (
                              <>
                                <td className="py-2 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                  {row.fechaEntrega || '—'}
                                </td>
                                <td className="py-2 px-3 font-mono font-bold whitespace-nowrap">
                                  {typeof row.diasRestantesEntrega === 'number' ? (
                                    <span
                                      className={`inline-block px-2 py-0.5 rounded text-[11px] ${
                                        row.diasRestantesEntrega < 0
                                          ? 'bg-red-100 text-red-800'
                                          : row.diasRestantesEntrega <= 7
                                          ? 'bg-amber-100 text-amber-800'
                                          : 'bg-emerald-100 text-emerald-800'
                                      }`}
                                    >
                                      {row.diasRestantesEntrega} días
                                    </span>
                                  ) : (
                                    '—'
                                  )}
                                </td>
                                <td className="py-2 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                  {row.fechaApertura || '—'}
                                </td>
                              </>
                            )}
                            {(subTab === 'aperturas' || subTab === 'cerveza' || subTab === 'top_fne') && (
                              <td className="py-1.5 px-3 whitespace-nowrap">
                                {subTab === 'cerveza' || subTab === 'top_fne' ? (
                                  <input
                                    type="text"
                                    value={row.estatus || ''}
                                    onChange={(e) => {
                                      if (subTab === 'cerveza' && onUpdateBeerStore) {
                                        onUpdateBeerStore(row.id, { estatus: e.target.value });
                                      } else if (subTab === 'top_fne' && onUpdateTopFneStore) {
                                        onUpdateTopFneStore(row.id, { estatus: e.target.value });
                                      }
                                    }}
                                    placeholder="Estatus..."
                                    className="w-28 border border-slate-200 dark:border-slate-700 rounded px-2 py-1 text-xs bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-oxxoRed"
                                  />
                                ) : (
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
                                )}
                              </td>
                            )}
                            <td className="py-1.5 px-3">
                              <input
                                type="text"
                                list={listId}
                                value={row.comentario || ''}
                                onChange={(e) => onUpdateComment(subTab, row.id, e.target.value)}
                                placeholder="Seleccionar o escribir..."
                                className={`w-full border rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-oxxoRed ${
                                  row.comentario
                                    ? 'border-emerald-300 bg-emerald-50/50 dark:bg-emerald-950/30 text-slate-800 dark:text-slate-100 font-medium'
                                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300'
                                }`}
                              />
                            </td>
                            {(subTab === 'cerveza' || subTab === 'top_fne') && (
                              <td className="py-1.5 px-3 text-center">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (subTab === 'cerveza' && onDeleteBeerStore) {
                                      onDeleteBeerStore(row.id);
                                    } else if (subTab === 'top_fne' && onDeleteTopFneStore) {
                                      onDeleteTopFneStore(row.id);
                                    }
                                  }}
                                  title="Quitar tienda"
                                  className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded transition"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            )}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
                <datalist id={`comments-list-${subTab}`}>
                  {allCommentOptions.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
            </div>

            {/* Gráfica y resumen por comentario homologado */}
            {showSummary && (
              <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="bg-oxxoDark text-white px-4 py-2.5 flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-oxxoYellow" />
                    Gráfica por Comentario ({subTab === 'cerradas' ? 'Cerradas' : 'Aperturas'})
                  </span>
                  <span className="text-[11px] font-normal text-slate-300">
                    {activeRows.length - sinComentario}/{activeRows.length} con motivo
                  </span>
                </div>

                <div className="p-4 space-y-4">
                  {commentSummary.length === 0 ? (
                    <div className="text-center py-8 text-xs text-slate-400">
                      Asigna comentarios homologados en la tabla para visualizar la gráfica.
                    </div>
                  ) : (
                    <>
                      <div className="space-y-3">
                        {commentSummary.map((item, idx) => {
                          const pctOfMax = Math.round((item.total / maxChartCount) * 100);
                          const pctOfTotal =
                            activeRows.length > 0
                              ? ((item.total / activeRows.length) * 100).toFixed(1)
                              : 0;
                          const barColor = BAR_COLORS[idx % BAR_COLORS.length];

                          return (
                            <div key={item.comentario} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-semibold text-slate-700 dark:text-slate-200 truncate pr-2">
                                  {item.comentario}
                                </span>
                                <span className="font-bold text-slate-900 dark:text-white whitespace-nowrap">
                                  {item.total}{' '}
                                  <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                                    ({pctOfTotal}%)
                                  </span>
                                </span>
                              </div>
                              <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                <div
                                  className={`h-full ${barColor} rounded-full transition-all duration-300`}
                                  style={{ width: `${Math.max(pctOfMax, 6)}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                        <table className="w-full text-xs border-collapse">
                          <thead>
                            <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                              <th className="py-1.5 px-2 text-left font-semibold">Comentario</th>
                              <th className="py-1.5 px-2 text-right font-semibold">Tiendas</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {commentSummary.map((item) => (
                              <tr
                                key={item.comentario}
                                onClick={() =>
                                  handleColFilterChange(
                                    'comentario',
                                    colFilters.comentario === item.comentario ? '' : item.comentario
                                  )
                                }
                                title="Clic para filtrar la tabla por este comentario"
                                className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60"
                              >
                                <td className="py-1.5 px-2 text-slate-700 dark:text-slate-200">
                                  {item.comentario}
                                </td>
                                <td className="py-1.5 px-2 text-right font-bold text-oxxoRed">
                                  {item.total}
                                </td>
                              </tr>
                            ))}
                            {sinComentario > 0 && (
                              <tr
                                onClick={() =>
                                  handleColFilterChange(
                                    'comentario',
                                    colFilters.comentario === '__SIN_COMENTARIO__'
                                      ? ''
                                      : '__SIN_COMENTARIO__'
                                  )
                                }
                                className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-400 italic"
                              >
                                <td className="py-1.5 px-2">Sin comentario asignado</td>
                                <td className="py-1.5 px-2 text-right font-semibold">
                                  {sinComentario}
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
            </>
          )}
        </>
    </div>
  );
}
