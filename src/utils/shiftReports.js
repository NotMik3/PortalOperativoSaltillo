// Reportes de líneas eliminadas por turno (funciones puras, sin React ni Excel).
//
// Un archivo de Excel puede traer registros de varios turnos. Al cargarlo se guarda en el historial:
//   entry.reports       -> reporte de TODO el archivo (aquí viven los comentarios que asigna el usuario)
//   entry.shiftReports  -> sólo si el archivo cubre más de un turno: { [idTurno]: reporte de ese turno }
// Así todos los dispositivos calculan lo mismo, sin depender de tener el archivo cargado en memoria.

import { DEFAULT_SHIFTS_CONFIG, getShiftFromDate, extractRecordDate } from './shiftUtils.js';

const AREAS = ['piezas', 'refri', 'cajas'];

export const normShift = (val) =>
  String(val || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');

/** ¿El turno "shiftLike" (id/shortLabel) corresponde al turno definido por keyId/keyLabel? */
export function matchesShiftKey(shiftLike, keyId, keyLabel) {
  if (!shiftLike) return false;
  const eId = normShift(shiftLike.id);
  const eShort = normShift(shiftLike.shortLabel);
  const tId = normShift(keyId);
  const tLbl = normShift(keyLabel);
  return Boolean(
    (tId && (eId === tId || eShort === tId)) || (tLbl && (eId === tLbl || eShort === tLbl))
  );
}

export function getShiftDefs(shiftsConfig) {
  const list = Array.isArray(shiftsConfig) && shiftsConfig.length > 0 ? shiftsConfig : DEFAULT_SHIFTS_CONFIG;
  return list.map((s) => ({ id: s.id, shortLabel: s.shortLabel || s.id }));
}

/** Reparte los registros por turno según su hora. Devuelve null si ningún registro trae hora. */
export function splitRecordsByShift(records, shiftsConfig, fallbackShiftId) {
  if (!Array.isArray(records) || records.length === 0) return null;
  const out = {};
  const undated = [];
  let anyDated = false;
  for (const rec of records) {
    const dt = extractRecordDate(rec.fecha);
    if (!dt) { undated.push(rec); continue; }
    anyDated = true;
    const id = getShiftFromDate(dt, shiftsConfig)?.id || fallbackShiftId || '1er Turno';
    (out[id] || (out[id] = [])).push(rec);
  }
  if (!anyDated) return null;
  if (undated.length > 0) {
    const id = fallbackShiftId || Object.keys(out)[0];
    (out[id] || (out[id] = [])).push(...undated);
  }
  return out;
}

/**
 * Reportes por turno para guardar en el historial. Devuelve null si el archivo cubre un solo turno
 * (en ese caso basta entry.reports + entry.shift).
 *   analyze(records, config) -> reporte   (se inyecta runLneAnalysis)
 */
export function buildShiftReports(records, config, shiftsConfig, fallbackShiftId, analyze) {
  const split = splitRecordsByShift(records, shiftsConfig, fallbackShiftId);
  if (!split) return null;
  const ids = Object.keys(split).filter((k) => split[k].length > 0);
  if (ids.length <= 1) return null;
  const out = {};
  for (const id of ids) out[id] = analyze(split[id], config);
  return out;
}

/** Copia los comentarios (por id de fila) de `source` en `rep`. */
export function withCommentsFrom(rep, source) {
  if (!rep || !source) return rep || null;
  const next = { ...rep };
  for (const area of AREAS) {
    const comments = new Map();
    for (const r of source[area] || []) if (r.comentario) comments.set(r.id, r.comentario);
    next[area] = (rep[area] || []).map((r) =>
      comments.has(r.id) ? { ...r, comentario: comments.get(r.id) } : r
    );
  }
  return next;
}

const entryShiftKey = (entry, sDef) => {
  if (!entry?.shiftReports) return null;
  return (
    Object.keys(entry.shiftReports).find((k) => matchesShiftKey({ id: k }, sDef.id, sDef.shortLabel)) || null
  );
};

const entryCoversShift = (entry, sDef) =>
  entry?.shiftReports
    ? Boolean(entryShiftKey(entry, sDef))
    : Boolean(entry?.shift && matchesShiftKey(entry.shift, sDef.id, sDef.shortLabel));

/**
 * Reporte de un turno: el de la entrada más reciente que cubra ese turno
 * (si se está viendo una entrada concreta del historial y cubre el turno, se prefiere esa).
 */
export function pickShiftReport(history, sDef, activeHistoryId) {
  const covering = (Array.isArray(history) ? history : []).filter((e) => entryCoversShift(e, sDef));
  const entry = covering.find((e) => e.id === activeHistoryId) || covering[0] || null;
  if (!entry) return null;
  if (entry.shiftReports) {
    const key = entryShiftKey(entry, sDef);
    return { entry, report: withCommentsFrom(entry.shiftReports[key], entry.reports) };
  }
  return { entry, report: entry.reports || null };
}

/** Suma varios reportes (uno por turno) fila por fila. */
export function mergeReports(list) {
  const reps = (list || []).filter(Boolean);
  const out = { piezas: [], refri: [], cajas: [] };
  for (const area of AREAS) {
    const map = new Map();
    for (const rep of reps) {
      for (const r of rep[area] || []) {
        const cur = map.get(r.id);
        if (!cur) {
          map.set(r.id, {
            ...r,
            sumaTotal: Number(r.sumaTotal) || 0,
            users: [...(r.users || [])],
            userLines: { ...(r.userLines || {}) },
            rawRecords: [...(r.rawRecords || [])],
            comentario: r.comentario || '',
          });
        } else {
          cur.sumaTotal += Number(r.sumaTotal) || 0;
          for (const u of r.users || []) if (!cur.users.includes(u)) cur.users.push(u);
          for (const [u, n] of Object.entries(r.userLines || {})) cur.userLines[u] = (cur.userLines[u] || 0) + n;
          cur.rawRecords.push(...(r.rawRecords || []));
          if (!cur.comentario && r.comentario) cur.comentario = r.comentario;
        }
      }
    }
    out[area] = [...map.values()];
    if (area !== 'refri') out[area].sort((a, b) => b.sumaTotal - a.sumaTotal);
  }
  return out;
}

/** Líneas eliminadas por área (sin filas UDA, como en el dashboard). */
export function getAreaBreakdown(rep, config) {
  const uda5 = new Set((config?.uda5 || []).map((x) => String(x).trim()));
  const isUda = (r) => {
    const code = String(r?.item || '').trim();
    const tag = String(r?.uda || '').trim().toUpperCase();
    return tag === 'UDA5' || tag === 'UDA' || uda5.has(code);
  };
  const sum = (rows) => (rows || []).reduce((s, r) => (isUda(r) ? s : s + (Number(r.sumaTotal) || 0)), 0);
  return { cajas: sum(rep?.cajas), piezas: sum(rep?.piezas), refri: sum(rep?.refri) };
}
export const sumAreas = (bd) => (bd ? (bd.cajas || 0) + (bd.piezas || 0) + (bd.refri || 0) : 0);

/**
 * Resumen por turno + acumulado de los 3 turnos, a partir del historial.
 * Devuelve { byShiftSummary, accumulatedReport, totalAreaBreakdown, accumulated3Shifts }.
 */
export function summarizeShifts(history, shiftsConfig, config, activeHistoryId) {
  const byShiftSummary = getShiftDefs(shiftsConfig).map((sDef) => {
    const picked = pickShiftReport(history, sDef, activeHistoryId);
    const areaBreakdown = getAreaBreakdown(picked?.report, config);
    return {
      id: sDef.id,
      label: sDef.shortLabel,
      lines: sumAreas(areaBreakdown),
      areaBreakdown,
      reports: picked?.report || null,
      uploadedAt: picked?.entry?.uploadedAt || '',
    };
  });
  const totalAreaBreakdown = byShiftSummary.reduce(
    (a, s) => ({
      cajas: a.cajas + s.areaBreakdown.cajas,
      piezas: a.piezas + s.areaBreakdown.piezas,
      refri: a.refri + s.areaBreakdown.refri,
    }),
    { cajas: 0, piezas: 0, refri: 0 }
  );
  return {
    byShiftSummary,
    accumulatedReport: mergeReports(byShiftSummary.map((s) => s.reports)),
    totalAreaBreakdown,
    accumulated3Shifts: sumAreas(totalAreaBreakdown),
  };
}

/** Reporte acumulado de los 3 turnos (lo usa la pestaña Faltante en modo General). */
export function buildAccumulatedReports(history, currentReports, activeHistoryId, shiftsConfig) {
  const { accumulatedReport } = summarizeShifts(history, shiftsConfig, null, activeHistoryId);
  const empty = ['piezas', 'refri', 'cajas'].every((a) => accumulatedReport[a].length === 0);
  // Si el reporte en pantalla aún no está en el historial, se usa tal cual
  if (empty && currentReports) return currentReports;
  return accumulatedReport;
}
