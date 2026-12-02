// Cálculo de cumplimiento WOW (funciones puras, sin React).
import { DEFAULT_WOW_CONFIG } from '../config/defaults';

export const WEEK_DAYS_LV = [
  { key: 'lun', label: 'Lun' },
  { key: 'mar', label: 'Mar' },
  { key: 'mie', label: 'Mié' },
  { key: 'jue', label: 'Jue' },
  { key: 'vie', label: 'Vie' },
];

export const WEEK_DAYS_FULL = [
  { key: 'lun', label: 'Lun' },
  { key: 'mar', label: 'Mar' },
  { key: 'mie', label: 'Mié' },
  { key: 'jue', label: 'Jue' },
  { key: 'vie', label: 'Vie' },
  { key: 'sab', label: 'Sáb' },
  { key: 'dom', label: 'Dom' },
];

export function normalizeWowShift(rawShift) {
  const s = String(rawShift || '').trim().toLowerCase();
  if (s.includes('2do') || s.includes('segundo') || s === 't2' || s === 'turno 2') {
    return '2do Turno';
  }
  if (s.includes('3er') || s.includes('tercer') || s === 't3' || s === 'turno 3') {
    return '3er Turno';
  }
  return '1er Turno';
}

export function getRequiredDaysForRule(rule, shiftType = '1er Turno') {
  const norm = normalizeWowShift(shiftType);
  const isT1 = norm === '1er Turno';
  if (rule === 'ld_all') {
    return WEEK_DAYS_FULL;
  }
  if (rule === 'ls_all') {
    return WEEK_DAYS_FULL.slice(0, 6);
  }
  if (rule === 'lv_all') {
    return WEEK_DAYS_LV;
  }
  // 'lv_t1_t2_ls_t1': Lunes a Viernes para Turno 1 y 2; Lunes a Sábado para Turno 1
  if (isT1) {
    return WEEK_DAYS_FULL.slice(0, 6); // Lun - Sáb
  }
  return WEEK_DAYS_LV; // Lun - Vie
}

export function makeEmptyDaysMap() {
  return {
    lun: false,
    mar: false,
    mie: false,
    jue: false,
    vie: false,
    sab: false,
    dom: false,
  };
}

export function computeEmployeeCompliancePct(emp, wowCfg) {
  const cfg = { ...DEFAULT_WOW_CONFIG, ...(wowCfg || {}) };
  const shiftType = normalizeWowShift(emp.turnoWow || '1er Turno');
  const reqHabitos = getRequiredDaysForRule(cfg.habitosRule, shiftType);
  const reqAgenda = getRequiredDaysForRule(cfg.agendaRule, shiftType);
  const bbsGoal = Math.max(1, Number(cfg.bbsGoal) || 3);

  const hDays = emp.habitosDays || makeEmptyDaysMap();
  const hDone = reqHabitos.filter((d) => Boolean(hDays[d.key])).length;
  const pctHabitos = reqHabitos.length > 0 ? Math.min(100, (hDone / reqHabitos.length) * 100) : 100;

  const aDays = emp.agendaDays || makeEmptyDaysMap();
  const aDone = reqAgenda.filter((d) => Boolean(aDays[d.key])).length;
  const pctAgenda = reqAgenda.length > 0 ? Math.min(100, (aDone / reqAgenda.length) * 100) : 100;

  const bbsCount = Math.max(0, Number(emp.bbsCount) || 0);
  const pctBbs = bbsCount >= bbsGoal ? 100 : Math.min(100, (bbsCount / bbsGoal) * 100);

  return {
    pctHabitos,
    pctAgenda,
    pctBbs,
    hDone,
    hTotal: reqHabitos.length,
    aDone,
    aTotal: reqAgenda.length,
    bbsCumplido: bbsCount >= bbsGoal,
    cumplimientoPct: Number(((pctHabitos + pctAgenda + pctBbs) / 3).toFixed(1)),
  };
}
