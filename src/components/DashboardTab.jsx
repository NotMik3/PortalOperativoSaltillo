import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Store,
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
  Megaphone,
  TrendingUp,
  Calendar,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Clock,
  Sliders,
  Focus,
  X,
  Check,
  LayoutGrid,
  GripVertical,
} from 'lucide-react';
import { normalizeWowShift, computeEmployeeCompliancePct } from '../utils/wowMetrics';
import {
  WORK_AREAS,
  DEFAULT_PERSONALIZATION,
  DEFAULT_DASHBOARD_LAYOUT,
  TRIPULACION_SHIFTS,
  DEFAULT_SHIFT_CREWS,
  DEFAULT_INCENTIVE_TIERS,
} from '../config/defaults';
import { getShiftFromDate } from '../utils/shiftUtils';
import { summarizeShifts, matchesShiftKey } from '../utils/shiftReports';
import { calcElapsedFromDate } from '../utils/reintegrosProcessor';

const SPAN_CLASSES = {
  2: 'md:col-span-1 xl:col-span-2',
  3: 'md:col-span-1 xl:col-span-3',
  4: 'md:col-span-1 xl:col-span-4',
  5: 'md:col-span-1 xl:col-span-5',
  6: 'md:col-span-2 xl:col-span-6',
  7: 'md:col-span-2 xl:col-span-7',
  8: 'md:col-span-2 xl:col-span-8',
  9: 'md:col-span-2 xl:col-span-9',
  10: 'md:col-span-2 xl:col-span-10',
  11: 'md:col-span-2 xl:col-span-11',
  12: 'md:col-span-2 xl:col-span-12',
};

function getFridayToThursdayWeekId(dateStr) {
  const parts = String(dateStr || '').split('-').map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return '';
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  if (Number.isNaN(d.getTime())) return '';
  const dow = d.getDay();
  const daysSinceFriday = (dow + 2) % 7;
  const friday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - daysSinceFriday);
  const thursday = new Date(friday.getFullYear(), friday.getMonth(), friday.getDate() + 6);
  const fmt = (dt) =>
    `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  return `${fmt(friday)}_${fmt(thursday)}`;
}

export default function DashboardTab({
  activeHistoryId,
  activeShift,
  avanceRules,
  beerStores,
  canastillasData,
  config,
  history,
  leaveCalendar,
  lneUpdatedAt,
  manualGoalsByShift,
  onOpenConfigSection,
  personalization,
  setPersonalization,
  productionData,
  productionUpdatedAt,
  productivityUploads,
  reintegroData,
  relevantesList,
  setManualGoalsByShift,
  setSidebarTab,
  shiftsConfig,
  shiftCrews,
  staffList,
  storesData,
  storesUpdatedAt,
  teamsByArea,
  topFneStores,
  wowEmployees,
}) {
  const gridRef = useRef(null);
  const [editMode, setEditMode] = useState(false);
  const [focusedModuleId, setFocusedModuleId] = useState(null);

  // Drag & drop para acomodar módulos manteniendo orden de rejilla limpio
  const [draggedId, setDraggedId] = useState(null);
  const [dragOverId, setDragOverId] = useState(null);

  // Drag-to-resize para modificar ancho y alto arrastrando
  const [resizingState, setResizingState] = useState(null);

  const [showMorePlantillaDash, setShowMorePlantillaDash] = useState(false);
  const [showMoreUsersDash, setShowMoreUsersDash] = useState(false);
  const [showMoreDemandaDash, setShowMoreDemandaDash] = useState(false);
  const [showMoreClosedDash, setShowMoreClosedDash] = useState(false);
  const [showMoreOpeningsDash, setShowMoreOpeningsDash] = useState(false);
  const [showMoreFaltanteDash, setShowMoreFaltanteDash] = useState(false);
  const [showFullCalendarDash, setShowFullCalendarDash] = useState(false);
  const [showMoreProdTopDash, setShowMoreProdTopDash] = useState(false);
  const [showIncentiveCol, setShowIncentiveCol] = useState(true);
  const setMoreStateForModule = (modId, val) => {
    if (modId === 'avance') setShowMoreDemandaDash(val);
    else if (modId === 'surtidores') setShowMorePlantillaDash(val);
    else if (modId === 'faltante') setShowMoreFaltanteDash(val);
    else if (modId === 'calendario') setShowFullCalendarDash(val);
    else if (modId === 'cerradas') setShowMoreClosedDash(val);
    else if (modId === 'aperturas') setShowMoreOpeningsDash(val);
    else if (modId === 'productividadTop') setShowMoreProdTopDash(val);
  };

  const handleToggleFocusModule = (modId) => {
    setFocusedModuleId((prev) => {
      const opening = prev !== modId;
      if (opening) {
        setMoreStateForModule(modId, true);
        return modId;
      }
      if (prev) {
        setMoreStateForModule(prev, false);
      }
      return null;
    });
  };

  const clearFocusAndCollapse = () => {
    if (focusedModuleId) {
      setMoreStateForModule(focusedModuleId, false);
    }
    setFocusedModuleId(null);
  };

  const [prodViewMode, setProdViewMode] = useState('week'); // 'week' (Viernes a Jueves) | 'day' (día en curso)

  const formatLastUpdated = (isoStr) => {
    if (!isoStr) return 'Sin act.';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return 'Sin act.';
    const is12h = personalization?.timeFormat === '12h';
    return `Act.: ${d.toLocaleString('es-MX', {
      dateStyle: 'short',
      timeStyle: 'short',
      hour12: is12h,
    })}`;
  };

  // Tripulación asignada al turno elegido en el encabezado superior (o todas si está en General)
  const activeCrewScope = useMemo(() => {
    const isGeneral = Boolean(activeShift?.isGeneral);
    if (isGeneral) {
      return { isGeneral: true, crew: null };
    }
    const shiftKey = activeShift?.id || '1er Turno';
    const map = { ...DEFAULT_SHIFT_CREWS, ...(shiftCrews || {}) };
    const crew = map[shiftKey] || 'Tripulacion A';
    return { isGeneral: false, crew };
  }, [activeShift, shiftCrews]);

  // Orden, ancho (span 2..12) y alto (heightPx) de cada módulo
  const layoutList = useMemo(() => {
    const saved =
      Array.isArray(personalization?.dashboardLayout) && personalization.dashboardLayout.length > 0
        ? personalization.dashboardLayout
        : DEFAULT_DASHBOARD_LAYOUT;
    const existingIds = new Set(saved.map((x) => x.id));
    const missing = DEFAULT_DASHBOARD_LAYOUT.filter((d) => !existingIds.has(d.id));
    return [...saved, ...missing]
      .map((item, idx) => {
        const def = DEFAULT_DASHBOARD_LAYOUT.find((d) => d.id === item.id) || { span: 3, heightPx: 210 };
        const rawSpan = Number(item.span) || def.span;
        const clampedSpan = Math.max(2, Math.min(12, Math.round(rawSpan)));
        const rawH = Number(item.heightPx) || def.heightPx || 210;
        const clampedH = Math.max(130, Math.min(620, Math.round(rawH)));
        return {
          id: item.id,
          span: clampedSpan,
          heightPx: clampedH,
          order: typeof item.order === 'number' ? item.order : idx,
        };
      })
      .sort((a, b) => a.order - b.order);
  }, [personalization?.dashboardLayout]);

  const layoutRef = useRef(layoutList);
  layoutRef.current = layoutList;

  const updateLayout = (nextList) => {
    if (!setPersonalization) return;
    const normalized = nextList.map((it, i) => ({ ...it, order: i }));
    setPersonalization((prev) => ({
      ...DEFAULT_PERSONALIZATION,
      ...(prev || {}),
      dashboardLayout: normalized,
    }));
  };

  // Reordenar manteniendo flujo ordenado de 12 columnas
  const handleDropReorder = (sourceId, targetId) => {
    if (!sourceId || !targetId || sourceId === targetId) return;
    const copy = [...layoutList];
    const srcIdx = copy.findIndex((x) => x.id === sourceId);
    const tgtIdx = copy.findIndex((x) => x.id === targetId);
    if (srcIdx === -1 || tgtIdx === -1) return;
    const [moved] = copy.splice(srcIdx, 1);
    copy.splice(tgtIdx, 0, moved);
    updateLayout(copy);
  };

  // Arrastre para redimensionar ancho y alto en vivo
  const startResizeDrag = (e, modItem, mode = 'both') => {
    e.preventDefault();
    e.stopPropagation();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const gridWidth = gridRef.current?.getBoundingClientRect().width || 1200;
    setResizingState({
      id: modItem.id,
      mode,
      startX: clientX,
      startY: clientY,
      startSpan: modItem.span,
      startHeight: modItem.heightPx,
      gridWidth,
    });
  };

  useEffect(() => {
    if (!resizingState) return;
    const onMove = (ev) => {
      const clientX = ev.touches ? ev.touches[0].clientX : ev.clientX;
      const clientY = ev.touches ? ev.touches[0].clientY : ev.clientY;
      const dx = clientX - resizingState.startX;
      const dy = clientY - resizingState.startY;
      const colWidth = Math.max(40, resizingState.gridWidth / 12);

      let nextSpan = resizingState.startSpan;
      let nextHeight = resizingState.startHeight;

      if (resizingState.mode === 'both' || resizingState.mode === 'x') {
        const deltaCols = Math.round(dx / colWidth);
        nextSpan = Math.max(2, Math.min(12, resizingState.startSpan + deltaCols));
      }
      if (resizingState.mode === 'both' || resizingState.mode === 'y') {
        nextHeight = Math.max(130, Math.min(620, Math.round((resizingState.startHeight + dy) / 5) * 5));
      }

      const nextList = layoutRef.current.map((item) =>
        item.id === resizingState.id ? { ...item, span: nextSpan, heightPx: nextHeight } : item
      );
      updateLayout(nextList);
    };

    const onUp = () => {
      setResizingState(null);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resizingState]);

  const handleResetLayout = () => {
    updateLayout(DEFAULT_DASHBOARD_LAYOUT);
  };

  // 1. Avance de producción por área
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
          : Number(productionData?.planTotals?.[ar.key]) || t1Val + t2Val + t3Val;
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
        areaLastThree.length > 0 ? areaLastThree[areaLastThree.length - 1]?.ruta || '—' : '—';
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

  // 2. Faltante operativo
  const dashboardFaltanteInfo = useMemo(() => {
    const { byShiftSummary, accumulatedReport, totalAreaBreakdown, accumulated3Shifts } =
      summarizeShifts(history, shiftsConfig, config, activeHistoryId);

    if (activeShift?.isGeneral) {
      return {
        accumulated3Shifts,
        selectedShiftLines: accumulated3Shifts,
        areaBreakdown: totalAreaBreakdown,
        byShiftSummary,
        activeReports: accumulatedReport,
        updatedAt: lneUpdatedAt,
      };
    }

    const matchedSummary = byShiftSummary.find((item) =>
      matchesShiftKey(activeShift, item.id, item.label)
    );
    return {
      accumulated3Shifts,
      selectedShiftLines: matchedSummary ? matchedSummary.lines : 0,
      areaBreakdown: matchedSummary?.areaBreakdown || { cajas: 0, piezas: 0, refri: 0 },
      byShiftSummary,
      activeReports: matchedSummary?.reports || null,
      updatedAt: matchedSummary?.uploadedAt || '',
    };
  }, [activeShift, history, activeHistoryId, lneUpdatedAt, shiftsConfig, config]);

  // 3. Tiendas filtradas por turno / General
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
    const beerFiltered = (beerStores || []).filter(matchStoreShift);
    const topFneFiltered = (topFneStores || []).filter(matchStoreShift);

    return { closedFiltered, openingsFiltered, beerFiltered, topFneFiltered };
  }, [storesData, beerStores, topFneStores, activeShift, shiftsConfig]);

  const pendingOpenings = dashboardStoresByShift.openingsFiltered;

  // 4. Surtidores por área
  const dashboardPlantillaStats = useMemo(() => {
    const scopedStaff = (staffList || []).filter((m) =>
      activeCrewScope.isGeneral ? true : (m.turno || 'Tripulacion A') === activeCrewScope.crew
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

    return { porAreaResumen };
  }, [staffList, teamsByArea, activeCrewScope]);

  // 5. TOPs de Faltante operativo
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

    const topItems = Array.from(itemMap.values()).sort((a, b) => b.total - a.total).slice(0, 5);
    const allUdaSorted = Array.from(udaMap.values()).sort((a, b) => b.total - a.total);
    const totalUda = allUdaSorted.reduce((sum, u) => sum + (Number(u.total) || 0), 0);
    const topUda = allUdaSorted.slice(0, 5);
    const topPosibleUda = Array.from(posibleUdaMap.values()).sort((a, b) => b.total - a.total).slice(0, 3);

    return { topUsers, remainingUsers, topItems, topUda, totalUda, topPosibleUda };
  }, [dashboardFaltanteInfo.activeReports, config]);

  // 6. Tendencia de Productividad: TOP surtidores por tripulación o General acumulado
  const dashboardTopProductivity = useMemo(() => {
    const uploads = Array.isArray(productivityUploads) ? productivityUploads : [];
    const latestDay = uploads[0] || null;
    const tiers = (
      Array.isArray(config?.productivityConfig?.incentiveTiers) &&
      config.productivityConfig.incentiveTiers.length > 0
        ? config.productivityConfig.incentiveTiers
        : DEFAULT_INCENTIVE_TIERS
    )
      .slice()
      .sort((a, b) => Number(a.minQty) - Number(b.minQty));

    if (!latestDay) {
      return { latestDate: '', weekLabel: '', tiers, generalTopList: [], scopedList: [] };
    }

    const targetWeekId = latestDay.weekId || getFridayToThursdayWeekId(latestDay.date);
    const weekEntries =
      prodViewMode === 'day'
        ? [latestDay]
        : uploads.filter(
            (u) => (u.weekId || getFridayToThursdayWeekId(u.date)) === targetWeekId
          );

    const staffCrewMap = new Map();
    for (const s of staffList || []) {
      const nKey = String(s.nombre || '').trim().toLowerCase();
      const idKey = String(s.nomina || '').trim().toLowerCase();
      const crew = s.turno || 'Tripulacion A';
      if (nKey) staffCrewMap.set(nKey, crew);
      if (idKey) staffCrewMap.set(idKey, crew);
    }

    const resolveCrew = (rawName) => {
      const low = String(rawName || '').trim().toLowerCase();
      if (!low) return 'Sin asignar';
      if (staffCrewMap.has(low)) return staffCrewMap.get(low);
      for (const [k, v] of staffCrewMap.entries()) {
        if (k.length >= 4 && (low.includes(k) || k.includes(low))) return v;
      }
      return 'Sin asignar';
    };

    const weeklyUserTotals = new Map();
    for (const dayEntry of weekEntries) {
      for (const pk of dayEntry.pickers || []) {
        const rawName = String(pk.usuario || '').trim();
        if (!rawName) continue;
        const crew = resolveCrew(rawName);

        if (!weeklyUserTotals.has(rawName)) {
          weeklyUserTotals.set(rawName, {
            usuario: rawName,
            crew,
            weeklyTotal: 0,
            daysCount: 0,
          });
        }
        const cur = weeklyUserTotals.get(rawName);
        cur.weeklyTotal += Number(pk.total) || 0;
        cur.daysCount += 1;
      }
    }

    const evaluateWeeklyIncentive = (weeklyQty) => {
      let earned = null;
      let nextGoal = null;
      for (const t of tiers) {
        if (weeklyQty >= Number(t.minQty || 0)) {
          earned = t;
        } else if (!nextGoal) {
          nextGoal = t;
        }
      }
      return { earned, nextGoal };
    };

    const allUsers = Array.from(weeklyUserTotals.values()).map((u) => {
      const { earned, nextGoal } = evaluateWeeklyIncentive(u.weeklyTotal);
      return { ...u, earned, nextGoal };
    });

    const generalTopList = allUsers
      .sort((a, b) => b.weeklyTotal - a.weeklyTotal);

    const hasCrewInRoster = (staffList || []).some(
      (s) => (s.turno || 'Tripulacion A') === activeCrewScope.crew
    );
    const scopedList =
      activeCrewScope.isGeneral || !hasCrewInRoster
        ? generalTopList
        : allUsers
            .filter((x) => x.crew === activeCrewScope.crew)
            .sort((a, b) => b.weeklyTotal - a.weeklyTotal);

    return {
      latestDate: latestDay.date || '',
      weekLabel: latestDay.weekLabel || '',
      tiers,
      generalTopList,
      scopedList,
    };
  }, [productivityUploads, staffList, config, activeCrewScope, prodViewMode]);

  // 7. Calendario filtrado por tripulación activa
  const dashboardCalendarInfo = useMemo(() => {
    const now = new Date();
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const fmtIso = (d) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
    const todayIso = fmtIso(todayMidnight);

    const scopedEvents = (leaveCalendar || []).filter((ev) => {
      if (activeCrewScope.isGeneral) return true;
      return (ev.turno || 'Tripulacion A') === activeCrewScope.crew;
    });

    const dow = todayMidnight.getDay();
    const weekStart = new Date(todayMidnight.getFullYear(), todayMidnight.getMonth(), todayMidnight.getDate() - dow);
    const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const weekDays = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + i);
      const iso = fmtIso(d);
      const events = scopedEvents.filter((ev) => ev.date === iso);
      weekDays.push({
        iso,
        dayNum: d.getDate(),
        dayName: dayNames[i],
        isToday: iso === todayIso,
        events,
      });
    }

    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    const upcomingVacations = scopedEvents
      .filter((ev) => {
        const [y, m, d] = String(ev.date || '').split('-').map(Number);
        if (!y || !m || !d) return false;
        const dt = new Date(y, m - 1, d).getTime();
        return dt >= todayMidnight.getTime() && dt <= todayMidnight.getTime() + thirtyDaysMs;
      })
      .sort((a, b) => String(a.date).localeCompare(String(b.date)));

    const yr = todayMidnight.getFullYear();
    const mo = todayMidnight.getMonth();
    const firstDow = new Date(yr, mo, 1).getDay();
    const daysInMonth = new Date(yr, mo + 1, 0).getDate();
    const monthCells = [];
    for (let i = 0; i < firstDow; i++) monthCells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = fmtIso(new Date(yr, mo, d));
      monthCells.push({
        day: d,
        iso,
        isToday: iso === todayIso,
        events: scopedEvents.filter((ev) => ev.date === iso),
      });
    }

    const monthLabel = todayMidnight.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
    return { weekDays, upcomingVacations, monthCells, monthLabel };
  }, [leaveCalendar, activeCrewScope]);

  // 8. Tiendas pendientes por reintegrar (excluye las ya marcadas como REINTEGRADA o con 3/3 áreas completas)
  const dashboardReintegros = useMemo(() => {
    const rows = Array.isArray(reintegroData?.rows) ? reintegroData.rows : [];
    return rows
      .filter((r) => {
        if (String(r.estatus || 'PENDIENTE').toUpperCase() === 'REINTEGRADA') return false;
        const ar = r?.areas;
        if (ar && typeof ar === 'object' && ar.cajas && ar.piezas && ar.refri) return false;
        return true;
      })
      .map((r) => ({
        ...r,
        elapsed: calcElapsedFromDate(r.fechaPendiente, r.horaPendiente),
      }))
      .sort((a, b) => (b.elapsed.hours || 0) - (a.elapsed.hours || 0));
  }, [reintegroData]);

  // 9. Relevantes activos
  const activeRelevantes = useMemo(
    () => (Array.isArray(relevantesList) ? relevantesList.filter((r) => r.activo !== false) : []),
    [relevantesList]
  );

  const dc = {
    ...DEFAULT_PERSONALIZATION.dashboardCards,
    ...(personalization?.dashboardCards || {}),
  };

  const azulCan = canastillasData?.azul || { limpias: 0, sucias: 0 };
  const amarillaCan = canastillasData?.amarilla || { limpias: 0, sucias: 0 };

  const visibleModules = useMemo(
    () => layoutList.filter((m) => dc[m.id] !== false),
    [layoutList, dc]
  );

  const renderModuleCard = (modItem) => {
    const id = modItem.id;
    const isFocused = focusedModuleId === id;
    const isBlurred = focusedModuleId !== null && !isFocused;
    const isDragTarget = editMode && dragOverId === id && draggedId !== id;
    const spanClass = isFocused
      ? 'focused-center-bubble p-4 sm:p-6 ring-2 ring-oxxoRed shadow-2xl'
      : SPAN_CLASSES[modItem.span] || SPAN_CLASSES[3];

    const isExpandedModule =
      isFocused ||
      (id === 'avance' && (showMoreDemandaDash || isFocused)) ||
      (id === 'surtidores' && (showMorePlantillaDash || isFocused)) ||
      (id === 'faltante' && (showMoreFaltanteDash || isFocused)) ||
      (id === 'calendario' && (showFullCalendarDash || isFocused)) ||
      (id === 'cerradas' && (showMoreClosedDash || isFocused)) ||
      (id === 'aperturas' && (showMoreOpeningsDash || isFocused)) ||
      (id === 'productividadTop' && (showMoreProdTopDash || isFocused));

    const cardInlineStyle = isFocused
      ? { minHeight: '340px' }
      : isExpandedModule
      ? { minHeight: `${modItem.heightPx}px` }
      : { height: `${modItem.heightPx}px` };

    const wrapperClass = `relative rounded-xl border bg-white/90 dark:bg-slate-900/85 p-2.5 flex flex-col justify-between transition-all duration-200 overflow-hidden ${spanClass} ${
      isDragTarget
        ? 'border-2 border-dashed border-oxxoRed bg-red-50/50 dark:bg-red-950/30 scale-[1.01]'
        : editMode
        ? 'border-dashed border-2 border-slate-400 dark:border-slate-600 cursor-grab active:cursor-grabbing'
        : 'border-slate-200/80 dark:border-slate-800/80'
    } ${isFocused ? '' : isBlurred ? 'blur-sm opacity-35 pointer-events-none scale-[0.98]' : ''}`;

    // Barra superior de edición solo cuando editMode está activo (libera todo el ancho para los títulos)
    const editHeaderBar = editMode && (
      <div className="flex items-center justify-between gap-1 mb-1 pb-0.5 border-b border-dashed border-slate-300 dark:border-slate-700 text-[10px] font-extrabold text-slate-600 dark:text-slate-300 select-none shrink-0">
        <span className="inline-flex items-center gap-1">
          <GripVertical className="w-3.5 h-3.5 text-oxxoRed" />
          Arrastra para mover
        </span>
        <span className="font-mono text-oxxoRed">{modItem.span}/12 · {modItem.heightPx}px</span>
      </div>
    );

    // Botón de enfoque ubicado debajo de cada cuadro, abajo a la derecha
    const focusBottomBtn = (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleToggleFocusModule(id);
        }}
        title={isFocused ? 'Quitar enfoque' : 'Enfocar módulo'}
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold transition shrink-0 ${
          isFocused
            ? 'bg-oxxoRed text-white shadow-sm'
            : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-oxxoRed hover:text-white'
        }`}
      >
        {isFocused ? (
          <>
            <X className="w-3 h-3" />
            <span>Salir</span>
          </>
        ) : (
          <Focus className="w-3 h-3" />
        )}
      </button>
    );

    const resizeHandles = editMode && !isFocused && (
      <>
        <div
          onMouseDown={(e) => startResizeDrag(e, modItem, 'x')}
          onTouchStart={(e) => startResizeDrag(e, modItem, 'x')}
          title="Arrastra horizontalmente para cambiar el ancho"
          className="absolute top-2 bottom-4 right-0 w-2 cursor-ew-resize hover:bg-oxxoRed/40 rounded-r transition z-20"
        />
        <div
          onMouseDown={(e) => startResizeDrag(e, modItem, 'both')}
          onTouchStart={(e) => startResizeDrag(e, modItem, 'both')}
          title="Arrastra en diagonal para cambiar ancho y alto"
          className="absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize flex items-end justify-end p-0.5 text-oxxoRed hover:scale-125 transition z-30"
        >
          <svg viewBox="0 0 12 12" className="w-3 h-3 fill-current">
            <path d="M11 1v10H1L11 1z" />
          </svg>
        </div>
      </>
    );

    const dragProps = editMode
      ? {
          draggable: !resizingState,
          onDragStart: (e) => {
            setDraggedId(id);
            setDragOverId(id);
            if (e.dataTransfer) {
              e.dataTransfer.effectAllowed = 'move';
              e.dataTransfer.setData('text/plain', id);
            }
          },
          onDragOver: (e) => {
            e.preventDefault();
            if (dragOverId !== id) setDragOverId(id);
          },
          onDrop: (e) => {
            e.preventDefault();
            const src = draggedId || (e.dataTransfer ? e.dataTransfer.getData('text/plain') : '');
            handleDropReorder(src, id);
            setDraggedId(null);
            setDragOverId(null);
          },
          onDragEnd: () => {
            setDraggedId(null);
            setDragOverId(null);
          },
        }
      : {};

    if (id === 'avance') {
      return (
        <div key={id} style={cardInlineStyle} className={wrapperClass} {...dragProps}>
          {editHeaderBar}
          <div className="space-y-1.5 flex-1 flex flex-col justify-between overflow-y-auto pr-0.5">
            <div className="space-y-1.5">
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
                const surtTextColorClass =
                  pctNum < 25
                    ? 'text-red-600 dark:text-red-400'
                    : pctNum < 50
                    ? 'text-orange-600 dark:text-orange-400'
                    : pctNum < 75
                    ? 'text-amber-500 dark:text-amber-300'
                    : 'text-emerald-600 dark:text-emerald-400';

                const AreaIcon =
                  ar.key === 'cajas' ? Package : ar.key === 'refri' ? Snowflake : Layers;

                return (
                  <div
                    key={ar.key}
                    className="py-1 border-b last:border-b-0 border-slate-200/70 dark:border-slate-800/70 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <div
                        onClick={() => setSidebarTab('produccion')}
                        className="cursor-pointer flex items-center gap-1.5 truncate"
                      >
                        <AreaIcon
                          className={`w-4 h-4 text-oxxoRed shrink-0 ${
                            ar.key === 'cajas' ? 'ico-bounce' : ar.key === 'refri' ? 'ico-spin' : 'ico-float'
                          }`}
                        />
                        <span className="text-xs font-black uppercase tracking-wide text-slate-900 dark:text-white">
                          {ar.label}
                        </span>
                        <span className="text-xs font-black text-oxxoRed">
                          {(Number(ar.demanda) || 0).toLocaleString('es-MX')}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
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
                          className="w-16 px-1 py-0.2 text-[10px] font-mono font-extrabold text-right rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                        />
                        <span className="text-xs font-black text-slate-800 dark:text-slate-100">
                          {pctNum.toFixed(0)}%
                        </span>
                      </div>
                    </div>

                    <div className="relative h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500 theme-gradient-bar"
                        style={{ width: `${pctNum}%` }}
                      />
                    </div>

                    <div
                      onClick={() => setSidebarTab('produccion')}
                      className="cursor-pointer flex items-baseline justify-between gap-1.5"
                    >
                      <span className={`text-sm font-black tracking-tight animate-pulse ${surtTextColorClass}`}>
                        {ar.surtido.toLocaleString('es-MX')}
                      </span>
                      <span className="text-[10px] font-extrabold text-red-600 dark:text-red-400 shrink-0">
                        Rest: {(Number(ar.restante) || 0).toLocaleString('es-MX')}
                      </span>
                    </div>

                    {(showMoreDemandaDash || isFocused) && (
                      <div className="text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300 truncate">
                        Ruta: {ar.recentRoutes?.length > 0 ? ar.recentRoutes.slice(-3).join(' · ') : ar.currentRoute}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {isFocused && Array.isArray(productionData?.routes) && productionData.routes.length > 0 && (
              <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-800 dark:text-white">
                    Plan pintado por ruta ({productionData.routes.length} rutas)
                  </span>
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                    1er: Amarillo · 2do: Verde · 3er: Azul
                  </span>
                </div>
                <div className="overflow-x-auto max-h-64 rounded-lg border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-center border-collapse text-[11px]">
                    <thead className="bg-oxxoDark text-white sticky top-0">
                      <tr>
                        <th className="py-1.5 px-2.5 font-bold">Ruta</th>
                        <th className="py-1.5 px-2.5 font-bold">Cajas</th>
                        <th className="py-1.5 px-2.5 font-bold">Piezas</th>
                        <th className="py-1.5 px-2.5 font-bold">Refri</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {productionData.routes.map((rt) => {
                        const cellPaint = (shiftName, hexCode) => {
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
                          <tr key={rt.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                            <td className="py-1 px-2.5 font-mono font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                              {rt.ruta}
                            </td>
                            <td
                              style={cellPaint(rt.cajasShift, rt.cajasHex)}
                              className="py-1 px-2.5 font-mono whitespace-nowrap"
                            >
                              {Number(rt.cajas || 0).toLocaleString('es-MX')}
                            </td>
                            <td
                              style={cellPaint(rt.piezasShift, rt.piezasHex)}
                              className="py-1 px-2.5 font-mono whitespace-nowrap"
                            >
                              {Number(rt.piezas || 0).toLocaleString('es-MX')}
                            </td>
                            <td
                              style={cellPaint(rt.refriShift, rt.refriHex)}
                              className="py-1 px-2.5 font-mono whitespace-nowrap"
                            >
                              {Number(rt.refri || 0).toLocaleString('es-MX')}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/60 dark:border-slate-800/60 shrink-0">
              <button
                type="button"
                onClick={() => setShowMoreDemandaDash((prev) => !prev)}
                className="text-[10px] font-bold text-oxxoRed hover:underline"
              >
                {showMoreDemandaDash ? 'Mostrar menos' : 'Mostrar más'}
              </button>
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] text-slate-400">{formatLastUpdated(productionUpdatedAt)}</span>
                {focusBottomBtn}
              </div>
            </div>
          </div>
          {resizeHandles}
        </div>
      );
    }

    if (id === 'surtidores') {
      return (
        <div key={id} style={cardInlineStyle} className={wrapperClass} {...dragProps}>
          {editHeaderBar}
          <div className="space-y-1.5 flex-1 flex flex-col justify-between overflow-y-auto pr-0.5">
            <div>
              <div
                onClick={() => setSidebarTab('asistencia')}
                className="cursor-pointer pb-1.5 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center gap-2"
              >
                <Users className="w-4 h-4 text-emerald-600 shrink-0 ico-sway" />
                <span className="text-xs font-black uppercase tracking-wide text-slate-900 dark:text-white truncate">
                  Surtidores por área
                </span>
              </div>

              <div className="space-y-1 text-xs pt-1">
                {dashboardPlantillaStats.porAreaResumen.map((arInfo) => (
                  <div
                    key={`surt-area-${arInfo.area}`}
                    className="py-1 border-b last:border-b-0 border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-extrabold text-slate-800 dark:text-slate-100 text-xs">{arInfo.area}</div>
                      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                        {arInfo.pctAsistencia}% ·{' '}
                        <span className={arInfo.completo ? 'text-emerald-600' : 'text-red-600'}>
                          {arInfo.completo ? 'Completo' : 'Incompleto'}
                        </span>
                      </div>
                    </div>
                    <div className="text-xl font-black text-emerald-600">{arInfo.surtidoresCount}</div>
                  </div>
                ))}
              </div>

              {(showMorePlantillaDash || isFocused) && (
                <div className="pt-1.5 space-y-1.5 border-t border-slate-200/80 dark:border-slate-800/80 text-[11px]">
                  {dashboardPlantillaStats.porAreaResumen.map((arInfo) => (
                    <div key={`more-area-${arInfo.area}`} className="space-y-0.5">
                      <div className="text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300">{arInfo.area}</div>
                      {arInfo.otrosEquiposArea.map((eq) => (
                        <div key={`${arInfo.area}-${eq.equipo}`} className="flex items-center justify-between text-slate-700 dark:text-slate-200">
                          <span className="truncate">{eq.equipo}</span>
                          <span className="font-bold">{eq.count}</span>
                        </div>
                      ))}
                      {arInfo.ausentesArea.map((a) => (
                        <div key={a.id} className="flex items-center justify-between text-red-600 pl-1.5 border-l border-red-300">
                          <span className="truncate">{a.nombre}</span>
                          <span className="font-bold">{a.asistencia}</span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-1 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={() => setShowMorePlantillaDash((prev) => !prev)}
                className="text-[10px] font-bold text-oxxoRed hover:underline"
              >
                {showMorePlantillaDash ? 'Mostrar menos' : 'Mostrar más'}
              </button>
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] text-slate-400">Pase de lista</span>
                {focusBottomBtn}
              </div>
            </div>
          </div>
          {resizeHandles}
        </div>
      );
    }

    if (id === 'canastillas') {
      const renderCanastillaPie = (titleLabel, dataObj, accentColor) => {
        const cleanVal = Math.max(0, Number(dataObj?.limpias) || 0);
        const dirtyVal = Math.max(0, Number(dataObj?.sucias) || 0);
        const sumVal = cleanVal + dirtyVal;
        const cleanPct = sumVal > 0 ? Math.round((cleanVal / sumVal) * 100) : 0;
        const dirtyPct = sumVal > 0 ? Math.max(0, 100 - cleanPct) : 0;
        const pieBg =
          sumVal > 0
            ? `conic-gradient(var(--color-chart-start, #10b981) 0% ${cleanPct}%, var(--color-chart-end, #f59e0b) ${cleanPct}% 100%)`
            : 'conic-gradient(rgba(148, 163, 184, 0.35) 0% 100%)';

        return (
          <div className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-1.5 flex flex-col items-center justify-between gap-1 min-w-0">
            <div className="flex items-center justify-between w-full px-0.5">
              <span className="text-[10px] font-black uppercase truncate" style={{ color: accentColor }}>
                {titleLabel}
              </span>
              <span className="text-[10px] font-mono font-black text-slate-700 dark:text-slate-200">
                {sumVal.toLocaleString('es-MX')}
              </span>
            </div>

            <div
              className="relative w-14 h-14 rounded-full canastillas-pie-anim pie-theme-ring shrink-0 flex items-center justify-center shadow-inner"
              style={{ background: pieBg }}
              title={`${titleLabel}: Limpias ${cleanPct}% (${cleanVal}) · Sucias ${dirtyPct}% (${dirtyVal})`}
            >
              <div className="w-8 h-8 rounded-full bg-white dark:bg-slate-900 flex items-center justify-center shadow-xs">
                <span className="text-[9px] font-black font-mono text-slate-800 dark:text-slate-100">
                  {cleanPct}%
                </span>
              </div>
            </div>

            <div className="w-full space-y-0.5 text-[9px] font-mono">
              <div className="flex items-center justify-between">
                <span className="font-bold" style={{ color: 'var(--color-chart-start, #10b981)' }}>Limp.</span>
                <span className="font-black">{cleanVal.toLocaleString('es-MX')}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-bold" style={{ color: 'var(--color-chart-end, #d97706)' }}>Suc.</span>
                <span className="font-black">{dirtyVal.toLocaleString('es-MX')}</span>
              </div>
            </div>
          </div>
        );
      };

      return (
        <div key={id} style={cardInlineStyle} className={wrapperClass} {...dragProps}>
          {editHeaderBar}
          <div
            onClick={() => setSidebarTab('canastillas')}
            className="cursor-pointer space-y-1.5 flex-1 flex flex-col justify-between overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-1 border-b border-slate-200/80 dark:border-slate-800/80">
              <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wide text-slate-900 dark:text-white">
                <Package className="w-4 h-4 text-sky-600 shrink-0 ico-bounce" />
                Canastillas
              </span>
              <span className="text-xs font-black text-sky-600 dark:text-sky-400">
                {(Number(azulCan.limpias) + Number(azulCan.sucias) + Number(amarillaCan.limpias) + Number(amarillaCan.sucias)).toLocaleString('es-MX')}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 my-auto">
              {renderCanastillaPie('Azul', azulCan, '#0284c7')}
              {renderCanastillaPie('Amarilla', amarillaCan, '#d97706')}
            </div>

            <div className="pt-1 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between shrink-0">
              <span className="text-[9px] text-slate-400 truncate">
                {canastillasData?.sourceFile ? `Excel: ${canastillasData.sourceFile}` : 'Inventario'}
              </span>
              {focusBottomBtn}
            </div>
          </div>
          {resizeHandles}
        </div>
      );
    }

    if (id === 'faltante') {
      return (
        <div key={id} style={cardInlineStyle} className={wrapperClass} {...dragProps}>
          {editHeaderBar}
          <div className="space-y-2 flex-1 flex flex-col justify-between overflow-y-auto pr-0.5">
            <div onClick={() => setSidebarTab('faltante')} className="cursor-pointer space-y-1.5">
              <div className="flex items-center gap-1.5 pb-1.5 border-b border-slate-200/80 dark:border-slate-800/80">
                <AlertTriangle className="w-4 h-4 text-oxxoRed shrink-0 ico-breathe" />
                <span className="text-xs font-black uppercase tracking-wide text-slate-900 dark:text-white truncate">
                  Faltante operativo
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <div className="text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                  <span className={dashboardFaltanteInfo.selectedShiftLines > 50 ? 'text-red-600 animate-pulse' : ''}>
                    {dashboardFaltanteInfo.selectedShiftLines.toLocaleString('es-MX')}
                  </span>
                </div>
                <div className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                  Acumulado:{' '}
                  <span className="text-oxxoRed font-extrabold">
                    {dashboardFaltanteInfo.accumulated3Shifts.toLocaleString('es-MX')}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1 text-center">
                {[
                  { key: 'cajas', label: 'Cajas' },
                  { key: 'piezas', label: 'Piezas' },
                  { key: 'refri', label: 'Refri' },
                ].map((arBox) => (
                  <div
                    key={`dash-lne-ar-${arBox.key}`}
                    className="rounded px-1.5 py-0.5 border border-slate-200/70 dark:border-slate-800 bg-white/70 dark:bg-slate-950/40"
                  >
                    <div className="text-[9px] font-bold uppercase text-slate-400">{arBox.label}</div>
                    <div className="text-xs font-extrabold text-oxxoRed">
                      {(dashboardFaltanteInfo.areaBreakdown?.[arBox.key] || 0).toLocaleString('es-MX')}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {(showMoreFaltanteDash || isFocused) && (
              <div onClick={() => setSidebarTab('faltante')} className="cursor-pointer space-y-2 pt-2 border-t border-slate-200/70 dark:border-slate-800/70 text-xs">
                <div className="space-y-1">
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
                          <span className="font-bold">{u.total.toLocaleString('es-MX')}</span>
                        </div>
                      ))}
                      {showMoreUsersDash &&
                        (dashboardTopFaltante.remainingUsers || []).map((u, idx) => (
                          <div key={`rem-u-${idx}`} className="flex items-center justify-between text-slate-500">
                            <span className="truncate">{idx + 6}. {u.label}</span>
                            <span>{u.total.toLocaleString('es-MX')}</span>
                          </div>
                        ))}
                    </>
                  )}
                </div>

                <div className="space-y-1 pt-2 border-t border-slate-200/70 dark:border-slate-800/70">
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
                          <span className="font-mono font-bold">{idx + 1}. {it.label}</span>
                          {it.desc && <span className="ml-1 text-slate-500">· {it.desc}</span>}
                        </div>
                        <span className="font-bold text-oxxoRed shrink-0">{it.total.toLocaleString('es-MX')}</span>
                      </div>
                    ))
                  )}
                </div>

                <div className="space-y-1 pt-2 border-t border-slate-200/70 dark:border-slate-800/70">
                  <div className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase text-amber-600 dark:text-amber-400">
                    <Award className="w-3 h-3 text-amber-500 shrink-0" />
                    Top UDA (Total: {(dashboardTopFaltante.totalUda || 0).toLocaleString('es-MX')})
                  </div>
                  {(dashboardTopFaltante.topUda || []).length === 0 ? (
                    <div className="text-[11px] text-slate-400">Sin datos UDA</div>
                  ) : (
                    dashboardTopFaltante.topUda.map((uItem, idx) => (
                      <div key={`top-uda-${idx}`} className="flex items-center justify-between gap-2">
                        <span className="truncate font-mono font-bold text-slate-700 dark:text-slate-200">
                          {idx + 1}. {uItem.label}
                        </span>
                        <span className="font-bold text-amber-600 shrink-0">{uItem.total.toLocaleString('es-MX')}</span>
                      </div>
                    ))
                  )}
                </div>

                <div className="space-y-1 pt-2 border-t border-slate-200/70 dark:border-slate-800/70">
                  <div className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase text-sky-600 dark:text-sky-400">
                    <ListChecks className="w-3 h-3 text-sky-500 shrink-0" />
                    Top 3 posible UDA
                  </div>
                  {(dashboardTopFaltante.topPosibleUda || []).length === 0 ? (
                    <div className="text-[11px] text-slate-400">Sin datos Posible UDA</div>
                  ) : (
                    dashboardTopFaltante.topPosibleUda.map((pItem, idx) => (
                      <div key={`top-puda-${idx}`} className="flex items-center justify-between gap-2">
                        <span className="truncate font-mono font-bold text-slate-700 dark:text-slate-200">
                          {idx + 1}. {pItem.label}
                        </span>
                        <span className="font-bold text-sky-600 shrink-0">{pItem.total.toLocaleString('es-MX')}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            <div className="pt-1 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={() => setShowMoreFaltanteDash((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[10px] font-bold text-oxxoRed hover:underline"
              >
                {showMoreFaltanteDash ? (
                  <>
                    <ChevronUp className="w-3 h-3" />
                    <span>Mostrar menos</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3 h-3" />
                    <span>Mostrar más</span>
                  </>
                )}
              </button>
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] text-slate-400">{formatLastUpdated(dashboardFaltanteInfo.updatedAt)}</span>
                {focusBottomBtn}
              </div>
            </div>
          </div>
          {resizeHandles}
        </div>
      );
    }

    if (id === 'productividadTop') {
      return (
        <div key={id} style={cardInlineStyle} className={wrapperClass} {...dragProps}>
          {editHeaderBar}
          <div className="space-y-1.5 flex-1 flex flex-col justify-between overflow-y-auto pr-0.5">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800/80 pb-1.5 shrink-0">
              <div
                onClick={() => setSidebarTab('tendencia_productividad')}
                className="cursor-pointer flex items-center gap-1.5 min-w-0"
              >
                <TrendingUp className="w-4 h-4 text-emerald-600 shrink-0 ico-float" />
                <span className="text-xs font-black uppercase tracking-wide text-slate-900 dark:text-white truncate">
                  Tendencia productividad
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setProdViewMode((prev) => (prev === 'week' ? 'day' : 'week'));
                  }}
                  title="Cambiar entre acumulado semanal (Vie-Jue) y solo día en curso"
                  className="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-oxxoRed hover:text-white transition"
                >
                  {prodViewMode === 'week' ? 'Sem. Vie-Jue' : 'Día actual'}
                </button>
                {onOpenConfigSection && (
                  <button
                    type="button"
                    onClick={() => onOpenConfigSection('productividad')}
                    title="Configurar tabla de incentivos semanales"
                    className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 hover:text-oxxoRed shrink-0"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {!dashboardTopProductivity.latestDate ? (
              <div
                onClick={() => setSidebarTab('tendencia_productividad')}
                className="cursor-pointer py-3 text-center text-xs text-slate-400 my-auto"
              >
                Sin reporte cargado · Clic para subir Excel
              </div>
            ) : (
              <div className="space-y-1 text-xs overflow-y-auto">
                <div className="flex items-center justify-between gap-2 pb-1">
                  <div className={`grid flex-1 items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400 ${showIncentiveCol ? 'grid-cols-12' : 'grid-cols-12'}`}>
                    <span className={showIncentiveCol ? 'col-span-6' : 'col-span-8'}>Nombre</span>
                    <span className={showIncentiveCol ? 'col-span-3 text-right' : 'col-span-4 text-right'}>Piezas</span>
                    {showIncentiveCol && <span className="col-span-3 text-right">Incentivo</span>}
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowIncentiveCol((prev) => !prev);
                    }}
                    className="px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 text-[9px] text-slate-600 dark:text-slate-300 hover:border-oxxoRed shrink-0"
                  >
                    {showIncentiveCol ? 'Ocultar incentivo' : 'Ver incentivo'}
                  </button>
                </div>

                {dashboardTopProductivity.scopedList.length === 0 ? (
                  <div className="py-2 text-center text-slate-400">
                    Sin surtidores registrados
                  </div>
                ) : (
                  (showMoreProdTopDash || isFocused
                    ? dashboardTopProductivity.scopedList
                    : dashboardTopProductivity.scopedList.slice(0, 3)
                  ).map((pk, i) => {
                    const hasMedal = i < 3;
                    const medalEmoji = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : '';
                    const incText = pk.earned
                      ? pk.earned.reward
                      : pk.nextGoal
                      ? `Faltan ${(Number(pk.nextGoal.minQty) - pk.weeklyTotal).toLocaleString('es-MX')} p/${pk.nextGoal.reward}`
                      : '—';

                    return (
                      <div
                        key={pk.usuario}
                        className="grid grid-cols-12 items-center gap-2 py-1 px-2 rounded-lg border border-slate-200/70 dark:border-slate-800 bg-white/80 dark:bg-slate-950/50"
                      >
                        <div className={`flex items-center gap-1.5 truncate ${showIncentiveCol ? 'col-span-6' : 'col-span-8'}`}>
                          {hasMedal && (
                            <span className="medal-badge-anim text-sm shrink-0" aria-hidden="true">
                              {medalEmoji}
                            </span>
                          )}
                          <span className="text-slate-800 dark:text-slate-100 truncate">
                            {i + 1}. {pk.usuario}
                          </span>
                        </div>

                        <div className={`text-right font-mono text-emerald-600 truncate ${showIncentiveCol ? 'col-span-3' : 'col-span-4'}`}>
                          {pk.weeklyTotal.toLocaleString('es-MX')}
                        </div>

                        {showIncentiveCol && (
                          <div className="col-span-3 text-right text-[10px] text-slate-700 dark:text-slate-200 truncate">
                            {incText}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 dark:border-slate-800/60 text-[9px] text-slate-400 shrink-0">
              <div className="flex items-center gap-2">
                {dashboardTopProductivity.scopedList.length > 3 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowMoreProdTopDash((prev) => !prev);
                    }}
                    className="font-extrabold text-oxxoRed hover:underline"
                  >
                    {showMoreProdTopDash ? 'Mostrar menos' : `Mostrar más (${dashboardTopProductivity.scopedList.length - 3})`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSidebarTab('tendencia_productividad')}
                  className="font-bold text-slate-500 hover:text-oxxoRed hover:underline"
                >
                  Detalle
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="truncate">{dashboardTopProductivity.weekLabel || ''}</span>
                {focusBottomBtn}
              </div>
            </div>
          </div>
          {resizeHandles}
        </div>
      );
    }

    if (id === 'cerradas') {
      return (
        <div key={id} style={cardInlineStyle} className={wrapperClass} {...dragProps}>
          {editHeaderBar}
          <div className="space-y-1 flex-1 flex flex-col justify-between overflow-y-auto pr-0.5">
            <div onClick={() => setSidebarTab('tiendas')} className="cursor-pointer pb-1.5 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wide text-slate-900 dark:text-white">
                <Store className="w-4 h-4 text-oxxoRed shrink-0 ico-rock" />
                Tiendas cerradas
              </span>
              <span className="text-xl font-black text-oxxoRed">{dashboardStoresByShift.closedFiltered.length}</span>
            </div>
            <div className="overflow-y-auto divide-y divide-slate-200/50 dark:divide-slate-800/50 text-[11px] flex-1">
              {dashboardStoresByShift.closedFiltered.length === 0 ? (
                <div className="py-2 text-slate-400">Sin tiendas cerradas.</div>
              ) : (
                (showMoreClosedDash
                  ? dashboardStoresByShift.closedFiltered
                  : dashboardStoresByShift.closedFiltered.slice(0, 6)
                ).map((st) => (
                  <div key={st.id} className="py-1 flex items-center gap-1.5 truncate">
                    <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse shrink-0" />
                    <span className="font-mono font-bold text-slate-800 dark:text-slate-100">{st.retek || '—'}</span>
                    <span className="text-slate-600 dark:text-slate-300 truncate">{st.tienda || '—'}</span>
                  </div>
                ))
              )}
            </div>
            <div className="pt-1 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between shrink-0">
              {dashboardStoresByShift.closedFiltered.length > 6 ? (
                <button
                  type="button"
                  onClick={() => setShowMoreClosedDash((prev) => !prev)}
                  className="text-[10px] font-bold text-oxxoRed hover:underline"
                >
                  {showMoreClosedDash ? 'Mostrar menos' : 'Mostrar más'}
                </button>
              ) : (
                <span className="text-[9px] text-slate-400">{formatLastUpdated(storesUpdatedAt)}</span>
              )}
              {focusBottomBtn}
            </div>
          </div>
          {resizeHandles}
        </div>
      );
    }

    if (id === 'aperturas') {
      return (
        <div key={id} style={cardInlineStyle} className={wrapperClass} {...dragProps}>
          {editHeaderBar}
          <div className="space-y-1 flex-1 flex flex-col justify-between overflow-y-auto pr-0.5">
            <div onClick={() => setSidebarTab('tiendas')} className="cursor-pointer pb-1.5 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wide text-slate-900 dark:text-white">
                <DoorOpen className="w-4 h-4 text-emerald-600 shrink-0 ico-sway" />
                Aperturas pendientes
              </span>
              <span className="text-xl font-black text-emerald-600">{pendingOpenings.length}</span>
            </div>
            <div className="overflow-y-auto divide-y divide-slate-200/50 dark:divide-slate-800/50 text-[11px] flex-1">
              {pendingOpenings.length === 0 ? (
                <div className="py-2 text-slate-400">Sin aperturas pendientes.</div>
              ) : (
                (showMoreOpeningsDash ? pendingOpenings : pendingOpenings.slice(0, 6)).map((op) => {
                  const hasDays = typeof op.diasRestantesEntrega === 'number';
                  const isDayZero = hasDays && op.diasRestantesEntrega === 0;
                  const isUpcomingOrange = hasDays && op.diasRestantesEntrega > 0 && op.diasRestantesEntrega <= 3;
                  return (
                    <div
                      key={op.id}
                      className={`flex items-center justify-between gap-1.5 py-1 ${
                        isDayZero ? 'px-1.5 rounded bg-red-100/90 dark:bg-red-950/60 animate-pulse' : ''
                      }`}
                    >
                      <div className="truncate">
                        <span className="font-mono font-bold mr-1 text-slate-800 dark:text-slate-100">{op.retek || '—'}</span>
                        <span className="text-slate-600 dark:text-slate-300">{op.tienda || '—'}</span>
                      </div>
                      <span
                        className={`rounded font-mono font-extrabold px-1.5 py-0.2 text-[9px] shrink-0 ${
                          isDayZero
                            ? 'bg-red-600 text-white'
                            : isUpcomingOrange
                            ? 'bg-orange-500 text-white'
                            : 'bg-yellow-400 text-slate-900'
                        }`}
                      >
                        {hasDays ? (op.diasRestantesEntrega === 0 ? 'Día 0' : `${op.diasRestantesEntrega}d`) : 'Abrir'}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
            <div className="pt-1 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between shrink-0">
              {pendingOpenings.length > 6 ? (
                <button
                  type="button"
                  onClick={() => setShowMoreOpeningsDash((prev) => !prev)}
                  className="text-[10px] font-bold text-oxxoRed hover:underline"
                >
                  {showMoreOpeningsDash ? 'Mostrar menos' : 'Mostrar más'}
                </button>
              ) : (
                <span className="text-[9px] text-slate-400">{formatLastUpdated(storesUpdatedAt)}</span>
              )}
              {focusBottomBtn}
            </div>
          </div>
          {resizeHandles}
        </div>
      );
    }

    if (id === 'reintegros') {
      return (
        <div key={id} style={cardInlineStyle} className={wrapperClass} {...dragProps}>
          {editHeaderBar}
          <div
            onClick={() => setSidebarTab('reintegros')}
            className="cursor-pointer flex-1 flex flex-col justify-between space-y-1.5 overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800/80 pb-1.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wide text-slate-900 dark:text-white truncate">
                <RotateCcw className="w-4 h-4 text-amber-600 shrink-0 ico-spin" />
                Reintegrar
              </span>
              <span className="text-xl font-black text-amber-600">{dashboardReintegros.length}</span>
            </div>

            <div className="space-y-1 overflow-y-auto text-[11px] divide-y divide-slate-200/60 dark:divide-slate-800/60 flex-1">
              {dashboardReintegros.length === 0 ? (
                <div className="py-2 text-[10px] text-slate-400">Sin pendientes.</div>
              ) : (
                dashboardReintegros.slice(0, 5).map((rt) => (
                  <div key={rt.id} className="py-1 flex items-center justify-between gap-1">
                    <div className="truncate">
                      <span className="font-mono font-bold text-slate-800 dark:text-slate-100">
                        {rt.retek || rt.tienda || '—'}
                      </span>
                      <span className="ml-1 text-[9px] font-semibold text-amber-700 dark:text-amber-300">
                        {(() => {
                          const ar = rt.areas || {};
                          const missing = [
                            !ar.cajas ? 'Cajas' : null,
                            !ar.piezas ? 'Piezas' : null,
                            !ar.refri ? 'Refri' : null,
                          ].filter(Boolean);
                          return missing.length > 0 && missing.length < 3 ? `(${missing.join('/')})` : '';
                        })()}
                      </span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded font-mono text-[9px] font-extrabold shrink-0 ${
                        rt.elapsed.days >= 3
                          ? 'bg-red-600 text-white animate-pulse'
                          : rt.elapsed.days >= 1
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-sky-100 text-sky-800'
                      }`}
                    >
                      {rt.elapsed.label}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="pt-1 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-end shrink-0">
              {focusBottomBtn}
            </div>
          </div>
          {resizeHandles}
        </div>
      );
    }

    if (id === 'wow') {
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
      if (wowEmployees.length > 0) {
        const scopedWow = isGeneralWow
          ? wowEmployees
          : wowEmployees.filter((emp) => normalizeWowShift(emp.turnoWow || '1er Turno') === targetWowShift);
        if (scopedWow.length > 0) {
          const perEmp = scopedWow.map((emp) => {
            const m = computeEmployeeCompliancePct(emp, config.wowConfig);
            if (m.pctHabitos >= 100) wowCheckedCount += 1;
            if (m.pctAgenda >= 100) wowCheckedCount += 1;
            if (m.bbsCumplido) wowCheckedCount += 1;
            wowTotalChecks += 3;
            return m.cumplimientoPct;
          });
          wowTeamPct = (perEmp.reduce((acc, v) => acc + v, 0) / perEmp.length).toFixed(1);
        }
      }

      return (
        <div key={id} style={cardInlineStyle} className={wrapperClass} {...dragProps}>
          {editHeaderBar}
          <div
            onClick={() => setSidebarTab('wow')}
            className="cursor-pointer flex-1 flex flex-col justify-between"
          >
            <div className="flex items-center gap-1.5 pb-1.5 border-b border-slate-200/80 dark:border-slate-800/80">
              <Award className="w-4 h-4 text-emerald-600 shrink-0 ico-beat" />
              <span className="text-xs font-black uppercase tracking-wide text-slate-900 dark:text-white truncate">
                Cumplimiento WOW
              </span>
            </div>

            <div className="flex items-baseline justify-between my-auto">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {wowTotalChecks > 0 ? `${wowCheckedCount}/${wowTotalChecks} checks` : 'Hábitos · Agenda · BBS'}
              </span>
              <span className="text-3xl font-black tracking-tight text-emerald-600 dark:text-emerald-400">
                {wowTeamPct}%
              </span>
            </div>

            <div className="pt-1 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-end shrink-0">
              {focusBottomBtn}
            </div>
          </div>
          {resizeHandles}
        </div>
      );
    }

    if (id === 'calendario') {
      return (
        <div key={id} style={cardInlineStyle} className={wrapperClass} {...dragProps}>
          {editHeaderBar}
          <div className="space-y-1.5 flex-1 flex flex-col justify-between overflow-y-auto">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200/80 dark:border-slate-800/80 shrink-0">
              <div onClick={() => setSidebarTab('calendario')} className="cursor-pointer flex items-center gap-1.5 truncate">
                <Calendar className="w-4 h-4 text-oxxoRed shrink-0 ico-float" />
                <span className="text-xs font-black uppercase tracking-wide text-slate-900 dark:text-white truncate">
                  Calendario · {dashboardCalendarInfo.monthLabel}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowFullCalendarDash((prev) => !prev)}
                className="inline-flex items-center gap-0.5 text-[10px] font-bold text-oxxoRed hover:underline shrink-0"
              >
                {showFullCalendarDash ? (
                  <>
                    <ChevronUp className="w-3 h-3" />
                    <span>Mostrar menos</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3 h-3" />
                    <span>Mostrar más</span>
                  </>
                )}
              </button>
            </div>

            {!(showFullCalendarDash || isFocused) ? (
              <div className="grid grid-cols-7 gap-1 text-center text-xs">
                {dashboardCalendarInfo.weekDays.map((wd) => (
                  <div
                    key={wd.iso}
                    onClick={() => setSidebarTab('calendario')}
                    className={`cursor-pointer rounded-lg border p-1 flex flex-col justify-between min-h-[54px] ${
                      wd.isToday
                        ? 'border-oxxoRed bg-red-50/70 dark:bg-red-950/40 ring-1 ring-oxxoRed'
                        : wd.events.length > 0
                        ? 'border-emerald-400 bg-emerald-50/60 dark:bg-emerald-950/30'
                        : 'border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-950/40'
                    }`}
                  >
                    <div className="text-[9px] font-bold uppercase text-slate-400">{wd.dayName}</div>
                    <div className={`text-xs font-black font-mono ${wd.isToday ? 'text-oxxoRed' : 'text-slate-800 dark:text-slate-100'}`}>
                      {wd.dayNum}
                    </div>
                    <div className="space-y-0.5">
                      {wd.events.slice(0, 1).map((ev) => (
                        <div
                          key={ev.id}
                          title={`${ev.nombre} · ${ev.tema}`}
                          className="truncate text-[8px] font-extrabold px-1 rounded bg-emerald-600 text-white"
                        >
                          {ev.nombre.split(' ')[0]}
                        </div>
                      ))}
                      {wd.events.length > 1 && (
                        <div className="text-[8px] font-bold text-emerald-700">+{wd.events.length - 1}</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-1">
                <div className="grid grid-cols-7 gap-1 text-center text-[9px] font-extrabold uppercase text-slate-400">
                  {['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map((d) => (
                    <div key={d}>{d}</div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1 text-xs">
                  {dashboardCalendarInfo.monthCells.map((cell, idx) =>
                    !cell ? (
                      <div key={`cal-emp-${idx}`} className="min-h-[40px] rounded bg-slate-100/40 dark:bg-slate-950/20" />
                    ) : (
                      <div
                        key={cell.iso}
                        onClick={() => setSidebarTab('calendario')}
                        className={`cursor-pointer min-h-[40px] rounded border p-1 flex flex-col justify-between ${
                          cell.isToday
                            ? 'border-oxxoRed bg-red-50/70 dark:bg-red-950/40'
                            : cell.events.length > 0
                            ? 'border-emerald-400 bg-emerald-50/60 dark:bg-emerald-950/30'
                            : 'border-slate-200/70 dark:border-slate-800 bg-white/70 dark:bg-slate-950/40'
                        }`}
                      >
                        <span className="font-mono text-[9px] font-extrabold">{cell.day}</span>
                        {cell.events.length > 0 && (
                          <span className="truncate text-[8px] font-bold text-emerald-700 dark:text-emerald-300">
                            {cell.events.length} ev.
                          </span>
                        )}
                      </div>
                    )
                  )}
                </div>
              </div>
            )}

            <div className="pt-1 border-t border-slate-200/70 dark:border-slate-800/70 flex items-center justify-between gap-2 text-[10px] shrink-0">
              <div className="flex flex-wrap items-center gap-1 min-w-0">
                <span className="font-extrabold uppercase text-[9px] text-emerald-700 dark:text-emerald-400">
                  Vacaciones:
                </span>
                {dashboardCalendarInfo.upcomingVacations.length === 0 ? (
                  <span className="text-slate-400">Sin próximas registradas</span>
                ) : (
                  dashboardCalendarInfo.upcomingVacations.slice(0, 4).map((v) => (
                    <span
                      key={v.id}
                      className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200 font-bold text-[9px]"
                    >
                      <span>{v.nombre.split(' ')[0]}</span>
                      <span className="font-mono opacity-80">({v.date.slice(5)})</span>
                    </span>
                  ))
                )}
              </div>
              {focusBottomBtn}
            </div>
          </div>
          {resizeHandles}
        </div>
      );
    }

    if (id === 'cerveza') {
      return (
        <div key={id} style={cardInlineStyle} className={wrapperClass} {...dragProps}>
          {editHeaderBar}
          <div className="space-y-1 flex-1 flex flex-col justify-between overflow-y-auto">
            <div onClick={() => setSidebarTab('tiendas')} className="cursor-pointer pb-1.5 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wide text-slate-900 dark:text-white truncate">
                <Beer className="w-4 h-4 text-amber-500 shrink-0 ico-rock" />
                Sin cerveza
              </span>
              <span className="text-xl font-black text-amber-500">{dashboardStoresByShift.beerFiltered.length}</span>
            </div>
            <div className="overflow-y-auto divide-y divide-slate-200/50 dark:divide-slate-800/50 text-[10px] flex-1">
              {dashboardStoresByShift.beerFiltered.length === 0 ? (
                <div className="py-2 text-slate-400">Sin tiendas.</div>
              ) : (
                dashboardStoresByShift.beerFiltered.map((b) => (
                  <div key={b.id} className="py-1 flex items-center justify-between gap-1.5">
                    <div className="truncate text-slate-800 dark:text-slate-100">
                      <span className="font-mono font-bold mr-1">{b.retek || '—'}</span>
                      {b.tienda && (
                        <span className="text-slate-600 dark:text-slate-300">{b.tienda}</span>
                      )}
                    </div>
                    <span className="text-[9px] font-bold text-amber-700 dark:text-amber-300 shrink-0">
                      {b.estatus || ''}
                    </span>
                  </div>
                ))
              )}
            </div>
            <div className="pt-1 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-end shrink-0">
              {focusBottomBtn}
            </div>
          </div>
          {resizeHandles}
        </div>
      );
    }

    if (id === 'topFne') {
      return (
        <div key={id} style={cardInlineStyle} className={wrapperClass} {...dragProps}>
          {editHeaderBar}
          <div className="space-y-1 flex-1 flex flex-col justify-between overflow-y-auto">
            <div onClick={() => setSidebarTab('tiendas')} className="cursor-pointer pb-1.5 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wide text-slate-900 dark:text-white truncate">
                <Award className="w-4 h-4 text-oxxoRed shrink-0 ico-breathe" />
                TOP FNE
              </span>
              <span className="text-xl font-black text-oxxoRed">{dashboardStoresByShift.topFneFiltered.length}</span>
            </div>
            <div className="overflow-y-auto divide-y divide-slate-200/50 dark:divide-slate-800/50 text-[10px] flex-1">
              {dashboardStoresByShift.topFneFiltered.length === 0 ? (
                <div className="py-2 text-slate-400">Sin tiendas.</div>
              ) : (
                dashboardStoresByShift.topFneFiltered.map((fne) => (
                  <div key={fne.id} className="py-1 flex items-center justify-between gap-1.5">
                    <div className="truncate text-slate-800 dark:text-slate-100">
                      <span className="font-mono font-bold mr-1">{fne.retek || '—'}</span>
                      {fne.tienda && (
                        <span className="text-slate-600 dark:text-slate-300">{fne.tienda}</span>
                      )}
                    </div>
                    <span className="text-[9px] font-bold text-slate-600 dark:text-slate-300 shrink-0">
                      {fne.estatus || ''}
                    </span>
                  </div>
                ))
              )}
            </div>
            <div className="pt-1 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-end shrink-0">
              {focusBottomBtn}
            </div>
          </div>
          {resizeHandles}
        </div>
      );
    }

    return null;
  };

  return (
    <section className="space-y-2 relative">
      {/* Banner superior compacto de Relevantes + Botón Editar distribución */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {dc.relevantes ? (
          <div
            onClick={() => setSidebarTab('relevantes')}
            className={`cursor-pointer flex-1 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white/90 dark:bg-slate-900/85 px-3.5 py-1.5 shadow-sm flex flex-wrap items-center justify-between gap-2 hover:border-oxxoRed transition ${
              focusedModuleId ? 'blur-sm opacity-40 pointer-events-none' : ''
            }`}
          >
            <div className="flex items-center gap-1.5 shrink-0">
              <Megaphone className="w-4 h-4 text-oxxoRed ico-sway" />
              <span className="text-xs font-black uppercase tracking-wide text-slate-900 dark:text-white">
                Relevantes ({activeRelevantes.length})
              </span>
            </div>

            <div className="flex-1 flex flex-wrap items-center gap-1.5 min-w-0">
              {activeRelevantes.length === 0 ? (
                <span className="text-[11px] text-slate-400">
                  Sin temas relevantes activos · Clic para agregar
                </span>
              ) : (
                activeRelevantes.slice(0, 4).map((rel) => (
                  <div
                    key={rel.id}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold border ${
                      rel.prioridad === 'alta'
                        ? 'bg-red-50 dark:bg-red-950/60 border-red-400 text-red-800 dark:text-red-200 animate-pulse'
                        : rel.prioridad === 'media'
                        ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-400 text-amber-900 dark:text-amber-200'
                        : 'bg-sky-50 dark:bg-sky-950/50 border-sky-400 text-sky-900 dark:text-sky-200'
                    }`}
                  >
                    <span className="font-extrabold">{rel.titulo}</span>
                    {rel.detalle && (
                      <span className="font-normal opacity-80 truncate max-w-[160px]">
                        · {rel.detalle}
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1" />
        )}

        <div className="flex items-center gap-1.5 shrink-0">
          {focusedModuleId && (
            <button
              type="button"
              onClick={clearFocusAndCollapse}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-extrabold bg-oxxoRed text-white shadow-md"
            >
              <X className="w-3.5 h-3.5" />
              <span>Mostrar todos</span>
            </button>
          )}

          {editMode && (
            <button
              type="button"
              onClick={handleResetLayout}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-300"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restablecer</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setFocusedModuleId(null);
              setEditMode((prev) => !prev);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold transition shadow-sm ${
              editMode
                ? 'bg-emerald-600 text-white'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-800 hover:border-oxxoRed'
            }`}
          >
            {editMode ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Listo</span>
              </>
            ) : (
              <>
                <LayoutGrid className="w-3.5 h-3.5 text-oxxoRed" />
                <span>Editar</span>
              </>
            )}
          </button>
        </div>
      </div>

      {focusedModuleId && (
        <div
          onClick={clearFocusAndCollapse}
          className="fixed inset-0 bg-black/55 backdrop-blur-sm z-40"
        />
      )}

      {/* Rejilla modular ordenada (grid-flow-row-dense mantiene acomodo compacto sin huecos) */}
      <div
        ref={gridRef}
        className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 grid-flow-row-dense gap-2.5 items-stretch"
      >
        {visibleModules.map((mod) => renderModuleCard(mod))}
      </div>
    </section>
  );
}
