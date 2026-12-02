import React, { useState, useEffect, useRef, useMemo } from 'react';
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
  Package,
  Layers,
  Snowflake,
  Users,
  AlertTriangle,
  Beer,
  DoorOpen,
  Award,
  UserCheck,
  ListChecks,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import {
  pickExcelWithHandle,
  readFileFromSavedHandle,
  removeFileHandle,
  supportsFileSystemAccess,
} from './utils/fileHandleStore';
import FileUploader from './components/FileUploader';
import ConfigPanel, {
  DEFAULT_CEDIS_LIST,
  DEFAULT_AVANCE_RULES,
  DEFAULT_PERSONALIZATION,
} from './components/ConfigPanel';
import FestivityOverlay, { resolveFestivityId } from './components/FestivityOverlay';
import ReportTable from './components/ReportTable';
import HistoryPanel from './components/HistoryPanel';
import StoresTab from './components/StoresTab';
import PlantillasTab, { WORK_AREAS, DEFAULT_TEAMS_BY_AREA, DEFAULT_STAFF } from './components/PlantillasTab';
import ProductionTab from './components/ProductionTab';
import TendenciaProductividadTab from './components/TendenciaProductividadTab';
import CumplimientoWowTab from './components/CumplimientoWowTab';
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

  const [avanceRules, setAvanceRules] = useState(() => {
    try {
      const saved = localStorage.getItem('portal_operaciones_avance_rules_v1');
      if (!saved) return DEFAULT_AVANCE_RULES;
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_AVANCE_RULES;
    } catch {
      return DEFAULT_AVANCE_RULES;
    }
  });

  const [darkMode, setDarkMode] = useState(() => {
    try {
      return localStorage.getItem(DARK_MODE_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [translucentMode, setTranslucentMode] = useState(() => {
    try {
      return localStorage.getItem('portal_operaciones_translucent_mode_v1') === 'true';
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

  const [personalization, setPersonalization] = useState(() => {
    try {
      const saved = localStorage.getItem('portal_operaciones_personalization_v1');
      if (!saved) return DEFAULT_PERSONALIZATION;
      const parsed = JSON.parse(saved);
      return {
        ...DEFAULT_PERSONALIZATION,
        ...(parsed || {}),
        dashboardCards: {
          ...DEFAULT_PERSONALIZATION.dashboardCards,
          ...(parsed?.dashboardCards || {}),
        },
      };
    } catch {
      return DEFAULT_PERSONALIZATION;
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
        commentsCatalog: Array.isArray(parsed.commentsCatalog)
          ? parsed.commentsCatalog
          : [],
        storesCommentsCatalog: Array.isArray(parsed.storesCommentsCatalog)
          ? parsed.storesCommentsCatalog
          : [],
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

  const [beerStores, setBeerStores] = useState(() => {
    try {
      const saved = localStorage.getItem('portal_operaciones_beer_stores_v1');
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [topFneStores, setTopFneStores] = useState(() => {
    try {
      const saved = localStorage.getItem('portal_operaciones_top_fne_stores_v4');
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [teamsByArea, setTeamsByArea] = useState(() => {
    try {
      const saved = localStorage.getItem('portal_operaciones_teams_by_area_v4');
      if (!saved) return DEFAULT_TEAMS_BY_AREA;
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return { ...DEFAULT_TEAMS_BY_AREA, ...parsed };
      }
      return DEFAULT_TEAMS_BY_AREA;
    } catch {
      return DEFAULT_TEAMS_BY_AREA;
    }
  });

  const [staffList, setStaffList] = useState(() => {
    try {
      const saved = localStorage.getItem('portal_operaciones_staff_v4');
      if (!saved) return DEFAULT_STAFF;
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : DEFAULT_STAFF;
    } catch {
      return DEFAULT_STAFF;
    }
  });

  const [plantillaArea, setPlantillaArea] = useState('Secos');
  const [plantillaTurno, setPlantillaTurno] = useState('Tripulacion A');
  const [manualDemandByShift, setManualDemandByShift] = useState(() => {
    try {
      const saved = localStorage.getItem('portal_operaciones_manual_demand_v1');
      if (!saved) {
        return {
          '1er Turno': { cajas: 0, piezas: 0, refri: 0 },
          '2do Turno': { cajas: 0, piezas: 0, refri: 0 },
          '3er Turno': { cajas: 0, piezas: 0, refri: 0 },
        };
      }
      const parsed = JSON.parse(saved);
      return parsed && typeof parsed === 'object'
        ? parsed
        : {
            '1er Turno': { cajas: 0, piezas: 0, refri: 0 },
            '2do Turno': { cajas: 0, piezas: 0, refri: 0 },
            '3er Turno': { cajas: 0, piezas: 0, refri: 0 },
          };
    } catch {
      return {
        '1er Turno': { cajas: 0, piezas: 0, refri: 0 },
        '2do Turno': { cajas: 0, piezas: 0, refri: 0 },
        '3er Turno': { cajas: 0, piezas: 0, refri: 0 },
      };
    }
  });
  const [manualGoalsByShift, setManualGoalsByShift] = useState(() => {
    try {
      const saved = localStorage.getItem('portal_operaciones_manual_goals_v1');
      if (!saved) {
        return {
          '1er Turno': { cajas: 0, piezas: 0, refri: 0 },
          '2do Turno': { cajas: 0, piezas: 0, refri: 0 },
          '3er Turno': { cajas: 0, piezas: 0, refri: 0 },
        };
      }
      const parsed = JSON.parse(saved);
      return parsed && typeof parsed === 'object' ? parsed : {
        '1er Turno': { cajas: 0, piezas: 0, refri: 0 },
        '2do Turno': { cajas: 0, piezas: 0, refri: 0 },
        '3er Turno': { cajas: 0, piezas: 0, refri: 0 },
      };
    } catch {
      return {
        '1er Turno': { cajas: 0, piezas: 0, refri: 0 },
        '2do Turno': { cajas: 0, piezas: 0, refri: 0 },
        '3er Turno': { cajas: 0, piezas: 0, refri: 0 },
      };
    }
  });
  const [showMorePlantillaDash, setShowMorePlantillaDash] = useState(false);
  const [showMoreUsersDash, setShowMoreUsersDash] = useState(false);
  const [showMoreDemandaDash, setShowMoreDemandaDash] = useState(false);
  const [showMoreClosedDash, setShowMoreClosedDash] = useState(false);
  const [showMoreOpeningsDash, setShowMoreOpeningsDash] = useState(false);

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
  const [refreshingAll, setRefreshingAll] = useState(false);
  const [refreshNotice, setRefreshNotice] = useState('');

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
    const root = document.documentElement;
    if (translucentMode) {
      root.classList.add('translucent');
    } else {
      root.classList.remove('translucent');
    }
    try {
      localStorage.setItem('portal_operaciones_translucent_mode_v1', String(translucentMode));
    } catch {
      // Ignorar
    }
  }, [translucentMode]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-palette', paletteId);
    const festivity = resolveFestivityId(personalization?.festivityId || 'auto');
    root.setAttribute('data-mexico-festivity', festivity);
    root.setAttribute('data-density', personalization?.density || 'normal');
    root.setAttribute('data-blink', personalization?.globalBlink === false ? 'off' : 'on');
    root.setAttribute('data-alert-style', personalization?.alertStyle || 'card');
    root.style.setProperty('--rgb-speed', `${Number(personalization?.rgbSpeedSec) || 6}s`);
    try {
      const savedBlur = localStorage.getItem('portal_operaciones_blur_colors_v1');
      if (savedBlur) {
        const bc = JSON.parse(savedBlur);
        if (bc?.c1) root.style.setProperty('--blur-color-1', bc.c1);
        if (bc?.c2) root.style.setProperty('--blur-color-2', bc.c2);
        if (bc?.c3) root.style.setProperty('--blur-color-3', bc.c3);
      }
      localStorage.setItem(PALETTE_STORAGE_KEY, paletteId);
      localStorage.setItem('portal_operaciones_personalization_v1', JSON.stringify(personalization));
    } catch {
      // Ignorar
    }
  }, [paletteId, personalization]);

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
      localStorage.setItem('portal_operaciones_avance_rules_v1', JSON.stringify(avanceRules));
    } catch {
      // Ignorar
    }
  }, [avanceRules]);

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

  useEffect(() => {
    try {
      localStorage.setItem('portal_operaciones_beer_stores_v1', JSON.stringify(beerStores));
    } catch {
      // Ignorar
    }
  }, [beerStores]);

  useEffect(() => {
    try {
      localStorage.setItem('portal_operaciones_top_fne_stores_v4', JSON.stringify(topFneStores));
    } catch {
      // Ignorar
    }
  }, [topFneStores]);

  useEffect(() => {
    try {
      localStorage.setItem('portal_operaciones_teams_by_area_v4', JSON.stringify(teamsByArea));
    } catch {
      // Ignorar
    }
  }, [teamsByArea]);

  useEffect(() => {
    try {
      localStorage.setItem('portal_operaciones_staff_v4', JSON.stringify(staffList));
    } catch {
      // Ignorar
    }
  }, [staffList]);

  useEffect(() => {
    try {
      localStorage.setItem('portal_operaciones_manual_goals_v1', JSON.stringify(manualGoalsByShift));
    } catch {
      // Ignorar
    }
  }, [manualGoalsByShift]);

  useEffect(() => {
    try {
      localStorage.setItem('portal_operaciones_manual_demand_v1', JSON.stringify(manualDemandByShift));
    } catch {
      // Ignorar
    }
  }, [manualDemandByShift]);

  const formatLastUpdated = (isoStr) => {
    if (!isoStr) return 'Sin actualización registrada';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return 'Sin actualización registrada';
    const is12h = personalization?.timeFormat === '12h';
    return `Act.: ${d.toLocaleString('es-MX', {
      dateStyle: 'short',
      timeStyle: 'short',
      hour12: is12h,
    })}`;
  };

  const currentTabTitle =
    sidebarTab === 'dashboard'
      ? 'Dashboard'
      : sidebarTab === 'produccion'
      ? 'Avance de producción'
      : sidebarTab === 'tiendas'
      ? 'Aperturas / tiendas cerradas'
      : sidebarTab === 'faltante'
      ? 'Faltante operativo'
      : sidebarTab === 'asistencia'
      ? 'Asistencia'
      : sidebarTab === 'calendario'
      ? 'Calendario'
      : sidebarTab === 'wow'
      ? 'Cumplimiento WOW'
      : sidebarTab === 'gestion_operativa'
      ? 'Gestión operativa'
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

  const showTempRefreshNotice = (msg) => {
    setRefreshNotice(msg);
    setTimeout(() => {
      setRefreshNotice((prev) => (prev === msg ? '' : prev));
    }, 3200);
  };

  const handleFileLoaded = async (file, { silentSwitch = false } = {}) => {
    if (!file) return false;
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

      // Conservar comentarios asignados previamente si coincide el ítem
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
      setProductionError(
        err?.message || 'No se pudo leer el archivo de Plan de producción.'
      );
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
    if (fallbackInputRef) {
      await handleSelectProductionExcelWithHandle(fallbackInputRef);
    }
    return false;
  };

  const handleStoresFileLoaded = async (file) => {
    if (!file) return false;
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
      return true;
    } catch (err) {
      setStoresError(
        err?.message || "No se pudieron leer las hojas 'TIENDAS CERRADAS' / 'APERTURAS'."
      );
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
    if (fallbackInputRef) {
      await handleSelectStoresExcelWithHandle(fallbackInputRef);
    }
    return false;
  };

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

      if (updatedCount > 0) {
        showTempRefreshNotice(
          `Refresh completado: ${updatedCount} ${updatedCount === 1 ? 'archivo actualizado' : 'archivos actualizados'} desde su ubicación`
        );
      } else {
        // Si aún no hay ubicaciones guardadas, vincula según la pestaña activa
        if (sidebarTab === 'produccion') {
          await handleSelectProductionExcelWithHandle(null);
        } else if (sidebarTab === 'tiendas') {
          await handleSelectStoresExcelWithHandle(null);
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
    try {
      localStorage.removeItem(PRODUCTION_STORAGE_KEY);
    } catch {}
    showTempRefreshNotice('Archivo Excel de Avance de producción quitado');
  };

  const handleClearStoresExcel = async () => {
    await removeFileHandle('stores_excel');
    setStoresData({ closedStores: [], openingsStores: [], sourceFile: '' });
    setStoresUpdatedAt('');
    setStoresError('');
    try {
      localStorage.removeItem(STORES_STORAGE_KEY);
    } catch {}
    showTempRefreshNotice('Archivo Excel de Tiendas quitado');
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
    const normShiftId = String(shiftKey).toLowerCase();
    const isSegundoTurno = normShiftId.includes('2do') || normShiftId.includes('segundo');
    const isTercerTurno = normShiftId.includes('3er') || normShiftId.includes('tercer');

    const pByShift = manualGoalsByShift || {
      '1er Turno': { cajas: 0, piezas: 0, refri: 0 },
      '2do Turno': { cajas: 0, piezas: 0, refri: 0 },
      '3er Turno': { cajas: 0, piezas: 0, refri: 0 },
    };
    const lastRouteRow =
      Array.isArray(productionData?.routes) && productionData.routes.length > 0
        ? productionData.routes[productionData.routes.length - 1]
        : null;

    return areas.map((ar) => {
      const t1Val = Number(productionData?.shiftTotals?.['1er Turno']?.[ar.key]) || 0;
      const t2Val = Number(productionData?.shiftTotals?.['2do Turno']?.[ar.key]) || 0;
      const t3Val = Number(productionData?.shiftTotals?.['3er Turno']?.[ar.key]) || 0;

      const surtido = productionData
        ? isAllTurns
          ? t1Val + t2Val + t3Val
          : Number(productionData.shiftTotals?.[shiftKey]?.[ar.key]) || 0
        : 0;

      // Acumulado para calcular el restante según turno:
      // 1er turno: solo lo del 1er turno
      // 2do turno: total 1er turno + lo que se lleva al momento en 2do turno
      // 3er turno: turnos anteriores (1er + 2do) + lo que se lleva al momento en 3er turno
      // General: acumulado de los 3 turnos
      const surtidoParaRestante = !productionData
        ? 0
        : isAllTurns
        ? t1Val + t2Val + t3Val
        : isTercerTurno
        ? t1Val + t2Val + t3Val
        : isSegundoTurno
        ? t1Val + t2Val
        : t1Val;

      const demanda = lastRouteRow
        ? Number(lastRouteRow[ar.key]) || 0
        : Number(productionData?.demand?.[ar.key]) || 0;
      const metaASurtir = isAllTurns
        ? (Number(pByShift['1er Turno']?.[ar.key]) || 0) +
          (Number(pByShift['2do Turno']?.[ar.key]) || 0) +
          (Number(pByShift['3er Turno']?.[ar.key]) || 0)
        : Number(pByShift[shiftKey]?.[ar.key]) || 0;
      const produccionTotalArea =
        demanda > 0
          ? demanda
          : Number(productionData?.planTotals?.[ar.key]) ||
            (Number(productionData?.shiftTotals?.['1er Turno']?.[ar.key]) || 0) +
              (Number(productionData?.shiftTotals?.['2do Turno']?.[ar.key]) || 0) +
              (Number(productionData?.shiftTotals?.['3er Turno']?.[ar.key]) || 0);
      const baseObjetivo = isAllTurns
        ? produccionTotalArea
        : metaASurtir > 0
        ? metaASurtir
        : produccionTotalArea;
      const restante = Math.max(0, baseObjetivo - surtidoParaRestante);
      const avanceAlMomento = isAllTurns ? surtido : Math.max(0, baseObjetivo - restante);
      const surtidoPct =
        baseObjetivo > 0 ? Math.min(100, (avanceAlMomento / baseObjetivo) * 100).toFixed(1) : '0.0';
      const restantePct =
        baseObjetivo > 0 ? Math.max(0, (restante / baseObjetivo) * 100).toFixed(1) : '0.0';
      const areaLastThree = productionData?.lastThreePainted?.[ar.key] || [];
      const currentRoute =
        areaLastThree.length > 0
          ? areaLastThree[areaLastThree.length - 1]?.ruta || '—'
          : '—';
      const recentRoutes = areaLastThree.map((x) => x.ruta).filter(Boolean);
      return {
        key: ar.key,
        label: ar.label,
        surtido,
        restante,
        metaASurtir,
        demanda,
        surtidoPct,
        restantePct,
        currentRoute,
        recentRoutes,
      };
    });
  }, [productionData, activeShift, manualGoalsByShift]);

  // Faltante operativo en Dashboard: distingue Turno (1er, 2do, 3er) y Área (Cajas, Piezas, Refri)
  const dashboardFaltanteInfo = useMemo(() => {
    const normShift = (val) =>
      String(val || '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');

    const matchesShiftKey = (entryShift, keyId, keyLabel) => {
      if (!entryShift) return false;
      const eId = normShift(entryShift.id);
      const eShort = normShift(entryShift.shortLabel);
      const tId = normShift(keyId);
      const tLbl = normShift(keyLabel);
      return (
        (tId && (eId === tId || eShort === tId)) ||
        (tLbl && (eId === tLbl || eShort === tLbl))
      );
    };

    const extractRecordDate = (raw) => {
      if (!raw) return null;
      if (raw instanceof Date && !isNaN(raw)) return raw;
      if (typeof raw === 'number' && raw > 20000) {
        const utcDays = Math.floor(raw - 25569);
        const utcValue = utcDays * 86400;
        const fractionalDay = raw - Math.floor(raw) + 0.0000001;
        const totalSeconds = Math.floor(86400 * fractionalDay);
        const dateInfo = new Date((utcValue + totalSeconds) * 1000);
        const localDate = new Date(
          dateInfo.getUTCFullYear(),
          dateInfo.getUTCMonth(),
          dateInfo.getUTCDate(),
          dateInfo.getUTCHours(),
          dateInfo.getUTCMinutes(),
          dateInfo.getUTCSeconds()
        );
        if (!isNaN(localDate)) return localDate;
      }
      if (typeof raw === 'string' && raw.includes(':')) {
        const match = raw.match(/(\d{1,2}):(\d{2})/);
        if (match) {
          const d = new Date();
          d.setHours(parseInt(match[1], 10), parseInt(match[2], 10), 0, 0);
          return d;
        }
      }
      return null;
    };

    const shiftDefs = (Array.isArray(shiftsConfig) && shiftsConfig.length > 0
      ? shiftsConfig
      : DEFAULT_SHIFTS_CONFIG
    ).map((s) => ({
      id: s.id,
      shortLabel: s.shortLabel || s.id,
    }));

    const uda5Set = new Set((config?.uda5 || []).map((x) => String(x).trim()));
    const isUdaRow = (r) => {
      const code = String(r?.item || '').trim();
      const tag = String(r?.uda || '').trim().toUpperCase();
      return tag === 'UDA5' || tag === 'UDA' || uda5Set.has(code);
    };

    const getAreaBreakdownFromReport = (rep) => ({
      cajas:
        rep?.cajas?.reduce(
          (s, r) => (isUdaRow(r) ? s : s + (Number(r.sumaTotal) || 0)),
          0
        ) || 0,
      piezas:
        rep?.piezas?.reduce(
          (s, r) => (isUdaRow(r) ? s : s + (Number(r.sumaTotal) || 0)),
          0
        ) || 0,
      refri:
        rep?.refri?.reduce(
          (s, r) => (isUdaRow(r) ? s : s + (Number(r.sumaTotal) || 0)),
          0
        ) || 0,
    });

    const sumAreas = (bd) => (bd ? (bd.cajas || 0) + (bd.piezas || 0) + (bd.refri || 0) : 0);

    // Si hay registros base con hora/fecha en el archivo actual, calcula el desglose real por turno y área de esos registros
    const recordsByShift = new Map();
    if (Array.isArray(baseRecords) && baseRecords.length > 0) {
      let hasAnyRecordTime = false;
      for (const rec of baseRecords) {
        const dt = extractRecordDate(rec.fecha);
        if (dt) {
          hasAnyRecordTime = true;
          const sh = getShiftFromDate(dt, shiftsConfig);
          const shId = sh?.id || '1er Turno';
          if (!recordsByShift.has(shId)) recordsByShift.set(shId, []);
          recordsByShift.get(shId).push(rec);
        }
      }
      if (!hasAnyRecordTime) {
        recordsByShift.clear();
      }
    }

    const byShiftSummary = shiftDefs.map((sDef) => {
      if (recordsByShift.size > 0) {
        const shRecs = recordsByShift.get(sDef.id) || [];
        const shRep = shRecs.length > 0 ? runLneAnalysis(shRecs, config) : null;
        const areaBreakdown = getAreaBreakdownFromReport(shRep);
        return {
          id: sDef.id,
          label: sDef.shortLabel,
          lines: sumAreas(areaBreakdown),
          areaBreakdown,
          reports: shRep,
          uploadedAt: lneUpdatedAt,
        };
      }

      // Deduce el turno de cada entrada del historial: prioriza entrada coincidente con el turno
      const matchingEntries = (history || []).filter(
        (h) => h.shift && matchesShiftKey(h.shift, sDef.id, sDef.shortLabel)
      );
      const entry =
        matchingEntries.find((h) => h.id === activeHistoryId) ||
        matchingEntries[0] ||
        null;

      const rep =
        entry && entry.id === activeHistoryId && reports
          ? reports
          : entry?.reports || null;

      const areaBreakdown = getAreaBreakdownFromReport(rep);
      return {
        id: sDef.id,
        label: sDef.shortLabel,
        lines: sumAreas(areaBreakdown),
        areaBreakdown,
        reports: rep,
        uploadedAt: entry?.uploadedAt || '',
      };
    });

    const acc = buildAccumulatedReports(history, reports, activeHistoryId);
    const totalAreaBreakdown = byShiftSummary.reduce(
      (accBd, item) => ({
        cajas: accBd.cajas + (item.areaBreakdown?.cajas || 0),
        piezas: accBd.piezas + (item.areaBreakdown?.piezas || 0),
        refri: accBd.refri + (item.areaBreakdown?.refri || 0),
      }),
      { cajas: 0, piezas: 0, refri: 0 }
    );
    const fallbackTotalBd = getAreaBreakdownFromReport(acc);
    const accumulated3Shifts =
      sumAreas(totalAreaBreakdown) > 0 ? sumAreas(totalAreaBreakdown) : sumAreas(fallbackTotalBd);

    if (activeShift?.isGeneral) {
      return {
        accumulated3Shifts,
        selectedShiftLines: accumulated3Shifts,
        areaBreakdown:
          sumAreas(totalAreaBreakdown) > 0 ? totalAreaBreakdown : fallbackTotalBd,
        byShiftSummary,
        activeReports: acc,
        updatedAt: lneUpdatedAt,
        scopeLabel: 'General',
      };
    }

    const matchedSummary = byShiftSummary.find((item) =>
      matchesShiftKey(activeShift, item.id, item.label)
    );

    const targetReports = matchedSummary?.reports || null;
    const shiftLines = matchedSummary ? matchedSummary.lines : 0;
    const areaBreakdown = matchedSummary?.areaBreakdown || { cajas: 0, piezas: 0, refri: 0 };
    const latestDate = matchedSummary?.uploadedAt || (targetReports ? lneUpdatedAt : '');

    return {
      accumulated3Shifts,
      selectedShiftLines: shiftLines,
      areaBreakdown,
      byShiftSummary,
      activeReports: targetReports,
      updatedAt: latestDate,
      scopeLabel: activeShift?.shortLabel || activeShift?.id || 'Turno',
    };
  }, [activeShift, history, reports, activeHistoryId, lneUpdatedAt, shiftsConfig, baseRecords, config]);

  const dashboardStoresByShift = useMemo(() => {
    const isGeneral = Boolean(activeShift?.isGeneral);
    const matchStoreShift = (item) => {
      if (isGeneral) return true;
      const rawTime = item?.horaAviso || item?.fechaAviso || '';
      if (typeof rawTime === 'string' && rawTime.includes(':')) {
        const m = rawTime.match(/(\d{1,2}):(\d{2})/);
        if (m) {
          const d = new Date();
          d.setHours(parseInt(m[1], 10), parseInt(m[2], 10), 0, 0);
          const detected = getShiftFromDate(d, shiftsConfig);
          return detected?.id === activeShift?.id;
        }
      }
      if (item?.turno) {
        return String(item.turno).toLowerCase() === String(activeShift?.id || '').toLowerCase();
      }
      return true;
    };

    const closedFiltered = storesData.closedStores || [];
    const openingsFiltered = (storesData.openingsStores || []).filter(
      (o) => String(o.estatus || '').trim().toUpperCase() === 'PENDIENTE'
    );
    const deliveredOpeningsList = (storesData.openingsStores || []).filter((o) =>
      String(o.estatus || '').trim().toUpperCase().includes('ENTREGAD')
    );
    const recentDeliveredOpenings = [...deliveredOpeningsList].reverse().slice(0, 3);
    const beerFiltered = (beerStores || []).filter(matchStoreShift);
    const topFneFiltered = (topFneStores || []).filter(matchStoreShift);

    return {
      closedFiltered,
      openingsFiltered,
      recentDeliveredOpenings,
      beerFiltered,
      topFneFiltered,
    };
  }, [storesData, beerStores, topFneStores, activeShift, shiftsConfig]);

  const pendingOpenings = dashboardStoresByShift.openingsFiltered;

  const demandTotalNumber = useMemo(
    () => dashboardAreaBreakdown.reduce((acc, a) => acc + a.demanda, 0),
    [dashboardAreaBreakdown]
  );

  const demandRestanteNumber = useMemo(
    () => dashboardAreaBreakdown.reduce((acc, a) => acc + a.restante, 0),
    [dashboardAreaBreakdown]
  );

  const dashboardPlantillaStats = useMemo(() => {
    const isGeneral = Boolean(activeShift?.isGeneral);
    const shiftIdx = (shiftsConfig || DEFAULT_SHIFTS_CONFIG).findIndex(
      (s) => s.id === activeShift?.id
    );
    const targetCrew =
      shiftIdx === 1
        ? 'Tripulacion B'
        : shiftIdx === 2
        ? 'Tripulacion C'
        : 'Tripulacion A';

    const scopedStaff = (staffList || []).filter((m) =>
      isGeneral ? true : (m.turno || 'Tripulacion A') === targetCrew
    );
    const activeMembers = scopedStaff.filter((m) => m.asistencia === 'ASISTIO');
    const getEffectiveTeam = (m) => {
      const flex = String(m.flexibilidad || '').trim();
      if (flex.includes(' - ')) return flex.split(' - ').slice(1).join(' - ').trim();
      return flex || String(m.equipo || '').trim();
    };

    const porAreaResumen = WORK_AREAS.map((ar) => {
      const areaTeams = Array.isArray(teamsByArea?.[ar]) ? teamsByArea[ar] : [];
      const surtidoTeamName =
        areaTeams.find((t) => String(t).toLowerCase().includes('surtido')) || 'Surtido';
      const surtidoresCount = activeMembers.filter(
        (m) => (m.area || 'Secos') === ar && getEffectiveTeam(m) === surtidoTeamName
      ).length;

      const miembrosArea = scopedStaff.filter((m) => (m.area || 'Secos') === ar);
      const presentesArea = miembrosArea.filter((m) => m.asistencia === 'ASISTIO').length;
      const pctAsistencia =
        miembrosArea.length > 0 ? ((presentesArea / miembrosArea.length) * 100).toFixed(0) : '0';
      const completo = miembrosArea.length > 0 && presentesArea === miembrosArea.length;
      const ausentesArea = miembrosArea.filter((m) => m.asistencia !== 'ASISTIO');

      const otrosEquiposArea = areaTeams
        .filter((t) => t !== surtidoTeamName)
        .map((t) => ({
          equipo: t,
          count: activeMembers.filter(
            (m) => (m.area || 'Secos') === ar && getEffectiveTeam(m) === t
          ).length,
        }));

      return {
        area: ar,
        surtidoresCount,
        pctAsistencia,
        completo,
        ausentesArea,
        otrosEquiposArea,
      };
    });

    return {
      porAreaResumen,
      crewLabel: isGeneral ? 'General' : targetCrew,
    };
  }, [staffList, teamsByArea, activeShift, shiftsConfig]);

  // TOPs de Faltante operativo estrictamente sincronizados con el turno elegido o General en el Dashboard
  const dashboardTopFaltante = useMemo(() => {
    const scopedReports = dashboardFaltanteInfo.activeReports;
    const rows = [
      ...(scopedReports?.piezas || []),
      ...(scopedReports?.refri || []),
      ...(scopedReports?.cajas || []),
    ];

    const targetUserComm = String(config?.userChartComment || '').trim().toLowerCase();
    const userMap = new Map();
    if (targetUserComm) {
      for (const r of rows) {
        if (String(r.comentario || '').trim().toLowerCase() !== targetUserComm) continue;
        if (Array.isArray(r.rawRecords) && r.rawRecords.length > 0) {
          for (const rec of r.rawRecords) {
            const uName = String(rec.usuario || 'Sin usuario').trim() || 'Sin usuario';
            userMap.set(uName, (userMap.get(uName) || 0) + (Number(rec.lines) || 1));
          }
        } else {
          const uName = String(r.usuario || 'Sin usuario').trim() || 'Sin usuario';
          userMap.set(uName, (userMap.get(uName) || 0) + (Number(r.sumaTotal) || 0));
        }
      }
    }
    const sortedUsers = Array.from(userMap.entries())
      .map(([label, total]) => ({ label, total }))
      .sort((a, b) => b.total - a.total);
    const topUsers = sortedUsers.slice(0, 5);
    const remainingUsers = sortedUsers.slice(5);

    const chosenComms = Array.isArray(config?.chartableComments) ? config.chartableComments : [];
    const chosenSet = new Set(chosenComms.map((c) => String(c).trim().toLowerCase()).filter(Boolean));
    const itemMap = new Map();
    const udaMap = new Map();
    const posibleUdaMap = new Map();

    const uda5CfgSet = new Set((config?.uda5 || []).map((x) => String(x).trim()));
    const posibleUdaCfgSet = new Set((config?.posibleUda || []).map((x) => String(x).trim()));

    for (const r of rows) {
      const commLower = String(r.comentario || '').trim().toLowerCase();
      const code = String(r.item || 'SIN ITEM').trim();
      const desc = String(r.producto || '').trim();
      const qty = Number(r.sumaTotal) || 0;
      const rawUdaTag = String(r.uda || '').trim().toUpperCase();
      const isUda = rawUdaTag === 'UDA5' || rawUdaTag === 'UDA' || uda5CfgSet.has(code);
      const isPosibleUda = !isUda && (rawUdaTag === 'POSIBLE UDA' || posibleUdaCfgSet.has(code));

      const isUda5Item = rawUdaTag === 'UDA5' || uda5CfgSet.has(code);
      if (!isUda5Item && (chosenSet.size === 0 || chosenSet.has(commLower))) {
        if (!itemMap.has(code)) {
          itemMap.set(code, { label: code, desc, total: qty });
        } else {
          const cur = itemMap.get(code);
          cur.total += qty;
          if (!cur.desc && desc) cur.desc = desc;
        }
      }

      if (isUda) {
        if (!udaMap.has(code)) {
          udaMap.set(code, { label: code, desc, total: qty });
        } else {
          const curU = udaMap.get(code);
          curU.total += qty;
          if (!curU.desc && desc) curU.desc = desc;
        }
      } else if (isPosibleUda) {
        if (!posibleUdaMap.has(code)) {
          posibleUdaMap.set(code, { label: code, desc, total: qty });
        } else {
          const curP = posibleUdaMap.get(code);
          curP.total += qty;
          if (!curP.desc && desc) curP.desc = desc;
        }
      }
    }

    const topItems = Array.from(itemMap.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);

    const allUdaSorted = Array.from(udaMap.values())
      .sort((a, b) => b.total - a.total);
    const totalUda = allUdaSorted.reduce((sum, u) => sum + (Number(u.total) || 0), 0);
    const topUda = allUdaSorted.slice(0, 5);

    const topPosibleUda = Array.from(posibleUdaMap.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 3);

    return { topUsers, remainingUsers, topItems, topUda, totalUda, topPosibleUda };
  }, [dashboardFaltanteInfo.activeReports, config]);

  const getAreaAlertStyle = (areaKey, restantePctNum) => {
    const rulesForArea = (avanceRules || []).filter(
      (r) => !r.area || r.area === 'TODAS' || r.area === areaKey
    );
    const sortedRules = [...rulesForArea].sort(
      (a, b) => Number(a.maxRemainingPct || 0) - Number(b.maxRemainingPct || 0)
    );
    const matched = sortedRules.find(
      (r) => restantePctNum < Number(r.maxRemainingPct || 0)
    );
    if (!matched) {
      return {
        containerClass: '',
        textClass: 'text-slate-600 dark:text-slate-300',
      };
    }

    const blinkClass = matched.blink ? 'animate-pulse' : '';
    const colorMap = {
      emerald: `text-emerald-600 dark:text-emerald-400 ${blinkClass}`,
      amber: `text-amber-600 dark:text-amber-300 ${blinkClass}`,
      red: `text-red-600 dark:text-red-400 ${blinkClass}`,
      sky: `text-sky-600 dark:text-sky-300 ${blinkClass}`,
      purple: `text-purple-600 dark:text-purple-300 ${blinkClass}`,
    };

    return {
      containerClass: '',
      textClass: colorMap[matched.color] || `text-slate-700 dark:text-slate-200 ${blinkClass}`,
    };
  };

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
        <div className="w-full px-4 md:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => setSidebarTab('dashboard')}
              title="Ir al Dashboard"
              className="cursor-pointer focus:outline-none"
            >
              <img
                src="/logo-oxxo.png"
                alt="Logo OXXO"
                className="h-10 w-auto rounded shadow-sm bg-white p-0.5"
              />
            </button>
            <div>
              <div className="text-xs font-bold text-oxxoYellow">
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
            {refreshNotice && (
              <span className="text-[11px] font-bold bg-emerald-600 text-white px-2.5 py-1.5 rounded-lg shadow-sm">
                {refreshNotice}
              </span>
            )}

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

      {/* Barra de navegación rápida para móvil (celular) */}
      <nav
        aria-label="Navegación móvil"
        className="md:hidden bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-2.5 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar sticky top-0 z-30 shadow-sm"
      >
        {[
          { id: 'dashboard', label: 'Dashboard' },
          { id: 'wow', label: 'WOW' },
          { id: 'produccion', label: 'Producción' },
          { id: 'faltante', label: 'Faltante' },
          { id: 'tiendas', label: 'Tiendas' },
          { id: 'asistencia', label: 'Asistencia' },
          { id: 'calendario', label: 'Calendario' },
          { id: 'tendencia_productividad', label: 'Productividad' },
          { id: 'gestion_operativa', label: 'Gestión Op.' },
          { id: 'config', label: 'Configuración' },
        ].map((navItem) => {
          const isAct = sidebarTab === navItem.id;
          return (
            <button
              key={`mob-nav-${navItem.id}`}
              type="button"
              onClick={() => {
                if (navItem.id === 'config') {
                  const sectionMap = {
                    produccion: 'avance',
                    tiendas: 'tiendas',
                    faltante: 'faltante',
                    wow: 'wow',
                    tendencia_productividad: 'productividad',
                  };
                  setConfigInitialSection(sectionMap[sidebarTab] || 'cedis');
                }
                setSidebarTab(navItem.id);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold whitespace-nowrap transition shrink-0 ${
                isAct
                  ? 'bg-oxxoRed text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              {navItem.label}
            </button>
          );
        })}
      </nav>

      <div className="flex-1 flex flex-col md:flex-row relative">
        {/* Barra lateral del mismo color que el fondo de las pestañas y sincronizada con tema y paleta */}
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

            {/* Grupo 1 (Alfabético): Analistas */}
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
                  {sidebarExpanded && (
                    <CornerDownRight className="w-3 h-3 shrink-0 opacity-60" />
                  )}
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
                  {sidebarExpanded && (
                    <CornerDownRight className="w-3 h-3 shrink-0 opacity-60" />
                  )}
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
                  {sidebarExpanded && (
                    <CornerDownRight className="w-3 h-3 shrink-0 opacity-60" />
                  )}
                  <TrendingUp className="w-4 h-4 shrink-0" />
                  {sidebarExpanded && <span className="truncate">Tendencia productividad</span>}
                </button>

              </div>
            </div>

            {/* Grupo 2 (Alfabético): Coordinación */}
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
                  {sidebarExpanded && (
                    <CornerDownRight className="w-3 h-3 shrink-0 opacity-60" />
                  )}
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
                  {sidebarExpanded && (
                    <CornerDownRight className="w-3 h-3 shrink-0 opacity-60" />
                  )}
                  <Layers className="w-4 h-4 shrink-0" />
                  {sidebarExpanded && <span className="truncate">Faltante operativo</span>}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSidebarTab('gestion_operativa');
                    setSidebarExpanded(false);
                  }}
                  title="Gestión operativa"
                  className={`w-full flex items-center ${
                    sidebarExpanded ? 'gap-2.5 px-2.5' : 'justify-center px-0'
                  } py-2 rounded-lg text-xs font-semibold transition ${
                    sidebarTab === 'gestion_operativa'
                      ? 'bg-oxxoRed text-white shadow-sm'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-900 hover:text-oxxoRed'
                  }`}
                >
                  {sidebarExpanded && (
                    <CornerDownRight className="w-3 h-3 shrink-0 opacity-60" />
                  )}
                  <Factory className="w-4 h-4 shrink-0" />
                  {sidebarExpanded && <span className="truncate">Gestión operativa</span>}
                </button>
              </div>
            </div>

            {/* Grupo 3 (Alfabético): Mesa de control */}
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
                  {sidebarExpanded && (
                    <CornerDownRight className="w-3 h-3 shrink-0 opacity-60" />
                  )}
                  <Store className="w-4 h-4 shrink-0" />
                  {sidebarExpanded && (
                    <span className="truncate">Aperturas / tiendas cerradas</span>
                  )}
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
                  {sidebarExpanded && (
                    <CornerDownRight className="w-3 h-3 shrink-0 opacity-60" />
                  )}
                  <Factory className="w-4 h-4 shrink-0" />
                  {sidebarExpanded && <span className="truncate">Avance de producción</span>}
                </button>

              </div>
            </div>
          </div>

          {/* Botón Configuración siempre visible en la barra lateral */}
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
          {/* Vista 1: DASHBOARD */}
          {sidebarTab === 'dashboard' && (() => {
            const dc = {
              ...DEFAULT_PERSONALIZATION.dashboardCards,
              ...(personalization?.dashboardCards || {}),
            };
            const showCol1 = dc.avance || dc.surtidores;
            const showCol2 = dc.faltante;
            const showCol3 = dc.cerradas || dc.aperturas || dc.wow || dc.gestion || dc.cerveza || dc.topFne;
            return (
            <section className="space-y-2.5">
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3 items-stretch xl:[grid-auto-rows:minmax(0,1fr)]">
                {/* Columna 1 (3 cols): Avance de producción + Surtidores por área */}
                {showCol1 && (
                <div className="xl:col-span-3 flex flex-col gap-3 h-full">
                  {dc.avance && (
                  <div className="bg-white/60 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800/80 p-2.5 flex flex-col justify-between space-y-1.5">
                    <div className="grid grid-cols-1 sm:grid-cols-3 xl:grid-cols-1 gap-2.5 flex-1">
                      {dashboardAreaBreakdown.map((ar) => {
                        const isGeneralShiftCard = Boolean(activeShift?.isGeneral);
                        const prodTotalRef =
                          Number(ar.demanda) > 0
                            ? Number(ar.demanda)
                            : (Number(productionData?.shiftTotals?.['1er Turno']?.[ar.key]) || 0) +
                              (Number(productionData?.shiftTotals?.['2do Turno']?.[ar.key]) || 0) +
                              (Number(productionData?.shiftTotals?.['3er Turno']?.[ar.key]) || 0);
                        const objetivoRef = isGeneralShiftCard
                          ? prodTotalRef
                          : Number(ar.metaASurtir) > 0
                          ? Number(ar.metaASurtir)
                          : prodTotalRef;
                        const surtidoMomentoVal = Math.max(0, Number(ar.surtido) || 0);
                        const pctNum =
                          objetivoRef > 0
                            ? Math.min(100, Math.max(0, (surtidoMomentoVal / objetivoRef) * 100))
                            : 0;
                        const barColorClass = 'theme-gradient-bar';
                        const surtTextColorClass =
                          pctNum < 25
                            ? 'text-red-600 dark:text-red-400'
                            : pctNum < 50
                            ? 'text-orange-600 dark:text-orange-400'
                            : pctNum < 75
                            ? 'text-amber-500 dark:text-amber-300'
                            : 'text-emerald-600 dark:text-emerald-400';

                        const AreaIcon =
                          ar.key === 'cajas'
                            ? Package
                            : ar.key === 'refri'
                            ? Snowflake
                            : Layers;

                        return (
                          <div
                            key={ar.key}
                            className="py-2 px-1.5 border-b last:border-b-0 border-slate-200/70 dark:border-slate-800/70 flex flex-col justify-between space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div
                                onClick={() => setSidebarTab('produccion')}
                                className="cursor-pointer flex items-center gap-1.5 truncate"
                              >
                                <AreaIcon className="w-3.5 h-3.5 text-oxxoRed shrink-0" />
                                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                                  {ar.label}
                                </span>
                                <span className="text-xs font-black text-oxxoRed">
                                  {(Number(ar.demanda) || 0).toLocaleString('es-MX')}
                                </span>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                                  Meta:
                                </span>
                                <input
                                  type="number"
                                  min="0"
                                  step="1"
                                  value={ar.metaASurtir}
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={(e) => {
                                    const newVal = Math.max(0, Number(e.target.value) || 0);
                                    const targetTr = activeShift?.isGeneral
                                      ? '1er Turno'
                                      : activeShift?.id || '1er Turno';
                                    setManualGoalsByShift((prev) => {
                                      const base = prev || {
                                        '1er Turno': { cajas: 0, piezas: 0, refri: 0 },
                                        '2do Turno': { cajas: 0, piezas: 0, refri: 0 },
                                        '3er Turno': { cajas: 0, piezas: 0, refri: 0 },
                                      };
                                      if (activeShift?.isGeneral) {
                                        const otherSum =
                                          (Number(base['2do Turno']?.[ar.key]) || 0) +
                                          (Number(base['3er Turno']?.[ar.key]) || 0);
                                        const adjFirst = Math.max(0, newVal - otherSum);
                                        return {
                                          ...base,
                                          '1er Turno': {
                                            ...(base['1er Turno'] || { cajas: 0, piezas: 0, refri: 0 }),
                                            [ar.key]: adjFirst,
                                          },
                                        };
                                      }
                                      return {
                                        ...base,
                                        [targetTr]: {
                                          ...(base[targetTr] || { cajas: 0, piezas: 0, refri: 0 }),
                                          [ar.key]: newVal,
                                        },
                                      };
                                    });
                                  }}
                                  className="w-20 px-1.5 py-0.5 text-[11px] font-mono font-extrabold text-right rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:border-oxxoRed"
                                />
                                <span className="text-sm font-black text-slate-800 dark:text-slate-100">
                                  {pctNum.toFixed(0)}%
                                </span>
                              </div>
                            </div>

                            <div className="relative h-2 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${barColorClass}`}
                                style={{ width: `${pctNum}%` }}
                              />
                            </div>

                            {/* Suma de lo pintado por área en grande, llamativo y parpadeante + restante por surtir del total */}
                            <div
                              onClick={() => setSidebarTab('produccion')}
                              className="cursor-pointer flex items-baseline justify-between gap-2 pt-0.5"
                            >
                              <span
                                className={`text-lg md:text-xl font-black tracking-tight animate-pulse leading-tight ${surtTextColorClass}`}
                              >
                                {ar.surtido.toLocaleString('es-MX')}
                              </span>
                              <span className="text-[11px] font-extrabold text-red-600 dark:text-red-400 animate-pulse shrink-0">
                                Restante: {(Number(ar.restante) || 0).toLocaleString('es-MX')}
                              </span>
                            </div>

                            {showMoreDemandaDash && (
                              <div className="space-y-1 pt-0.5">
                                <div className="flex items-center justify-between text-[11px] font-bold text-red-600 dark:text-red-400 animate-pulse leading-tight">
                                  <span>Restante: {ar.restante.toLocaleString('es-MX')}</span>
                                  <span>({ar.restantePct}%)</span>
                                </div>
                                <div className="space-y-0.5 pt-0.5">
                                  <div className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400">
                                    surtiendo al momento
                                  </div>
                                  <div className="text-[10px] font-mono font-bold text-slate-700 dark:text-slate-200 truncate">
                                    {ar.recentRoutes?.length > 0
                                      ? ar.recentRoutes.slice(-3).join(' · ')
                                      : ar.currentRoute}
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 dark:border-slate-800/60">
                      <button
                        type="button"
                        onClick={() => setShowMoreDemandaDash((prev) => !prev)}
                        className="text-[11px] font-bold text-oxxoRed hover:underline"
                      >
                        {showMoreDemandaDash ? 'Mostrar menos' : 'Mostrar más'}
                      </button>
                      <p className="text-[10px] text-slate-400">
                        {formatLastUpdated(productionUpdatedAt)}
                      </p>
                    </div>
                  </div>

                  )}

                  {/* Surtidores por área extendido uniformemente */}
                  {dc.surtidores && (
                  <div className="flex-1 flex flex-col justify-between space-y-2 bg-white/60 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800/80 p-2.5">
                    <div className="space-y-2.5 flex-1 flex flex-col justify-between">
                      <div
                        onClick={() => setSidebarTab('plantillas')}
                        className="cursor-pointer pb-1.5 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between"
                      >
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                          <Users className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          Surtidores por área
                        </span>
                        <span className="text-[10px] font-bold text-emerald-600">
                          {dashboardPlantillaStats.crewLabel}
                        </span>
                      </div>

                      <div className="space-y-2 text-xs flex-1 flex flex-col justify-evenly">
                        {dashboardPlantillaStats.porAreaResumen.map((arInfo) => (
                          <div
                            key={`surt-area-${arInfo.area}`}
                            className="py-1.5 px-1 border-b last:border-b-0 border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between gap-2"
                          >
                            <div>
                              <div className="font-extrabold text-slate-800 dark:text-slate-100">
                                {arInfo.area}
                              </div>
                              <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                                {arInfo.pctAsistencia}% asist. ·{' '}
                                <span className={arInfo.completo ? 'text-emerald-600' : 'text-red-600'}>
                                  {arInfo.completo ? 'Completo' : 'Incompleto'}
                                </span>
                              </div>
                            </div>
                            <div className="text-3xl font-black text-emerald-600">
                              {arInfo.surtidoresCount}
                            </div>
                          </div>
                        ))}
                      </div>

                      {showMorePlantillaDash && (
                        <div className="pt-2 space-y-3 border-t border-slate-200/80 dark:border-slate-800/80 text-xs">
                          {dashboardPlantillaStats.porAreaResumen.map((arInfo) => (
                            <div key={`more-area-${arInfo.area}`} className="space-y-1">
                              <div className="text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300">
                                {arInfo.area} ({arInfo.pctAsistencia}% ·{' '}
                                {arInfo.completo ? 'Completo' : 'Incompleto'})
                              </div>
                              {arInfo.otrosEquiposArea.map((eq) => (
                                <div
                                  key={`${arInfo.area}-${eq.equipo}`}
                                  className="flex items-center justify-between py-0.5 text-slate-700 dark:text-slate-200"
                                >
                                  <span className="truncate">{eq.equipo}</span>
                                  <span className="font-bold">{eq.count}</span>
                                </div>
                              ))}
                              {arInfo.ausentesArea.length > 0 && (
                                <div className="space-y-0.5 pl-2 border-l border-red-300">
                                  {arInfo.ausentesArea.map((a) => (
                                    <div
                                      key={a.id}
                                      className="flex items-center justify-between text-[11px] text-red-600"
                                    >
                                      <span className="truncate">{a.nombre}</span>
                                      <span className="font-bold">{a.asistencia}</span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setShowMorePlantillaDash((prev) => !prev)}
                        className="text-[11px] font-bold text-oxxoRed hover:underline"
                      >
                        {showMorePlantillaDash ? 'Mostrar menos' : 'Mostrar más'}
                      </button>
                      <span className="text-[10px] text-slate-400">Pase de lista</span>
                    </div>
                  </div>
                </div>

                  )}
                </div>
                )}

                {/* Columna 2 (3 cols): Faltante operativo */}
                {showCol2 && (
                <div className="xl:col-span-3 flex flex-col h-full">
                  <div
                    onClick={() => setSidebarTab('faltante')}
                    className="cursor-pointer flex-1 flex flex-col justify-between space-y-2 bg-white/60 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800/80 p-3"
                  >
                    <div className="space-y-3 flex-1 flex flex-col justify-between">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            <AlertTriangle className="w-3.5 h-3.5 text-oxxoRed shrink-0" />
                            Faltante operativo
                          </span>
                          <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-oxxoDark text-white">
                            {dashboardFaltanteInfo.scopeLabel}
                          </span>
                        </div>

                        <div className="mt-1 text-4xl md:text-5xl font-black tracking-tight text-slate-900 dark:text-white">
                          <span
                            className={
                              dashboardFaltanteInfo.selectedShiftLines > 50
                                ? 'text-red-600 animate-pulse'
                                : ''
                            }
                          >
                            {dashboardFaltanteInfo.selectedShiftLines.toLocaleString('es-MX')}
                          </span>
                        </div>

                        <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          Acumulado 3 turnos:{' '}
                          <span className="text-oxxoRed">
                            {dashboardFaltanteInfo.accumulated3Shifts.toLocaleString('es-MX')}
                          </span>
                        </div>

                        {/* Desglose por área (Cajas, Piezas, Refri) del turno activo o General */}
                        <div className="grid grid-cols-3 gap-1.5 pt-1.5 text-center">
                          {[
                            { key: 'cajas', label: 'Cajas' },
                            { key: 'piezas', label: 'Piezas' },
                            { key: 'refri', label: 'Refri' },
                          ].map((arBox) => (
                            <div
                              key={`dash-lne-ar-${arBox.key}`}
                              className="rounded-lg px-2 py-1 border border-slate-200/70 dark:border-slate-800 bg-white/70 dark:bg-slate-950/40"
                            >
                              <div className="text-[9px] font-bold uppercase text-slate-400">
                                {arBox.label}
                              </div>
                              <div className="text-xs font-extrabold text-oxxoRed">
                                {(
                                  dashboardFaltanteInfo.areaBreakdown?.[arBox.key] || 0
                                ).toLocaleString('es-MX')}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5 pt-2.5 border-t border-slate-200/70 dark:border-slate-800/70 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400">
                            <UserCheck className="w-3 h-3 text-slate-500 shrink-0" />
                            Top 5 usuarios
                          </span>
                          {(dashboardTopFaltante.remainingUsers || []).length > 0 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setShowMoreUsersDash((prev) => !prev);
                              }}
                              className="text-[10px] font-bold text-oxxoRed hover:underline"
                            >
                              {showMoreUsersDash ? 'Mostrar menos' : 'Mostrar más'}
                            </button>
                          )}
                        </div>
                        {dashboardTopFaltante.topUsers.length === 0 ? (
                          <div className="text-[11px] text-slate-400">Sin datos</div>
                        ) : (
                          <>
                            {dashboardTopFaltante.topUsers.map((u, idx) => (
                              <div key={`top-u-${idx}`} className="flex items-center justify-between">
                                <span className="truncate font-semibold text-slate-700 dark:text-slate-200">
                                  {idx + 1}. {u.label}
                                </span>
                                <span className="font-bold text-slate-900 dark:text-white">
                                  {u.total.toLocaleString('es-MX')}
                                </span>
                              </div>
                            ))}
                            {showMoreUsersDash &&
                              (dashboardTopFaltante.remainingUsers || []).map((u, idx) => (
                                <div key={`rem-u-${idx}`} className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                                  <span className="truncate">
                                    {idx + 6}. {u.label}
                                  </span>
                                  <span className="font-semibold">
                                    {u.total.toLocaleString('es-MX')}
                                  </span>
                                </div>
                              ))}
                          </>
                        )}
                      </div>

                      <div className="space-y-1.5 pt-2.5 border-t border-slate-200/70 dark:border-slate-800/70 text-xs">
                        <div className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400">
                          <ListChecks className="w-3 h-3 text-oxxoRed shrink-0" />
                          Top 5 ítems que impactan
                        </div>
                        {dashboardTopFaltante.topItems.length === 0 ? (
                          <div className="text-[11px] text-slate-400">Sin datos</div>
                        ) : (
                          dashboardTopFaltante.topItems.map((it, idx) => (
                            <div key={`top-i-${idx}`} className="flex items-center justify-between gap-2">
                              <div className="truncate text-slate-700 dark:text-slate-200">
                                <span className="font-mono font-bold">
                                  {idx + 1}. {it.label}
                                </span>
                                {it.desc && (
                                  <span className="ml-1 font-sans font-normal text-slate-500 dark:text-slate-400">
                                    · {it.desc}
                                  </span>
                                )}
                              </div>
                              <span className="font-bold text-oxxoRed shrink-0">
                                {it.total.toLocaleString('es-MX')}
                              </span>
                            </div>
                          ))
                        )}
                      </div>

                      <div className="space-y-1.5 pt-2.5 border-t border-slate-200/70 dark:border-slate-800/70 text-xs">
                        <div className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase text-amber-600 dark:text-amber-400">
                          <Award className="w-3 h-3 text-amber-500 shrink-0" />
                          Top UDA
                        </div>
                        {(dashboardTopFaltante.topUda || []).length === 0 ? (
                          <div className="text-[11px] text-slate-400">Sin datos UDA</div>
                        ) : (
                          <>
                            {dashboardTopFaltante.topUda.map((uItem, idx) => (
                              <div key={`top-uda-${idx}`} className="flex items-center justify-between gap-2">
                                <div className="truncate text-slate-700 dark:text-slate-200">
                                  <span className="font-mono font-bold">
                                    {idx + 1}. {uItem.label}
                                  </span>
                                  {uItem.desc && (
                                    <span className="ml-1 font-sans font-normal text-slate-500 dark:text-slate-400">
                                      · {uItem.desc}
                                    </span>
                                  )}
                                </div>
                                <span className="font-bold text-amber-600 dark:text-amber-400 shrink-0">
                                  {uItem.total.toLocaleString('es-MX')}
                                </span>
                              </div>
                            ))}
                            <div className="flex items-center justify-between pt-1.5 mt-1 border-t border-amber-200/60 dark:border-amber-800/40 font-extrabold text-amber-700 dark:text-amber-300">
                              <span>Total UDA5</span>
                              <span>
                                {(dashboardTopFaltante.totalUda || 0).toLocaleString('es-MX')}
                              </span>
                            </div>
                          </>
                        )}
                      </div>

                      <div className="space-y-1.5 pt-2.5 border-t border-slate-200/70 dark:border-slate-800/70 text-xs">
                        <div className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase text-sky-600 dark:text-sky-400">
                          <ListChecks className="w-3 h-3 text-sky-500 shrink-0" />
                          Top 3 posible UDA
                        </div>
                        {(dashboardTopFaltante.topPosibleUda || []).length === 0 ? (
                          <div className="text-[11px] text-slate-400">Sin datos Posible UDA</div>
                        ) : (
                          dashboardTopFaltante.topPosibleUda.map((pItem, idx) => (
                            <div key={`top-puda-${idx}`} className="flex items-center justify-between gap-2">
                              <div className="truncate text-slate-700 dark:text-slate-200">
                                <span className="font-mono font-bold">
                                  {idx + 1}. {pItem.label}
                                </span>
                                {pItem.desc && (
                                  <span className="ml-1 font-sans font-normal text-slate-500 dark:text-slate-400">
                                    · {pItem.desc}
                                  </span>
                                )}
                              </div>
                              <span className="font-bold text-sky-600 dark:text-sky-400 shrink-0">
                                {pItem.total.toLocaleString('es-MX')}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    <p className="text-[10px] text-slate-400 pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
                      {formatLastUpdated(dashboardFaltanteInfo.updatedAt)}
                    </p>
                  </div>
                </div>

                </div>
                )}

                {/* Columna 3 (6 cols): Distribución uniforme en rejilla adaptable sin huecos */}
                {showCol3 && (
                <div className="xl:col-span-6 flex flex-col justify-between gap-3 h-full">
                  {(dc.cerradas || dc.aperturas) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 sm:[grid-auto-rows:minmax(0,1fr)]">
                    {/* Tiendas cerradas */}
                    {dc.cerradas && (
                    <div className="bg-white/60 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800/80 p-2.5 flex flex-col justify-between space-y-1.5 h-full">
                      <div
                        onClick={() => setSidebarTab('tiendas')}
                        className="cursor-pointer pb-2 border-b border-slate-200/80 dark:border-slate-800/80"
                      >
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          <Store className="w-3.5 h-3.5 text-oxxoRed shrink-0" />
                          Tiendas cerradas
                        </span>
                        <div className="text-3xl font-extrabold text-oxxoRed mt-0.5">
                          {dashboardStoresByShift.closedFiltered.length}
                        </div>
                        <p className="text-[10px] text-slate-400">
                          {formatLastUpdated(storesUpdatedAt)}
                        </p>
                      </div>
                      <div className="overflow-y-auto flex-1 max-h-44 divide-y divide-slate-200/50 dark:divide-slate-800/50 text-[11px]">
                        {dashboardStoresByShift.closedFiltered.length === 0 ? (
                          <div className="py-3 text-slate-400">Sin tiendas cerradas.</div>
                        ) : (
                          (showMoreClosedDash
                            ? dashboardStoresByShift.closedFiltered
                            : dashboardStoresByShift.closedFiltered.slice(0, 8)
                          ).map((st) => (
                            <div key={st.id} className="py-2 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 truncate">
                                <span
                                  title="No se pueden surtir"
                                  className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse shrink-0"
                                />
                                <span className="font-mono font-bold text-slate-800 dark:text-slate-100">
                                  {st.retek || '—'}
                                </span>
                                <span className="text-slate-600 dark:text-slate-300 truncate">
                                  {st.tienda || '—'}
                                </span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                      {dashboardStoresByShift.closedFiltered.length > 8 && (
                        <div className="pt-1.5 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between text-xs">
                          <button
                            type="button"
                            onClick={() => setShowMoreClosedDash((prev) => !prev)}
                            className="text-[11px] font-bold text-oxxoRed hover:underline"
                          >
                            {showMoreClosedDash
                              ? 'Ver menos'
                              : `Ver más (${dashboardStoresByShift.closedFiltered.length - 8} más)`}
                          </button>
                          <span className="text-[10px] text-slate-400">
                            {Math.min(8, dashboardStoresByShift.closedFiltered.length)} /{' '}
                            {dashboardStoresByShift.closedFiltered.length}
                          </span>
                        </div>
                      )}
                    </div>

                    )}

                    {/* Aperturas pendientes */}
                    {dc.aperturas && (
                    <div className="bg-white/60 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800/80 p-2.5 flex flex-col justify-between space-y-1.5 h-full">
                      <div
                        onClick={() => setSidebarTab('tiendas')}
                        className="cursor-pointer pb-2 border-b border-slate-200/80 dark:border-slate-800/80"
                      >
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          <DoorOpen className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          Aperturas pendientes
                        </span>
                        <div className="text-3xl font-extrabold text-emerald-600 mt-0.5">
                          {pendingOpenings.length}
                        </div>
                        <p className="text-[10px] text-slate-400">
                          {formatLastUpdated(storesUpdatedAt)}
                        </p>
                      </div>
                      <div className="overflow-y-auto flex-1 max-h-44 divide-y divide-slate-200/50 dark:divide-slate-800/50 text-[11px]">
                        {pendingOpenings.length === 0 ? (
                          <div className="py-3 text-slate-400">Sin aperturas pendientes.</div>
                        ) : (
                          (showMoreOpeningsDash
                            ? pendingOpenings
                            : pendingOpenings.slice(0, 8)
                          ).map((op) => {
                            const hasDays = typeof op.diasRestantesEntrega === 'number';
                            const isDayZero = hasDays && op.diasRestantesEntrega === 0;
                            const isUpcomingOrange =
                              hasDays && op.diasRestantesEntrega > 0 && op.diasRestantesEntrega <= 3;
                            const isAlertRow = isDayZero || isUpcomingOrange;

                            return (
                              <div
                                key={op.id}
                                className={`flex items-center justify-between gap-2 transition ${
                                  isDayZero
                                    ? 'py-2.5 px-2.5 my-1 rounded-lg bg-red-100/90 dark:bg-red-950/60 border border-red-500 shadow-sm animate-pulse'
                                    : isUpcomingOrange
                                    ? 'py-2.5 px-2.5 my-1 rounded-lg bg-orange-100/90 dark:bg-orange-950/50 border border-orange-500 shadow-sm animate-pulse'
                                    : 'py-2'
                                }`}
                              >
                                <div className={isAlertRow ? 'truncate font-extrabold' : 'truncate'}>
                                  <span
                                    className={`font-mono font-bold mr-1.5 ${
                                      isDayZero
                                        ? 'text-sm text-red-700 dark:text-red-300'
                                        : isUpcomingOrange
                                        ? 'text-sm text-orange-700 dark:text-orange-300'
                                        : 'text-slate-800 dark:text-slate-100'
                                    }`}
                                  >
                                    {op.retek || '—'}
                                  </span>
                                  <span
                                    className={
                                      isAlertRow
                                        ? 'text-sm font-black text-slate-900 dark:text-white'
                                        : 'text-slate-600 dark:text-slate-300'
                                    }
                                  >
                                    {op.tienda || '—'}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setSidebarTab('tiendas')}
                                  className={`rounded font-mono font-extrabold shrink-0 ${
                                    isDayZero
                                      ? 'bg-red-600 text-white px-2.5 py-1 text-xs animate-pulse'
                                      : isUpcomingOrange
                                      ? 'bg-orange-500 text-white px-2.5 py-1 text-xs animate-pulse'
                                      : 'bg-yellow-400 text-slate-900 px-2 py-0.5 text-[10px]'
                                  }`}
                                >
                                  <span>
                                    {hasDays
                                      ? op.diasRestantesEntrega === 0
                                        ? 'Día 0'
                                        : `${op.diasRestantesEntrega}d`
                                      : 'Abrir'}
                                  </span>
                                </button>
                              </div>
                            );
                          })
                        )}
                      </div>
                      {pendingOpenings.length > 8 && (
                        <div className="pt-1.5 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between text-xs">
                          <button
                            type="button"
                            onClick={() => setShowMoreOpeningsDash((prev) => !prev)}
                            className="text-[11px] font-bold text-oxxoRed hover:underline"
                          >
                            {showMoreOpeningsDash
                              ? 'Ver menos'
                              : `Ver más (${pendingOpenings.length - 8} más)`}
                          </button>
                          <span className="text-[10px] text-slate-400">
                            {Math.min(8, pendingOpenings.length)} / {pendingOpenings.length}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                    )}
                  </div>
                  )}

                  {/* Indicadores Cumplimiento WOW y Gestion Operativa integrados sin espacios */}
                  {(() => {
                    let wowTeamPct = '0.0';
                    let wowCheckedCount = 0;
                    let wowTotalChecks = 0;
                    const isGeneralWow = Boolean(activeShift?.isGeneral);
                    const normShiftWow = (val) => {
                      const s = String(val || '').trim().toLowerCase();
                      if (s.includes('2do') || s.includes('segundo') || s === 't2') return '2do Turno';
                      if (s.includes('3er') || s.includes('tercer') || s === 't3') return '3er Turno';
                      return '1er Turno';
                    };
                    const targetWowShift = normShiftWow(activeShift?.id || '1er Turno');
                    try {
                      const rawWow = localStorage.getItem('portal_operaciones_cumplimiento_wow_v2');
                      if (rawWow) {
                        const parsedWow = JSON.parse(rawWow);
                        if (Array.isArray(parsedWow) && parsedWow.length > 0) {
                          const scopedWow = isGeneralWow
                            ? parsedWow
                            : parsedWow.filter((emp) => normShiftWow(emp.turnoWow || '1er Turno') === targetWowShift);
                          if (scopedWow.length > 0) {
                            const perEmp = scopedWow.map((emp) => {
                              const c1 = Number(emp.habitosCsPct) || 0;
                              const c2 = Number(emp.agendaOperativaPct) || 0;
                              const c3 = Number(emp.bbsPct) || 0;
                              const avg = emp.cumplimientoPct !== undefined ? Number(emp.cumplimientoPct) : (c1 + c2 + c3) / 3;
                              if (emp.habitosCsOk) wowCheckedCount += 1;
                              if (emp.agendaOperativaOk) wowCheckedCount += 1;
                              if (emp.bbsOk) wowCheckedCount += 1;
                              wowTotalChecks += 3;
                              return avg;
                            });
                            wowTeamPct = (
                              perEmp.reduce((s, v) => s + v, 0) / perEmp.length
                            ).toFixed(1);
                          }
                        }
                      }
                    } catch {}

                    let goPct = '0.0';
                    try {
                      const rawGo = localStorage.getItem('portal_operaciones_gestion_operativa_pct_v1');
                      if (rawGo !== null) {
                        const parsed = JSON.parse(rawGo);
                        const num = typeof parsed === 'number' ? parsed : Number(parsed?.pct ?? parsed);
                        if (!Number.isNaN(num)) goPct = num.toFixed(1);
                      }
                    } catch {}

                    if (!dc.wow && !dc.gestion) return null;
                    return (
                      <div className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-slate-900/75 shadow-sm overflow-hidden grid grid-cols-1 divide-y divide-slate-200/80 dark:divide-slate-800/80">
                        {dc.wow && (
                        <div
                          onClick={() => setSidebarTab('wow')}
                          className="cursor-pointer px-4 py-3 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-50/90 dark:hover:bg-slate-800/50 transition"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Award className="w-5 h-5 text-emerald-600 shrink-0" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 truncate">
                                  Cumplimiento WOW
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[9px] font-extrabold uppercase shrink-0">
                                  {isGeneralWow ? 'General' : targetWowShift}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                Hábitos CS · Agenda Operativa · BBS (3/sem)
                              </div>
                            </div>
                          </div>

                          <div className="flex items-baseline gap-2.5 shrink-0">
                            {wowTotalChecks > 0 && (
                              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                {wowCheckedCount}/{wowTotalChecks}
                              </span>
                            )}
                            <span className="text-3xl font-black tracking-tight text-emerald-600 dark:text-emerald-400">
                              {wowTeamPct}%
                            </span>
                          </div>
                        </div>

                        )}

                        {dc.gestion && (
                        <div
                          onClick={() => setSidebarTab('gestion_operativa')}
                          className="cursor-pointer px-4 py-3 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-50/90 dark:hover:bg-slate-800/50 transition"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Factory className="w-5 h-5 text-oxxoRed shrink-0" />
                            <div className="min-w-0">
                              <div className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 truncate">
                                Gestion Operativa
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                Gestión operativa
                              </div>
                            </div>
                          </div>

                          <div className="flex items-baseline gap-2.5 shrink-0">
                            <span className="text-3xl font-black tracking-tight text-oxxoRed dark:text-oxxoYellow">
                              {goPct}%
                            </span>
                          </div>
                        </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Debajo de Tiendas cerradas y Aperturas: Tiendas SAL sin cerveza y Tiendas TOP FNE simétricos */}
                  {(dc.cerveza || dc.topFne) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 sm:[grid-auto-rows:minmax(0,1fr)]">
                    {/* Tiendas SAL sin cerveza */}
                    {dc.cerveza && (
                    <div className="bg-white/60 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800/80 p-2.5 flex flex-col justify-between space-y-1.5 h-full">
                      <div
                        onClick={() => setSidebarTab('tiendas')}
                        className="cursor-pointer pb-2 border-b border-slate-200/60 dark:border-slate-800/60"
                      >
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          <Beer className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          Tiendas SAL sin cerveza
                        </span>
                        <div className="text-3xl font-extrabold text-amber-500 mt-0.5">
                          {dashboardStoresByShift.beerFiltered.length}
                        </div>
                      </div>
                      <div className="overflow-y-auto flex-1 max-h-36 divide-y divide-slate-200/50 dark:divide-slate-800/50 text-[11px]">
                        {dashboardStoresByShift.beerFiltered.length === 0 ? (
                          <div className="py-2 text-slate-400">Sin tiendas SAL sin cerveza.</div>
                        ) : (
                          dashboardStoresByShift.beerFiltered.map((b) => {
                            const stUpper = String(b.estatus || '').trim().toUpperCase();
                            const isAudited = stUpper === 'AUDITADA';
                            const isPending = stUpper === 'PENDIENTE';
                            return (
                              <div key={b.id} className="py-1.5 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 truncate">
                                  {isAudited && (
                                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                                  )}
                                  {isPending && (
                                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
                                  )}
                                  <span className="font-mono font-bold text-slate-800 dark:text-slate-100">
                                    {b.retek || '—'}
                                  </span>
                                  <span className="text-slate-600 dark:text-slate-300 truncate">
                                    {b.tienda || '—'}
                                  </span>
                                </div>
                                <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 shrink-0">
                                  {b.estatus || b.comentario || ''}
                                </span>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>

                    )}

                    {/* Tiendas TOP FNE */}
                    {dc.topFne && (
                    <div className="bg-white/60 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800/80 p-2.5 flex flex-col justify-between space-y-1.5 h-full">
                      <div
                        onClick={() => setSidebarTab('tiendas')}
                        className="cursor-pointer pb-2 border-b border-slate-200/60 dark:border-slate-800/60"
                      >
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          <Award className="w-3.5 h-3.5 text-oxxoRed shrink-0" />
                          Tiendas TOP FNE
                        </span>
                        <div className="text-3xl font-extrabold text-oxxoRed mt-0.5">
                          {dashboardStoresByShift.topFneFiltered.length}
                        </div>
                      </div>
                      <div className="overflow-y-auto flex-1 max-h-36 divide-y divide-slate-200/50 dark:divide-slate-800/50 text-[11px]">
                        {dashboardStoresByShift.topFneFiltered.length === 0 ? (
                          <div className="py-2 text-slate-400">Sin tiendas TOP FNE.</div>
                        ) : (
                          dashboardStoresByShift.topFneFiltered.map((fne) => {
                            const stUpper = String(fne.estatus || '').trim().toUpperCase();
                            const isAudited = stUpper === 'AUDITADA';
                            const isPending = stUpper === 'PENDIENTE';
                            return (
                              <div key={fne.id} className="py-1.5 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 truncate">
                                  {isAudited && (
                                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                                  )}
                                  {isPending && (
                                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
                                  )}
                                  <span className="font-mono font-bold text-slate-800 dark:text-slate-100">
                                    {fne.retek || '—'}
                                  </span>
                                  <span className="text-slate-600 dark:text-slate-300 truncate">
                                    {fne.tienda || '—'}
                                  </span>
                                </div>
                                <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 shrink-0">
                                  {fne.estatus || fne.comentario || ''}
                                </span>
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
                )}
              </div>
            </section>
            );
          })()}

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
              beerStores={beerStores}
              onAddBeerStore={(item) => setBeerStores((prev) => [item, ...prev])}
              onDeleteBeerStore={(id) =>
                setBeerStores((prev) => prev.filter((item) => item.id !== id))
              }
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

          {/* Vista: DEMANDA */}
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

          {/* Vista: Tendencia productividad */}
          {sidebarTab === 'tendencia_productividad' && (
            <TendenciaProductividadTab
              productivityConfig={config.productivityConfig || {}}
            />
          )}

          {/* Vista: Asistencia */}
          {sidebarTab === 'asistencia' && (
            <PlantillasTab
              viewMode="asistencia"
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

          {/* Vista: Gestión operativa (en blanco) */}
          {sidebarTab === 'gestion_operativa' && (
            <div className="min-h-[60vh]" />
          )}

          {/* Vista 4: CONFIGURACIÓN */}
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
              onUpdateShiftsConfig={handleUpdateShiftsConfig}
              darkMode={darkMode}
              onToggleDarkMode={setDarkMode}
              translucentMode={translucentMode}
              onToggleTranslucentMode={setTranslucentMode}
              paletteId={paletteId}
              onChangePalette={setPaletteId}
              personalization={personalization}
              onUpdatePersonalization={setPersonalization}
              initialSection={configInitialSection}
            />
          )}
        </main>
      </div>
    </div>
  );
}
