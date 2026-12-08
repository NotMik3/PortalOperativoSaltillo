import { useState, useEffect, useRef, useMemo, lazy, Suspense } from 'react';
import * as XLSX from 'xlsx';
import {
  Settings,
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
  Layers,
  Users,
  Award,
  RefreshCw,
  TrendingUp,
  Package,
  Megaphone,
  RotateCcw,
  Menu,
  X,
} from 'lucide-react';
import { pickExcelWithHandle, readFileFromSavedHandle, removeFileHandle, supportsFileSystemAccess } from './utils/fileHandleStore';
import { useAppData } from './data/useAppData';

// Pestañas pesadas: se descargan sólo cuando alguien las abre
const ConfigPanel = lazy(() => import('./components/ConfigPanel'));
const ReportTable = lazy(() => import('./components/ReportTable'));
const HistoryPanel = lazy(() => import('./components/HistoryPanel'));
const StoresTab = lazy(() => import('./components/StoresTab'));
const PlantillasTab = lazy(() => import('./components/PlantillasTab'));
const ProductionTab = lazy(() => import('./components/ProductionTab'));
const TendenciaProductividadTab = lazy(() => import('./components/TendenciaProductividadTab'));
const CumplimientoWowTab = lazy(() => import('./components/CumplimientoWowTab'));
const CanastillasTab = lazy(() => import('./components/CanastillasTab'));
const RelevantesTab = lazy(() => import('./components/RelevantesTab'));
const ReintegrosTab = lazy(() => import('./components/ReintegrosTab'));

function TabFallback() {
  return (
    <div className="flex items-center justify-center py-16 text-sm font-semibold text-slate-500 dark:text-slate-400">
      Cargando…
    </div>
  );
}

import SyncBadge from './components/SyncBadge';
import DashboardTab from './components/DashboardTab';
import FileUploader from './components/FileUploader';
import FestivityOverlay, { resolveFestivityId } from './components/FestivityOverlay';
import { DEFAULT_CONFIG, extractConfigFromWorkbook, parseBaseRecords, runLneAnalysis } from './utils/lneProcessor';
import { DEFAULT_STORES_COMMENTS_CATALOG, parseStoresWorkbook } from './utils/storesProcessor';
import { parseProductionWorkbook } from './utils/productionProcessor';
import { parseCanastillasWorkbook } from './utils/canastillasProcessor';
import { parseReintegrosWorkbook } from './utils/reintegrosProcessor';
import { exportLneWorkbook } from './utils/excelExporter';
import { DEFAULT_SHIFTS_CONFIG, buildShiftOptions, detectShiftFromRecords, getShiftFromDate } from './utils/shiftUtils';
import { TRIPULACION_SHIFTS, DEFAULT_SHIFT_CREWS } from './config/defaults';
import { buildShiftReports, buildAccumulatedReports, pickShiftReport, withCommentsFrom } from './utils/shiftReports';

const MAX_HISTORY_ITEMS = 25;

export default function App() {
  const collapseTimeoutRef = useRef(null);
  const lneFileInputRef = useRef(null);

  const {
    darkMode, setDarkMode, translucentMode, setTranslucentMode, paletteId, setPaletteId,
    paletteColors, setPaletteColors, personalization, setPersonalization, cedisList, setCedisList, cedisName, setCedisName,
    shiftsConfig, setShiftsConfig, shiftCrews, setShiftCrews, avanceRules, setAvanceRules, config, setConfig,
    history, setHistory, lneUpdatedAt, setLneUpdatedAt,
    beerStores, setBeerStores, topFneStores, setTopFneStores,
    canastillasData, setCanastillasData,
    relevantesList, setRelevantesList,
    reintegroData, setReintegroData,
    leaveCalendar, productivityUploads,
    teamsByArea, setTeamsByArea, staffList, setStaffList,
    manualDemandByShift, setManualDemandByShift, manualGoalsByShift, setManualGoalsByShift,
    storesData, setStoresData, storesUpdatedAt, setStoresUpdatedAt,
    productionData, setProductionData, productionFileName, setProductionFileName,
    productionUpdatedAt, setProductionUpdatedAt, wowEmployees,
  } = useAppData();

  const [plantillaArea, setPlantillaArea] = useState('Secos');
  const [plantillaTurno, setPlantillaTurno] = useState('Tripulacion A');

  const [productionError, setProductionError] = useState('');
  const [canastillasError, setCanastillasError] = useState('');
  const [reintegrosError, setReintegrosError] = useState('');
  const [refreshingAll, setRefreshingAll] = useState(false);
  const [refreshNotice, setRefreshNotice] = useState('');

  const [sidebarTab, setSidebarTab] = useState('dashboard');
  const [configInitialSection, setConfigInitialSection] = useState('cedis');
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const [activeHistoryId, setActiveHistoryId] = useState(null);
  const [baseRecords, setBaseRecords] = useState(null);
  const [fileName, setFileName] = useState('');
  const [activeShift, setActiveShift] = useState(() =>
    getShiftFromDate(new Date(), DEFAULT_SHIFTS_CONFIG)
  );
  const manualShiftSelectedRef = useRef(false);

  useEffect(() => {
    if (!manualShiftSelectedRef.current) {
      setActiveShift(getShiftFromDate(new Date(), shiftsConfig));
    }
  }, [shiftsConfig]);

  // Sincroniza la tripulación activa con el turno actual
  useEffect(() => {
    if (!activeShift?.isGeneral) {
      const assignedCrew =
        shiftCrews?.[activeShift.id] || DEFAULT_SHIFT_CREWS[activeShift.id] || 'Tripulacion A';
      setPlantillaTurno(assignedCrew);
    }
  }, [activeShift, shiftCrews]);
  const [reports, setReports] = useState(null);
  const [lneSubTab, setLneSubTab] = useState('piezas');
  const [error, setError] = useState('');
  const [storesError, setStoresError] = useState('');

  const shiftOptions = useMemo(() => buildShiftOptions(shiftsConfig), [shiftsConfig]);

  const reportsRef = useRef(reports);
  reportsRef.current = reports;

  const autoLoadedRef = useRef(false);
  useEffect(() => {
    if (autoLoadedRef.current || reports || history.length === 0) return;
    autoLoadedRef.current = true;
    const latest = history[0];
    if (!latest?.reports) return;
    setFileName(latest.fileName || '');
    setActiveShift(latest.shift || getShiftFromDate(new Date(latest.uploadedAt), shiftsConfig));
    setReports(latest.reports);
    setActiveHistoryId(latest.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [history]);

  useEffect(() => {
    if (!activeHistoryId) return;
    const entry = history.find((h) => h.id === activeHistoryId);
    if (entry?.reports && entry.reports !== reportsRef.current) setReports(entry.reports);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [history, activeHistoryId]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  useEffect(() => {
    const root = document.documentElement;
    if (translucentMode) root.classList.add('translucent');
    else root.classList.remove('translucent');
  }, [translucentMode]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-palette', paletteId);
    const festivity = resolveFestivityId(personalization?.festivityId || 'auto');
    root.setAttribute('data-mexico-festivity', festivity);
    root.setAttribute('data-blink', personalization?.globalBlink === false ? 'off' : 'on');
    root.setAttribute('data-alert-style', personalization?.alertStyle || 'card');
    root.setAttribute('data-icon-anim', personalization?.animateDashboardIcons === false ? 'off' : 'on');
    root.style.setProperty('--rgb-speed', `${Number(personalization?.rgbSpeedSec) || 6}s`);
    try {
      const savedBlur = localStorage.getItem('portal_operaciones_blur_colors_v1');
      if (savedBlur) {
        const bc = JSON.parse(savedBlur);
        if (bc?.c1) root.style.setProperty('--blur-color-1', bc.c1);
        if (bc?.c2) root.style.setProperty('--blur-color-2', bc.c2);
        if (bc?.c3) root.style.setProperty('--blur-color-3', bc.c3);
      }
    } catch {
      // Ignorar
    }
  }, [paletteId, personalization]);

  useEffect(() => {
    const root = document.documentElement;
    const managed = [
      '--color-primary', '--color-secondary', '--color-dark', '--color-chart-start', '--color-chart-end',
      '--rgb-stops', '--rgb-stops-alt', '--rgb-glow-a', '--rgb-glow-b', '--rgb-border', '--rgb-card-glow-a', '--rgb-card-glow-b',
    ];
    managed.forEach((v) => root.style.removeProperty(v));
    const isHex = (c) => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c);
    const ov = paletteId === 'oxxo-blur-animado' ? null : paletteColors?.[paletteId];
    if (!ov) return;
    const { primary, secondary, dark } = ov;
    if (isHex(primary)) {
      root.style.setProperty('--color-primary', primary);
      root.style.setProperty('--color-chart-start', primary);
    }
    if (isHex(secondary)) {
      root.style.setProperty('--color-secondary', secondary);
      root.style.setProperty('--color-chart-end', secondary);
    }
    if (isHex(dark)) root.style.setProperty('--color-dark', dark);
    if (paletteId === 'full-rgb-led' && isHex(primary) && isHex(secondary)) {
      root.style.setProperty('--rgb-stops', `${primary}, ${secondary}, ${primary}`);
      root.style.setProperty('--rgb-stops-alt', `${secondary}, ${primary}, ${secondary}`);
      root.style.setProperty('--rgb-glow-a', `color-mix(in srgb, ${primary} 40%, transparent)`);
      root.style.setProperty('--rgb-glow-b', `color-mix(in srgb, ${secondary} 30%, transparent)`);
      root.style.setProperty('--rgb-border', `color-mix(in srgb, ${primary} 45%, transparent)`);
      root.style.setProperty('--rgb-card-glow-a', `color-mix(in srgb, ${primary} 14%, transparent)`);
      root.style.setProperty('--rgb-card-glow-b', `color-mix(in srgb, ${secondary} 14%, transparent)`);
    }
  }, [paletteId, paletteColors]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.altKey && e.key === 'F11') {
        e.preventDefault();
        if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(() => {});
        } else if (document.exitFullscreen && document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    return () => {
      if (collapseTimeoutRef.current) clearTimeout(collapseTimeoutRef.current);
    };
  }, []);

  const currentTabTitle =
    sidebarTab === 'dashboard'
      ? 'Dashboard'
      : sidebarTab === 'produccion'
      ? 'Avance de producción'
      : sidebarTab === 'tiendas'
      ? 'Aperturas / tiendas cerradas'
      : sidebarTab === 'reintegros'
      ? 'Pendientes por reintegrar'
      : sidebarTab === 'canastillas'
      ? 'Inventario de canastillas'
      : sidebarTab === 'relevantes'
      ? 'Relevantes · Coordinación'
      : sidebarTab === 'faltante'
      ? 'Faltante operativo'
      : sidebarTab === 'asistencia'
      ? 'Asistencia'
      : sidebarTab === 'calendario'
      ? 'Calendario'
      : sidebarTab === 'wow'
      ? 'Cumplimiento WOW'
      : sidebarTab === 'tendencia_productividad'
      ? 'Tendencia productividad'
      : 'Configuración';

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
    if (collapseTimeoutRef.current) clearTimeout(collapseTimeoutRef.current);
    collapseTimeoutRef.current = setTimeout(() => {
      setSidebarExpanded(false);
    }, 220);
  };

  const syncReportsToHistory = (entryId, updatedReports, shiftReports) => {
    if (!entryId) return;
    setHistory((prev) =>
      prev.map((item) => {
        if (item.id !== entryId) return item;
        const next = { ...item, reports: updatedReports };
        if (shiftReports !== undefined) {
          if (shiftReports) next.shiftReports = shiftReports;
          else delete next.shiftReports;
        }
        return next;
      })
    );
  };

  const showTempRefreshNotice = (msg) => {
    setRefreshNotice(msg);
    setTimeout(() => {
      setRefreshNotice((prev) => (prev === msg ? '' : prev));
    }, 3200);
  };

  // --- Carga Faltante Operativo ---
  const handleFileLoaded = async (file, { silentSwitch = false } = {}) => {
    if (!file) return false;
    setError('');
    try {
      const arrayBuffer = await file.arrayBuffer();
      const data = new Uint8Array(arrayBuffer);
      const workbook = XLSX.read(data, { type: 'array' });

      const extractedConfig = extractConfigFromWorkbook(workbook);
      const activeConfig = extractedConfig ? { ...config, ...extractedConfig } : config;
      if (extractedConfig) setConfig(activeConfig);

      const { records } = parseBaseRecords(workbook);
      const detectedShift = detectShiftFromRecords(records, shiftsConfig);
      const generated = runLneAnalysis(records, activeConfig);

      if (reports) {
        const keepComments = (oldList = [], newList = []) => {
          const map = new Map(oldList.map((r) => [r.id, r.comentario]));
          return newList.map((r) => ({ ...r, comentario: map.get(r.id) || r.comentario || '' }));
        };
        generated.piezas = keepComments(reports.piezas, generated.piezas);
        generated.refri = keepComments(reports.refri, generated.refri);
        generated.cajas = keepComments(reports.cajas, generated.cajas);
      }

      const newEntryId = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const newHistoryEntry = {
        id: newEntryId,
        fileName: file.name,
        uploadedAt: new Date().toISOString(),
        shift: detectedShift,
        reports: generated,
      };
      const shiftReports = buildShiftReports(records, activeConfig, shiftsConfig, detectedShift?.id, runLneAnalysis);
      if (shiftReports) newHistoryEntry.shiftReports = shiftReports;

      const nowIso = new Date().toISOString();
      setBaseRecords(records);
      setFileName(file.name);
      setLneUpdatedAt(nowIso);
      setActiveShift(detectedShift);
      setReports(generated);
      setActiveHistoryId(newEntryId);
      setHistory((prev) => [newHistoryEntry, ...prev].slice(0, MAX_HISTORY_ITEMS));

      if (!silentSwitch) {
        setSidebarTab('faltante');
        setLneSubTab('piezas');
      }
      return true;
    } catch (err) {
      setError(err?.message || 'No se pudo leer el archivo Excel.');
      if (!silentSwitch) {
        setSidebarTab('faltante');
        setLneSubTab('piezas');
      }
      return false;
    }
  };

  const handleSelectLneExcelWithHandle = async () => {
    if (supportsFileSystemAccess()) {
      try {
        const picked = await pickExcelWithHandle('lne_excel');
        if (picked?.file) {
          await handleFileLoaded(picked.file);
          showTempRefreshNotice(`Ruta vinculada: ${picked.file.name}`);
        }
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    lneFileInputRef.current?.click();
  };

  const handleRefreshLneFromDisk = async () => {
    const savedFile = await readFileFromSavedHandle('lne_excel');
    if (savedFile) {
      const ok = await handleFileLoaded(savedFile, { silentSwitch: true });
      if (ok) showTempRefreshNotice(`Faltante actualizado (${savedFile.name})`);
      return ok;
    }
    await handleSelectLneExcelWithHandle();
    return false;
  };

  // --- Carga Producción ---
  const handleProductionFileLoaded = async (file) => {
    if (!file) return false;
    setProductionError('');
    try {
      const arrayBuffer = await file.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: 'array', cellStyles: true });
      const parsed = parseProductionWorkbook(workbook);
      const nowIso = new Date().toISOString();
      setProductionData(parsed);
      setProductionFileName(file.name);
      setProductionUpdatedAt(nowIso);
      return true;
    } catch (err) {
      setProductionError(err?.message || 'No se pudo leer el archivo de Plan de producción.');
      return false;
    }
  };

  const handleSelectProductionExcelWithHandle = async (fallbackInputRef) => {
    if (supportsFileSystemAccess()) {
      try {
        const picked = await pickExcelWithHandle('production_excel');
        if (picked?.file) {
          await handleProductionFileLoaded(picked.file);
          showTempRefreshNotice(`Ruta vinculada: ${picked.file.name}`);
        }
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    if (fallbackInputRef?.current) fallbackInputRef.current.click();
  };

  const handleRefreshProductionFromDisk = async (fallbackInputRef) => {
    const savedFile = await readFileFromSavedHandle('production_excel');
    if (savedFile) {
      const ok = await handleProductionFileLoaded(savedFile);
      if (ok) showTempRefreshNotice(`Producción actualizada (${savedFile.name})`);
      return ok;
    }
    if (fallbackInputRef) await handleSelectProductionExcelWithHandle(fallbackInputRef);
    return false;
  };

  // --- Carga Tiendas ---
  const handleStoresFileLoaded = async (file) => {
    if (!file) return false;
    setStoresError('');
    try {
      const arrayBuffer = await file.arrayBuffer();
      const data = new Uint8Array(arrayBuffer);
      const workbook = XLSX.read(data, { type: 'array', cellDates: true });
      const parsedStores = parseStoresWorkbook(workbook);
      const nowIso = new Date().toISOString();
      setStoresData({ ...parsedStores, sourceFile: file.name });
      setStoresUpdatedAt(nowIso);
      return true;
    } catch (err) {
      setStoresError(err?.message || "No se pudieron leer las hojas 'TIENDAS CERRADAS' / 'APERTURAS'.");
      return false;
    }
  };

  const handleSelectStoresExcelWithHandle = async (fallbackInputRef) => {
    if (supportsFileSystemAccess()) {
      try {
        const picked = await pickExcelWithHandle('stores_excel');
        if (picked?.file) {
          await handleStoresFileLoaded(picked.file);
          showTempRefreshNotice(`Ruta vinculada: ${picked.file.name}`);
        }
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    if (fallbackInputRef?.current) fallbackInputRef.current.click();
  };

  const handleRefreshStoresFromDisk = async (fallbackInputRef) => {
    const savedFile = await readFileFromSavedHandle('stores_excel');
    if (savedFile) {
      const ok = await handleStoresFileLoaded(savedFile);
      if (ok) showTempRefreshNotice(`Tiendas actualizadas (${savedFile.name})`);
      return ok;
    }
    if (fallbackInputRef) await handleSelectStoresExcelWithHandle(fallbackInputRef);
    return false;
  };

  // --- Carga Canastillas ---
  const handleCanastillasFileLoaded = async (file) => {
    if (!file) return false;
    setCanastillasError('');
    try {
      const arrayBuffer = await file.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: 'array' });
      const parsed = parseCanastillasWorkbook(workbook);
      setCanastillasData({
        ...parsed,
        sourceFile: file.name,
        updatedAt: new Date().toISOString(),
      });
      return true;
    } catch (err) {
      setCanastillasError(err?.message || 'No se pudo leer el archivo Excel de canastillas.');
      return false;
    }
  };

  const handleSelectCanastillasExcelWithHandle = async (fallbackInputRef) => {
    if (supportsFileSystemAccess()) {
      try {
        const picked = await pickExcelWithHandle('canastillas_excel');
        if (picked?.file) {
          await handleCanastillasFileLoaded(picked.file);
          showTempRefreshNotice(`Ruta vinculada: ${picked.file.name}`);
        }
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    if (fallbackInputRef?.current) fallbackInputRef.current.click();
  };

  const handleRefreshCanastillasFromDisk = async (fallbackInputRef) => {
    const savedFile = await readFileFromSavedHandle('canastillas_excel');
    if (savedFile) {
      const ok = await handleCanastillasFileLoaded(savedFile);
      if (ok) showTempRefreshNotice(`Canastillas actualizadas (${savedFile.name})`);
      return ok;
    }
    if (fallbackInputRef) await handleSelectCanastillasExcelWithHandle(fallbackInputRef);
    return false;
  };

  const handleClearCanastillasExcel = async () => {
    await removeFileHandle('canastillas_excel');
    setCanastillasData({
      azul: { limpias: 0, sucias: 0 },
      amarilla: { limpias: 0, sucias: 0 },
      rows: [],
      sourceFile: '',
      updatedAt: '',
    });
    setCanastillasError('');
    showTempRefreshNotice('Inventario de canastillas reiniciado');
  };

  // --- Carga Tiendas pendientes por reintegrar ---
  const handleReintegrosFileLoaded = async (file) => {
    if (!file) return false;
    setReintegrosError('');
    try {
      const arrayBuffer = await file.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: 'array', cellDates: true });
      const parsed = parseReintegrosWorkbook(workbook);
      setReintegroData({
        rows: parsed.rows,
        sourceFile: file.name,
        updatedAt: new Date().toISOString(),
      });
      return true;
    } catch (err) {
      setReintegrosError(err?.message || 'No se pudo leer el Excel de tiendas por reintegrar.');
      return false;
    }
  };

  const handleSelectReintegrosExcelWithHandle = async (fallbackInputRef) => {
    if (supportsFileSystemAccess()) {
      try {
        const picked = await pickExcelWithHandle('reintegros_excel');
        if (picked?.file) {
          await handleReintegrosFileLoaded(picked.file);
          showTempRefreshNotice(`Ruta vinculada: ${picked.file.name}`);
        }
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    if (fallbackInputRef?.current) fallbackInputRef.current.click();
  };

  const handleRefreshReintegrosFromDisk = async (fallbackInputRef) => {
    const savedFile = await readFileFromSavedHandle('reintegros_excel');
    if (savedFile) {
      const ok = await handleReintegrosFileLoaded(savedFile);
      if (ok) showTempRefreshNotice(`Reintegros actualizados (${savedFile.name})`);
      return ok;
    }
    if (fallbackInputRef) await handleSelectReintegrosExcelWithHandle(fallbackInputRef);
    return false;
  };

  const handleClearReintegrosExcel = async () => {
    await removeFileHandle('reintegros_excel');
    setReintegroData({ rows: [], sourceFile: '', updatedAt: '' });
    setReintegrosError('');
    showTempRefreshNotice('Listado de reintegros reiniciado');
  };

  // --- Botón Global Refresh ---
  const handleRefreshAllFromDisk = async () => {
    setRefreshingAll(true);
    try {
      let updatedCount = 0;
      const fProd = await readFileFromSavedHandle('production_excel');
      if (fProd && (await handleProductionFileLoaded(fProd))) updatedCount += 1;

      const fLne = await readFileFromSavedHandle('lne_excel');
      if (fLne && (await handleFileLoaded(fLne, { silentSwitch: true }))) updatedCount += 1;

      const fStores = await readFileFromSavedHandle('stores_excel');
      if (fStores && (await handleStoresFileLoaded(fStores))) updatedCount += 1;

      const fCan = await readFileFromSavedHandle('canastillas_excel');
      if (fCan && (await handleCanastillasFileLoaded(fCan))) updatedCount += 1;

      const fRein = await readFileFromSavedHandle('reintegros_excel');
      if (fRein && (await handleReintegrosFileLoaded(fRein))) updatedCount += 1;

      if (updatedCount > 0) {
        showTempRefreshNotice(
          `Refresh completado: ${updatedCount} ${updatedCount === 1 ? 'archivo actualizado' : 'archivos actualizados'} desde su ubicación`
        );
      } else {
        if (sidebarTab === 'produccion') {
          await handleSelectProductionExcelWithHandle(null);
        } else if (sidebarTab === 'tiendas') {
          await handleSelectStoresExcelWithHandle(null);
        } else if (sidebarTab === 'canastillas') {
          await handleSelectCanastillasExcelWithHandle(null);
        } else if (sidebarTab === 'reintegros') {
          await handleSelectReintegrosExcelWithHandle(null);
        } else {
          await handleSelectLneExcelWithHandle();
        }
      }
    } finally {
      setRefreshingAll(false);
    }
  };

  const handleUpdateStoreComment = (subTab, rowId, newComment) => {
    if (subTab === 'cerveza') {
      setBeerStores((prev) =>
        prev.map((row) => (row.id === rowId ? { ...row, comentario: newComment } : row))
      );
      return;
    }
    if (subTab === 'top_fne') {
      setTopFneStores((prev) =>
        prev.map((row) => (row.id === rowId ? { ...row, comentario: newComment } : row))
      );
      return;
    }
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
      const freshShiftReports = buildShiftReports(baseRecords, newConfig, shiftsConfig, activeShift?.id, runLneAnalysis);
      syncReportsToHistory(activeHistoryId, fresh, freshShiftReports);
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
    const prev = reportsRef.current;
    if (!prev) return;
    const updated = {
      ...prev,
      [area]: prev[area].map((row) => (row.id === rowId ? { ...row, comentario: value } : row)),
    };
    reportsRef.current = updated;
    setReports(updated);
    syncReportsToHistory(activeHistoryId, updated);
  };

  const handleBulkUpdateComments = (area, rowIds, value) => {
    const prev = reportsRef.current;
    if (!prev) return;
    const idSet = new Set(rowIds);
    const updated = {
      ...prev,
      [area]: prev[area].map((row) => (idSet.has(row.id) ? { ...row, comentario: value } : row)),
    };
    reportsRef.current = updated;
    setReports(updated);
    syncReportsToHistory(activeHistoryId, updated);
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
    if (activeHistoryId === id) setActiveHistoryId(null);
  };

  const handleClearLneExcel = async () => {
    await removeFileHandle('lne_excel');
    setBaseRecords(null);
    setFileName('');
    setReports(null);
    setActiveHistoryId(null);
    setLneUpdatedAt('');
    setError('');
    showTempRefreshNotice('Archivo Excel de Faltante operativo quitado');
  };

  const handleClearProductionExcel = async () => {
    await removeFileHandle('production_excel');
    setProductionData(null);
    setProductionFileName('');
    setProductionUpdatedAt('');
    setProductionError('');
    showTempRefreshNotice('Archivo Excel de Avance de producción quitado');
  };

  const handleClearStoresExcel = async () => {
    await removeFileHandle('stores_excel');
    setStoresData({ closedStores: [], openingsStores: [], sourceFile: '' });
    setStoresUpdatedAt('');
    setStoresError('');
    showTempRefreshNotice('Archivo Excel de Tiendas quitado');
  };

  const handleClearHistory = () => {
    if (!window.confirm('¿Seguro que deseas borrar todo el histórico guardado?')) return;
    setHistory([]);
    setActiveHistoryId(null);
  };

  const handleShiftChange = (shiftId) => {
    manualShiftSelectedRef.current = true;
    const found = shiftOptions.find((s) => s.id === shiftId);
    if (!found) return;
    setActiveShift(found);
    if (activeHistoryId && !found.isGeneral) {
      setHistory((prev) =>
        prev.map((item) => (item.id === activeHistoryId ? { ...item, shift: found } : item))
      );
    }
  };

  const effectiveReports = useMemo(() => {
    if (activeShift.isGeneral) {
      if (!reports && history.length === 0) return null;
      return buildAccumulatedReports(history, reports, activeHistoryId, shiftsConfig);
    }
    if (history.length > 0) {
      const picked = pickShiftReport(history, { id: activeShift.id, shortLabel: activeShift.shortLabel }, activeHistoryId);
      if (picked?.report) {
        return reports ? withCommentsFrom(picked.report, reports) : picked.report;
      }
    }
    return reports;
  }, [activeShift, reports, history, activeHistoryId, shiftsConfig]);

  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden bg-slate-100 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors">
      <FestivityOverlay
        active={paletteId === 'estaciones-mexico' && personalization?.festivityEmojis !== false}
        festivityId={personalization?.festivityId || 'auto'}
      />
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
        <div className="w-full px-3.5 md:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 md:gap-3.5 min-w-0 flex-1">
            {/* Botón para abrir barra lateral en celular */}
            <button
              type="button"
              onClick={() => setMobileDrawerOpen((prev) => !prev)}
              aria-label="Abrir barra lateral de módulos"
              className="md:hidden inline-flex items-center justify-center p-2 rounded-lg bg-black/25 hover:bg-black/40 text-white shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setSidebarTab('dashboard')}
              title="Ir al Dashboard"
              className="hidden md:block cursor-pointer focus:outline-none shrink-0"
            >
              <img
                src="/logo-oxxo.png"
                alt="Logo OXXO"
                className="h-10 w-auto rounded shadow-sm bg-white p-0.5"
              />
            </button>

            <div className="min-w-0">
              <div className="hidden md:block text-xs font-bold text-oxxoYellow">
                {currentTabTitle}
              </div>
              <h1 className="text-sm sm:text-base md:text-lg font-extrabold tracking-tight leading-tight uppercase truncate">
                PORTAL OPERATIVO {displayCedis}
              </h1>

              <div className="flex flex-wrap items-center gap-2 mt-1">
                <span className="inline-flex items-center gap-1.5 text-xs bg-black/35 border border-white/20 text-white px-2.5 py-1 rounded-lg font-extrabold shadow-sm">
                  <Clock className="w-3.5 h-3.5 text-oxxoYellow" />
                  <select
                    value={activeShift.id}
                    onChange={(e) => handleShiftChange(e.target.value)}
                    aria-label="Seleccionar turno"
                    className="bg-transparent text-white font-extrabold focus:outline-none cursor-pointer"
                  >
                    {shiftOptions.map((s) => (
                      <option key={s.id} value={s.id} className="text-slate-900">
                        {s.label}
                      </option>
                    ))}
                  </select>
                </span>

                {!activeShift?.isGeneral ? (
                  <span className="hidden md:inline-flex items-center gap-1.5 text-xs bg-oxxoYellow text-slate-900 px-2.5 py-1 rounded-lg font-black shadow-sm">
                    <Users className="w-3.5 h-3.5 text-oxxoRed" />
                    <select
                      value={shiftCrews?.[activeShift.id] || DEFAULT_SHIFT_CREWS[activeShift.id] || 'Tripulacion A'}
                      onChange={(e) => {
                        const chosen = e.target.value;
                        setShiftCrews((prev) => ({
                          ...(prev || DEFAULT_SHIFT_CREWS),
                          [activeShift.id]: chosen,
                        }));
                      }}
                      aria-label="Seleccionar tripulación del turno"
                      title="Elegir qué tripulación está en este turno"
                      className="bg-transparent text-slate-900 font-black uppercase tracking-wide focus:outline-none cursor-pointer"
                    >
                      {TRIPULACION_SHIFTS.map((tr) => (
                        <option key={tr} value={tr} className="text-slate-900">
                          {tr}
                        </option>
                      ))}
                    </select>
                  </span>
                ) : (
                  <span className="hidden md:inline-flex items-center gap-1.5 text-xs bg-oxxoYellow text-slate-900 px-2.5 py-1 rounded-lg font-black uppercase tracking-wide shadow-sm">
                    <Users className="w-3.5 h-3.5 text-oxxoRed" />
                    <span>Todas las tripulaciones</span>
                  </span>
                )}

                {fileName && sidebarTab === 'faltante' && (
                  <span className="hidden lg:inline-flex items-center gap-1 text-[11px] text-red-100">
                    <FileSpreadsheet className="w-3 h-3 text-oxxoYellow" />
                    {fileName}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="hidden md:flex flex-wrap items-center gap-2">
            {refreshNotice && (
              <span className="text-[11px] font-bold bg-emerald-600 text-white px-2.5 py-1.5 rounded-lg shadow-sm">
                {refreshNotice}
              </span>
            )}

            <SyncBadge />

            <button
              type="button"
              onClick={handleRefreshAllFromDisk}
              disabled={refreshingAll}
              title="Actualizar archivos Excel desde las ubicaciones guardadas"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-extrabold bg-oxxoYellow text-slate-900 hover:opacity-90 transition shadow-sm disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${refreshingAll ? 'animate-spin' : ''}`} />
              <span>{refreshingAll ? 'Actualizando...' : 'Refresh'}</span>
            </button>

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

      {/* Barra lateral deslizable en celular */}
      {mobileDrawerOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            onClick={() => setMobileDrawerOpen(false)}
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
          />
          <aside className="relative w-64 max-w-[80vw] bg-slate-100 dark:bg-slate-950 text-slate-800 dark:text-slate-100 h-full shadow-2xl p-4 flex flex-col justify-between overflow-y-auto z-10">
            <div className="space-y-2">
              <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-slate-200 dark:border-slate-800">
                <span className="text-xs font-black uppercase tracking-wider text-oxxoRed">
                  Módulos
                </span>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Cerrar barra lateral"
                  className="p-1 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {[
                { id: 'dashboard', label: 'Dashboard' },
                { id: 'asistencia', label: 'Asistencia' },
                { id: 'calendario', label: 'Calendario' },
                { id: 'tendencia_productividad', label: 'Tendencia productividad' },
                { id: 'wow', label: 'Cumplimiento WOW' },
                { id: 'faltante', label: 'Faltante operativo' },
                { id: 'relevantes', label: 'Relevantes' },
                { id: 'tiendas', label: 'Aperturas / tiendas cerradas' },
                { id: 'produccion', label: 'Avance de producción' },
                { id: 'canastillas', label: 'Inventario de canastillas' },
                { id: 'reintegros', label: 'Pendientes por reintegrar' },
                { id: 'config', label: 'Configuración' },
              ].map((mItem) => {
                const active = sidebarTab === mItem.id;
                return (
                  <button
                    key={`drawer-mob-${mItem.id}`}
                    type="button"
                    onClick={() => {
                      if (mItem.id === 'config') {
                        const sectionMap = {
                          produccion: 'avance',
                          tiendas: 'tiendas',
                          faltante: 'faltante',
                          wow: 'wow',
                          tendencia_productividad: 'productividad',
                        };
                        setConfigInitialSection(sectionMap[sidebarTab] || 'cedis');
                      }
                      setSidebarTab(mItem.id);
                      setMobileDrawerOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-extrabold transition ${
                      active
                        ? 'bg-oxxoRed text-white shadow-sm'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-800'
                    }`}
                  >
                    {mItem.label}
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col md:flex-row relative">
        <aside
          onMouseEnter={handleSidebarMouseEnter}
          onMouseLeave={handleSidebarMouseLeave}
          className={`hidden md:flex bg-slate-100 dark:bg-slate-950 text-slate-700 dark:text-slate-200 border-r border-slate-200 dark:border-slate-800 shrink-0 transition-all duration-200 flex-col justify-between py-4 z-20 ${
            sidebarExpanded ? 'w-60 px-3' : 'w-14 items-center px-1.5'
          }`}
        >
          <div className="space-y-2 w-full">
            <div
              className={`flex items-center ${
                sidebarExpanded ? 'justify-between px-1' : 'justify-center'
              } text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1`}
            >
              {sidebarExpanded && <span>Módulos</span>}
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

            {/* Dashboard */}
            <button
              type="button"
              onClick={() => {
                setSidebarTab('dashboard');
                setSidebarExpanded(false);
              }}
              title="Dashboard"
              className={`w-full flex items-center ${
                sidebarExpanded ? 'gap-3 px-3' : 'justify-center px-0'
              } py-2.5 rounded-lg text-xs font-bold transition ${
                sidebarTab === 'dashboard'
                  ? 'bg-oxxoRed text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800 hover:border-oxxoRed'
              }`}
            >
              <LayoutDashboard className="w-4 h-4 shrink-0" />
              {sidebarExpanded && <span className="truncate">Dashboard</span>}
            </button>

            {/* Grupo 1: Motor productivo */}
            <div className="pt-2 space-y-1">
              {sidebarExpanded && (
                <div className="px-2 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  Motor productivo
                </div>
              )}
              <div
                className={`space-y-1 ${
                  sidebarExpanded
                    ? 'pl-2.5 ml-2 border-l border-slate-300 dark:border-slate-700'
                    : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSidebarTab('asistencia');
                    setSidebarExpanded(false);
                  }}
                  title="Asistencia"
                  className={`w-full flex items-center ${
                    sidebarExpanded ? 'gap-2.5 px-2.5' : 'justify-center px-0'
                  } py-2 rounded-lg text-xs font-semibold transition ${
                    sidebarTab === 'asistencia'
                      ? 'bg-oxxoRed text-white shadow-sm'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 hover:text-oxxoRed'
                  }`}
                >
                  {sidebarExpanded && <CornerDownRight className="w-3 h-3 shrink-0 opacity-60" />}
                  <Users className="w-4 h-4 shrink-0" />
                  {sidebarExpanded && <span className="truncate">Asistencia</span>}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSidebarTab('calendario');
                    setSidebarExpanded(false);
                  }}
                  title="Calendario"
                  className={`w-full flex items-center ${
                    sidebarExpanded ? 'gap-2.5 px-2.5' : 'justify-center px-0'
                  } py-2 rounded-lg text-xs font-semibold transition ${
                    sidebarTab === 'calendario'
                      ? 'bg-oxxoRed text-white shadow-sm'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 hover:text-oxxoRed'
                  }`}
                >
                  {sidebarExpanded && <CornerDownRight className="w-3 h-3 shrink-0 opacity-60" />}
                  <Clock className="w-4 h-4 shrink-0" />
                  {sidebarExpanded && <span className="truncate">Calendario</span>}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSidebarTab('tendencia_productividad');
                    setSidebarExpanded(false);
                  }}
                  title="Tendencia productividad"
                  className={`w-full flex items-center ${
                    sidebarExpanded ? 'gap-2.5 px-2.5' : 'justify-center px-0'
                  } py-2 rounded-lg text-xs font-semibold transition ${
                    sidebarTab === 'tendencia_productividad'
                      ? 'bg-oxxoRed text-white shadow-sm'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 hover:text-oxxoRed'
                  }`}
                >
                  {sidebarExpanded && <CornerDownRight className="w-3 h-3 shrink-0 opacity-60" />}
                  <TrendingUp className="w-4 h-4 shrink-0" />
                  {sidebarExpanded && <span className="truncate">Tendencia productividad</span>}
                </button>
              </div>
            </div>

            {/* Grupo 2: Coordinación (Sin Gestión operativa + con Relevantes) */}
            <div className="pt-2 space-y-1">
              {sidebarExpanded && (
                <div className="px-2 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  Coordinación
                </div>
              )}
              <div
                className={`space-y-1 ${
                  sidebarExpanded
                    ? 'pl-2.5 ml-2 border-l border-slate-300 dark:border-slate-700'
                    : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSidebarTab('wow');
                    setSidebarExpanded(false);
                  }}
                  title="Cumplimiento WOW"
                  className={`w-full flex items-center ${
                    sidebarExpanded ? 'gap-2.5 px-2.5' : 'justify-center px-0'
                  } py-2 rounded-lg text-xs font-semibold transition ${
                    sidebarTab === 'wow'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 hover:text-oxxoRed'
                  }`}
                >
                  {sidebarExpanded && <CornerDownRight className="w-3 h-3 shrink-0 opacity-60" />}
                  <Award className="w-4 h-4 shrink-0" />
                  {sidebarExpanded && <span className="truncate">Cumplimiento WOW</span>}
                </button>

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
                  } py-2 rounded-lg text-xs font-semibold transition ${
                    sidebarTab === 'faltante'
                      ? 'bg-oxxoRed text-white shadow-sm'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 hover:text-oxxoRed'
                  }`}
                >
                  {sidebarExpanded && <CornerDownRight className="w-3 h-3 shrink-0 opacity-60" />}
                  <Layers className="w-4 h-4 shrink-0" />
                  {sidebarExpanded && <span className="truncate">Faltante operativo</span>}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSidebarTab('relevantes');
                    setSidebarExpanded(false);
                  }}
                  title="Relevantes"
                  className={`w-full flex items-center ${
                    sidebarExpanded ? 'gap-2.5 px-2.5' : 'justify-center px-0'
                  } py-2 rounded-lg text-xs font-semibold transition ${
                    sidebarTab === 'relevantes'
                      ? 'bg-oxxoRed text-white shadow-sm'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 hover:text-oxxoRed'
                  }`}
                >
                  {sidebarExpanded && <CornerDownRight className="w-3 h-3 shrink-0 opacity-60" />}
                  <Megaphone className="w-4 h-4 shrink-0" />
                  {sidebarExpanded && <span className="truncate">Relevantes</span>}
                </button>
              </div>
            </div>

            {/* Grupo 3: Mesa de control */}
            <div className="pt-2 space-y-1">
              {sidebarExpanded && (
                <div className="px-2 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  Mesa de control
                </div>
              )}
              <div
                className={`space-y-1 ${
                  sidebarExpanded
                    ? 'pl-2.5 ml-2 border-l border-slate-300 dark:border-slate-700'
                    : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSidebarTab('tiendas');
                    setSidebarExpanded(false);
                  }}
                  title="Aperturas / tiendas cerradas"
                  className={`w-full flex items-center ${
                    sidebarExpanded ? 'gap-2.5 px-2.5' : 'justify-center px-0'
                  } py-2 rounded-lg text-xs font-semibold transition ${
                    sidebarTab === 'tiendas'
                      ? 'bg-oxxoYellow text-slate-900 shadow-sm'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 hover:text-oxxoRed'
                  }`}
                >
                  {sidebarExpanded && <CornerDownRight className="w-3 h-3 shrink-0 opacity-60" />}
                  <Store className="w-4 h-4 shrink-0" />
                  {sidebarExpanded && <span className="truncate">Aperturas / tiendas cerradas</span>}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSidebarTab('produccion');
                    setSidebarExpanded(false);
                  }}
                  title="Avance de producción"
                  className={`w-full flex items-center ${
                    sidebarExpanded ? 'gap-2.5 px-2.5' : 'justify-center px-0'
                  } py-2 rounded-lg text-xs font-semibold transition ${
                    sidebarTab === 'produccion'
                      ? 'bg-oxxoRed text-white shadow-sm'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 hover:text-oxxoRed'
                  }`}
                >
                  {sidebarExpanded && <CornerDownRight className="w-3 h-3 shrink-0 opacity-60" />}
                  <Factory className="w-4 h-4 shrink-0" />
                  {sidebarExpanded && <span className="truncate">Avance de producción</span>}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSidebarTab('canastillas');
                    setSidebarExpanded(false);
                  }}
                  title="Inventario de canastillas"
                  className={`w-full flex items-center ${
                    sidebarExpanded ? 'gap-2.5 px-2.5' : 'justify-center px-0'
                  } py-2 rounded-lg text-xs font-semibold transition ${
                    sidebarTab === 'canastillas'
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 hover:text-oxxoRed'
                  }`}
                >
                  {sidebarExpanded && <CornerDownRight className="w-3 h-3 shrink-0 opacity-60" />}
                  <Package className="w-4 h-4 shrink-0" />
                  {sidebarExpanded && <span className="truncate">Inventario de canastillas</span>}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSidebarTab('reintegros');
                    setSidebarExpanded(false);
                  }}
                  title="Pendientes por reintegrar"
                  className={`w-full flex items-center ${
                    sidebarExpanded ? 'gap-2.5 px-2.5' : 'justify-center px-0'
                  } py-2 rounded-lg text-xs font-semibold transition ${
                    sidebarTab === 'reintegros'
                      ? 'bg-amber-600 text-white shadow-sm'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 hover:text-oxxoRed'
                  }`}
                >
                  {sidebarExpanded && <CornerDownRight className="w-3 h-3 shrink-0 opacity-60" />}
                  <RotateCcw className="w-4 h-4 shrink-0" />
                  {sidebarExpanded && <span className="truncate">Pendientes por reintegrar</span>}
                </button>
              </div>
            </div>
          </div>

          {/* Botón Configuración */}
          <div className="w-full pt-3 mt-2 border-t border-slate-200 dark:border-slate-800 sticky bottom-2 bg-slate-100 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => {
                const sectionMap = {
                  produccion: 'avance',
                  tiendas: 'tiendas',
                  faltante: 'faltante',
                  wow: 'wow',
                  tendencia_productividad: 'productividad',
                };
                setConfigInitialSection(sectionMap[sidebarTab] || 'cedis');
                setSidebarTab('config');
                setSidebarExpanded(false);
              }}
              title="Configuración"
              className={`w-full flex items-center ${
                sidebarExpanded ? 'gap-3 px-3' : 'flex-col justify-center gap-0.5 px-1'
              } py-2.5 rounded-lg text-xs font-extrabold transition border ${
                sidebarTab === 'config'
                  ? 'bg-oxxoRed text-white border-oxxoRed shadow-md'
                  : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-800 hover:border-oxxoRed'
              }`}
            >
              <Settings
                className={`w-4 h-4 shrink-0 ${
                  sidebarTab === 'config' ? 'text-oxxoYellow' : 'text-oxxoRed'
                }`}
              />
              {sidebarExpanded ? (
                <span className="truncate">Configuración</span>
              ) : (
                <span className="text-[9px] leading-none font-extrabold tracking-tight">Config</span>
              )}
            </button>
          </div>
        </aside>

        {/* Contenido principal */}
        <main className="flex-1 max-w-full w-full mx-auto px-3 md:px-4 py-2.5 space-y-3">
          <Suspense fallback={<TabFallback />}>
          {/* Vista 1: DASHBOARD */}
          {sidebarTab === 'dashboard' && (
            <DashboardTab
              activeHistoryId={activeHistoryId}
              activeShift={activeShift}
              avanceRules={avanceRules}
              beerStores={beerStores}
              canastillasData={canastillasData}
              config={config}
              history={history}
              leaveCalendar={leaveCalendar}
              lneUpdatedAt={lneUpdatedAt}
              manualGoalsByShift={manualGoalsByShift}
              onOpenConfigSection={(sec) => {
                setConfigInitialSection(sec || 'cedis');
                setSidebarTab('config');
              }}
              personalization={personalization}
              setPersonalization={setPersonalization}
              productionData={productionData}
              productionUpdatedAt={productionUpdatedAt}
              productivityUploads={productivityUploads}
              reintegroData={reintegroData}
              relevantesList={relevantesList}
              setManualGoalsByShift={setManualGoalsByShift}
              setSidebarTab={setSidebarTab}
              shiftsConfig={shiftsConfig}
              shiftCrews={shiftCrews}
              staffList={staffList}
              storesData={storesData}
              storesUpdatedAt={storesUpdatedAt}
              teamsByArea={teamsByArea}
              topFneStores={topFneStores}
              wowEmployees={wowEmployees}
            />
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
                  onPickWithHandle={handleSelectLneExcelWithHandle}
                  error={error}
                  historyCount={history.length}
                  onOpenHistory={() => setLneSubTab('history')}
                  shiftsConfig={shiftsConfig}
              shiftCrews={shiftCrews}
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
                  userChartComment={config.userChartComment || ''}
                  uda5List={config.uda5 || []}
                  posibleUdaList={config.posibleUda || []}
                  onUpdateComment={(id, val) => handleUpdateComment('piezas', id, val)}
                  onBulkUpdateComments={(ids, val) => handleBulkUpdateComments('piezas', ids, val)}
                  activeArea="piezas"
                  onSelectArea={setLneSubTab}
                  counts={{
                    piezas: effectiveReports.piezas.length,
                    refri: effectiveReports.refri.length,
                    cajas: effectiveReports.cajas.length,
                  }}
                  onReloadExcelClick={handleSelectLneExcelWithHandle}
                  onRefreshFromDiskClick={handleRefreshLneFromDisk}
                  onClearExcelClick={handleClearLneExcel}
                  onExportExcelClick={() => exportLneWorkbook(effectiveReports, activeShift.label)}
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
                  userChartComment={config.userChartComment || ''}
                  onUpdateComment={(id, val) => handleUpdateComment('refri', id, val)}
                  onBulkUpdateComments={(ids, val) => handleBulkUpdateComments('refri', ids, val)}
                  activeArea="refri"
                  onSelectArea={setLneSubTab}
                  counts={{
                    piezas: effectiveReports.piezas.length,
                    refri: effectiveReports.refri.length,
                    cajas: effectiveReports.cajas.length,
                  }}
                  onReloadExcelClick={handleSelectLneExcelWithHandle}
                  onRefreshFromDiskClick={handleRefreshLneFromDisk}
                  onClearExcelClick={handleClearLneExcel}
                  onExportExcelClick={() => exportLneWorkbook(effectiveReports, activeShift.label)}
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
                  userChartComment={config.userChartComment || ''}
                  onUpdateComment={(id, val) => handleUpdateComment('cajas', id, val)}
                  onBulkUpdateComments={(ids, val) => handleBulkUpdateComments('cajas', ids, val)}
                  activeArea="cajas"
                  onSelectArea={setLneSubTab}
                  counts={{
                    piezas: effectiveReports.piezas.length,
                    refri: effectiveReports.refri.length,
                    cajas: effectiveReports.cajas.length,
                  }}
                  onReloadExcelClick={handleSelectLneExcelWithHandle}
                  onRefreshFromDiskClick={handleRefreshLneFromDisk}
                  onClearExcelClick={handleClearLneExcel}
                  onExportExcelClick={() => exportLneWorkbook(effectiveReports, activeShift.label)}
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
              beerStores={beerStores}
              onAddBeerStore={(item) => setBeerStores((prev) => [item, ...prev])}
              onDeleteBeerStore={(id) => setBeerStores((prev) => prev.filter((item) => item.id !== id))}
              onUpdateBeerStore={(id, patch) =>
                setBeerStores((prev) =>
                  prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
                )
              }
              topFneStores={topFneStores}
              onAddTopFneStore={(item) => setTopFneStores((prev) => [item, ...prev])}
              onDeleteTopFneStore={(id) =>
                setTopFneStores((prev) => prev.filter((item) => item.id !== id))
              }
              onUpdateTopFneStore={(id, patch) =>
                setTopFneStores((prev) =>
                  prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
                )
              }
              storesCommentsCatalog={config.storesCommentsCatalog}
              fneCommentsCatalog={config.fneCommentsCatalog}
              onUpdateComment={handleUpdateStoreComment}
              onFileLoaded={handleStoresFileLoaded}
              onPickWithHandle={handleSelectStoresExcelWithHandle}
              onRefreshFromDisk={handleRefreshStoresFromDisk}
              onClearExcel={handleClearStoresExcel}
              error={storesError}
              fileName={storesData.sourceFile}
            />
          )}

          {/* Vista: AVANCE DE PRODUCCIÓN */}
          {sidebarTab === 'produccion' && (
            <ProductionTab
              productionData={productionData}
              activeShift={activeShift}
              manualGoalsByShift={manualGoalsByShift}
              onUpdateManualGoals={setManualGoalsByShift}
              onFileLoaded={handleProductionFileLoaded}
              onPickWithHandle={handleSelectProductionExcelWithHandle}
              onRefreshFromDisk={handleRefreshProductionFromDisk}
              onClearExcel={handleClearProductionExcel}
              error={productionError}
              fileName={productionFileName}
            />
          )}

          {/* Vista: INVENTARIO DE CANASTILLAS */}
          {sidebarTab === 'canastillas' && (
            <CanastillasTab
              canastillasData={canastillasData}
              onUpdateCanastillas={setCanastillasData}
              onFileLoaded={handleCanastillasFileLoaded}
              onPickWithHandle={handleSelectCanastillasExcelWithHandle}
              onRefreshFromDisk={handleRefreshCanastillasFromDisk}
              onClearExcel={handleClearCanastillasExcel}
              error={canastillasError}
            />
          )}

          {/* Vista: RELEVANTES (COORDINACIÓN) */}
          {sidebarTab === 'relevantes' && (
            <RelevantesTab
              relevantesList={relevantesList}
              onAddRelevante={(item) => setRelevantesList((prev) => [item, ...prev])}
              onToggleRelevante={(id) =>
                setRelevantesList((prev) =>
                  prev.map((item) =>
                    item.id === id ? { ...item, activo: item.activo === false ? true : false } : item
                  )
                )
              }
              onDeleteRelevante={(id) =>
                setRelevantesList((prev) => prev.filter((item) => item.id !== id))
              }
            />
          )}

          {/* Vista: TIENDAS PENDIENTES POR REINTEGRAR */}
          {sidebarTab === 'reintegros' && (
            <ReintegrosTab
              reintegroData={reintegroData}
              onUpdateReintegros={setReintegroData}
              onFileLoaded={handleReintegrosFileLoaded}
              onPickWithHandle={handleSelectReintegrosExcelWithHandle}
              onRefreshFromDisk={handleRefreshReintegrosFromDisk}
              onClearExcel={handleClearReintegrosExcel}
              error={reintegrosError}
            />
          )}

          {/* Vista: Tendencia productividad */}
          {sidebarTab === 'tendencia_productividad' && (
            <TendenciaProductividadTab
              productivityConfig={config.productivityConfig || {}}
              activeShift={activeShift}
              shiftCrews={shiftCrews}
              staffList={staffList}
            />
          )}

          {/* Vista: Asistencia */}
          {sidebarTab === 'asistencia' && (
            <PlantillasTab
              viewMode="asistencia"
              activeShift={activeShift}
              shiftCrews={shiftCrews}
              activeArea={plantillaArea}
              onSelectArea={setPlantillaArea}
              activeTurno={plantillaTurno}
              onSelectTurno={setPlantillaTurno}
              teamsByArea={teamsByArea}
              onUpdateTeamsByArea={setTeamsByArea}
              staff={staffList}
              onAddStaff={(member) => setStaffList((prev) => [member, ...prev])}
              onUpdateStaff={(id, patch) =>
                setStaffList((prev) =>
                  prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
                )
              }
              onDeleteStaff={(id) =>
                setStaffList((prev) => prev.filter((item) => item.id !== id))
              }
            />
          )}

          {/* Vista: Calendario */}
          {sidebarTab === 'calendario' && (
            <PlantillasTab
              viewMode="calendario"
              activeShift={activeShift}
              shiftCrews={shiftCrews}
              activeArea={plantillaArea}
              onSelectArea={setPlantillaArea}
              activeTurno={plantillaTurno}
              onSelectTurno={setPlantillaTurno}
              teamsByArea={teamsByArea}
              onUpdateTeamsByArea={setTeamsByArea}
              staff={staffList}
              onAddStaff={(member) => setStaffList((prev) => [member, ...prev])}
              onUpdateStaff={(id, patch) =>
                setStaffList((prev) =>
                  prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
                )
              }
              onDeleteStaff={(id) =>
                setStaffList((prev) => prev.filter((item) => item.id !== id))
              }
            />
          )}

          {/* Vista: Cumplimiento WOW */}
          {sidebarTab === 'wow' && (
            <CumplimientoWowTab activeShift={activeShift} wowConfig={config.wowConfig} />
          )}

          {/* Vista: CONFIGURACIÓN */}
          {sidebarTab === 'config' && (
            <ConfigPanel
              config={config}
              onUpdateConfigState={setConfig}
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
              avanceRules={avanceRules}
              onUpdateAvanceRules={setAvanceRules}
              shiftsConfig={shiftsConfig}
              shiftCrews={shiftCrews}
              onUpdateShiftCrews={setShiftCrews}
              onUpdateShiftsConfig={handleUpdateShiftsConfig}
              darkMode={darkMode}
              onToggleDarkMode={setDarkMode}
              translucentMode={translucentMode}
              onToggleTranslucentMode={setTranslucentMode}
              paletteId={paletteId}
              onChangePalette={setPaletteId}
              paletteColors={paletteColors}
              onChangePaletteColors={setPaletteColors}
              personalization={personalization}
              setPersonalization={setPersonalization}
              onUpdatePersonalization={setPersonalization}
              initialSection={configInitialSection}
            />
          )}
          </Suspense>
        </main>
      </div>
    </div>
  );
}
