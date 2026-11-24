import React, { useState, useEffect, useRef, useMemo } from 'react';
import * as XLSX from 'xlsx';
import {
  Settings,
  Layers,
  FileSpreadsheet,
  History,
  Clock,
  Store,
  LayoutDashboard,
  ChevronLeft,
  ChevronRight,
  CornerDownRight,
  Factory,
  Sun,
  Moon,
} from 'lucide-react';
import FileUploader from './components/FileUploader';
import ConfigPanel, { DEFAULT_CEDIS_LIST, DEFAULT_DEMAND_ALERT_RULES } from './components/ConfigPanel';
import ReportTable from './components/ReportTable';
import HistoryPanel from './components/HistoryPanel';
import StoresTab from './components/StoresTab';
import ProductionTab from './components/ProductionTab';
import PastelPieChart from './components/PastelPieChart';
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
import { parseProductionWorkbook } from './utils/productionProcessor';
import { exportLneWorkbook } from './utils/excelExporter';
import {
  DEFAULT_SHIFTS_CONFIG,
  buildShiftOptions,
  detectShiftFromRecords,
  getShiftFromDate,
  buildAccumulatedReports,
} from './utils/shiftUtils';

const CONFIG_STORAGE_KEY = 'lne_cedis_saltillo_config_v2';
const HISTORY_STORAGE_KEY = 'lne_cedis_saltillo_history_v2';
const STORES_STORAGE_KEY = 'lne_cedis_saltillo_stores_v2';
const PRODUCTION_STORAGE_KEY = 'portal_operaciones_production_v1';
const CEDIS_STORAGE_KEY = 'portal_operaciones_cedis_v1';
const CEDIS_LIST_STORAGE_KEY = 'portal_operaciones_cedis_list_v1';
const SHIFTS_STORAGE_KEY = 'portal_operaciones_shifts_v1';
const DARK_MODE_STORAGE_KEY = 'portal_operaciones_dark_mode_v1';
const PALETTE_STORAGE_KEY = 'portal_operaciones_palette_v1';
const MAX_HISTORY_ITEMS = 25;

export default function App() {
  const collapseTimeoutRef = useRef(null);
  const lneFileInputRef = useRef(null);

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

  const [shiftsConfig, setShiftsConfig] = useState(() => {
    try {
      const saved = localStorage.getItem(SHIFTS_STORAGE_KEY);
      if (!saved) return DEFAULT_SHIFTS_CONFIG;
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_SHIFTS_CONFIG;
    } catch {
      return DEFAULT_SHIFTS_CONFIG;
    }
  });

  const [demandAlertRules, setDemandAlertRules] = useState(() => {
    try {
      const saved = localStorage.getItem('portal_operaciones_demand_rules_v1');
      if (!saved) return DEFAULT_DEMAND_ALERT_RULES;
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_DEMAND_ALERT_RULES;
    } catch {
      return DEFAULT_DEMAND_ALERT_RULES;
    }
  });

  const [darkMode, setDarkMode] = useState(() => {
    try {
      return localStorage.getItem(DARK_MODE_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [paletteId, setPaletteId] = useState(() => {
    try {
      return localStorage.getItem(PALETTE_STORAGE_KEY) || 'oxxo-clasico';
    } catch {
      return 'oxxo-clasico';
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

  const [productionData, setProductionData] = useState(() => {
    try {
      const saved = localStorage.getItem(PRODUCTION_STORAGE_KEY);
      if (!saved) return null;
      return JSON.parse(saved);
    } catch {
      return null;
    }
  });
  const [productionFileName, setProductionFileName] = useState(() => {
    try {
      const saved = localStorage.getItem(PRODUCTION_STORAGE_KEY);
      if (!saved) return '';
      return JSON.parse(saved)?.sourceFile || '';
    } catch {
      return '';
    }
  });
  const [productionUpdatedAt, setProductionUpdatedAt] = useState(() => {
    try {
      const saved = localStorage.getItem(PRODUCTION_STORAGE_KEY);
      if (!saved) return '';
      return JSON.parse(saved)?.updatedAt || '';
    } catch {
      return '';
    }
  });
  const [storesUpdatedAt, setStoresUpdatedAt] = useState(() => {
    try {
      const saved = localStorage.getItem(STORES_STORAGE_KEY);
      if (!saved) return '';
      return JSON.parse(saved)?.updatedAt || '';
    } catch {
      return '';
    }
  });
  const [lneUpdatedAt, setLneUpdatedAt] = useState(() => {
    try {
      const saved = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (!saved) return '';
      const arr = JSON.parse(saved);
      return Array.isArray(arr) && arr[0]?.uploadedAt ? arr[0].uploadedAt : '';
    } catch {
      return '';
    }
  });
  const [productionError, setProductionError] = useState('');

  const [sidebarTab, setSidebarTab] = useState('dashboard'); // 'dashboard' | 'faltante' | 'tiendas' | 'produccion' | 'config'
  const [configInitialSection, setConfigInitialSection] = useState('cedis');
  const [sidebarExpanded, setSidebarExpanded] = useState(false);

  const [activeHistoryId, setActiveHistoryId] = useState(null);
  const [baseRecords, setBaseRecords] = useState(null);
  const [fileName, setFileName] = useState('');
  const [activeShift, setActiveShift] = useState(() =>
    getShiftFromDate(new Date(), DEFAULT_SHIFTS_CONFIG)
  );
  const [reports, setReports] = useState(null);
  const [lneSubTab, setLneSubTab] = useState('piezas'); // 'piezas' | 'refri' | 'cajas' | 'history'
  const [error, setError] = useState('');
  const [storesError, setStoresError] = useState('');

  const shiftOptions = useMemo(() => buildShiftOptions(shiftsConfig), [shiftsConfig]);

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
    document.documentElement.setAttribute('data-palette', paletteId);
    try {
      localStorage.setItem(PALETTE_STORAGE_KEY, paletteId);
    } catch {
      // Ignorar
    }
  }, [paletteId]);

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
      localStorage.setItem(SHIFTS_STORAGE_KEY, JSON.stringify(shiftsConfig));
    } catch {
      // Ignorar
    }
  }, [shiftsConfig]);

  useEffect(() => {
    try {
      localStorage.setItem('portal_operaciones_demand_rules_v1', JSON.stringify(demandAlertRules));
    } catch {
      // Ignorar
    }
  }, [demandAlertRules]);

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
    return () => {
      if (collapseTimeoutRef.current) {
        clearTimeout(collapseTimeoutRef.current);
      }
    };
  }, []);

  // Títulos superiores de pestaña en MAYÚSCULAS
  useEffect(() => {
    try {
      if (productionData) {
        localStorage.setItem(
          PRODUCTION_STORAGE_KEY,
          JSON.stringify({
            ...productionData,
            sourceFile: productionFileName,
            updatedAt: productionUpdatedAt,
          })
        );
      }
    } catch {
      // Ignorar
    }
  }, [productionData, productionFileName, productionUpdatedAt]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORES_STORAGE_KEY,
        JSON.stringify({ ...storesData, updatedAt: storesUpdatedAt })
      );
    } catch {
      // Ignorar
    }
  }, [storesData, storesUpdatedAt]);

  const formatLastUpdated = (isoStr) => {
    if (!isoStr) return 'Sin actualización registrada';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return 'Sin actualización registrada';
    return `Act.: ${d.toLocaleString('es-MX', {
      dateStyle: 'short',
      timeStyle: 'short',
    })}`;
  };

  const currentTabTitle =
    sidebarTab === 'dashboard'
      ? 'DASHBOARD'
      : sidebarTab === 'faltante'
      ? 'FALTANTE OPERATIVO'
      : sidebarTab === 'tiendas'
      ? 'SEGUIMIENTO TIENDAS'
      : sidebarTab === 'produccion'
      ? 'PLAN DE PRODUCCION'
      : 'CONFIGURACIÓN';

  const displayCedis = (cedisName || 'Saltillo').trim().toUpperCase();

  useEffect(() => {
    document.title = `${currentTabTitle} | PORTAL OPERACIONES ${displayCedis}`;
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

  const handleFileLoaded = async (file) => {
    if (!file) return;
    setError('');
    try {
      const arrayBuffer = await file.arrayBuffer();
      const data = new Uint8Array(arrayBuffer);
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
      const detectedShift = detectShiftFromRecords(records, shiftsConfig);
      const generated = runLneAnalysis(records, activeConfig);

      const newEntryId = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const newHistoryEntry = {
        id: newEntryId,
        fileName: file.name,
        uploadedAt: new Date().toISOString(),
        shift: detectedShift,
        reports: generated,
      };

      const nowIso = new Date().toISOString();
      setBaseRecords(records);
      setFileName(file.name);
      setLneUpdatedAt(nowIso);
      setActiveShift(detectedShift);
      setReports(generated);
      setActiveHistoryId(newEntryId);
      setHistory((prev) => [newHistoryEntry, ...prev].slice(0, MAX_HISTORY_ITEMS));

      setSidebarTab('faltante');
      setLneSubTab('piezas');
    } catch (err) {
      setError(err?.message || 'No se pudo leer el archivo Excel.');
      setSidebarTab('faltante');
      setLneSubTab('piezas');
    }
  };

  const handleProductionFileLoaded = async (file) => {
    if (!file) return;
    setProductionError('');
    try {
      const arrayBuffer = await file.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: 'array', cellStyles: true });
      const parsed = parseProductionWorkbook(workbook);
      const nowIso = new Date().toISOString();
      setProductionData(parsed);
      setProductionFileName(file.name);
      setProductionUpdatedAt(nowIso);
    } catch (err) {
      setProductionError(
        err?.message || 'No se pudo leer el archivo de Plan de producción.'
      );
    }
  };

  const handleStoresFileLoaded = async (file) => {
    if (!file) return;
    setStoresError('');
    try {
      const arrayBuffer = await file.arrayBuffer();
      const data = new Uint8Array(arrayBuffer);
      const workbook = XLSX.read(data, { type: 'array', cellDates: true });
      const parsedStores = parseStoresWorkbook(workbook);
      const nowIso = new Date().toISOString();
      setStoresData({
        ...parsedStores,
        sourceFile: file.name,
      });
      setStoresUpdatedAt(nowIso);
    } catch (err) {
      setStoresError(
        err?.message || "No se pudieron leer las hojas 'TIENDAS CERRADAS' / 'APERTURAS'."
      );
    }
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

  const handleUpdateShiftsConfig = (updatedShifts) => {
    setShiftsConfig(updatedShifts);
    if (!activeShift.isGeneral) {
      const refreshedOptions = buildShiftOptions(updatedShifts);
      const match = refreshedOptions.find((o) => o.id === activeShift.id);
      if (match) setActiveShift(match);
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
    setActiveShift(
      entry.shift || getShiftFromDate(new Date(entry.uploadedAt), shiftsConfig)
    );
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

  const handleShiftChange = (shiftId) => {
    const found = shiftOptions.find((s) => s.id === shiftId);
    if (!found) return;
    setActiveShift(found);
    if (activeHistoryId && !found.isGeneral) {
      setHistory((prev) =>
        prev.map((item) => (item.id === activeHistoryId ? { ...item, shift: found } : item))
      );
    }
  };

  // Reporte efectivo: si está seleccionado "General", acumula los 3 turnos
  const effectiveReports = useMemo(() => {
    if (activeShift.isGeneral) {
      if (!reports && history.length === 0) return null;
      return buildAccumulatedReports(history, reports, activeHistoryId);
    }
    return reports;
  }, [activeShift, reports, history, activeHistoryId]);

  const piezasCount = effectiveReports?.piezas?.length ?? 0;
  const refriCount = effectiveReports?.refri?.length ?? 0;
  const cajasCount = effectiveReports?.cajas?.length ?? 0;
  const totalFaltanteCount = piezasCount + refriCount + cajasCount;
  const closedCount = storesData.closedStores.length;
  const openingsCount = storesData.openingsStores.length;
  const totalStoresCount = closedCount + openingsCount;

  const dashboardAreaBreakdown = useMemo(() => {
    const areas = [
      { key: 'cajas', label: 'Cajas' },
      { key: 'piezas', label: 'Piezas' },
      { key: 'refri', label: 'Refri' },
    ];
    const isAllTurns = Boolean(activeShift?.isGeneral);
    const shiftKey = activeShift?.id || '1er Turno';

    return areas.map((ar) => {
      const surtido = productionData
        ? isAllTurns
          ? (productionData.shiftTotals?.['1er Turno']?.[ar.key] || 0) +
            (productionData.shiftTotals?.['2do Turno']?.[ar.key] || 0) +
            (productionData.shiftTotals?.['3er Turno']?.[ar.key] || 0)
          : productionData.shiftTotals?.[shiftKey]?.[ar.key] || 0
        : 0;
      const demanda = productionData?.demand?.[ar.key] || 0;
      const restante = demanda - surtido;
      const surtidoPct = demanda > 0 ? ((surtido / demanda) * 100).toFixed(1) : '0.0';
      const restantePct = demanda > 0 ? ((restante / demanda) * 100).toFixed(1) : '0.0';
      return {
        key: ar.key,
        label: ar.label,
        surtido,
        restante,
        demanda,
        surtidoPct,
        restantePct,
      };
    });
  }, [productionData, activeShift]);

  // Faltante operativo en Dashboard: acumulado de los 3 turnos + turno elegido
  const dashboardFaltanteInfo = useMemo(() => {
    const acc = buildAccumulatedReports(history, reports, activeHistoryId);
    const accumulated3Shifts =
      (acc?.piezas?.reduce((s, r) => s + (Number(r.sumaTotal) || 0), 0) || 0) +
      (acc?.refri?.reduce((s, r) => s + (Number(r.sumaTotal) || 0), 0) || 0) +
      (acc?.cajas?.reduce((s, r) => s + (Number(r.sumaTotal) || 0), 0) || 0);

    if (activeShift?.isGeneral) {
      return {
        accumulated3Shifts,
        selectedShiftLines: accumulated3Shifts,
        updatedAt: lneUpdatedAt,
        scopeLabel: 'General',
      };
    }

    const matchEntry = (history || []).find(
      (h) => h.shift?.id === activeShift?.id
    );
    const targetReports = matchEntry?.reports || (reports ? reports : null);
    const shiftLines = targetReports
      ? (targetReports.piezas?.reduce((s, r) => s + (Number(r.sumaTotal) || 0), 0) || 0) +
        (targetReports.refri?.reduce((s, r) => s + (Number(r.sumaTotal) || 0), 0) || 0) +
        (targetReports.cajas?.reduce((s, r) => s + (Number(r.sumaTotal) || 0), 0) || 0)
      : 0;
    const latestDate = matchEntry?.uploadedAt || lneUpdatedAt || '';

    return {
      accumulated3Shifts,
      selectedShiftLines: shiftLines,
      updatedAt: latestDate,
      scopeLabel: activeShift?.shortLabel || activeShift?.id || 'Turno',
    };
  }, [activeShift, history, reports, activeHistoryId, lneUpdatedAt]);

  const pendingOpenings = useMemo(
    () =>
      (storesData.openingsStores || []).filter(
        (o) => String(o.estatus || '').trim().toUpperCase() === 'PENDIENTE'
      ),
    [storesData.openingsStores]
  );

  const demandTotalNumber = useMemo(
    () => dashboardAreaBreakdown.reduce((acc, a) => acc + a.demanda, 0),
    [dashboardAreaBreakdown]
  );

  const demandRestanteNumber = useMemo(
    () => dashboardAreaBreakdown.reduce((acc, a) => acc + a.restante, 0),
    [dashboardAreaBreakdown]
  );

  const demandDynamicStyle = useMemo(() => {
    const sortedRules = [...(demandAlertRules || [])].sort(
      (a, b) => Number(a.maxRemaining || 0) - Number(b.maxRemaining || 0)
    );
    const matched = sortedRules.find(
      (r) => demandRestanteNumber < Number(r.maxRemaining || 0)
    );
    if (!matched) {
      return {
        textClass: 'text-white',
        boxClass: 'bg-oxxoDark text-white',
      };
    }

    const blinkClass = matched.blink ? 'animate-pulse' : '';
    const colorMap = {
      emerald: {
        textClass: 'text-emerald-600 dark:text-emerald-400',
        boxClass: `bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 ring-2 ring-emerald-500/40 ${blinkClass}`,
      },
      amber: {
        textClass: 'text-amber-600 dark:text-amber-300',
        boxClass: `bg-amber-50 dark:bg-amber-950/50 border-amber-500 ring-2 ring-amber-400/40 ${blinkClass}`,
      },
      red: {
        textClass: 'text-red-600 dark:text-red-400',
        boxClass: `bg-red-50 dark:bg-red-950/50 border-red-500 ring-2 ring-red-500/40 ${blinkClass}`,
      },
      sky: {
        textClass: 'text-sky-600 dark:text-sky-300',
        boxClass: `bg-sky-50 dark:bg-sky-950/50 border-sky-500 ring-2 ring-sky-400/40 ${blinkClass}`,
      },
      purple: {
        textClass: 'text-purple-600 dark:text-purple-300',
        boxClass: `bg-purple-50 dark:bg-purple-950/50 border-purple-500 ring-2 ring-purple-400/40 ${blinkClass}`,
      },
    };

    return (
      colorMap[matched.color] || {
        textClass: `text-white ${blinkClass}`,
        boxClass: 'bg-oxxoDark text-white',
      }
    );
  }, [demandAlertRules, demandRestanteNumber]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors">
      <input
        ref={lneFileInputRef}
        type="file"
        accept=".xlsx,.xls,.xlsm,.csv"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.[0]) {
            handleFileLoaded(e.target.files[0]);
            e.target.value = '';
          }
        }}
      />

      <header className="bg-oxxoRed text-white shadow-md transition-colors">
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
              <h1 className="text-base md:text-lg font-extrabold tracking-tight leading-tight uppercase">
                PORTAL OPERACIONES {displayCedis}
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
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              title={darkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              aria-label="Cambiar modo oscuro o claro"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-white/15 hover:bg-white/25 text-white transition"
            >
              {darkMode ? (
                <>
                  <Sun className="w-4 h-4 text-oxxoYellow" />
                  <span>Claro</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-white" />
                  <span>Oscuro</span>
                </>
              )}
            </button>

            {sidebarTab === 'faltante' && (
              <button
                type="button"
                onClick={() =>
                  setLneSubTab((prev) => (prev === 'history' ? 'piezas' : 'history'))
                }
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
          </div>
        </div>
      </header>

      <div className="flex-1 flex relative">
        {/* Barra lateral del mismo color que el fondo de las pestañas y sincronizada con tema y paleta */}
        <aside
          onMouseEnter={handleSidebarMouseEnter}
          onMouseLeave={handleSidebarMouseLeave}
          className={`bg-slate-100 dark:bg-slate-950 text-slate-700 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800 shrink-0 transition-all duration-200 flex flex-col justify-between py-4 z-20 ${
            sidebarExpanded ? 'w-60 px-3' : 'w-14 items-center px-1.5'
          }`}
        >
          <div className="space-y-2 w-full">
            <div
              className={`flex items-center ${
                sidebarExpanded ? 'justify-between px-1' : 'justify-center'
              } text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1`}
            >
              {sidebarExpanded && <span>MÓDULOS</span>}
              <button
                type="button"
                onClick={() => setSidebarExpanded((prev) => !prev)}
                title={sidebarExpanded ? 'Contraer barra' : 'Expandir barra'}
                className="p-1 rounded hover:bg-slate-200/80 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400"
              >
                {sidebarExpanded ? (
                  <ChevronLeft className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {/* Titular principal en MAYÚSCULAS: DASHBOARD */}
            <button
              type="button"
              onClick={() => {
                setSidebarTab('dashboard');
                setSidebarExpanded(false);
              }}
              title="DASHBOARD"
              className={`w-full flex items-center ${
                sidebarExpanded ? 'gap-3 px-3' : 'justify-center px-0'
              } py-2.5 rounded-lg text-xs font-extrabold uppercase tracking-wide transition ${
                sidebarTab === 'dashboard'
                  ? 'bg-oxxoRed text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800 hover:border-oxxoRed'
              }`}
            >
              <LayoutDashboard className="w-4 h-4 shrink-0" />
              {sidebarExpanded && <span className="truncate">DASHBOARD</span>}
            </button>

            {/* Subcarpetas debajo de DASHBOARD */}
            <div
              className={`space-y-1.5 pt-1 ${
                sidebarExpanded
                  ? 'pl-2.5 ml-2 border-l border-slate-300 dark:border-slate-700'
                  : 'border-t border-slate-200 dark:border-slate-800 pt-2'
              }`}
            >
              {/* Subcarpeta 1: Faltante operativo */}
              <button
                type="button"
                onClick={() => {
                  setSidebarTab('faltante');
                  if (lneSubTab === 'history') setLneSubTab('piezas');
                  setSidebarExpanded(false);
                }}
                title="FALTANTE OPERATIVO"
                className={`w-full flex items-center ${
                  sidebarExpanded ? 'gap-2.5 px-2.5' : 'justify-center px-0'
                } py-2 rounded-lg text-xs font-bold transition ${
                  sidebarTab === 'faltante'
                    ? 'bg-oxxoRed text-white shadow-sm'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 hover:text-oxxoRed'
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
                title="SEGUIMIENTO TIENDAS"
                className={`w-full flex items-center ${
                  sidebarExpanded ? 'gap-2.5 px-2.5' : 'justify-center px-0'
                } py-2 rounded-lg text-xs font-bold transition ${
                  sidebarTab === 'tiendas'
                    ? 'bg-oxxoYellow text-slate-900 shadow-sm'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 hover:text-oxxoRed'
                }`}
              >
                {sidebarExpanded && (
                  <CornerDownRight className="w-3 h-3 shrink-0 opacity-60" />
                )}
                <Store className="w-4 h-4 shrink-0" />
                {sidebarExpanded && <span className="truncate">Seguimiento tiendas</span>}
              </button>

              {/* Subcarpeta 3: Plan de produccion */}
              <button
                type="button"
                onClick={() => {
                  setSidebarTab('produccion');
                  setSidebarExpanded(false);
                }}
                title="PLAN DE PRODUCCION"
                className={`w-full flex items-center ${
                  sidebarExpanded ? 'gap-2.5 px-2.5' : 'justify-center px-0'
                } py-2 rounded-lg text-xs font-bold transition ${
                  sidebarTab === 'produccion'
                    ? 'bg-oxxoRed text-white shadow-sm'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 hover:text-oxxoRed'
                }`}
              >
                {sidebarExpanded && (
                  <CornerDownRight className="w-3 h-3 shrink-0 opacity-60" />
                )}
                <Factory className="w-4 h-4 shrink-0" />
                {sidebarExpanded && <span className="truncate">Plan de produccion</span>}
              </button>
            </div>
          </div>

          {/* Botón Configuración abajo en la barra lateral */}
          <div className="w-full pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setConfigInitialSection(
                  sidebarTab === 'tiendas' ? 'tiendas' : 'cedis'
                );
                setSidebarTab('config');
                setSidebarExpanded(false);
              }}
              title="CONFIGURACIÓN"
              className={`w-full flex items-center ${
                sidebarExpanded ? 'gap-3 px-3' : 'justify-center px-0'
              } py-2.5 rounded-lg text-xs font-bold transition ${
                sidebarTab === 'config'
                  ? 'bg-oxxoYellow text-slate-900 shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 hover:text-oxxoRed'
              }`}
            >
              <Settings
                className={`w-4 h-4 shrink-0 ${
                  sidebarTab === 'config' ? 'text-slate-900' : 'text-oxxoRed'
                }`}
              />
              {sidebarExpanded && <span className="truncate">Configuración</span>}
            </button>
          </div>
        </aside>

        {/* Contenido principal */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 space-y-6">
          {/* Vista 1: DASHBOARD */}
          {sidebarTab === 'dashboard' && (
            <section className="space-y-6">


              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-5 items-start">
                {/* 1. Demanda más grande, actualizada por turno o General, cuadro completo parpadea según color elegido */}
                <div
                  onClick={() => setSidebarTab('produccion')}
                  className={`lg:col-span-2 cursor-pointer rounded-2xl border-2 p-6 shadow-md hover:border-oxxoRed transition space-y-4 ${demandDynamicStyle.boxClass}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                      {activeShift?.isGeneral ? 'General' : activeShift?.shortLabel || 'Turno'}
                    </span>
                  </div>

                  <div className="rounded-xl bg-white/85 dark:bg-slate-900/85 px-4 py-4 text-center border border-slate-200/80 dark:border-slate-800">
                    <div className={`text-5xl font-black tracking-tight ${demandDynamicStyle.textClass}`}>
                      {demandTotalNumber.toLocaleString('es-MX')}
                    </div>
                    <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-1">
                      Restante: {demandRestanteNumber.toLocaleString('es-MX')}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3 pt-1">
                    {dashboardAreaBreakdown.map((ar) => (
                      <div
                        key={ar.key}
                        className="rounded-xl bg-white/80 dark:bg-slate-950/80 border border-slate-200/80 dark:border-slate-800 p-2.5 flex flex-col items-center text-center space-y-1"
                      >
                        <PastelPieChart
                          value={ar.surtido}
                          total={ar.demanda}
                          label={ar.label}
                          primaryColor="#16a34a"
                          secondaryColor="#94a3b8"
                          size={72}
                          strokeWidth={9}
                        />
                        <div className="text-[11px] font-extrabold text-emerald-600 leading-tight">
                          {ar.surtido.toLocaleString('es-MX')} ({ar.surtidoPct}%)
                        </div>
                        <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 leading-tight">
                          Rest: {ar.restante.toLocaleString('es-MX')} ({ar.restantePct}%)
                        </div>
                      </div>
                    ))}
                  </div>

                  <p className="text-[10px] text-slate-500 dark:text-slate-400 pt-1">
                    {formatLastUpdated(productionUpdatedAt)}
                  </p>
                </div>

                {/* 2. Tiendas cerradas: total + enlistado con punto rojo parpadeante en cada una */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden flex flex-col">
                  <div
                    onClick={() => setSidebarTab('tiendas')}
                    className="cursor-pointer p-4 border-b border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition"
                  >
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Tiendas Cerradas (Total)
                    </span>
                    <div className="text-3xl font-extrabold text-oxxoRed mt-1">
                      {closedCount}
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1">
                      {formatLastUpdated(storesUpdatedAt)}
                    </p>
                  </div>
                  <div className="overflow-y-auto max-h-60 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {storesData.closedStores.length === 0 ? (
                      <div className="p-4 text-center text-slate-400">
                        Sin tiendas cerradas cargadas.
                      </div>
                    ) : (
                      storesData.closedStores.map((st) => (
                        <div
                          key={st.id}
                          className="px-3.5 py-2 flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        >
                          <div className="flex items-center gap-2 truncate">
                            <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse shrink-0" />
                            <span className="font-mono font-bold text-slate-800 dark:text-slate-100">
                              {st.retek || '—'}
                            </span>
                            <span className="text-slate-600 dark:text-slate-300 truncate">
                              {st.tienda || '—'}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {st.fechaAviso || ''}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* 3. Aperturas pendientes: total + enlistado con botón amarillo parpadeante en cada una */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden flex flex-col">
                  <div
                    onClick={() => setSidebarTab('tiendas')}
                    className="cursor-pointer p-4 border-b border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition"
                  >
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Aperturas Pendientes (Total)
                    </span>
                    <div className="text-3xl font-extrabold text-emerald-600 mt-1">
                      {pendingOpenings.length}
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1">
                      {formatLastUpdated(storesUpdatedAt)}
                    </p>
                  </div>
                  <div className="overflow-y-auto max-h-60 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {pendingOpenings.length === 0 ? (
                      <div className="p-4 text-center text-slate-400">
                        Sin aperturas pendientes.
                      </div>
                    ) : (
                      pendingOpenings.map((op) => (
                        <div
                          key={op.id}
                          className="px-3.5 py-2 flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                        >
                          <div className="truncate">
                            <span className="font-mono font-bold text-slate-800 dark:text-slate-100 mr-1.5">
                              {op.retek || '—'}
                            </span>
                            <span className="text-slate-600 dark:text-slate-300">
                              {op.tienda || '—'}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSidebarTab('tiendas')}
                            className="px-2 py-0.5 rounded bg-yellow-400 text-slate-900 font-mono text-[10px] font-extrabold animate-pulse shrink-0"
                          >
                            {typeof op.diasRestantesEntrega === 'number'
                              ? `${op.diasRestantesEntrega}d`
                              : 'Abrir'}
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* 4. Faltante operativo: acumulado de 3 turnos + turno elegido, parpadea en rojo si > 50, sin texto de alerta */}
                <div
                  onClick={() => setSidebarTab('faltante')}
                  className={`cursor-pointer rounded-xl border p-5 shadow-sm transition flex flex-col justify-between ${
                    dashboardFaltanteInfo.selectedShiftLines > 50
                      ? 'border-red-500 bg-red-50/50 dark:bg-red-950/30 ring-2 ring-red-500/30'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-oxxoRed'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                        Faltante Operativo
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                        {dashboardFaltanteInfo.scopeLabel}
                      </span>
                    </div>

                    <div
                      className={`mt-3 text-4xl font-black tracking-tight ${
                        dashboardFaltanteInfo.selectedShiftLines > 50
                          ? 'text-red-600 animate-pulse'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {dashboardFaltanteInfo.selectedShiftLines.toLocaleString('es-MX')}
                    </div>

                    <div className="mt-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                      Acumulado 3 turnos:{' '}
                      <span className="text-oxxoRed">
                        {dashboardFaltanteInfo.accumulated3Shifts.toLocaleString('es-MX')}
                      </span>
                    </div>
                  </div>

                  <p className="text-[10px] text-slate-400 mt-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                    {formatLastUpdated(dashboardFaltanteInfo.updatedAt)}
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* Vista 2: FALTANTE OPERATIVO */}
          {sidebarTab === 'faltante' && (
            <div className="space-y-6">
              {lneSubTab === 'history' && (
                <HistoryPanel
                  history={history}
                  activeHistoryId={activeHistoryId}
                  onLoadEntry={handleLoadHistoryEntry}
                  onDeleteEntry={handleDeleteHistoryEntry}
                  onClearHistory={handleClearHistory}
                />
              )}

              {!effectiveReports && lneSubTab !== 'history' && (
                <FileUploader
                  onFileLoaded={handleFileLoaded}
                  error={error}
                  historyCount={history.length}
                  onOpenHistory={() => setLneSubTab('history')}
                  shiftsConfig={shiftsConfig}
                />
              )}

              {error && (
                <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-xl text-xs font-semibold">
                  {error}
                </div>
              )}

              {effectiveReports && lneSubTab === 'piezas' && (
                <ReportTable
                  title={`FALTANTE OPERATIVO (PIEZAS) • ${activeShift.shortLabel.toUpperCase()}`}
                  rows={effectiveReports.piezas}
                  includeUda={false}
                  commentsCatalog={config.commentsCatalog}
                  chartableComments={config.chartableComments || []}
                  onUpdateComment={(id, val) => handleUpdateComment('piezas', id, val)}
                  onBulkUpdateComments={(ids, val) => handleBulkUpdateComments('piezas', ids, val)}
                  activeArea="piezas"
                  onSelectArea={setLneSubTab}
                  counts={{
                    piezas: effectiveReports.piezas.length,
                    refri: effectiveReports.refri.length,
                    cajas: effectiveReports.cajas.length,
                  }}
                  onReloadExcelClick={() => lneFileInputRef.current?.click()}
                  onExportExcelClick={() =>
                    exportLneWorkbook(effectiveReports, activeShift.label)
                  }
                  isGeneralShift={Boolean(activeShift.isGeneral)}
                />
              )}

              {effectiveReports && lneSubTab === 'refri' && (
                <ReportTable
                  title={`FALTANTE OPERATIVO (REFRI) • ${activeShift.shortLabel.toUpperCase()}`}
                  rows={effectiveReports.refri}
                  includeUda={true}
                  commentsCatalog={config.commentsCatalog}
                  chartableComments={config.chartableComments || []}
                  onUpdateComment={(id, val) => handleUpdateComment('refri', id, val)}
                  onBulkUpdateComments={(ids, val) => handleBulkUpdateComments('refri', ids, val)}
                  activeArea="refri"
                  onSelectArea={setLneSubTab}
                  counts={{
                    piezas: effectiveReports.piezas.length,
                    refri: effectiveReports.refri.length,
                    cajas: effectiveReports.cajas.length,
                  }}
                  onReloadExcelClick={() => lneFileInputRef.current?.click()}
                  onExportExcelClick={() =>
                    exportLneWorkbook(effectiveReports, activeShift.label)
                  }
                  isGeneralShift={Boolean(activeShift.isGeneral)}
                />
              )}

              {effectiveReports && lneSubTab === 'cajas' && (
                <ReportTable
                  title={`FALTANTE OPERATIVO (CAJAS) • ${activeShift.shortLabel.toUpperCase()}`}
                  rows={effectiveReports.cajas}
                  includeUda={false}
                  commentsCatalog={config.commentsCatalog}
                  chartableComments={config.chartableComments || []}
                  onUpdateComment={(id, val) => handleUpdateComment('cajas', id, val)}
                  onBulkUpdateComments={(ids, val) => handleBulkUpdateComments('cajas', ids, val)}
                  activeArea="cajas"
                  onSelectArea={setLneSubTab}
                  counts={{
                    piezas: effectiveReports.piezas.length,
                    refri: effectiveReports.refri.length,
                    cajas: effectiveReports.cajas.length,
                  }}
                  onReloadExcelClick={() => lneFileInputRef.current?.click()}
                  onExportExcelClick={() =>
                    exportLneWorkbook(effectiveReports, activeShift.label)
                  }
                  isGeneralShift={Boolean(activeShift.isGeneral)}
                />
              )}
            </div>
          )}

          {/* Vista 3: SEGUIMIENTO TIENDAS */}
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

          {/* Vista: PLAN DE PRODUCCION */}
          {sidebarTab === 'produccion' && (
            <ProductionTab
              productionData={productionData}
              onFileLoaded={handleProductionFileLoaded}
              error={productionError}
              fileName={productionFileName}
            />
          )}

          {/* Vista 4: CONFIGURACIÓN */}
          {sidebarTab === 'config' && (
            <ConfigPanel
              config={config}
              onSaveConfig={handleSaveConfig}
              onResetDefaults={() => {
                handleSaveConfig({
                  ...DEFAULT_CONFIG,
                  storesCommentsCatalog: DEFAULT_STORES_COMMENTS_CATALOG,
                });
                handleUpdateShiftsConfig(DEFAULT_SHIFTS_CONFIG);
              }}
              cedisName={cedisName}
              cedisList={cedisList}
              onUpdateCedisList={setCedisList}
              onChangeCedis={setCedisName}
              demandAlertRules={demandAlertRules}
              onUpdateDemandAlertRules={setDemandAlertRules}
              shiftsConfig={shiftsConfig}
              onUpdateShiftsConfig={handleUpdateShiftsConfig}
              darkMode={darkMode}
              onToggleDarkMode={setDarkMode}
              paletteId={paletteId}
              onChangePalette={setPaletteId}
              initialSection={configInitialSection}
            />
          )}
        </main>
      </div>
    </div>
  );
}
