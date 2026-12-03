import React from 'react';
import { useState, useMemo } from 'react';
import { Store, Factory, Package, Layers, Snowflake, Users, AlertTriangle, Beer, DoorOpen, Award, UserCheck, ListChecks } from 'lucide-react';
import { normalizeWowShift, computeEmployeeCompliancePct } from '../utils/wowMetrics';
import { WORK_AREAS, DEFAULT_PERSONALIZATION } from '../config/defaults';
import { runLneAnalysis } from '../utils/lneProcessor';
import { DEFAULT_SHIFTS_CONFIG, getShiftFromDate, buildAccumulatedReports } from '../utils/shiftUtils';

export default function DashboardTab({
  activeHistoryId,
  activeShift,
  avanceRules,
  baseRecords,
  beerStores,
  config,
  gestionOperativaRaw,
  history,
  lneUpdatedAt,
  manualGoalsByShift,
  personalization,
  productionData,
  productionUpdatedAt,
  reports,
  setManualGoalsByShift,
  setSidebarTab,
  shiftsConfig,
  staffList,
  storesData,
  storesUpdatedAt,
  teamsByArea,
  topFneStores,
  wowEmployees
}) {
  // Estado puramente visual de este panel ("Ver más / Ver menos")
  const [showMorePlantillaDash, setShowMorePlantillaDash] = useState(false);
  const [showMoreUsersDash, setShowMoreUsersDash] = useState(false);
  const [showMoreDemandaDash, setShowMoreDemandaDash] = useState(false);
  const [showMoreClosedDash, setShowMoreClosedDash] = useState(false);
  const [showMoreOpeningsDash, setShowMoreOpeningsDash] = useState(false);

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
                <Users className="w-3.5 h-3.5 text-emerald-600 shrink-0 ico-float" />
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
                  <AlertTriangle className="w-3.5 h-3.5 text-oxxoRed shrink-0 ico-shake" />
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
                  <UserCheck className="w-3 h-3 text-slate-500 shrink-0 ico-pulse" />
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
                <ListChecks className="w-3 h-3 text-oxxoRed shrink-0 ico-pulse" />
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
                <Award className="w-3 h-3 text-amber-500 shrink-0 ico-shine" />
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
                <ListChecks className="w-3 h-3 text-sky-500 shrink-0 ico-pulse" />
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
                <Store className="w-3.5 h-3.5 text-oxxoRed shrink-0 ico-pulse" />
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
                <DoorOpen className="w-3.5 h-3.5 text-emerald-600 shrink-0 ico-swing" />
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

          let goPct = '0.0';
          {
            const num = typeof gestionOperativaRaw === 'number' ? gestionOperativaRaw : Number(gestionOperativaRaw?.pct ?? gestionOperativaRaw);
            if (gestionOperativaRaw !== null && gestionOperativaRaw !== undefined && !Number.isNaN(num)) goPct = num.toFixed(1);
          }

          if (!dc.wow && !dc.gestion) return null;
          return (
            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-slate-900/75 shadow-sm overflow-hidden grid grid-cols-1 divide-y divide-slate-200/80 dark:divide-slate-800/80">
              {dc.wow && (
              <div
                onClick={() => setSidebarTab('wow')}
                className="cursor-pointer px-4 py-3 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-50/90 dark:hover:bg-slate-800/50 transition"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Award className="w-5 h-5 text-emerald-600 shrink-0 ico-shine" />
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
                  <Factory className="w-5 h-5 text-oxxoRed shrink-0 ico-bob" />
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
                <Beer className="w-3.5 h-3.5 text-amber-500 shrink-0 ico-tilt" />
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
                <Award className="w-3.5 h-3.5 text-oxxoRed shrink-0 ico-shine" />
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
}
