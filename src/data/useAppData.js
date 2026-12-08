import { useCallback, useMemo } from 'react';
import { useSyncedState } from './useSyncedState';
import { KEYS, opts } from './storageKeys';
import {
  DEFAULT_CEDIS_LIST,
  DEFAULT_AVANCE_RULES,
  DEFAULT_PERSONALIZATION,
  DEFAULT_TEAMS_BY_AREA,
  DEFAULT_STAFF,
  DEFAULT_SHIFT_CREWS,
} from '../config/defaults';
import { DEFAULT_CONFIG } from '../utils/lneProcessor';
import { DEFAULT_STORES_COMMENTS_CATALOG } from '../utils/storesProcessor';
import { DEFAULT_SHIFTS_CONFIG } from '../utils/shiftUtils';

const EMPTY_SHIFT_TOTALS = () => ({
  '1er Turno': { cajas: 0, piezas: 0, refri: 0 },
  '2do Turno': { cajas: 0, piezas: 0, refri: 0 },
  '3er Turno': { cajas: 0, piezas: 0, refri: 0 },
});
const DEFAULT_MANUAL = EMPTY_SHIFT_TOTALS();
const DEFAULT_APP_CONFIG = { ...DEFAULT_CONFIG, storesCommentsCatalog: DEFAULT_STORES_COMMENTS_CATALOG };
const EMPTY_STORES = { closedStores: [], openingsStores: [], sourceFile: '' };
const EMPTY_CANASTILLAS = {
  azul: { limpias: 0, sucias: 0 },
  amarilla: { limpias: 0, sucias: 0 },
  rows: [],
  sourceFile: '',
  updatedAt: '',
};
const EMPTY_REINTEGROS = { rows: [], sourceFile: '', updatedAt: '' };
const EMPTY_LIST = [];
const EMPTY_COLORS = {};

const nonEmptyArray = (fallback) => (v) => (Array.isArray(v) && v.length > 0 ? v : fallback);
const anyArray = (v) => (Array.isArray(v) ? v : EMPTY_LIST);
const objectOr = (fallback) => (v) => (v && typeof v === 'object' ? v : fallback);

const normalizePersonalization = (p) => ({
  ...DEFAULT_PERSONALIZATION,
  ...(p || {}),
  dashboardCards: { ...DEFAULT_PERSONALIZATION.dashboardCards, ...(p?.dashboardCards || {}) },
  dashboardLayout: Array.isArray(p?.dashboardLayout) && p.dashboardLayout.length > 0
    ? p.dashboardLayout
    : DEFAULT_PERSONALIZATION.dashboardLayout,
});
const normalizeConfig = (p) => ({
  ...DEFAULT_CONFIG,
  ...p,
  commentsCatalog: Array.isArray(p.commentsCatalog) ? p.commentsCatalog : [],
  storesCommentsCatalog: Array.isArray(p.storesCommentsCatalog) ? p.storesCommentsCatalog : [],
});
const normalizeStores = (p) => ({
  closedStores: Array.isArray(p.closedStores) ? p.closedStores : [],
  openingsStores: Array.isArray(p.openingsStores) ? p.openingsStores : [],
  sourceFile: p.sourceFile || '',
  updatedAt: p.updatedAt || '',
});
const normalizeCanastillas = (p) => ({
  azul: {
    limpias: Number(p?.azul?.limpias) || 0,
    sucias: Number(p?.azul?.sucias) || 0,
  },
  amarilla: {
    limpias: Number(p?.amarilla?.limpias) || 0,
    sucias: Number(p?.amarilla?.sucias) || 0,
  },
  rows: Array.isArray(p?.rows) ? p.rows : [],
  sourceFile: p?.sourceFile || '',
  updatedAt: p?.updatedAt || '',
});
const normalizeReintegros = (p) => ({
  rows: Array.isArray(p?.rows) ? p.rows : [],
  sourceFile: p?.sourceFile || '',
  updatedAt: p?.updatedAt || '',
});
const normalizeTeams = (p) =>
  p && typeof p === 'object' && !Array.isArray(p) ? { ...DEFAULT_TEAMS_BY_AREA, ...p } : DEFAULT_TEAMS_BY_AREA;
const normalizeCedisName = (v) => (typeof v === 'string' && v.trim() ? v.trim() : 'Saltillo');

const resolveUpdater = (u, prev) => (typeof u === 'function' ? u(prev) : u);

export function useAppData() {
  const [darkMode, setDarkMode] = useSyncedState(KEYS.darkMode.key, false, opts(KEYS.darkMode));
  const [translucentMode, setTranslucentMode] = useSyncedState(KEYS.translucentMode.key, false, opts(KEYS.translucentMode));
  const [paletteId, setPaletteId] = useSyncedState(KEYS.palette.key, 'oxxo-clasico', opts(KEYS.palette));
  const [paletteColors, setPaletteColors] = useSyncedState(KEYS.paletteColors.key, EMPTY_COLORS, { ...opts(KEYS.paletteColors), normalize: objectOr(EMPTY_COLORS) });

  const [personalization, setPersonalization] = useSyncedState(KEYS.personalization.key, DEFAULT_PERSONALIZATION, { ...opts(KEYS.personalization), normalize: normalizePersonalization });
  const [cedisList, setCedisList] = useSyncedState(KEYS.cedisList.key, DEFAULT_CEDIS_LIST, { ...opts(KEYS.cedisList), normalize: nonEmptyArray(DEFAULT_CEDIS_LIST) });
  const [cedisName, setCedisName] = useSyncedState(KEYS.cedisName.key, 'Saltillo', { ...opts(KEYS.cedisName), normalize: normalizeCedisName });
  const [shiftsConfig, setShiftsConfig] = useSyncedState(KEYS.shifts.key, DEFAULT_SHIFTS_CONFIG, { ...opts(KEYS.shifts), normalize: nonEmptyArray(DEFAULT_SHIFTS_CONFIG) });
  const [shiftCrews, setShiftCrews] = useSyncedState(KEYS.shiftCrews.key, DEFAULT_SHIFT_CREWS, { ...opts(KEYS.shiftCrews), normalize: (v) => (v && typeof v === 'object' && !Array.isArray(v) ? { ...DEFAULT_SHIFT_CREWS, ...v } : DEFAULT_SHIFT_CREWS) });
  const [avanceRules, setAvanceRules] = useSyncedState(KEYS.avanceRules.key, DEFAULT_AVANCE_RULES, { ...opts(KEYS.avanceRules), normalize: nonEmptyArray(DEFAULT_AVANCE_RULES) });
  const [config, setConfig] = useSyncedState(KEYS.config.key, DEFAULT_APP_CONFIG, { ...opts(KEYS.config), normalize: normalizeConfig });

  const [history, setHistory] = useSyncedState(KEYS.history.key, EMPTY_LIST, { ...opts(KEYS.history), normalize: anyArray });
  const [lneUpdatedAtRaw, setLneUpdatedAt] = useSyncedState(KEYS.lneUpdatedAt.key, undefined, opts(KEYS.lneUpdatedAt));
  const [beerStores, setBeerStores] = useSyncedState(KEYS.beerStores.key, EMPTY_LIST, { ...opts(KEYS.beerStores), normalize: anyArray });
  const [topFneStores, setTopFneStores] = useSyncedState(KEYS.topFneStores.key, EMPTY_LIST, { ...opts(KEYS.topFneStores), normalize: anyArray });
  const [teamsByArea, setTeamsByArea] = useSyncedState(KEYS.teamsByArea.key, DEFAULT_TEAMS_BY_AREA, { ...opts(KEYS.teamsByArea), normalize: normalizeTeams });
  const [staffList, setStaffList] = useSyncedState(KEYS.staff.key, DEFAULT_STAFF, { ...opts(KEYS.staff), normalize: (v) => (Array.isArray(v) ? v : DEFAULT_STAFF) });
  const [manualDemandByShift, setManualDemandByShift] = useSyncedState(KEYS.manualDemand.key, DEFAULT_MANUAL, { ...opts(KEYS.manualDemand), normalize: objectOr(DEFAULT_MANUAL) });
  const [manualGoalsByShift, setManualGoalsByShift] = useSyncedState(KEYS.manualGoals.key, DEFAULT_MANUAL, { ...opts(KEYS.manualGoals), normalize: objectOr(DEFAULT_MANUAL) });

  const [wowEmployees] = useSyncedState(KEYS.wowEmployees.key, EMPTY_LIST, { ...opts(KEYS.wowEmployees), normalize: anyArray });

  // Canastillas (Azul / Amarillo - Limpias / Sucias)
  const [canastillasData, setCanastillasData] = useSyncedState(KEYS.canastillasData.key, EMPTY_CANASTILLAS, {
    ...opts(KEYS.canastillasData),
    normalize: normalizeCanastillas,
  });

  // Relevantes (Coordinación -> Dashboard)
  const [relevantesList, setRelevantesList] = useSyncedState(KEYS.relevantesList.key, EMPTY_LIST, {
    ...opts(KEYS.relevantesList),
    normalize: anyArray,
  });

  // Tiendas pendientes por reintegrar
  const [reintegroData, setReintegroData] = useSyncedState(KEYS.reintegroStores.key, EMPTY_REINTEGROS, {
    ...opts(KEYS.reintegroStores),
    normalize: normalizeReintegros,
  });

  // Calendario de ausentismos/vacaciones compartido (para Dashboard y Calendario)
  const [leaveCalendar] = useSyncedState(KEYS.leaveCalendar.key, EMPTY_LIST, {
    ...opts(KEYS.leaveCalendar),
    normalize: anyArray,
  });

  // Productividad diaria cargada (para Dashboard TOP surtidores por tripulación)
  const [productivityUploads] = useSyncedState(KEYS.productivityUploads.key, EMPTY_LIST, {
    ...opts(KEYS.productivityUploads),
    normalize: anyArray,
  });

  const [storesRaw, setStoresRaw] = useSyncedState(KEYS.stores.key, null, { ...opts(KEYS.stores), normalize: normalizeStores });
  const storesData = useMemo(
    () => (storesRaw ? { closedStores: storesRaw.closedStores, openingsStores: storesRaw.openingsStores, sourceFile: storesRaw.sourceFile } : EMPTY_STORES),
    [storesRaw]
  );
  const storesUpdatedAt = storesRaw?.updatedAt || '';
  const setStoresData = useCallback(
    (u) => setStoresRaw((prev) => {
      const prevData = prev ? { closedStores: prev.closedStores, openingsStores: prev.openingsStores, sourceFile: prev.sourceFile } : EMPTY_STORES;
      const next = resolveUpdater(u, prevData);
      return { ...normalizeStores(next || EMPTY_STORES), updatedAt: prev?.updatedAt || '' };
    }),
    [setStoresRaw]
  );
  const setStoresUpdatedAt = useCallback(
    (iso) => setStoresRaw((prev) => ({ ...(prev || normalizeStores(EMPTY_STORES)), updatedAt: iso || '' })),
    [setStoresRaw]
  );

  const [productionData, setProductionDataRaw] = useSyncedState(KEYS.production.key, null, opts(KEYS.production));
  const productionFileName = productionData?.sourceFile || '';
  const productionUpdatedAt = productionData?.updatedAt || '';
  const setProductionData = useCallback(
    (u) => setProductionDataRaw((prev) => {
      const next = resolveUpdater(u, prev);
      return next ? { ...next } : null;
    }),
    [setProductionDataRaw]
  );
  const setProductionFileName = useCallback(
    (name) => setProductionDataRaw((prev) => (prev ? { ...prev, sourceFile: name || '' } : prev)),
    [setProductionDataRaw]
  );
  const setProductionUpdatedAt = useCallback(
    (iso) => setProductionDataRaw((prev) => (prev ? { ...prev, updatedAt: iso || '' } : prev)),
    [setProductionDataRaw]
  );

  const lneUpdatedAt = lneUpdatedAtRaw ?? (history[0]?.uploadedAt || '');

  return {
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
  };
}
