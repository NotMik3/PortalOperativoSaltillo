export const DEFAULT_SHIFTS_CONFIG = [
  {
    id: '1er Turno',
    shortLabel: '1ER TURNO',
    startTime: '06:30',
    endTime: '13:30',
  },
  {
    id: '2do Turno',
    shortLabel: '2DO TURNO',
    startTime: '13:30',
    endTime: '22:30',
  },
  {
    id: '3er Turno',
    shortLabel: '3ER TURNO',
    startTime: '22:30',
    endTime: '06:30',
  },
];

export const GENERAL_SHIFT_OPTION = {
  id: 'General',
  label: 'GENERAL (ACUMULADO 3 TURNOS)',
  shortLabel: 'GENERAL',
  schedule: 'ACUMULADO 3 TURNOS',
  isGeneral: true,
};

function parseMinutes(hhmm, fallbackMinutes) {
  if (!hhmm || typeof hhmm !== 'string') return fallbackMinutes;
  const parts = hhmm.trim().split(':');
  if (parts.length < 2) return fallbackMinutes;
  const h = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return fallbackMinutes;
  return h * 60 + m;
}

export function buildShiftOptions(shiftsConfig = DEFAULT_SHIFTS_CONFIG) {
  const list =
    Array.isArray(shiftsConfig) && shiftsConfig.length > 0
      ? shiftsConfig
      : DEFAULT_SHIFTS_CONFIG;

  const formatted = list.map((s) => {
    const start = s.startTime || '06:30';
    const end = s.endTime || '13:30';
    const shortName = String(s.shortLabel || s.id || '').toUpperCase();
    return {
      id: s.id,
      label: `${shortName} (${start} - ${end})`,
      shortLabel: shortName,
      schedule: `${start} A ${end}`,
      startTime: start,
      endTime: end,
      isGeneral: false,
    };
  });

  return [...formatted, GENERAL_SHIFT_OPTION];
}

function isMinutesInRange(totalMinutes, startMin, endMin) {
  if (startMin === endMin) return false;
  if (startMin < endMin) {
    return totalMinutes >= startMin && totalMinutes < endMin;
  }
  return totalMinutes >= startMin || totalMinutes < endMin;
}

export function getShiftFromDate(
  dateObj = new Date(),
  shiftsConfig = DEFAULT_SHIFTS_CONFIG
) {
  const hours = dateObj.getHours();
  const minutes = dateObj.getMinutes();
  const totalMinutes = hours * 60 + minutes;

  const options = buildShiftOptions(shiftsConfig).filter((o) => !o.isGeneral);

  for (let i = 0; i < options.length; i++) {
    const opt = options[i];
    const startMin = parseMinutes(opt.startTime, 0);
    const endMin = parseMinutes(opt.endTime, 0);
    if (isMinutesInRange(totalMinutes, startMin, endMin)) {
      return opt;
    }
  }

  return (
    options[options.length - 1] || {
      id: '3er Turno',
      label: '3ER TURNO (22:30 - 06:30)',
      shortLabel: '3ER TURNO',
      schedule: '22:30 A 06:30',
      isGeneral: false,
    }
  );
}

export function detectShiftFromRecords(
  records,
  shiftsConfig = DEFAULT_SHIFTS_CONFIG
) {
  if (Array.isArray(records) && records.length > 0) {
    for (const r of records) {
      const raw = r.fecha;
      if (raw instanceof Date && !isNaN(raw)) {
        return {
          ...getShiftFromDate(raw, shiftsConfig),
          source: 'Archivo Excel',
        };
      }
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
        if (!isNaN(localDate)) {
          return {
            ...getShiftFromDate(localDate, shiftsConfig),
            source: 'Hora en archivo',
          };
        }
      }
      if (typeof raw === 'string' && raw.includes(':')) {
        const match = raw.match(/(\d{1,2}):(\d{2})/);
        if (match) {
          const d = new Date();
          d.setHours(parseInt(match[1], 10), parseInt(match[2], 10), 0, 0);
          return {
            ...getShiftFromDate(d, shiftsConfig),
            source: 'Hora en archivo',
          };
        }
      }
    }
  }

  return {
    ...getShiftFromDate(new Date(), shiftsConfig),
    source: 'Hora de carga',
  };
}

/**
 * Convierte el campo "fecha" de un registro del Excel en un Date (sólo importa la hora para el turno).
 * Acepta Date, número serial de Excel o texto con hora (HH:MM).
 */
export function extractRecordDate(raw) {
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
}

/**
 * Acumula reportes de Faltante Operativo (piezas, refri, cajas) a partir del historial
 * y el reporte activo sin duplicar la entrada que coincide con activeHistoryId.
 */
export function buildAccumulatedReports(
  history = [],
  currentReports = null,
  activeHistoryId = null
) {
  const mergeArea = (lists) => {
    const map = new Map();
    for (const list of lists) {
      if (!Array.isArray(list)) continue;
      for (const row of list) {
        if (!row) continue;
        const key = row.id ?? `${row.item || ''}_${row.producto || ''}`;
        if (!map.has(key)) {
          map.set(key, {
            ...row,
            sumaTotal: Number(row.sumaTotal) || 0,
            rawRecords: Array.isArray(row.rawRecords) ? [...row.rawRecords] : [],
          });
        } else {
          const existing = map.get(key);
          existing.sumaTotal += Number(row.sumaTotal) || 0;
          if (Array.isArray(row.rawRecords) && row.rawRecords.length > 0) {
            existing.rawRecords = [...(existing.rawRecords || []), ...row.rawRecords];
          }
          if (!existing.comentario && row.comentario) {
            existing.comentario = row.comentario;
          }
        }
      }
    }
    return Array.from(map.values());
  };

  const sources = [];
  const list = Array.isArray(history) ? history : [];

  for (const entry of list) {
    if (!entry?.reports) continue;
    if (activeHistoryId && entry.id === activeHistoryId && currentReports) {
      continue;
    }
    sources.push(entry.reports);
  }

  if (currentReports) {
    sources.push(currentReports);
  }

  return {
    piezas: mergeArea(sources.map((s) => s.piezas)),
    refri: mergeArea(sources.map((s) => s.refri)),
    cajas: mergeArea(sources.map((s) => s.cajas)),
  };
}
