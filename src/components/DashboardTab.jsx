import React, { useState, useMemo } from 'react';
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
  Sparkles,
  Clock,
  Sliders,
} from 'lucide-react';
import { normalizeWowShift, computeEmployeeCompliancePct } from '../utils/wowMetrics';
import { WORK_AREAS, DEFAULT_PERSONALIZATION, TRIPULACION_SHIFTS, DEFAULT_INCENTIVE_TIERS } from '../config/defaults';
import { useSyncedState } from '../data/useSyncedState';
import { KEYS, opts } from '../data/storageKeys';
import { DEFAULT_SHIFTS_CONFIG, getShiftFromDate } from '../utils/shiftUtils';
import { summarizeShifts, matchesShiftKey } from '../utils/shiftReports';
import { calcElapsedFromDate } from '../utils/reintegrosProcessor';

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
  productionData,
  productionUpdatedAt,
  productivityUploads,
  reintegroData,
  relevantesList,
  setManualGoalsByShift,
  setSidebarTab,
  shiftsConfig,
  staffList,
  storesData,
  storesUpdatedAt,
  teamsByArea,
  topFneStores,
  wowEmployees,
}) {
  const [crewChoice, setCrewChoice] = useSyncedState(KEYS.dashboardCrew.key, 'auto', {
    ...opts(KEYS.dashboardCrew),
    normalize: (v) => (typeof v === 'string' && v ? v : 'auto'),
  });
  const crewOptions = useMemo(
    () => [...new Set([...TRIPULACION_SHIFTS, ...(staffList || []).map((m) => m.turno).filter(Boolean)])],
    [staffList]
  );

  // Estados de expandir / minimizar tarjetas del Dashboard
  const [showMorePlantillaDash, setShowMorePlantillaDash] = useState(false);
  const [showMoreUsersDash, setShowMoreUsersDash] = useState(false);
  const [showMoreDemandaDash, setShowMoreDemandaDash] = useState(false);
  const [showMoreClosedDash, setShowMoreClosedDash] = useState(false);
  const [showMoreOpeningsDash, setShowMoreOpeningsDash] = useState(false);
  // Faltante operativo minimizado por defecto con botón Mostrar más
  const [showMoreFaltanteDash, setShowMoreFaltanteDash] = useState(false);
  // Calendario semanal en curso con botón Mostrar más para ver mes completo
  const [showFullCalendarDash, setShowFullCalendarDash] = useState(false);
  // Filtro de tripulación en productividad TOP
  const [prodCrewFilter, setProdCrewFilter] = useState('TODAS');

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
          : Number(productionData?.planTotals?.[ar.key]) ||
            t1Val + t2Val + t3Val;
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
        scopeLabel: 'General',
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
      scopeLabel: activeShift?.shortLabel || activeShift?.id || 'Turno',
    };
  }, [activeShift, history, activeHistoryId, lneUpdatedAt, shiftsConfig, config]);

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

    return {
      closedFiltered,
      openingsFiltered,
      beerFiltered,
      topFneFiltered,
    };
  }, [storesData, beerStores, topFneStores, activeShift, shiftsConfig]);

  const pendingOpenings = dashboardStoresByShift.openingsFiltered;

  const dashboardPlantillaStats = useMemo(() => {
    const isGeneral = Boolean(activeShift?.isGeneral);
    const shiftIdx = (shiftsConfig || DEFAULT_SHIFTS_CONFIG).findIndex(
      (s) => s.id === activeShift?.id
    );
    const autoCrew =
      shiftIdx === 1
        ? 'Tripulacion B'
        : shiftIdx === 2
        ? 'Tripulacion C'
        : 'Tripulacion A';
    const manualCrew = crewChoice !== 'auto' && crewChoice !== 'all' ? crewChoice : null;
    const targetCrew = manualCrew || autoCrew;
    const showAllCrews = crewChoice === 'all' || (crewChoice === 'auto' && isGeneral);

    const scopedStaff = (staffList || []).filter((m) =>
      showAllCrews ? true : (m.turno || 'Tripulacion A') === targetCrew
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
      crewLabel: showAllCrews ? 'Todas' : targetCrew,
    };
  }, [staffList, teamsByArea, activeShift, shiftsConfig, crewChoice]);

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

  // TOP Surtidores por Tripulación + Cálculo de Incentivo alcanzado
  const dashboardTopProductivity = useMemo(() => {
    const latestDay = Array.isArray(productivityUploads) && productivityUploads.length > 0
      ? productivityUploads[0]
      : null;
    const tiers = (
      Array.isArray(config?.productivityConfig?.incentiveTiers) &&
      config.productivityConfig.incentiveTiers.length > 0
        ? config.productivityConfig.incentiveTiers
        : DEFAULT_INCENTIVE_TIERS
    )
      .slice()
      .sort((a, b) => Number(a.minQty) - Number(b.minQty));

    if (!latestDay || !Array.isArray(latestDay.pickers)) {
      return { latestDate: '', tiers, byCrew: {}, allTop: [] };
    }

    // Mapear nombre/nómina de personal a su tripulación
    const staffCrewMap = new Map();
    for (const s of staffList || []) {
      const nKey = String(s.nombre || '').trim().toLowerCase();
      const idKey = String(s.nomina || '').trim().toLowerCase();
      const crew = s.turno || 'Tripulacion A';
      if (nKey) staffCrewMap.set(nKey, crew);
      if (idKey) staffCrewMap.set(idKey, crew);
    }

    const evaluateIncentive = (qty) => {
      let achieved = null;
      let nextTier = null;
      for (const t of tiers) {
        if (qty >= Number(t.minQty || 0)) {
          achieved = t;
        } else if (!nextTier) {
          nextTier = t;
        }
      }
      return { achieved, nextTier };
    };

    const enriched = latestDay.pickers.map((pk) => {
      const rawName = String(pk.usuario || '').trim();
      const low = rawName.toLowerCase();
      let crew = staffCrewMap.get(low) || '';
      if (!crew) {
        for (const [k, v] of staffCrewMap.entries()) {
          if (k.length >= 4 && (low.includes(k) || k.includes(low))) {
            crew = v;
            break;
          }
        }
      }
      if (!crew) crew = 'Sin asignar';
      const total = Number(pk.total) || 0;
      const { achieved, nextTier } = evaluateIncentive(total);
      return {
        id: pk.id,
        usuario: rawName,
        crew,
        total,
        average: Number(pk.average) || 0,
        achieved,
        nextTier,
      };
    });

    const byCrew = {};
    for (const tr of TRIPULACION_SHIFTS) {
      byCrew[tr] = enriched
        .filter((x) => x.crew === tr)
        .sort((a, b) => b.total - a.total)
        .slice(0, 3);
    }
    const allTop = [...enriched].sort((a, b) => b.total - a.total).slice(0, 6);

    return {
      latestDate: latestDay.date || '',
      tiers,
      byCrew,
      allTop,
    };
  }, [productivityUploads, staffList, config]);

  // Calendario: semana en curso + próximas vacaciones + vista mensual completa
  const dashboardCalendarInfo = useMemo(() => {
    const now = new Date();
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const fmtIso = (d) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
    const todayIso = fmtIso(todayMidnight);

    // Semana en curso (Domingo a Sábado)
    const dow = todayMidnight.getDay();
    const weekStart = new Date(todayMidnight.getFullYear(), todayMidnight.getMonth(), todayMidnight.getDate() - dow);
    const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const weekDays = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + i);
      const iso = fmtIso(d);
      const events = (leaveCalendar || []).filter((ev) => ev.date === iso);
      weekDays.push({
        iso,
        dayNum: d.getDate(),
        dayName: dayNames[i],
        isToday: iso === todayIso,
        events,
      });
    }

    // Próximas vacaciones (próximos 30 días)
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    const upcomingVacations = (leaveCalendar || [])
      .filter((ev) => {
        const [y, m, d] = String(ev.date || '').split('-').map(Number);
        if (!y || !m || !d) return false;
        const dt = new Date(y, m - 1, d).getTime();
        return dt >= todayMidnight.getTime() && dt <= todayMidnight.getTime() + thirtyDaysMs;
      })
      .sort((a, b) => String(a.date).localeCompare(String(b.date)));

    // Cuadrícula mes actual para "Mostrar más"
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
        events: (leaveCalendar || []).filter((ev) => ev.date === iso),
      });
    }

    const monthLabel = todayMidnight.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
    return { weekDays, upcomingVacations, monthCells, monthLabel };
  }, [leaveCalendar]);

  // Tiendas pendientes por reintegrar enriquecidas con tiempo transcurrido
  const dashboardReintegros = useMemo(() => {
    const rows = Array.isArray(reintegroData?.rows) ? reintegroData.rows : [];
    return rows
      .filter((r) => String(r.estatus || 'PENDIENTE').toUpperCase() !== 'REINTEGRADA')
      .map((r) => ({
        ...r,
        elapsed: calcElapsedFromDate(r.fechaPendiente, r.horaPendiente),
      }))
      .sort((a, b) => (b.elapsed.hours || 0) - (a.elapsed.hours || 0));
  }, [reintegroData]);

  // Temas relevantes activos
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

  return (
    <section className="space-y-3">
      {/* Banner superior de Temas Relevantes de Coordinación */}
      {dc.relevantes && (
        <div
          onClick={() => setSidebarTab('relevantes')}
          className="cursor-pointer rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white/85 dark:bg-slate-900/80 px-4 py-2.5 shadow-sm flex flex-wrap items-center justify-between gap-3 hover:border-oxxoRed transition"
        >
          <div className="flex items-center gap-2 shrink-0">
            <Megaphone className="w-4 h-4 text-oxxoRed ico-beat" />
            <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">
              Relevantes ({activeRelevantes.length})
            </span>
          </div>

          <div className="flex-1 flex flex-wrap items-center gap-2 min-w-0">
            {activeRelevantes.length === 0 ? (
              <span className="text-xs text-slate-400">
                Sin temas relevantes activos · Clic para agregar en Coordinación
              </span>
            ) : (
              activeRelevantes.slice(0, 4).map((rel) => (
                <div
                  key={rel.id}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${
                    rel.prioridad === 'alta'
                      ? 'bg-red-50 dark:bg-red-950/60 border-red-400 text-red-800 dark:text-red-200 animate-pulse'
                      : rel.prioridad === 'media'
                      ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-400 text-amber-900 dark:text-amber-200'
                      : 'bg-sky-50 dark:bg-sky-950/50 border-sky-400 text-sky-900 dark:text-sky-200'
                  }`}
                >
                  <span className="font-extrabold">{rel.titulo}</span>
                  {rel.detalle && (
                    <span className="font-normal opacity-80 truncate max-w-[180px]">
                      · {rel.detalle}
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Rejilla principal de 12 columnas */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3 items-start">
        {/* COLUMNA 1 (3 cols): Avance de producción + Surtidores por área */}
        {(dc.avance || dc.surtidores) && (
          <div className="xl:col-span-3 flex flex-col gap-3">
            {dc.avance && (
              <div className="bg-white/60 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800/80 p-2.5 flex flex-col justify-between space-y-1.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 xl:grid-cols-1 gap-2.5">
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
                        className="py-2 px-1.5 border-b last:border-b-0 border-slate-200/70 dark:border-slate-800/70 flex flex-col justify-between space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div
                            onClick={() => setSidebarTab('produccion')}
                            className="cursor-pointer flex items-center gap-1.5 truncate"
                          >
                            <AreaIcon
                              className={`w-3.5 h-3.5 text-oxxoRed shrink-0 ${
                                ar.key === 'cajas' ? 'ico-bounce' : ar.key === 'refri' ? 'ico-spin' : 'ico-float'
                              }`}
                            />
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
                            className="h-full rounded-full transition-all duration-500 theme-gradient-bar"
                            style={{ width: `${pctNum}%` }}
                          />
                        </div>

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

            {dc.surtidores && (
              <div className="flex flex-col justify-between space-y-2 bg-white/60 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800/80 p-2.5">
                <div className="space-y-2">
                  <div
                    onClick={() => setSidebarTab('asistencia')}
                    className="cursor-pointer pb-1.5 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between"
                  >
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      <Users className="w-3.5 h-3.5 text-emerald-600 shrink-0 ico-beat" />
                      Surtidores por área
                    </span>
                    <select
                      aria-label="Tripulación para la asistencia"
                      value={crewChoice}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => setCrewChoice(e.target.value)}
                      className="max-w-[9.5rem] text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-white/80 dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 rounded-md px-1.5 py-0.5 cursor-pointer"
                    >
                      <option value="auto">Automática</option>
                      {crewOptions.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                      <option value="all">Todas</option>
                    </select>
                  </div>

                  <div className="space-y-1.5 text-xs">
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
                        <div className="text-2xl font-black text-emerald-600">
                          {arInfo.surtidoresCount}
                        </div>
                      </div>
                    ))}
                  </div>

                  {showMorePlantillaDash && (
                    <div className="pt-2 space-y-2 border-t border-slate-200/80 dark:border-slate-800/80 text-xs">
                      {dashboardPlantillaStats.porAreaResumen.map((arInfo) => (
                        <div key={`more-area-${arInfo.area}`} className="space-y-1">
                          <div className="text-[10px] font-extrabold uppercase text-slate-600 dark:text-slate-300">
                            {arInfo.area} ({arInfo.pctAsistencia}% · {arInfo.completo ? 'Completo' : 'Incompleto'})
                          </div>
                          {arInfo.otrosEquiposArea.map((eq) => (
                            <div key={`${arInfo.area}-${eq.equipo}`} className="flex items-center justify-between py-0.5 text-slate-700 dark:text-slate-200">
                              <span className="truncate">{eq.equipo}</span>
                              <span className="font-bold">{eq.count}</span>
                            </div>
                          ))}
                          {arInfo.ausentesArea.length > 0 && (
                            <div className="space-y-0.5 pl-2 border-l border-red-300">
                              {arInfo.ausentesArea.map((a) => (
                                <div key={a.id} className="flex items-center justify-between text-[11px] text-red-600">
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

                <div className="pt-1.5 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between">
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
            )}

            {/* Inventario de Canastillas (Azul / Amarilla) */}
            {dc.canastillas && (
              <div
                onClick={() => setSidebarTab('canastillas')}
                className="cursor-pointer bg-white/60 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800/80 p-3 space-y-2.5 hover:border-oxxoRed transition"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    <Package className="w-3.5 h-3.5 text-sky-600 shrink-0 ico-bounce" />
                    Canastillas
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">
                    Total: {(Number(azulCan.limpias) + Number(azulCan.sucias) + Number(amarillaCan.limpias) + Number(amarillaCan.sucias)).toLocaleString('es-MX')}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg border border-sky-300/70 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/30 p-2 space-y-1">
                    <div className="text-[10px] font-black uppercase text-sky-700 dark:text-sky-300">
                      Azul
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-emerald-700 dark:text-emerald-400 font-bold">Limpias:</span>
                      <span className="font-mono font-black">{Number(azulCan.limpias || 0).toLocaleString('es-MX')}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-amber-700 dark:text-amber-400 font-bold">Sucias:</span>
                      <span className="font-mono font-black">{Number(azulCan.sucias || 0).toLocaleString('es-MX')}</span>
                    </div>
                  </div>

                  <div className="rounded-lg border border-amber-300/70 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-2 space-y-1">
                    <div className="text-[10px] font-black uppercase text-amber-700 dark:text-amber-300">
                      Amarilla
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-emerald-700 dark:text-emerald-400 font-bold">Limpias:</span>
                      <span className="font-mono font-black">{Number(amarillaCan.limpias || 0).toLocaleString('es-MX')}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-amber-700 dark:text-amber-400 font-bold">Sucias:</span>
                      <span className="font-mono font-black">{Number(amarillaCan.sucias || 0).toLocaleString('es-MX')}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* COLUMNA 2 (3 cols): Faltante operativo (Minimizable) + Tendencia productividad TOP surtidores e incentivos */}
        {(dc.faltante || dc.productividadTop) && (
          <div className="xl:col-span-3 flex flex-col gap-3">
            {dc.faltante && (
              <div className="bg-white/60 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800/80 p-3 space-y-2.5">
                <div
                  onClick={() => setSidebarTab('faltante')}
                  className="cursor-pointer space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <AlertTriangle className="w-3.5 h-3.5 text-oxxoRed shrink-0 ico-beat" />
                      Faltante operativo
                    </span>
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-oxxoDark text-white">
                      {dashboardFaltanteInfo.scopeLabel}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between gap-2">
                    <div className="text-3xl md:text-4xl font-black tracking-tight text-slate-900 dark:text-white">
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
                    <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                      3 turnos:{' '}
                      <span className="text-oxxoRed font-extrabold">
                        {dashboardFaltanteInfo.accumulated3Shifts.toLocaleString('es-MX')}
                      </span>
                    </div>
                  </div>

                  {/* Desglose compacto por área */}
                  <div className="grid grid-cols-3 gap-1.5 text-center">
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
                          {(dashboardFaltanteInfo.areaBreakdown?.[arBox.key] || 0).toLocaleString('es-MX')}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Sección expandible con botón Mostrar más */}
                {showMoreFaltanteDash && (
                  <div
                    onClick={() => setSidebarTab('faltante')}
                    className="cursor-pointer space-y-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-800/70 text-xs"
                  >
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
                            {showMoreUsersDash ? 'Menos' : 'Todos'}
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

                <div className="pt-1.5 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setShowMoreFaltanteDash((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-oxxoRed hover:underline"
                  >
                    {showMoreFaltanteDash ? (
                      <>
                        <ChevronUp className="w-3.5 h-3.5" />
                        <span>Mostrar menos</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-3.5 h-3.5" />
                        <span>Mostrar más (Tops y UDA)</span>
                      </>
                    )}
                  </button>
                  <span className="text-[10px] text-slate-400">
                    {formatLastUpdated(dashboardFaltanteInfo.updatedAt)}
                  </span>
                </div>
              </div>
            )}

            {/* Tendencia de Productividad · TOP Surtidores por Tripulación + Incentivos */}
            {dc.productividadTop && (
              <div className="bg-white/60 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800/80 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2 border-b border-slate-200/70 dark:border-slate-800/70 pb-2">
                  <div
                    onClick={() => setSidebarTab('tendencia_productividad')}
                    className="cursor-pointer flex items-center gap-1.5 min-w-0"
                  >
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-600 shrink-0 ico-beat" />
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200 truncate">
                      TOP Productividad
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <select
                      value={prodCrewFilter}
                      onChange={(e) => setProdCrewFilter(e.target.value)}
                      className="text-[10px] font-bold rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-0.5"
                    >
                      <option value="TODAS">Por tripulación</option>
                      {TRIPULACION_SHIFTS.map((tr) => (
                        <option key={tr} value={tr}>{tr}</option>
                      ))}
                    </select>
                    {onOpenConfigSection && (
                      <button
                        type="button"
                        onClick={() => onOpenConfigSection('productividad')}
                        title="Configurar metas de incentivo"
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 hover:text-oxxoRed"
                      >
                        <Sliders className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Leyenda compacta de metas de incentivo configuradas */}
                <div className="flex flex-wrap items-center gap-1 text-[10px]">
                  {dashboardTopProductivity.tiers.map((t) => (
                    <span
                      key={t.id}
                      className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300/70 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 font-bold"
                    >
                      {t.label}: ≥{Number(t.minQty).toLocaleString('es-MX')} ({t.reward})
                    </span>
                  ))}
                </div>

                {!dashboardTopProductivity.latestDate ? (
                  <div
                    onClick={() => setSidebarTab('tendencia_productividad')}
                    className="cursor-pointer py-4 text-center text-xs text-slate-400"
                  >
                    Sin reporte de productividad cargado · Clic para subir Excel
                  </div>
                ) : prodCrewFilter === 'TODAS' ? (
                  <div className="space-y-2.5 text-xs">
                    {TRIPULACION_SHIFTS.map((tr) => {
                      const list = dashboardTopProductivity.byCrew[tr] || [];
                      return (
                        <div key={`top-crew-${tr}`} className="space-y-1">
                          <div className="text-[10px] font-black uppercase text-oxxoRed">
                            {tr}
                          </div>
                          {list.length === 0 ? (
                            <div className="text-[11px] text-slate-400">Sin registros en esta tripulación</div>
                          ) : (
                            list.map((pk, i) => (
                              <div
                                key={pk.id}
                                className="flex items-center justify-between gap-2 py-1 px-2 rounded-lg bg-white/80 dark:bg-slate-950/50 border border-slate-200/70 dark:border-slate-800"
                              >
                                <div className="truncate">
                                  <span className="font-extrabold text-slate-800 dark:text-slate-100">
                                    {i + 1}. {pk.usuario}
                                  </span>
                                  {pk.achieved ? (
                                    <span className="ml-1.5 inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-emerald-600 text-white text-[9px] font-extrabold">
                                      <Sparkles className="w-2.5 h-2.5" />
                                      {pk.achieved.label} ({pk.achieved.reward})
                                    </span>
                                  ) : pk.nextTier ? (
                                    <span className="ml-1.5 text-[9px] font-semibold text-slate-400">
                                      Faltan {(Number(pk.nextTier.minQty) - pk.total).toLocaleString('es-MX')} p/{pk.nextTier.label}
                                    </span>
                                  ) : null}
                                </div>
                                <span className="font-mono font-black text-emerald-600 shrink-0">
                                  {pk.total.toLocaleString('es-MX')}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-1.5 text-xs">
                    {(dashboardTopProductivity.byCrew[prodCrewFilter] || []).map((pk, i) => (
                      <div
                        key={pk.id}
                        className="flex items-center justify-between gap-2 py-1.5 px-2 rounded-lg bg-white/80 dark:bg-slate-950/50 border border-slate-200/70 dark:border-slate-800"
                      >
                        <div className="truncate">
                          <span className="font-extrabold text-slate-800 dark:text-slate-100">
                            {i + 1}. {pk.usuario}
                          </span>
                          {pk.achieved && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-extrabold">
                              {pk.achieved.label} · {pk.achieved.reward}
                            </span>
                          )}
                        </div>
                        <span className="font-mono font-black text-emerald-600 shrink-0">
                          {pk.total.toLocaleString('es-MX')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 dark:border-slate-800/60 text-[10px] text-slate-400">
                  <button
                    type="button"
                    onClick={() => setSidebarTab('tendencia_productividad')}
                    className="font-bold text-oxxoRed hover:underline"
                  >
                    Ver análisis completo
                  </button>
                  <span>{dashboardTopProductivity.latestDate ? `Corte: ${dashboardTopProductivity.latestDate}` : ''}</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* COLUMNA 3 (6 cols): Tiendas cerradas, Aperturas, Reintegros, Calendario semanal, WOW, Cerveza y TOP FNE */}
        <div className="xl:col-span-6 flex flex-col gap-3">
          {/* Fila 1: Tiendas cerradas y Aperturas pendientes */}
          {(dc.cerradas || dc.aperturas) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {dc.cerradas && (
                <div className="bg-white/60 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800/80 p-2.5 flex flex-col justify-between space-y-1.5">
                  <div
                    onClick={() => setSidebarTab('tiendas')}
                    className="cursor-pointer pb-2 border-b border-slate-200/80 dark:border-slate-800/80"
                  >
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <Store className="w-3.5 h-3.5 text-oxxoRed shrink-0 ico-beat" />
                      Tiendas cerradas
                    </span>
                    <div className="text-3xl font-extrabold text-oxxoRed mt-0.5">
                      {dashboardStoresByShift.closedFiltered.length}
                    </div>
                    <p className="text-[10px] text-slate-400">{formatLastUpdated(storesUpdatedAt)}</p>
                  </div>
                  <div className="overflow-y-auto max-h-36 divide-y divide-slate-200/50 dark:divide-slate-800/50 text-[11px]">
                    {dashboardStoresByShift.closedFiltered.length === 0 ? (
                      <div className="py-3 text-slate-400">Sin tiendas cerradas.</div>
                    ) : (
                      (showMoreClosedDash
                        ? dashboardStoresByShift.closedFiltered
                        : dashboardStoresByShift.closedFiltered.slice(0, 6)
                      ).map((st) => (
                        <div key={st.id} className="py-1.5 flex items-center gap-2 truncate">
                          <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse shrink-0" />
                          <span className="font-mono font-bold text-slate-800 dark:text-slate-100">{st.retek || '—'}</span>
                          <span className="text-slate-600 dark:text-slate-300 truncate">{st.tienda || '—'}</span>
                        </div>
                      ))
                    )}
                  </div>
                  {dashboardStoresByShift.closedFiltered.length > 6 && (
                    <button
                      type="button"
                      onClick={() => setShowMoreClosedDash((prev) => !prev)}
                      className="text-[11px] font-bold text-oxxoRed hover:underline text-left pt-1"
                    >
                      {showMoreClosedDash ? 'Ver menos' : `Ver más (${dashboardStoresByShift.closedFiltered.length - 6} más)`}
                    </button>
                  )}
                </div>
              )}

              {dc.aperturas && (
                <div className="bg-white/60 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800/80 p-2.5 flex flex-col justify-between space-y-1.5">
                  <div
                    onClick={() => setSidebarTab('tiendas')}
                    className="cursor-pointer pb-2 border-b border-slate-200/80 dark:border-slate-800/80"
                  >
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <DoorOpen className="w-3.5 h-3.5 text-emerald-600 shrink-0 ico-beat" />
                      Aperturas pendientes
                    </span>
                    <div className="text-3xl font-extrabold text-emerald-600 mt-0.5">
                      {pendingOpenings.length}
                    </div>
                    <p className="text-[10px] text-slate-400">{formatLastUpdated(storesUpdatedAt)}</p>
                  </div>
                  <div className="overflow-y-auto max-h-36 divide-y divide-slate-200/50 dark:divide-slate-800/50 text-[11px]">
                    {pendingOpenings.length === 0 ? (
                      <div className="py-3 text-slate-400">Sin aperturas pendientes.</div>
                    ) : (
                      (showMoreOpeningsDash ? pendingOpenings : pendingOpenings.slice(0, 6)).map((op) => {
                        const hasDays = typeof op.diasRestantesEntrega === 'number';
                        const isDayZero = hasDays && op.diasRestantesEntrega === 0;
                        const isUpcomingOrange = hasDays && op.diasRestantesEntrega > 0 && op.diasRestantesEntrega <= 3;
                        return (
                          <div
                            key={op.id}
                            className={`flex items-center justify-between gap-2 py-1.5 ${
                              isDayZero ? 'px-2 rounded bg-red-100/90 dark:bg-red-950/60 animate-pulse' : ''
                            }`}
                          >
                            <div className="truncate">
                              <span className="font-mono font-bold mr-1.5 text-slate-800 dark:text-slate-100">{op.retek || '—'}</span>
                              <span className="text-slate-600 dark:text-slate-300">{op.tienda || '—'}</span>
                            </div>
                            <span
                              className={`rounded font-mono font-extrabold px-2 py-0.5 text-[10px] shrink-0 ${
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
                  {pendingOpenings.length > 6 && (
                    <button
                      type="button"
                      onClick={() => setShowMoreOpeningsDash((prev) => !prev)}
                      className="text-[11px] font-bold text-oxxoRed hover:underline text-left pt-1"
                    >
                      {showMoreOpeningsDash ? 'Ver menos' : `Ver más (${pendingOpenings.length - 6} más)`}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Fila 2: Tiendas pendientes por reintegrar + Cumplimiento WOW */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {dc.reintegros && (
              <div
                onClick={() => setSidebarTab('reintegros')}
                className="cursor-pointer bg-white/60 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800/80 p-3 flex flex-col justify-between space-y-2 hover:border-oxxoRed transition"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    <RotateCcw className="w-3.5 h-3.5 text-amber-600 shrink-0 ico-spin" />
                    Pendientes por reintegrar
                  </span>
                  <span className="text-xl font-black text-amber-600">
                    {dashboardReintegros.length}
                  </span>
                </div>

                <div className="space-y-1 max-h-28 overflow-y-auto text-xs divide-y divide-slate-200/60 dark:divide-slate-800/60">
                  {dashboardReintegros.length === 0 ? (
                    <div className="py-2 text-[11px] text-slate-400">Sin tiendas pendientes por reintegrar.</div>
                  ) : (
                    dashboardReintegros.slice(0, 4).map((rt) => (
                      <div key={rt.id} className="py-1 flex items-center justify-between gap-2">
                        <div className="truncate">
                          <span className="font-mono font-bold mr-1.5 text-slate-800 dark:text-slate-100">{rt.retek || '—'}</span>
                          <span className="text-slate-600 dark:text-slate-300">{rt.tienda || '—'}</span>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono text-[10px] font-extrabold shrink-0 ${
                            rt.elapsed.days >= 3
                              ? 'bg-red-600 text-white animate-pulse'
                              : rt.elapsed.days >= 1
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-sky-100 text-sky-800'
                          }`}
                        >
                          <Clock className="w-2.5 h-2.5" />
                          {rt.elapsed.label}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {dc.wow && (() => {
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
                  : wowEmployees.filter(
                      (emp) => normalizeWowShift(emp.turnoWow || '1er Turno') === targetWowShift
                    );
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
                <div
                  onClick={() => setSidebarTab('wow')}
                  className="cursor-pointer bg-white/85 dark:bg-slate-900/75 rounded-xl border border-slate-200/80 dark:border-slate-800/80 p-3 flex flex-col justify-between hover:border-emerald-500 transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Award className="w-4 h-4 text-emerald-600 shrink-0 ico-beat" />
                      <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 truncate">
                        Cumplimiento WOW
                      </span>
                    </div>
                    <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[9px] font-extrabold uppercase">
                      {isGeneralWow ? 'General' : targetWowShift}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between pt-2">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {wowTotalChecks > 0 ? `${wowCheckedCount}/${wowTotalChecks} checks` : 'Hábitos · Agenda · BBS'}
                    </span>
                    <span className="text-3xl font-black tracking-tight text-emerald-600 dark:text-emerald-400">
                      {wowTeamPct}%
                    </span>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Fila 3: Calendario (Semana en curso + Próximas vacaciones + Botón Mostrar más) */}
          {dc.calendario && (
            <div className="bg-white/60 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800/80 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div
                  onClick={() => setSidebarTab('calendario')}
                  className="cursor-pointer flex items-center gap-1.5"
                >
                  <Calendar className="w-3.5 h-3.5 text-oxxoRed shrink-0 ico-beat" />
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Calendario · Semana en curso ({dashboardCalendarInfo.monthLabel})
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setShowFullCalendarDash((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-oxxoRed hover:underline"
                >
                  {showFullCalendarDash ? (
                    <>
                      <ChevronUp className="w-3.5 h-3.5" />
                      <span>Ver solo semana</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-3.5 h-3.5" />
                      <span>Mostrar más (Mes completo)</span>
                    </>
                  )}
                </button>
              </div>

              {/* Semana en curso (7 días) */}
              {!showFullCalendarDash ? (
                <div className="grid grid-cols-7 gap-1.5 text-center text-xs">
                  {dashboardCalendarInfo.weekDays.map((wd) => (
                    <div
                      key={wd.iso}
                      onClick={() => setSidebarTab('calendario')}
                      className={`cursor-pointer rounded-lg border p-1.5 flex flex-col justify-between min-h-[68px] ${
                        wd.isToday
                          ? 'border-oxxoRed bg-red-50/70 dark:bg-red-950/40 ring-1 ring-oxxoRed'
                          : wd.events.length > 0
                          ? 'border-emerald-400 bg-emerald-50/60 dark:bg-emerald-950/30'
                          : 'border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-950/40'
                      }`}
                    >
                      <div className="text-[10px] font-bold uppercase text-slate-400">{wd.dayName}</div>
                      <div className={`text-sm font-black font-mono ${wd.isToday ? 'text-oxxoRed' : 'text-slate-800 dark:text-slate-100'}`}>
                        {wd.dayNum}
                      </div>
                      <div className="space-y-0.5 mt-1">
                        {wd.events.slice(0, 2).map((ev) => (
                          <div
                            key={ev.id}
                            title={`${ev.nombre} · ${ev.tema}`}
                            className="truncate text-[9px] font-extrabold px-1 py-0.2 rounded bg-emerald-600 text-white"
                          >
                            {ev.nombre.split(' ')[0]}
                          </div>
                        ))}
                        {wd.events.length > 2 && (
                          <div className="text-[9px] font-bold text-emerald-700">+{wd.events.length - 2}</div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-extrabold uppercase text-slate-400">
                    {['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map((d) => (
                      <div key={d}>{d}</div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1 text-xs">
                    {dashboardCalendarInfo.monthCells.map((cell, idx) =>
                      !cell ? (
                        <div key={`cal-emp-${idx}`} className="min-h-[46px] rounded bg-slate-100/40 dark:bg-slate-950/20" />
                      ) : (
                        <div
                          key={cell.iso}
                          onClick={() => setSidebarTab('calendario')}
                          className={`cursor-pointer min-h-[46px] rounded border p-1 flex flex-col justify-between ${
                            cell.isToday
                              ? 'border-oxxoRed bg-red-50/70 dark:bg-red-950/40'
                              : cell.events.length > 0
                              ? 'border-emerald-400 bg-emerald-50/60 dark:bg-emerald-950/30'
                              : 'border-slate-200/70 dark:border-slate-800 bg-white/70 dark:bg-slate-950/40'
                          }`}
                        >
                          <span className="font-mono text-[10px] font-extrabold">{cell.day}</span>
                          {cell.events.length > 0 && (
                            <span className="truncate text-[9px] font-bold text-emerald-700 dark:text-emerald-300">
                              {cell.events.length} ev.
                            </span>
                          )}
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}

              {/* Próximas vacaciones / ausencias */}
              <div className="pt-1.5 border-t border-slate-200/70 dark:border-slate-800/70 flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="font-extrabold uppercase text-[10px] text-emerald-700 dark:text-emerald-400 mr-1">
                  Próximas vacaciones / eventos:
                </span>
                {dashboardCalendarInfo.upcomingVacations.length === 0 ? (
                  <span className="text-slate-400">Sin vacaciones próximas registradas</span>
                ) : (
                  dashboardCalendarInfo.upcomingVacations.slice(0, 5).map((v) => (
                    <span
                      key={v.id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200 font-bold text-[10px]"
                    >
                      <span>{v.nombre}</span>
                      <span className="font-mono opacity-80">({v.date.slice(5)} · {v.tema})</span>
                    </span>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Fila 4: Tiendas SAL sin cerveza y Tiendas TOP FNE */}
          {(dc.cerveza || dc.topFne) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {dc.cerveza && (
                <div className="bg-white/60 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800/80 p-2.5 flex flex-col justify-between space-y-1.5">
                  <div
                    onClick={() => setSidebarTab('tiendas')}
                    className="cursor-pointer pb-1.5 border-b border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between"
                  >
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <Beer className="w-3.5 h-3.5 text-amber-500 shrink-0 ico-beat" />
                      SAL sin cerveza
                    </span>
                    <span className="text-xl font-extrabold text-amber-500">
                      {dashboardStoresByShift.beerFiltered.length}
                    </span>
                  </div>
                  <div className="overflow-y-auto max-h-28 divide-y divide-slate-200/50 dark:divide-slate-800/50 text-[11px]">
                    {dashboardStoresByShift.beerFiltered.length === 0 ? (
                      <div className="py-2 text-slate-400">Sin tiendas SAL sin cerveza.</div>
                    ) : (
                      dashboardStoresByShift.beerFiltered.map((b) => (
                        <div key={b.id} className="py-1 flex items-center justify-between gap-2">
                          <span className="truncate font-mono font-bold text-slate-800 dark:text-slate-100">
                            {b.retek || '—'} · <span className="font-sans font-normal">{b.tienda || '—'}</span>
                          </span>
                          <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 shrink-0">
                            {b.estatus || ''}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {dc.topFne && (
                <div className="bg-white/60 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800/80 p-2.5 flex flex-col justify-between space-y-1.5">
                  <div
                    onClick={() => setSidebarTab('tiendas')}
                    className="cursor-pointer pb-1.5 border-b border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between"
                  >
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <Award className="w-3.5 h-3.5 text-oxxoRed shrink-0 ico-beat" />
                      Tiendas TOP FNE
                    </span>
                    <span className="text-xl font-extrabold text-oxxoRed">
                      {dashboardStoresByShift.topFneFiltered.length}
                    </span>
                  </div>
                  <div className="overflow-y-auto max-h-28 divide-y divide-slate-200/50 dark:divide-slate-800/50 text-[11px]">
                    {dashboardStoresByShift.topFneFiltered.length === 0 ? (
                      <div className="py-2 text-slate-400">Sin tiendas TOP FNE.</div>
                    ) : (
                      dashboardStoresByShift.topFneFiltered.map((fne) => (
                        <div key={fne.id} className="py-1 flex items-center justify-between gap-2">
                          <span className="truncate font-mono font-bold text-slate-800 dark:text-slate-100">
                            {fne.retek || '—'} · <span className="font-sans font-normal">{fne.tienda || '—'}</span>
                          </span>
                          <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 shrink-0">
                            {fne.estatus || ''}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
