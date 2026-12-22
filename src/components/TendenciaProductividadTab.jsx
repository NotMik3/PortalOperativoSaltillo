import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  TrendingUp,
  UploadCloud,
  FileSpreadsheet,
  Calendar,
  Trash2,
  Users,
  BarChart3,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { useSyncedState } from '../data/useSyncedState';
import { KEYS, opts } from '../data/storageKeys';
import { DEFAULT_INCENTIVE_TIERS, TRIPULACION_SHIFTS, DEFAULT_SHIFT_CREWS } from '../config/defaults';

function parseNum(val) {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  const cleaned = String(val ?? '').replace(/[^0-9.-]/g, '');
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function normalizeDateToken(rawVal, fallbackDateStr) {
  if (rawVal instanceof Date && !Number.isNaN(rawVal.getTime())) {
    const isUtcMidnight =
      rawVal.getUTCHours() === 0 &&
      rawVal.getUTCMinutes() === 0 &&
      rawVal.getUTCSeconds() === 0;
    const yr = isUtcMidnight ? rawVal.getUTCFullYear() : rawVal.getFullYear();
    const mo = (isUtcMidnight ? rawVal.getUTCMonth() : rawVal.getMonth()) + 1;
    const dy = isUtcMidnight ? rawVal.getUTCDate() : rawVal.getDate();
    return `${yr}-${String(mo).padStart(2, '0')}-${String(dy).padStart(2, '0')}`;
  }
  if (typeof rawVal === 'number' && Number.isFinite(rawVal) && rawVal > 20000 && rawVal < 80000) {
    const utcDays = Math.floor(rawVal - 25569);
    const dt = new Date(utcDays * 86400 * 1000);
    if (!Number.isNaN(dt.getTime())) {
      return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
        dt.getUTCDate()
      ).padStart(2, '0')}`;
    }
  }
  const s = String(rawVal ?? '').trim();
  if (!s) return fallbackDateStr;

  const isoMatch = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${String(Number(isoMatch[2])).padStart(2, '0')}-${String(
      Number(isoMatch[3])
    ).padStart(2, '0')}`;
  }

  const dmyMatch = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${String(Number(dmyMatch[2])).padStart(2, '0')}-${String(
      Number(dmyMatch[1])
    ).padStart(2, '0')}`;
  }

  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(
      parsed.getDate()
    ).padStart(2, '0')}`;
  }
  return fallbackDateStr;
}

function getFridayToThursdayWeekKey(dateStr) {
  const parts = String(dateStr || '').split('-').map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    return { weekId: 'sin-fecha', label: 'Sin fecha', startStr: '', endStr: '' };
  }
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  if (Number.isNaN(d.getTime())) {
    return { weekId: 'sin-fecha', label: 'Sin fecha', startStr: '', endStr: '' };
  }
  const dow = d.getDay();
  const daysSinceFriday = (dow + 2) % 7;
  const friday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - daysSinceFriday);
  const thursday = new Date(friday.getFullYear(), friday.getMonth(), friday.getDate() + 6);

  const fmt = (dt) =>
    `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
      dt.getDate()
    ).padStart(2, '0')}`;

  const startStr = fmt(friday);
  const endStr = fmt(thursday);
  return {
    weekId: `${startStr}_${endStr}`,
    label: `Vie ${startStr} → Jue ${endStr}`,
    startStr,
    endStr,
  };
}

function parseDailyProductivityWorkbook(workbook, fallbackDate) {
  const sheetName = workbook.SheetNames?.[0];
  if (!sheetName) {
    throw new Error('El archivo Excel no contiene hojas válidas.');
  }
  const ws = workbook.Sheets[sheetName];
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', cellDates: true });
  if (!aoa || aoa.length < 2) {
    throw new Error('El archivo no contiene filas suficientes de productividad.');
  }

  let headerIdx = 0;
  for (let r = 0; r < Math.min(aoa.length, 15); r++) {
    const row = aoa[r] || [];
    const nonEmpty = row.filter((c) => String(c ?? '').trim() !== '').length;
    const hasUserCol = row.some((c) => {
      const t = String(c ?? '').trim().toLowerCase();
      return (
        t.includes('surtidor') ||
        t.includes('usuario') ||
        t.includes('empleado') ||
        t.includes('operador') ||
        t.includes('nombre')
      );
    });
    if (hasUserCol || nonEmpty >= 2) {
      headerIdx = r;
      break;
    }
  }

  const headerRow = aoa[headerIdx] || [];
  let userCol = 0;
  let operatorIdCol = -1;
  let groupCol = -1;
  let totalCol = -1;
  let avgCol = -1;
  let dateCol = -1;
  const hourCols = [];

  headerRow.forEach((cellVal, idx) => {
    const raw = String(cellVal ?? '').trim();
    const low = raw.toLowerCase();
    if (
      low === 'nombre' ||
      low.includes('nombre') ||
      low.includes('surtidor') ||
      low.includes('usuario') ||
      low.includes('empleado')
    ) {
      userCol = idx;
    } else if (
      low === 'operador' ||
      low.includes('operador') ||
      low.includes('nomina') ||
      low.includes('nómina')
    ) {
      operatorIdCol = idx;
    } else if (
      low === 'grupo' ||
      low.includes('grupo') ||
      low.includes('area') ||
      low.includes('área')
    ) {
      groupCol = idx;
    } else if (
      low === 'fecha' ||
      low.includes('fecha') ||
      low === 'date' ||
      low === 'día' ||
      low === 'dia' ||
      low.includes('día') ||
      low.includes('dia')
    ) {
      dateCol = idx;
    } else if (low === 'total' || low.startsWith('total ')) {
      totalCol = idx;
    } else if (
      low.includes('prom') ||
      low.includes('avg') ||
      low.includes('media') ||
      low.includes('prod/')
    ) {
      avgCol = idx;
    } else if (
      /^\d{1,2}(:\d{2})?(\s*-\s*\d{1,2}(:\d{2})?)?$/.test(raw) ||
      low.startsWith('hr') ||
      low.startsWith('hora')
    ) {
      hourCols.push({ colIdx: idx, label: raw || `Hr ${idx}` });
    }
  });

  if (dateCol === -1 && headerRow.length >= 4) {
    dateCol = 3;
  }

  if (hourCols.length === 0) {
    for (let c = 0; c < headerRow.length; c++) {
      if (
        c === userCol ||
        c === operatorIdCol ||
        c === groupCol ||
        c === totalCol ||
        c === avgCol ||
        c === dateCol
      ) {
        continue;
      }
      const lbl = String(headerRow[c] ?? '').trim();
      if (/^\d{1,2}$/.test(lbl)) {
        hourCols.push({ colIdx: c, label: lbl });
      }
    }
  }

  const rowsByDate = new Map();

  for (let r = headerIdx + 1; r < aoa.length; r++) {
    const row = aoa[r] || [];
    const name = String(row[userCol] ?? '').trim();
    if (!name) continue;
    const lowName = name.toLowerCase();
    if (lowName === 'total' || lowName === 'promedio' || lowName === 'general') continue;

    const rowDate =
      dateCol !== -1
        ? normalizeDateToken(row[dateCol], fallbackDate)
        : fallbackDate;

    const hourly = hourCols.map((hc) => ({
      hour: hc.label,
      value: parseNum(row[hc.colIdx]),
    }));

    const sumHours = hourly.reduce((s, h) => s + h.value, 0);
    const total = totalCol !== -1 ? parseNum(row[totalCol]) : sumHours;
    const nonZeroHours = hourly.filter((h) => h.value > 0).length;
    const divisor = nonZeroHours > 0 ? nonZeroHours : Math.max(hourly.length, 1);
    const average =
      avgCol !== -1
        ? parseNum(row[avgCol])
        : Number((total / divisor).toFixed(2));

    const grupoVal = groupCol !== -1 ? String(row[groupCol] ?? '').trim() : '';
    const operadorIdVal = operatorIdCol !== -1 ? String(row[operatorIdCol] ?? '').trim() : '';

    if (!rowsByDate.has(rowDate)) {
      rowsByDate.set(rowDate, []);
    }
    rowsByDate.get(rowDate).push({
      id: `pk-${rowDate}-${r}-${name}`,
      usuario: name,
      operadorId: operadorIdVal,
      grupo: grupoVal,
      fecha: rowDate,
      hourly,
      total,
      average,
    });
  }

  const entries = [];
  for (const [dtStr, pickers] of rowsByDate.entries()) {
    if (pickers.length === 0) continue;
    const totalGeneral = pickers.reduce((s, p) => s + p.total, 0);
    const promedioGeneral = Number(
      (pickers.reduce((s, p) => s + p.average, 0) / pickers.length).toFixed(2)
    );
    const hourTotalsMap = new Map();
    for (const p of pickers) {
      for (const h of p.hourly || []) {
        hourTotalsMap.set(h.hour, (hourTotalsMap.get(h.hour) || 0) + (Number(h.value) || 0));
      }
    }
    const hourlyTotals = Array.from(hourTotalsMap.entries()).map(([hour, total]) => ({
      hour,
      total,
    }));
    const weekInfo = getFridayToThursdayWeekKey(dtStr);

    entries.push({
      id: `day-${dtStr}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      date: dtStr,
      weekId: weekInfo.weekId,
      weekLabel: weekInfo.label,
      sheetName,
      pickers,
      hourlyTotals,
      totalGeneral,
      promedioGeneral,
      uploadedAt: new Date().toISOString(),
    });
  }

  if (entries.length === 0) {
    throw new Error('No se encontraron filas de surtidores en el archivo Excel. Revisa que la primera columna tenga usuarios/surtidores.');
  }

  return entries;
}

function mergeDayEntries(existingList, incomingEntries, fileName) {
  const byDate = new Map(
    (existingList || []).map((item) => [
      item.date,
      {
        ...item,
        pickers: [...(item.pickers || [])],
        files: [...(item.files || (item.fileName ? [item.fileName] : []))],
      },
    ])
  );

  for (const inc of incomingEntries) {
    const cur = byDate.get(inc.date);
    if (!cur) {
      byDate.set(inc.date, {
        ...inc,
        fileName,
        files: fileName ? [fileName] : [],
      });
    } else {
      const mergedPickers = [...cur.pickers];
      for (const p of inc.pickers || []) {
        const idx = mergedPickers.findIndex(
          (x) => String(x.usuario || '').trim().toLowerCase() === String(p.usuario || '').trim().toLowerCase()
        );
        if (idx === -1) {
          mergedPickers.push(p);
        } else {
          const prevP = mergedPickers[idx];
          const hourMap = new Map((prevP.hourly || []).map((h) => [h.hour, Number(h.value) || 0]));
          for (const h of p.hourly || []) {
            hourMap.set(h.hour, (hourMap.get(h.hour) || 0) + (Number(h.value) || 0));
          }
          const combinedHourly = Array.from(hourMap.entries()).map(([hour, value]) => ({ hour, value }));
          const combinedTotal = (Number(prevP.total) || 0) + (Number(p.total) || 0);
          const combinedAvg = Number(
            (((Number(prevP.average) || 0) + (Number(p.average) || 0)) / 2).toFixed(2)
          );
          mergedPickers[idx] = {
            ...prevP,
            hourly: combinedHourly,
            total: combinedTotal,
            average: combinedAvg,
          };
        }
      }

      const hourTotalsMap = new Map();
      for (const p of mergedPickers) {
        for (const h of p.hourly || []) {
          hourTotalsMap.set(h.hour, (hourTotalsMap.get(h.hour) || 0) + (Number(h.value) || 0));
        }
      }
      const hourlyTotals = Array.from(hourTotalsMap.entries()).map(([hour, total]) => ({ hour, total }));
      const totalGeneral = mergedPickers.reduce((s, p) => s + (Number(p.total) || 0), 0);
      const promedioGeneral =
        mergedPickers.length > 0
          ? Number(
              (
                mergedPickers.reduce((s, p) => s + (Number(p.average) || 0), 0) /
                mergedPickers.length
              ).toFixed(2)
            )
          : 0;
      const nextFiles = Array.from(new Set([...(cur.files || []), ...(fileName ? [fileName] : [])]));

      byDate.set(inc.date, {
        ...cur,
        pickers: mergedPickers,
        hourlyTotals,
        totalGeneral,
        promedioGeneral,
        fileName: nextFiles.join(', '),
        files: nextFiles,
        uploadedAt: new Date().toISOString(),
      });
    }
  }

  return Array.from(byDate.values()).sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

const EMPTY_UPLOADS = [];
const EMPTY_OBS = {};

export default function TendenciaProductividadTab({
  productivityConfig = {},
  activeShift = null,
  shiftCrews = DEFAULT_SHIFT_CREWS,
  staffList = [],
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [fallbackDate, setFallbackDate] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
  });
  const [error, setError] = useState('');

  const [dailyUploads, setDailyUploads] = useSyncedState(KEYS.productivityUploads.key, EMPTY_UPLOADS, {
    ...opts(KEYS.productivityUploads),
    normalize: (v) => (Array.isArray(v) ? v : EMPTY_UPLOADS),
  });

  const [selectedDayId, setSelectedDayId] = useState(() => dailyUploads[0]?.id || '');
  const [selectedPickerId, setSelectedPickerId] = useState('');

  useEffect(() => {
    if (dailyUploads.length > 0 && !dailyUploads.some((d) => d.id === selectedDayId)) {
      setSelectedDayId(dailyUploads[0].id);
    }
  }, [dailyUploads, selectedDayId]);

  const [customObservations, setCustomObservations] = useSyncedState(KEYS.productivityObs.key, EMPTY_OBS, {
    ...opts(KEYS.productivityObs),
    normalize: (v) => (v && typeof v === 'object' ? v : EMPTY_OBS),
  });

  const [obsVisibleLocal, setObsVisibleLocal] = useSyncedState(KEYS.prodObsVisible.key, true, {
    ...opts(KEYS.prodObsVisible),
    normalize: (v) => Boolean(v),
  });

  useEffect(() => {
    if (typeof productivityConfig?.showObservaciones === 'boolean') {
      setObsVisibleLocal(productivityConfig.showObservaciones);
    }
  }, [productivityConfig?.showObservaciones]);

  const isGeneralScope = Boolean(activeShift?.isGeneral);
  const activeCrewName = useMemo(() => {
    if (isGeneralScope) return null;
    const shKey = activeShift?.id || '1er Turno';
    return { ...DEFAULT_SHIFT_CREWS, ...(shiftCrews || {}) }[shKey] || 'Tripulacion A';
  }, [isGeneralScope, activeShift, shiftCrews]);

  const staffCrewMap = useMemo(() => {
    const map = new Map();
    for (const s of staffList || []) {
      const nKey = String(s.nombre || '').trim().toLowerCase();
      const idKey = String(s.nomina || '').trim().toLowerCase();
      const crew = s.turno || 'Tripulacion A';
      if (nKey) map.set(nKey, crew);
      if (idKey) map.set(idKey, crew);
    }
    return map;
  }, [staffList]);

  const resolvePickerCrew = (rawName) => {
    const low = String(rawName || '').trim().toLowerCase();
    if (!low) return 'Sin asignar';
    if (staffCrewMap.has(low)) return staffCrewMap.get(low);
    for (const [k, v] of staffCrewMap.entries()) {
      if (k.length >= 4 && (low.includes(k) || k.includes(low))) return v;
    }
    return 'Sin asignar';
  };

  const rawActiveDayEntry = useMemo(() => {
    if (dailyUploads.length === 0) return null;
    return dailyUploads.find((d) => d.id === selectedDayId) || dailyUploads[0];
  }, [dailyUploads, selectedDayId]);

  const activeDayEntry = useMemo(() => {
    if (!rawActiveDayEntry) return null;
    if (isGeneralScope) return rawActiveDayEntry;
    const allPickers = rawActiveDayEntry.pickers || [];
    const matchedCrewPickers = allPickers.filter(
      (pk) => resolvePickerCrew(pk.usuario) === activeCrewName
    );
    const hasCrewStaffInRoster = (staffList || []).some(
      (s) => (s.turno || 'Tripulacion A') === activeCrewName
    );
    const filteredPickers = hasCrewStaffInRoster ? matchedCrewPickers : allPickers;
    const totalGeneral = filteredPickers.reduce((s, p) => s + (Number(p.total) || 0), 0);
    const promedioGeneral =
      filteredPickers.length > 0
        ? Number(
            (
              filteredPickers.reduce((s, p) => s + (Number(p.average) || 0), 0) /
              filteredPickers.length
            ).toFixed(2)
          )
        : 0;
    const hourTotalsMap = new Map();
    for (const p of filteredPickers) {
      for (const h of p.hourly || []) {
        hourTotalsMap.set(h.hour, (hourTotalsMap.get(h.hour) || 0) + (Number(h.value) || 0));
      }
    }
    const hourlyTotals = Array.from(hourTotalsMap.entries()).map(([hour, total]) => ({ hour, total }));
    return {
      ...rawActiveDayEntry,
      pickers: filteredPickers,
      hourlyTotals,
      totalGeneral,
      promedioGeneral,
    };
  }, [rawActiveDayEntry, isGeneralScope, activeCrewName, staffCrewMap]);

  const handleFilesLoaded = async (fileList) => {
    const files = Array.from(fileList || []).filter(Boolean);
    if (files.length === 0) return;
    setError('');
    try {
      let currentList = [...dailyUploads];
      let firstNewId = '';
      for (const file of files) {
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array', cellDates: true });
        const parsedEntries = parseDailyProductivityWorkbook(wb, fallbackDate);
        currentList = mergeDayEntries(currentList, parsedEntries, file.name);
        if (!firstNewId && parsedEntries[0]) {
          const match = currentList.find((x) => x.date === parsedEntries[0].date);
          if (match) firstNewId = match.id;
        }
      }
      setDailyUploads(currentList);
      if (firstNewId) setSelectedDayId(firstNewId);
    } catch (err) {
      setError(err?.message || 'No se pudo procesar el archivo Excel de productividad.');
    }
  };

  const dailyAnalysis = useMemo(() => {
    if (!activeDayEntry) return null;
    const sortedPickers = [...(activeDayEntry.pickers || [])].sort(
      (a, b) => b.total - a.total
    );
    const topPicker = sortedPickers[0] || null;
    const lowPicker =
      sortedPickers.length > 1 ? sortedPickers[sortedPickers.length - 1] : null;
    const hourly = activeDayEntry.hourlyTotals || [];
    const peakHour = [...hourly].sort((a, b) => b.total - a.total)[0] || null;
    const maxHourVal = Math.max(...hourly.map((h) => h.total), 1);

    const teamAvgRate =
      sortedPickers.length > 0
        ? sortedPickers.reduce((s, p) => s + (Number(p.average) || 0), 0) / sortedPickers.length
        : 0;

    const activeOperativeHours = new Set();
    for (const hObj of hourly) {
      const countWithProd = (activeDayEntry.pickers || []).filter((p) => {
        const foundH = (p.hourly || []).find((x) => x.hour === hObj.hour);
        return (Number(foundH?.value) || 0) > 0;
      }).length;
      if (countWithProd >= 2) {
        activeOperativeHours.add(hObj.hour);
      }
    }

    const detailedPickers = sortedPickers.map((pk) => {
      const hList = pk.hourly || [];
      const activeList = hList.filter((x) => (Number(x.value) || 0) > 0);
      const bestEntry =
        activeList.length > 0
          ? [...activeList].sort((a, b) => Number(b.value) - Number(a.value))[0]
          : null;
      const lowestActiveEntry =
        activeList.length > 0
          ? [...activeList].sort((a, b) => Number(a.value) - Number(b.value))[0]
          : null;

      const inconsistencies = [];
      const zeroInOperative = hList
        .filter((x) => activeOperativeHours.has(x.hour) && (Number(x.value) || 0) === 0)
        .map((x) => x.hour);
      if (zeroInOperative.length > 0) {
        inconsistencies.push(`0 en hora operativa (${zeroInOperative.join(', ')})`);
      }

      for (let i = 1; i < hList.length; i++) {
        const prevVal = Number(hList[i - 1]?.value) || 0;
        const curVal = Number(hList[i]?.value) || 0;
        if (
          prevVal >= 200 &&
          curVal < prevVal * (Number(productivityConfig?.dropThreshold ?? 0.4) || 0.4)
        ) {
          inconsistencies.push(
            `Caída de ${prevVal} (${hList[i - 1].hour}) a ${curVal} (${hList[i].hour})`
          );
        }
      }

      if (
        teamAvgRate > 0 &&
        Number(pk.average || 0) <
          teamAvgRate * (Number(productivityConfig?.lowRateRatio ?? 0.65) || 0.65)
      ) {
        inconsistencies.push('Promedio/hr por debajo del umbral del equipo');
      }

      const vsTeamPct =
        teamAvgRate > 0
          ? Number((((Number(pk.average) || 0) / teamAvgRate) * 100).toFixed(1))
          : 0;

      const performanceLevel =
        vsTeamPct >= 115
          ? 'Sobresaliente'
          : vsTeamPct >= 85
          ? 'En línea'
          : 'Bajo rendimiento';

      return {
        ...pk,
        bestHourLabel: bestEntry
          ? `${bestEntry.hour} (${Number(bestEntry.value).toLocaleString('es-MX')})`
          : '—',
        lowestActiveLabel: lowestActiveEntry
          ? `${lowestActiveEntry.hour} (${Number(lowestActiveEntry.value).toLocaleString('es-MX')})`
          : '—',
        activeHoursCount: activeList.length,
        vsTeamPct,
        performanceLevel,
        inconsistencies,
      };
    });

    return {
      sortedPickers,
      detailedPickers,
      teamAvgRate,
      topPicker,
      lowPicker,
      hourly,
      peakHour,
      maxHourVal,
    };
  }, [activeDayEntry, productivityConfig]);

  const weeksList = useMemo(() => {
    const map = new Map();
    for (const item of dailyUploads) {
      const wInfo = getFridayToThursdayWeekKey(item.date);
      if (!map.has(wInfo.weekId)) {
        map.set(wInfo.weekId, {
          weekId: wInfo.weekId,
          label: wInfo.label,
          entries: [],
        });
      }
      map.get(wInfo.weekId).entries.push(item);
    }
    return Array.from(map.values());
  }, [dailyUploads]);

  const currentWeekId = useMemo(() => {
    if (activeDayEntry) {
      return getFridayToThursdayWeekKey(activeDayEntry.date).weekId;
    }
    return weeksList[0]?.weekId || '';
  }, [activeDayEntry, weeksList]);

  const [selectedWeekId, setSelectedWeekId] = useState('');

  const activeWeekObj = useMemo(() => {
    if (weeksList.length === 0) return null;
    const targetId = selectedWeekId || currentWeekId;
    return weeksList.find((w) => w.weekId === targetId) || weeksList[0];
  }, [weeksList, selectedWeekId, currentWeekId]);

  // Evaluación semanal de archivos Excel cargados (corte de jueves a jueves: Vie → Jue, 7 días)
  const weeklyExcelAudit = useMemo(() => {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const targetWeek =
      activeWeekObj && activeWeekObj.startStr
        ? activeWeekObj
        : getFridayToThursdayWeekKey(todayStr);

    const startParts = String(targetWeek.startStr || '').split('-').map(Number);
    if (startParts.length !== 3 || !startParts[0]) return null;

    const uploadedDateSet = new Set(
      (dailyUploads || []).map((u) => String(u.date || '').trim()).filter(Boolean)
    );
    const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const startDt = new Date(startParts[0], startParts[1] - 1, startParts[2]);
    const days = [];
    for (let i = 0; i < 7; i++) {
      const dt = new Date(startDt.getFullYear(), startDt.getMonth(), startDt.getDate() + i);
      const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
        dt.getDate()
      ).padStart(2, '0')}`;
      const uploaded = uploadedDateSet.has(iso);
      const isFuture = iso > todayStr;
      days.push({
        iso,
        shortDate: `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}`,
        dayName: dayNames[dt.getDay()],
        uploaded,
        isFuture,
      });
    }

    const totalUploaded = days.filter((d) => d.uploaded).length;
    const missingUpToToday = days.filter((d) => !d.uploaded && !d.isFuture);
    const missingAll = days.filter((d) => !d.uploaded);
    const isComplete7 = totalUploaded === 7;
    const isUpToDate = missingUpToToday.length === 0;

    return {
      label: targetWeek.label || `${targetWeek.startStr} → ${targetWeek.endStr}`,
      days,
      totalUploaded,
      missingUpToToday,
      missingAll,
      isComplete7,
      isUpToDate,
    };
  }, [activeWeekObj, dailyUploads]);

  const incentiveTiers = useMemo(() => {
    const raw =
      Array.isArray(productivityConfig?.incentiveTiers) &&
      productivityConfig.incentiveTiers.length > 0
        ? productivityConfig.incentiveTiers
        : DEFAULT_INCENTIVE_TIERS;
    return [...raw].sort((a, b) => Number(a.minQty) - Number(b.minQty));
  }, [productivityConfig]);

  const weeklyUserAnalysis = useMemo(() => {
    if (!activeWeekObj) return [];
    const userMap = new Map();

    for (const dayEntry of activeWeekObj.entries || []) {
      for (const pk of dayEntry.pickers || []) {
        if (!isGeneralScope && resolvePickerCrew(pk.usuario) !== activeCrewName) continue;
        const key = String(pk.usuario || '').trim();
        if (!key) continue;
        if (!userMap.has(key)) {
          userMap.set(key, {
            usuario: key,
            daysCount: 0,
            totalProd: 0,
            avgSum: 0,
          });
        }
        const cur = userMap.get(key);
        cur.daysCount += 1;
        cur.totalProd += Number(pk.total) || 0;
        cur.avgSum += Number(pk.average) || 0;
      }
    }

    const getEarnedIncentive = (totalQty) => {
      let earned = null;
      let nextGoal = null;
      for (const t of incentiveTiers) {
        if (totalQty >= Number(t.minQty || 0)) {
          earned = t;
        } else if (!nextGoal) {
          nextGoal = t;
        }
      }
      return { earned, nextGoal };
    };

    return Array.from(userMap.values())
      .map((u) => {
        const { earned, nextGoal } = getEarnedIncentive(u.totalProd);
        return {
          usuario: u.usuario,
          daysCount: u.daysCount,
          totalProd: u.totalProd,
          avgProductivity:
            u.daysCount > 0 ? Number((u.avgSum / u.daysCount).toFixed(2)) : 0,
          earned,
          nextGoal,
        };
      })
      .sort((a, b) => b.totalProd - a.totalProd);
  }, [activeWeekObj, incentiveTiers, isGeneralScope, activeCrewName, staffCrewMap]);

  const handleDeleteDay = (id) => {
    setDailyUploads((prev) => prev.filter((item) => item.id !== id));
    if (selectedDayId === id) {
      setSelectedDayId('');
    }
  };

  return (
    <div className="space-y-5">
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,.xlsm,.csv"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleFilesLoaded(e.target.files);
            e.target.value = '';
          }
        }}
      />

      <div className="rounded-xl overflow-hidden shadow-sm border border-slate-200 dark:border-slate-800">
        <div className="bg-oxxoRed text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
            <TrendingUp className="w-4 h-4 text-oxxoYellow" />
            <span>Tendencia productividad · Mesa de control</span>
          </div>

          <div className="hidden md:flex flex-wrap items-center gap-2 text-xs">
            <label
              title="Fecha de respaldo si el Excel no trae columna de fecha"
              className="inline-flex items-center gap-1.5 bg-black/25 px-2.5 py-1.5 rounded-lg font-bold"
            >
              <Calendar className="w-3.5 h-3.5 text-oxxoYellow shrink-0" />
              <input
                type="date"
                value={fallbackDate}
                onChange={(e) => setFallbackDate(e.target.value)}
                className="bg-transparent text-white font-mono font-bold focus:outline-none"
              />
            </label>

            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              title="Subir archivo(s) Excel de productividad"
              aria-label="Subir Excel"
              className="group inline-flex items-center gap-0 hover:gap-1.5 bg-white text-oxxoRed hover:bg-red-50 text-xs font-bold px-2.5 py-2 rounded-lg transition-all shadow-sm"
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0" />
              <span className="max-w-0 overflow-hidden opacity-0 group-hover:max-w-xs group-hover:opacity-100 transition-all duration-200 whitespace-nowrap">Subir Excel(es)</span>
            </button>

            {dailyUploads.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (activeDayEntry) {
                    handleDeleteDay(activeDayEntry.id);
                  }
                }}
                title="Quitar el día seleccionado"
                aria-label="Quitar día"
                className="group inline-flex items-center gap-0 hover:gap-1.5 bg-black/25 hover:bg-black/40 text-white text-xs font-bold px-2.5 py-2 rounded-lg transition-all"
              >
                <Trash2 className="w-4 h-4 shrink-0" />
                <span className="max-w-0 overflow-hidden opacity-0 group-hover:max-w-xs group-hover:opacity-100 transition-all duration-200 whitespace-nowrap">Quitar día</span>
              </button>
            )}
          </div>
        </div>

        <div className="bg-oxxoDark text-white px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span>
            Días registrados: <strong className="text-oxxoYellow">{dailyUploads.length}</strong>
          </span>
          <span className="text-slate-300">
            Evaluación semanal: <strong>Corte de Jueves a Jueves (Vie → Jue)</strong>
          </span>
        </div>
      </div>


      {weeklyExcelAudit && (
        <div
          className={`rounded-xl border px-4 py-3 shadow-sm flex flex-col gap-2.5 ${
            weeklyExcelAudit.isComplete7
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/70 text-emerald-900 dark:text-emerald-100'
              : weeklyExcelAudit.isUpToDate
              ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800/70 text-sky-900 dark:text-sky-100'
              : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-100'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-extrabold">
              {weeklyExcelAudit.isComplete7 ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              )}
              <span>
                {weeklyExcelAudit.isComplete7
                  ? `Semana completa: tienes los 7/7 archivos Excel (${weeklyExcelAudit.label})`
                  : weeklyExcelAudit.isUpToDate
                  ? `Al corriente hasta hoy (${weeklyExcelAudit.totalUploaded}/7 Excel cargados · corte el jueves · ${weeklyExcelAudit.label})`
                  : `Faltan ${weeklyExcelAudit.missingUpToToday.length} archivo(s) Excel esta semana (${weeklyExcelAudit.totalUploaded}/7 · ${weeklyExcelAudit.label}): ${weeklyExcelAudit.missingUpToToday
                      .map((d) => `${d.dayName} ${d.shortDate}`)
                      .join(', ')}`}
              </span>
            </div>
            <span className="font-mono font-bold text-[11px] opacity-80">
              {weeklyExcelAudit.totalUploaded}/7 días
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {weeklyExcelAudit.days.map((d) => (
              <div
                key={d.iso}
                title={
                  d.uploaded
                    ? `${d.dayName} ${d.shortDate}: Excel cargado`
                    : d.isFuture
                    ? `${d.dayName} ${d.shortDate}: Día próximo`
                    : `${d.dayName} ${d.shortDate}: Falta subir Excel`
                }
                className={`rounded-lg px-2 py-1.5 text-center border text-[11px] font-bold transition ${
                  d.uploaded
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : d.isFuture
                    ? 'bg-white/50 dark:bg-slate-900/40 text-slate-400 dark:text-slate-500 border-slate-200/70 dark:border-slate-800'
                    : 'bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300 border-red-300 dark:border-red-800'
                }`}
              >
                <div className="uppercase leading-tight">{d.dayName}</div>
                <div className="text-[10px] font-mono opacity-90">{d.shortDate}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2.5 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 px-4 py-3 rounded-lg text-xs font-semibold">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-oxxoRed" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-4">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
              handleFilesLoaded(e.dataTransfer.files);
            }
          }}
          onClick={() => inputRef.current?.click()}
          className={`hidden md:block cursor-pointer border-2 border-dashed rounded-xl p-6 text-center transition ${
            dragging
              ? 'border-oxxoRed bg-red-50/70 dark:bg-red-950/30'
              : 'border-slate-300 dark:border-slate-700 hover:border-oxxoRed'
          }`}
        >
          <UploadCloud className="w-7 h-7 mx-auto text-oxxoRed mb-2" />
          <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
            Arrastra o selecciona uno o varios archivos Excel (toma la fecha de la columna del Excel)
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Si el Excel no trae columna de fecha, usa: <strong className="font-mono">{fallbackDate}</strong>
          </p>
        </div>

        {dailyUploads.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 mr-1">
              Días registrados:
            </span>
            {dailyUploads.map((item) => {
              const isAct = activeDayEntry?.id === item.id;
              return (
                <div
                  key={item.id}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold border transition ${
                    isAct
                      ? 'bg-oxxoRed text-white border-oxxoRed shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-oxxoRed'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedDayId(item.id)}
                    className="font-mono"
                  >
                    {item.date}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteDay(item.id)}
                    title="Eliminar día"
                    className="opacity-70 hover:opacity-100"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {activeDayEntry && dailyAnalysis && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
              <div className="text-[11px] font-extrabold uppercase text-slate-500 dark:text-slate-400">
                Total del día ({activeDayEntry.date})
              </div>
              <div className="text-2xl font-black text-oxxoRed mt-1">
                {activeDayEntry.totalGeneral.toLocaleString('es-MX')}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                {activeDayEntry.fileName || activeDayEntry.sheetName}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
              <div className="text-[11px] font-extrabold uppercase text-slate-500 dark:text-slate-400">
                Promedio del día
              </div>
              <div className="text-2xl font-black text-emerald-600 mt-1">
                {activeDayEntry.promedioGeneral.toLocaleString('es-MX')}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {activeDayEntry.pickers.length} surtidores
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
              <div className="text-[11px] font-extrabold uppercase text-slate-500 dark:text-slate-400">
                Mayor productividad del día
              </div>
              <div className="text-base font-black text-slate-900 dark:text-white mt-1 truncate">
                {dailyAnalysis.topPicker ? dailyAnalysis.topPicker.usuario : '—'}
              </div>
              <div className="text-xs font-bold text-emerald-600">
                {dailyAnalysis.topPicker
                  ? `${dailyAnalysis.topPicker.total.toLocaleString('es-MX')} total · Prom. ${dailyAnalysis.topPicker.average}`
                  : ''}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
              <div className="text-[11px] font-extrabold uppercase text-slate-500 dark:text-slate-400">
                Hora pico de surtido
              </div>
              <div className="text-base font-black text-slate-900 dark:text-white mt-1 font-mono">
                {dailyAnalysis.peakHour ? dailyAnalysis.peakHour.hour : '—'}
              </div>
              <div className="text-xs font-bold text-amber-600">
                {dailyAnalysis.peakHour
                  ? `${dailyAnalysis.peakHour.total.toLocaleString('es-MX')} surtidos`
                  : ''}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
              <div className="bg-oxxoDark text-white px-4 py-2.5 text-xs font-bold flex items-center justify-between">
                <span>Análisis de productividad por surtidor · {activeDayEntry.date}</span>
                <span className="text-oxxoYellow">{activeDayEntry.weekLabel}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                    <tr>
                      <th className="py-2 px-3 font-bold">Surtidor</th>
                      {(activeDayEntry.pickers[0]?.hourly || []).map((h) => (
                        <th key={h.hour} className="py-2 px-2.5 font-bold text-right font-mono whitespace-nowrap">
                          {h.hour}
                        </th>
                      ))}
                      <th className="py-2 px-3 font-bold text-right">Total</th>
                      <th className="py-2 px-3 font-bold text-right">Promedio</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {dailyAnalysis.sortedPickers.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-slate-400">
                          Sin surtidores en este día para el filtro activo.
                        </td>
                      </tr>
                    ) : (
                      dailyAnalysis.sortedPickers.map((pk) => (
                        <tr key={pk.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                          <td className="py-2 px-3 font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                            {pk.usuario}
                          </td>
                          {(pk.hourly || []).map((h, i) => (
                            <td
                              key={`${pk.id}-h-${i}`}
                              className="py-2 px-2.5 text-right font-mono text-slate-700 dark:text-slate-200"
                            >
                              {Number(h.value || 0).toLocaleString('es-MX')}
                            </td>
                          ))}
                          <td className="py-2 px-3 text-right font-mono font-extrabold text-oxxoRed">
                            {Number(pk.total || 0).toLocaleString('es-MX')}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-emerald-600">
                            {Number(pk.average || 0).toLocaleString('es-MX')}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
              <div className="bg-oxxoDark text-white px-4 py-2.5 text-xs font-bold flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-oxxoYellow" />
                <span>Tendencia por hora ({activeDayEntry.date})</span>
              </div>
              <div className="p-4 space-y-2.5">
                {dailyAnalysis.hourly.length === 0 ? (
                  <div className="text-xs text-slate-400">Sin columnas de hora detectadas.</div>
                ) : (
                  dailyAnalysis.hourly.map((h) => {
                    const pctW = Math.round((h.total / dailyAnalysis.maxHourVal) * 100);
                    return (
                      <div key={h.hour} className="space-y-1 text-xs">
                        <div className="flex items-center justify-between font-mono">
                          <span className="font-bold text-slate-700 dark:text-slate-200">{h.hour}</span>
                          <span className="font-extrabold text-slate-900 dark:text-white">
                            {h.total.toLocaleString('es-MX')}
                          </span>
                        </div>
                        <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full theme-gradient-bar rounded-full transition-all duration-300"
                            style={{ width: `${Math.max(pctW, 5)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Análisis semanal por usuario */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="bg-oxxoRed text-white px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
            <Users className="w-4 h-4 text-oxxoYellow" />
            <span>Análisis semanal por usuario (Viernes a Jueves)</span>
          </div>

          {weeksList.length > 0 && (
            <select
              value={activeWeekObj?.weekId || ''}
              onChange={(e) => setSelectedWeekId(e.target.value)}
              className="bg-white text-slate-900 rounded-lg px-3 py-1.5 text-xs font-bold focus:outline-none"
            >
              {weeksList.map((w) => (
                <option key={w.weekId} value={w.weekId}>
                  {w.label} ({w.entries.length} {w.entries.length === 1 ? 'día' : 'días'})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
              <tr>
                <th className="py-2.5 px-3 font-bold">Usuario / Surtidor</th>
                <th className="py-2.5 px-3 font-bold text-center">Días reportados</th>
                <th className="py-2.5 px-3 font-bold text-right">Total acumulado semanal</th>
                <th className="py-2.5 px-3 font-bold text-right">Promedio semanal</th>
                <th className="py-2.5 px-3 font-bold text-right">Incentivo semanal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {weeklyUserAnalysis.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    Sube reportes diarios para ver el acumulado semanal y el incentivo correspondiente.
                  </td>
                </tr>
              ) : (
                weeklyUserAnalysis.map((u) => (
                  <tr key={u.usuario} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-2 px-3 font-bold text-slate-800 dark:text-slate-100">
                      {u.usuario}
                    </td>
                    <td className="py-2 px-3 text-center font-mono">{u.daysCount}</td>
                    <td className="py-2 px-3 text-right font-mono font-extrabold text-oxxoRed">
                      {u.totalProd.toLocaleString('es-MX')}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-emerald-600">
                      {u.avgProductivity.toLocaleString('es-MX')}
                    </td>
                    <td className="py-2 px-3 text-right whitespace-nowrap">
                      {u.earned ? (
                        <span className="inline-block px-2.5 py-0.5 rounded bg-emerald-600 text-white font-extrabold text-[11px]">
                          {u.earned.reward}
                        </span>
                      ) : u.nextGoal ? (
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          Faltan {(Number(u.nextGoal.minQty) - u.totalProd).toLocaleString('es-MX')} p/{u.nextGoal.reward}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Análisis detallado por surtidor */}
      {activeDayEntry && dailyAnalysis && dailyAnalysis.detailedPickers.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="bg-oxxoRed text-white px-5 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
              <TrendingUp className="w-4 h-4 text-oxxoYellow" />
              <span>Análisis detallado por surtidor · {activeDayEntry.date}</span>
            </div>

            <select
              value={selectedPickerId}
              onChange={(e) => setSelectedPickerId(e.target.value)}
              aria-label="Seleccionar surtidor para detalle"
              className="bg-white text-slate-900 rounded-lg px-3 py-1.5 text-xs font-bold focus:outline-none"
            >
              <option value="">Todos los surtidores ({dailyAnalysis.detailedPickers.length})</option>
              {dailyAnalysis.detailedPickers.map((dp) => (
                <option key={`sel-pk-${dp.id}`} value={dp.id}>
                  {dp.usuario} ({dp.vsTeamPct}% vs equipo)
                </option>
              ))}
            </select>
          </div>

          {(() => {
            const focused =
              dailyAnalysis.detailedPickers.find((d) => d.id === selectedPickerId) ||
              dailyAnalysis.detailedPickers[0];
            if (!focused) return null;
            return (
              <div className="p-4 bg-slate-50/70 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                <div className="rounded-lg bg-white dark:bg-slate-900 p-3 border border-slate-200 dark:border-slate-800">
                  <div className="text-[10px] font-extrabold uppercase text-slate-400">
                    Surtidor analizado
                  </div>
                  <div className="text-sm font-black text-slate-900 dark:text-white mt-0.5 truncate">
                    {focused.usuario}
                  </div>
                  <div className="text-[11px] font-bold text-emerald-600 mt-0.5">
                    Rendimiento: {focused.performanceLevel} ({focused.vsTeamPct}% vs prom.)
                  </div>
                </div>

                <div className="rounded-lg bg-white dark:bg-slate-900 p-3 border border-slate-200 dark:border-slate-800">
                  <div className="text-[10px] font-extrabold uppercase text-slate-400">
                    Mejor hora
                  </div>
                  <div className="text-sm font-black font-mono text-emerald-600 mt-0.5">
                    {focused.bestHourLabel}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Menor hora activa: <span className="font-mono">{focused.lowestActiveLabel}</span>
                  </div>
                </div>

                <div className="rounded-lg bg-white dark:bg-slate-900 p-3 border border-slate-200 dark:border-slate-800">
                  <div className="text-[10px] font-extrabold uppercase text-slate-400">
                    Total y promedio
                  </div>
                  <div className="text-sm font-black font-mono text-oxxoRed mt-0.5">
                    {Number(focused.total || 0).toLocaleString('es-MX')} total · {Number(focused.average || 0).toLocaleString('es-MX')}/hr
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Horas activas: {focused.activeHoursCount}
                  </div>
                </div>

                <div className="rounded-lg bg-white dark:bg-slate-900 p-3 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-extrabold uppercase text-slate-400">
                      Observaciones
                    </span>
                    <button
                      type="button"
                      onClick={() => setObsVisibleLocal((v) => !v)}
                      className="text-[10px] font-bold text-oxxoRed hover:underline"
                    >
                      {obsVisibleLocal ? 'Ocultar' : 'Mostrar'}
                    </button>
                  </div>
                  {!obsVisibleLocal ? (
                    <div className="text-[11px] text-slate-400 mt-1">Observaciones ocultas</div>
                  ) : (
                    <div className="mt-1 space-y-1.5">
                      <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                        {customObservations[focused.usuario] !== undefined
                          ? customObservations[focused.usuario] || 'Sin observaciones'
                          : focused.inconsistencies.length > 0
                          ? focused.inconsistencies.join(' · ')
                          : 'Sin observaciones relevantes'}
                      </div>
                      <input
                        type="text"
                        value={
                          customObservations[focused.usuario] !== undefined
                            ? customObservations[focused.usuario]
                            : focused.inconsistencies.join(' · ')
                        }
                        onChange={(e) =>
                          setCustomObservations((prev) => ({
                            ...prev,
                            [focused.usuario]: e.target.value,
                          }))
                        }
                        placeholder="Modificar observación..."
                        className="w-full px-2 py-1 text-[11px] rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:border-oxxoRed"
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-bold">Surtidor</th>
                  <th className="py-2.5 px-3 font-bold text-right">Total</th>
                  <th className="py-2.5 px-3 font-bold text-right">Prom./hr</th>
                  <th className="py-2.5 px-3 font-bold text-right">vs Equipo</th>
                  <th className="py-2.5 px-3 font-bold">Mejor hora</th>
                  <th className="py-2.5 px-3 font-bold">Rendimiento</th>
                  {obsVisibleLocal && <th className="py-2.5 px-3 font-bold">Observaciones</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {(selectedPickerId
                  ? dailyAnalysis.detailedPickers.filter((d) => d.id === selectedPickerId)
                  : dailyAnalysis.detailedPickers
                ).map((dp) => (
                  <tr
                    key={`det-row-${dp.id}`}
                    onClick={() => setSelectedPickerId(dp.id)}
                    className={`cursor-pointer transition ${
                      selectedPickerId === dp.id
                        ? 'bg-amber-50/70 dark:bg-amber-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <td className="py-2 px-3 font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                      {dp.usuario}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-oxxoRed">
                      {Number(dp.total || 0).toLocaleString('es-MX')}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-emerald-600">
                      {Number(dp.average || 0).toLocaleString('es-MX')}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold">
                      {dp.vsTeamPct}%
                    </td>
                    <td className="py-2 px-3 font-mono whitespace-nowrap">
                      {dp.bestHourLabel}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                          dp.performanceLevel === 'Sobresaliente'
                            ? 'bg-emerald-100 text-emerald-800'
                            : dp.performanceLevel === 'En línea'
                            ? 'bg-sky-100 text-sky-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {dp.performanceLevel}
                      </span>
                    </td>
                    {obsVisibleLocal && (
                      <td className="py-2 px-3 text-xs" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          value={
                            customObservations[dp.usuario] !== undefined
                              ? customObservations[dp.usuario]
                              : dp.inconsistencies.join(' · ')
                          }
                          onChange={(e) =>
                            setCustomObservations((prev) => ({
                              ...prev,
                              [dp.usuario]: e.target.value,
                            }))
                          }
                          placeholder="Sin observaciones"
                          className="w-full min-w-[200px] px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:border-oxxoRed"
                        />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
