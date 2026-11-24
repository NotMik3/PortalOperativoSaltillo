export const DEFAULT_SHIFTS_CONFIG = [
  {
    id: '1er Turno',
    shortLabel: '1er Turno',
    startTime: '06:30',
    endTime: '13:30',
  },
  {
    id: '2do Turno',
    shortLabel: '2do Turno',
    startTime: '13:30',
    endTime: '22:30',
  },
  {
    id: '3er Turno',
    shortLabel: '3er Turno',
    startTime: '22:30',
    endTime: '06:30',
  },
];

export const GENERAL_SHIFT_OPTION = {
  id: 'General',
  label: 'General (Acumulado 3 Turnos)',
  shortLabel: 'General',
  schedule: 'Acumulado 3 Turnos',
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
    const shortName = s.shortLabel || s.id;
    return {
      id: s.id,
      label: `${shortName} (${start} - ${end})`,
      shortLabel: shortName,
      schedule: `${start} a ${end}`,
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
  // Cruza medianoche (ej. 22:30 a 06:30)
  return totalMinutes >= startMin || totalMinutes < endMin;
}

/**
 * Detecta el turno operativo según la configuración de horarios vigente
 */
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

  return options[options.length - 1] || {
    id: '3er Turno',
    label: '3er Turno (22:30 - 06:30)',
    shortLabel: '3er Turno',
    schedule: '22:30 a 06:30',
    isGeneral: false,
  };
}

/**
 * Intenta extraer una fecha/hora de la columna Fecha de los registros o usa la hora actual
 */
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
 * Combina y acumula los reportes de los 3 turnos (del histórico + reporte activo) para la vista General
 */
export function buildAccumulatedReports(history = [], currentReports = null, activeHistoryId = null) {
  const mergeArea = (areaKey, includeUda = false) => {
    const map = new Map();

    const ingestRows = (rows) => {
      if (!Array.isArray(rows)) return;
      for (const r of rows) {
        const key = includeUda
          ? `${r.item}||${r.producto}||${r.pivote}||${r.paqexist}||${r.uda || ''}`
          : `${r.item}||${r.producto}||${r.pivote}||${r.paqexist}`;

        if (map.has(key)) {
          const existing = map.get(key);
          existing.sumaTotal += Number(r.sumaTotal) || 0;
          if (!existing.comentario && r.comentario) {
            existing.comentario = r.comentario;
          }
        } else {
          map.set(key, {
            ...r,
            id: key,
            sumaTotal: Number(r.sumaTotal) || 0,
            comentario: r.comentario || '',
          });
        }
      }
    };

    // Tomar el reporte más reciente de cada uno de los 3 turnos desde el histórico
    const seenShifts = new Set();
    for (const entry of history) {
      if (activeHistoryId && entry.id === activeHistoryId) continue;
      const shiftId = entry.shift?.id;
      if (!shiftId || seenShifts.has(shiftId)) continue;
      seenShifts.add(shiftId);
      ingestRows(entry.reports?.[areaKey]);
      if (seenShifts.size >= 3) break;
    }

    if (currentReports) {
      ingestRows(currentReports[areaKey]);
    }

    const result = Array.from(map.values());
    if (!includeUda) {
      result.sort((a, b) => b.sumaTotal - a.sumaTotal);
    }
    return result;
  };

  return {
    piezas: mergeArea('piezas', false),
    refri: mergeArea('refri', true),
    cajas: mergeArea('cajas', false),
  };
}
