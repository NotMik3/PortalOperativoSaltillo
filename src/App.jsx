import React, { useState, useEffect, useRef } from 'react';
import * as XLSX from 'xlsx';
import {
  Download,
  Settings,
  Layers,
  Snowflake,
  Package,
  FileSpreadsheet,
  History,
  Clock,
  Upload,
  Store,
  LayoutDashboard,
  ChevronLeft,
  ChevronRight,
  CornerDownRight,
} from 'lucide-react';
import FileUploader from './components/FileUploader';
import ConfigPanel, { DEFAULT_CEDIS_LIST } from './components/ConfigPanel';
import ReportTable from './components/ReportTable';
import HistoryPanel from './components/HistoryPanel';
import StoresTab from './components/StoresTab';
import {
  DEFAULT_CONFIG,
  DEFAULT_COMMENTS_CATALOG,
  extractConfigFromWorkbook,
  parseBaseRecords,
  runLneAnalysis,
} from './utils/lneProcessor';
import {
  DEFAULT_STORES_COMMENTS_CATALOG,
  parseStoresWorkbook,
} from './utils/storesProcessor';
import { exportLneWorkbook } from './utils/excelExporter';
import { detectShiftFromRecords, getShiftFromDate } from './utils/shiftUtils';

const CONFIG_STORAGE_KEY = 'lne_cedis_saltillo_config_v2';
const HISTORY_STORAGE_KEY = 'lne_cedis_saltillo_history_v2';
const STORES_STORAGE_KEY = 'lne_cedis_saltillo_stores_v2';
const CEDIS_STORAGE_KEY = 'portal_operaciones_cedis_v1';
const CEDIS_LIST_STORAGE_KEY = 'portal_operaciones_cedis_list_v1';
const DARK_MODE_STORAGE_KEY = 'portal_operaciones_dark_mode_v1';
const MAX_HISTORY_ITEMS = 25;

export default function App() {
  const collapseTimeoutRef = useRef(null);

  const [cedisList, setCedisList] = useState(() => {
    try {
      const saved = localStorage.getItem(CEDIS_LIST_STORAGE_KEY);
      if (!saved) return DEFAULT_CEDIS_LIST;
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_CEDIS_LIST;
    } catch {
      return DEFAULT_CEDIS_LIST;
    }
  });

  const [cedisName, setCedisName] = useState(() => {
    try {
      const saved = localStorage.getItem(CEDIS_STORAGE_KEY);
      return saved && saved.trim() ? saved.trim() : 'Saltillo';
    } catch {
      return 'Saltillo';
    }
  });

  const [darkMode, setDarkMode] = useState(() => {
    try {
      return localStorage.getItem(DARK_MODE_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [config, setConfig] = useState(() => {
    try {
      const saved = localStorage.getItem(CONFIG_STORAGE_KEY);
      if (!saved) {
        return {
          ...DEFAULT_CONFIG,
          storesCommentsCatalog: DEFAULT_STORES_COMMENTS_CATALOG,
        };
      }
      const parsed = JSON.parse(saved);
      return {
        ...DEFAULT_CONFIG,
        ...parsed,
        commentsCatalog:
          parsed.commentsCatalog && parsed.commentsCatalog.length > 0
            ? parsed.commentsCatalog
            : DEFAULT_COMMENTS_CATALOG,
        storesCommentsCatalog:
          parsed.storesCommentsCatalog && parsed.storesCommentsCatalog.length > 0
            ? parsed.storesCommentsCatalog
            : DEFAULT_STORES_COMMENTS_CATALOG,
      };
    } catch {
      return {
        ...DEFAULT_CONFIG,
        storesCommentsCatalog: DEFAULT_STORES_COMMENTS_CATALOG,
      };
    }
  });

  const [history, setHistory] = useState(() => {
    try {
      const saved = localStorage.getItem(HISTORY_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [storesData, setStoresData] = useState(() => {
    try {
      const saved = localStorage.getItem(STORES_STORAGE_KEY);
      if (!saved) return { closedStores: [], openingsStores: [], sourceFile: '' };
      const parsed = JSON.parse(saved);
      return {
        closedStores: Array.isArray(parsed.closedStores) ? parsed.closedStores : [],
        openingsStores: Array.isArray(parsed.openingsStores) ? parsed.openingsStores : [],
        sourceFile: parsed.sourceFile || '',
      };
    } catch {
      return { closedStores: [], openingsStores: [], sourceFile: '' };
    }
  });

  // Pestañas laterales: 'dashboard' (titular) | 'faltante' | 'tiendas' | 'config'
  const [sidebarTab, setSidebarTab] = useState('dashboard');
  const [configInitialSection, setConfigInitialSection] = useState('faltante');
  const [sidebarExpanded, setSidebarExpanded] = useState(false);

  const [activeHistoryId, setActiveHistoryId] = useState(null);
  const [baseRecords, setBaseRecords] = useState(null);
  const [fileName, setFileName] = useState('');
  const [activeShift, setActiveShift] = useState(() => getShiftFromDate(new Date()));
  const [reports, setReports] = useState(null);
  const [lneSubTab, setLneSubTab] = useState('piezas'); // 'piezas' | 'refri' | 'cajas' | 'history'
  const [error, setError] = useState('');
  const [storesError, setStoresError] = useState('');

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(DARK_MODE_STORAGE_KEY, String(darkMode));
    } catch {
      // Ignorar
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(CEDIS_LIST_STORAGE_KEY, JSON.stringify(cedisList));
    } catch {
      // Ignorar
    }
  }, [cedisList]);

  useEffect(() => {
    try {
      localStorage.setItem(CEDIS_STORAGE_KEY, cedisName);
    } catch {
      // Ignorar
    }
  }, [cedisName]);

  useEffect(() => {
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignorar
    }
  }, [config]);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Ignorar
    }
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem(STORES_STORAGE_KEY, JSON.stringify(storesData));
    } catch {
      // Ignorar
    }
  }, [storesData]);

  useEffect(() => {
    return () => {
      if (collapseTimeoutRef.current) {
        clearTimeout(collapseTimeoutRef.current);
      }
    };
  }, []);

  const currentTabTitle =
    sidebarTab === 'dashboard'
      ? 'Dashboard'
      : sidebarTab === 'faltante'
      ? 'Faltante operativo'
      : sidebarTab === 'tiendas'
      ? 'Seguimiento tiendas'
      : 'Configuración';

  const displayCedis = (cedisName || 'Saltillo').trim();

  // Título de la pestaña con el CEDIS sin paréntesis
  useEffect(() => {
    document.title = `${currentTabTitle} | Portal operaciones ${displayCedis}`;
  }, [currentTabTitle, displayCedis]);

  const handleSidebarMouseEnter = () => {
    if (collapseTimeoutRef.current) {
      clearTimeout(collapseTimeoutRef.current);
      collapseTimeoutRef.current = null;
    }
    setSidebarExpanded(true);
  };

  const handleSidebarMouseLeave = () => {
    if (collapseTimeoutRef.current) {
      clearTimeout(collapseTimeoutRef.current);
    }
    collapseTimeoutRef.current = setTimeout(() => {
      setSidebarExpanded(false);
    }, 220);
  };

  const syncReportsToHistory = (entryId, updatedReports) => {
    if (!entryId) return;
    setHistory((prev) =>
      prev.map((item) => (item.id === entryId ? { ...item, reports: updatedReports } : item))
    );
  };

  // Carga de archivo para Faltante Operativo
  const handleFileLoaded = (file) => {
    setError('');
    const reader = new FileReader();

    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: 'array' });

        const extractedConfig = extractConfigFromWorkbook(workbook);
        const activeConfig = extractedConfig
          ? {
              ...config,
              ...extractedConfig,
            }
          : config;

        if (extractedConfig) {
          setConfig(activeConfig);
        }

        const { records } = parseBaseRecords(workbook);
        const detectedShift = detectShiftFromRecords(records);
        const generated = runLneAnalysis(records, activeConfig);

        const newEntryId = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const newHistoryEntry = {
          id: newEntryId,
          fileName: file.name,
          uploadedAt: new Date().toISOString(),
          shift: detectedShift,
          reports: generated,
        };

        setBaseRecords(records);
        setFileName(file.name);
        setActiveShift(detectedShift);
        setReports(generated);
        setActiveHistoryId(newEntryId);
        setHistory((prev) => [newHistoryEntry, ...prev].slice(0, MAX_HISTORY_ITEMS));

        setSidebarTab('faltante');
        setLneSubTab('piezas');
      } catch (err) {
        setError(err.message || 'No se pudo leer el archivo Excel.');
      }
    };

    reader.readAsArrayBuffer(file);
  };

  // Carga de archivo exclusiva para Seguimiento Tiendas
  const handleStoresFileLoaded = (file) => {
    setStoresError('');
    const reader = new FileReader();

    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: 'array', cellDates: true });
        const parsedStores = parseStoresWorkbook(workbook);
        setStoresData({
          ...parsedStores,
          sourceFile: file.name,
        });
      } catch (err) {
        setStoresError(
          err.message || "No se pudieron leer las hojas 'TIENDAS CERRADAS' / 'APERTURAS'."
        );
      }
    };

    reader.readAsArrayBuffer(file);
  };

  const handleUpdateStoreComment = (subTab, rowId, newComment) => {
    setStoresData((prev) => {
      if (subTab === 'cerradas') {
        return {
          ...prev,
          closedStores: prev.closedStores.map((row) =>
            row.id === rowId ? { ...row, comentario: newComment } : row
          ),
        };
      }
      return {
        ...prev,
        openingsStores: prev.openingsStores.map((row) =>
          row.id === rowId ? { ...row, comentario: newComment } : row
        ),
      };
    });
  };

  const handleSaveConfig = (newConfig) => {
    setConfig(newConfig);
    if (baseRecords) {
      const fresh = runLneAnalysis(baseRecords, newConfig);
      if (reports) {
        const preserveComments = (oldList, newList) => {
          const map = new Map(oldList.map((r) => [r.id, r.comentario]));
          return newList.map((r) => ({ ...r, comentario: map.get(r.id) || '' }));
        };
        fresh.piezas = preserveComments(reports.piezas, fresh.piezas);
        fresh.refri = preserveComments(reports.refri, fresh.refri);
        fresh.cajas = preserveComments(reports.cajas, fresh.cajas);
      }
      setReports(fresh);
      syncReportsToHistory(activeHistoryId, fresh);
    }
  };

  const handleUpdateComment = (area, rowId, value) => {
    setReports((prev) => {
      if (!prev) return prev;
      const updated = {
        ...prev,
        [area]: prev[area].map((row) =>
          row.id === rowId ? { ...row, comentario: value } : row
        ),
      };
      syncReportsToHistory(activeHistoryId, updated);
      return updated;
    });
  };

  const handleBulkUpdateComments = (area, rowIds, value) => {
    const idSet = new Set(rowIds);
    setReports((prev) => {
      if (!prev) return prev;
      const updated = {
        ...prev,
        [area]: prev[area].map((row) =>
          idSet.has(row.id) ? { ...row, comentario: value } : row
        ),
      };
      syncReportsToHistory(activeHistoryId, updated);
      return updated;
    });
  };

  const handleLoadHistoryEntry = (entry) => {
    setBaseRecords(null);
    setFileName(entry.fileName);
    setActiveShift(entry.shift || getShiftFromDate(new Date(entry.uploadedAt)));
    setReports(entry.reports);
    setActiveHistoryId(entry.id);
    setError('');
    setSidebarTab('faltante');
    setLneSubTab('piezas');
  };

  const handleDeleteHistoryEntry = (id) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
    if (activeHistoryId === id) {
      setActiveHistoryId(null);
    }
  };

  const handleClearHistory = () => {
    if (!window.confirm('¿Seguro que deseas borrar todo el histórico guardado?')) return;
    setHistory([]);
    setActiveHistoryId(null);
  };

  const handleResetAll = () => {
    setBaseRecords(null);
    setReports(null);
    setFileName('');
    setActiveHistoryId(null);
    setActiveShift(getShiftFromDate(new Date()));
    setError('');
    setLneSubTab('piezas');
  };

  const shiftOptions = [
    { id: '1er Turno', label: '1er Turno (06:30 - 13:30)', shortLabel: '1er Turno', schedule: '06:30 a 13:30' },
    { id: '2do Turno', label: '2do Turno (13:30 - 22:30)', shortLabel: '2do Turno', schedule: '13:30 a 22:30' },
    { id: '3er Turno', label: '3er Turno (22:30 - 06:30)', shortLabel: '3er Turno', schedule: '22:30 a 06:30' },
  ];

  const handleShiftChange = (shiftId) => {
    const found = shiftOptions.find((s) => s.id === shiftId);
    if (!found) return;
    setActiveShift(found);
    if (activeHistoryId) {
      setHistory((prev) =>
        prev.map((item) => (item.id === activeHistoryId ? { ...item, shift: found } : item))
      );
    }
  };

  const piezasCount = reports?.piezas?.length ?? 0;
  const refriCount = reports?.refri?.length ?? 0;
  const cajasCount = reports?.cajas?.length ?? 0;
  const totalFaltanteCount = piezasCount + refriCount + cajasCount;
  const closedCount = storesData.closedStores.length;
  const openingsCount = storesData.openingsStores.length;
  const totalStoresCount = closedCount + openingsCount;

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors">
      <header className="bg-oxxoRed text-white shadow-md">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src="/logo-oxxo.png"
              alt="Logo OXXO"
              className="h-10 w-auto rounded shadow-sm bg-white p-0.5"
            />
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-oxxoYellow">
                {currentTabTitle}
              </div>
              <h1 className="text-base md:text-lg font-extrabold tracking-tight leading-tight">
                Portal operaciones {displayCedis}
              </h1>
              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                <span className="inline-flex items-center gap-1 text-[11px] bg-black/25 text-white px-2 py-0.5 rounded font-semibold">
                  <Clock className="w-3 h-3 text-oxxoYellow" />
                  <select
                    value={activeShift.id}
                    onChange={(e) => handleShiftChange(e.target.value)}
                    aria-label="Seleccionar turno"
                    className="bg-transparent text-white font-bold focus:outline-none cursor-pointer"
                  >
                    {shiftOptions.map((s) => (
                      <option key={s.id} value={s.id} className="text-slate-900">
                        {s.label}
                      </option>
                    ))}
                  </select>
                </span>

                {fileName && sidebarTab === 'faltante' && (
                  <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-red-100">
                    <FileSpreadsheet className="w-3 h-3 text-oxxoYellow" />
                    {fileName}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {sidebarTab === 'faltante' && (
              <button
                type="button"
                onClick={() => setLneSubTab('history')}
                className={`inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-lg transition ${
                  lneSubTab === 'history'
                    ? 'bg-oxxoYellow text-slate-900'
                    : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                <History className="w-4 h-4" />
                Histórico ({history.length})
              </button>
            )}

            {reports && sidebarTab === 'faltante' && (
              <>
                <button
                  type="button"
                  onClick={() => exportLneWorkbook(reports, activeShift.label)}
                  className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2 rounded-lg transition shadow-sm"
                >
                  <Download className="w-4 h-4" />
                  Exportar Excel
                </button>

                <button
                  type="button"
                  onClick={handleResetAll}
                  className="inline-flex items-center gap-1.5 bg-white text-oxxoRed hover:bg-red-50 text-xs font-bold px-3.5 py-2 rounded-lg transition shadow-sm"
                >
                  <Upload className="w-4 h-4" />
                  Nuevo archivo
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="flex-1 flex relative">
        {/* Pestañas laterales: Dashboard titular arriba y subcarpetas debajo */}
        <aside
          onMouseEnter={handleSidebarMouseEnter}
          onMouseLeave={handleSidebarMouseLeave}
          className={`bg-oxxoDark text-white border-r border-slate-700 shrink-0 transition-all duration-200 flex flex-col justify-between py-4 z-20 ${
            sidebarExpanded ? 'w-60 px-3' : 'w-14 items-center px-1.5'
          }`}
        >
          <div className="space-y-2 w-full">
            <div
              className={`flex items-center ${
                sidebarExpanded ? 'justify-between px-1' : 'justify-center'
              } text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1`}
            >
              {sidebarExpanded && <span>Módulos</span>}
              <button
                type="button"
                onClick={() => setSidebarExpanded((prev) => !prev)}
                title={sidebarExpanded ? 'Contraer barra' : 'Expandir barra'}
                className="p-1 rounded hover:bg-white/10 text-slate-300"
              >
                {sidebarExpanded ? (
                  <ChevronLeft className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {/* Titular principal: Dashboard */}
            <button
              type="button"
              onClick={() => {
                setSidebarTab('dashboard');
                setSidebarExpanded(false);
              }}
              title="Dashboard"
              className={`w-full flex items-center ${
                sidebarExpanded ? 'gap-3 px-3' : 'justify-center px-0'
              } py-2.5 rounded-lg text-xs font-extrabold transition ${
                sidebarTab === 'dashboard'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <LayoutDashboard className="w-4 h-4 shrink-0" />
              {sidebarExpanded && <span className="truncate">Dashboard</span>}
            </button>

            {/* Sub-carpetas debajo de Dashboard */}
            <div
              className={`space-y-1.5 pt-1 ${
                sidebarExpanded
                  ? 'pl-2.5 ml-2 border-l border-slate-600/80'
                  : 'border-t border-slate-700/70 pt-2'
              }`}
            >
              {sidebarExpanded && (
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-1 pb-0.5">
                  Subcarpetas
                </div>
              )}

              {/* Subcarpeta 1: Faltante operativo */}
              <button
                type="button"
                onClick={() => {
                  setSidebarTab('faltante');
                  if (lneSubTab === 'history') setLneSubTab('piezas');
                  setSidebarExpanded(false);
                }}
                title="Faltante operativo"
                className={`w-full flex items-center ${
                  sidebarExpanded ? 'gap-2.5 px-2.5' : 'justify-center px-0'
                } py-2 rounded-lg text-xs font-bold transition ${
                  sidebarTab === 'faltante'
                    ? 'bg-oxxoRed text-white shadow-sm'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {sidebarExpanded && (
                  <CornerDownRight className="w-3 h-3 shrink-0 opacity-60" />
                )}
                <Layers className="w-4 h-4 shrink-0" />
                {sidebarExpanded && <span className="truncate">Faltante operativo</span>}
              </button>

              {/* Subcarpeta 2: Seguimiento tiendas */}
              <button
                type="button"
                onClick={() => {
                  setSidebarTab('tiendas');
                  setSidebarExpanded(false);
                }}
                title="Seguimiento tiendas"
                className={`w-full flex items-center ${
                  sidebarExpanded ? 'gap-2.5 px-2.5' : 'justify-center px-0'
                } py-2 rounded-lg text-xs font-bold transition ${
                  sidebarTab === 'tiendas'
                    ? 'bg-oxxoYellow text-slate-900 shadow-sm'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {sidebarExpanded && (
                  <CornerDownRight className="w-3 h-3 shrink-0 opacity-60" />
                )}
                <Store className="w-4 h-4 shrink-0" />
                {sidebarExpanded && <span className="truncate">Seguimiento tiendas</span>}
              </button>
            </div>
          </div>

          {/* Botón Configuración abajo en la barra lateral */}
          <div className="w-full pt-4 border-t border-slate-700/80">
            <button
              type="button"
              onClick={() => {
                setConfigInitialSection(
                  sidebarTab === 'tiendas' ? 'tiendas' : 'faltante'
                );
                setSidebarTab('config');
                setSidebarExpanded(false);
              }}
              title="Configuración"
              className={`w-full flex items-center ${
                sidebarExpanded ? 'gap-3 px-3' : 'justify-center px-0'
              } py-2.5 rounded-lg text-xs font-bold transition ${
                sidebarTab === 'config'
                  ? 'bg-oxxoYellow text-slate-900 shadow-sm'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Settings
                className={`w-4 h-4 shrink-0 ${
                  sidebarTab === 'config' ? 'text-slate-900' : 'text-oxxoYellow'
                }`}
              />
              {sidebarExpanded && <span className="truncate">Configuración</span>}
            </button>
          </div>
        </aside>

        {/* Contenido principal */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 space-y-6">
          {/* Vista 1: Dashboard */}
          {sidebarTab === 'dashboard' && (
            <section className="space-y-6">
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-800 dark:text-white">
                    Dashboard — Portal operaciones {displayCedis}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Resumen general por módulo · {activeShift.label}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSidebarTab('faltante')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-oxxoRed hover:bg-red-700 text-white transition"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    Ir a Faltante operativo
                  </button>
                  <button
                    type="button"
                    onClick={() => setSidebarTab('tiendas')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-oxxoYellow hover:bg-amber-400 text-slate-900 transition"
                  >
                    <Store className="w-3.5 h-3.5" />
                    Ir a Seguimiento tiendas
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div
                  onClick={() => setSidebarTab('faltante')}
                  className="cursor-pointer rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm hover:border-oxxoRed transition"
                >
                  <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">
                    Faltante operativo (Ítems)
                  </span>
                  <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
                    {totalFaltanteCount}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Piezas: {piezasCount} · Refri: {refriCount} · Cajas: {cajasCount}
                  </p>
                </div>

                <div
                  onClick={() => setSidebarTab('tiendas')}
                  className="cursor-pointer rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm hover:border-oxxoRed transition"
                >
                  <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">
                    Tiendas cerradas
                  </span>
                  <div className="text-2xl font-extrabold text-oxxoRed mt-1">
                    {closedCount}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Seguimiento tiendas
                  </p>
                </div>

                <div
                  onClick={() => setSidebarTab('tiendas')}
                  className="cursor-pointer rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm hover:border-emerald-600 transition"
                >
                  <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">
                    Aperturas
                  </span>
                  <div className="text-2xl font-extrabold text-emerald-600 mt-1">
                    {openingsCount}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Seguimiento tiendas
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
                  <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">
                    Total tiendas enlistadas
                  </span>
                  <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
                    {totalStoresCount}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Reportes LNE guardados: {history.length}
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* Vista 2: Faltante operativo (SIN panel de configuración aquí) */}
          {sidebarTab === 'faltante' && (
            <div className="space-y-6">
              {reports && (
                <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                  <button
                    type="button"
                    onClick={() => setLneSubTab('piezas')}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition ${
                      lneSubTab === 'piezas'
                        ? 'bg-oxxoRed text-white shadow-sm'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200 border border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <Layers className="w-4 h-4" />
                    LNE PIEZAS ({reports.piezas.length})
                  </button>

                  <button
                    type="button"
                    onClick={() => setLneSubTab('refri')}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition ${
                      lneSubTab === 'refri'
                        ? 'bg-oxxoRed text-white shadow-sm'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200 border border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <Snowflake className="w-4 h-4" />
                    LNE REFRI ({reports.refri.length})
                  </button>

                  <button
                    type="button"
                    onClick={() => setLneSubTab('cajas')}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition ${
                      lneSubTab === 'cajas'
                        ? 'bg-oxxoRed text-white shadow-sm'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200 border border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <Package className="w-4 h-4" />
                    LNE CAJAS ({reports.cajas.length})
                  </button>
                </div>
              )}

              {lneSubTab === 'history' && (
                <HistoryPanel
                  history={history}
                  activeHistoryId={activeHistoryId}
                  onLoadEntry={handleLoadHistoryEntry}
                  onDeleteEntry={handleDeleteHistoryEntry}
                  onClearHistory={handleClearHistory}
                />
              )}

              {!reports && lneSubTab !== 'history' && (
                <FileUploader
                  onFileLoaded={handleFileLoaded}
                  error={error}
                  historyCount={history.length}
                  onOpenHistory={() => setLneSubTab('history')}
                />
              )}

              {reports && lneSubTab === 'piezas' && (
                <ReportTable
                  title={`FALTANTE OPERATIVO (PIEZAS) • ${activeShift.shortLabel.toUpperCase()}`}
                  rows={reports.piezas}
                  includeUda={false}
                  commentsCatalog={config.commentsCatalog}
                  onUpdateComment={(id, val) => handleUpdateComment('piezas', id, val)}
                  onBulkUpdateComments={(ids, val) => handleBulkUpdateComments('piezas', ids, val)}
                />
              )}

              {reports && lneSubTab === 'refri' && (
                <ReportTable
                  title={`FALTANTE OPERATIVO (REFRI) • ${activeShift.shortLabel.toUpperCase()}`}
                  rows={reports.refri}
                  includeUda={true}
                  commentsCatalog={config.commentsCatalog}
                  onUpdateComment={(id, val) => handleUpdateComment('refri', id, val)}
                  onBulkUpdateComments={(ids, val) => handleBulkUpdateComments('refri', ids, val)}
                />
              )}

              {reports && lneSubTab === 'cajas' && (
                <ReportTable
                  title={`FALTANTE OPERATIVO (CAJAS) • ${activeShift.shortLabel.toUpperCase()}`}
                  rows={reports.cajas}
                  includeUda={false}
                  commentsCatalog={config.commentsCatalog}
                  onUpdateComment={(id, val) => handleUpdateComment('cajas', id, val)}
                  onBulkUpdateComments={(ids, val) => handleBulkUpdateComments('cajas', ids, val)}
                />
              )}
            </div>
          )}

          {/* Vista 3: Seguimiento tiendas */}
          {sidebarTab === 'tiendas' && (
            <StoresTab
              closedStores={storesData.closedStores}
              openingsStores={storesData.openingsStores}
              storesCommentsCatalog={config.storesCommentsCatalog}
              onUpdateComment={handleUpdateStoreComment}
              onFileLoaded={handleStoresFileLoaded}
              error={storesError}
              fileName={storesData.sourceFile}
            />
          )}

          {/* Vista 4: Configuración (solo accesible desde botón Configuración en la barra lateral) */}
          {sidebarTab === 'config' && (
            <ConfigPanel
              config={config}
              onSaveConfig={handleSaveConfig}
              onResetDefaults={() =>
                handleSaveConfig({
                  ...DEFAULT_CONFIG,
                  storesCommentsCatalog: DEFAULT_STORES_COMMENTS_CATALOG,
                })
              }
              cedisName={cedisName}
              cedisList={cedisList}
              onUpdateCedisList={setCedisList}
              onChangeCedis={setCedisName}
              darkMode={darkMode}
              onToggleDarkMode={setDarkMode}
              initialSection={configInitialSection}
            />
          )}
        </main>
      </div>
    </div>
  );
}
