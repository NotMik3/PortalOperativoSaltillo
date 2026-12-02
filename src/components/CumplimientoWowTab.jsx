import React, { useState, useMemo, useEffect } from 'react';
import {
  Award,
  Plus,
  Trash2,
  CheckCircle2,
  Search,
  RotateCcw,
} from 'lucide-react';

const WOW_STORAGE_KEY = 'portal_operaciones_cumplimiento_wow_v3';

export const DEFAULT_WOW_CONFIG = {
  habitosRule: 'lv_t1_t2_ls_t1', // 'lv_t1_t2_ls_t1' | 'lv_all' | 'ls_all' | 'ld_all'
  agendaRule: 'lv_t1_t2_ls_t1',
  bbsGoal: 3,
  includeSaturdayT1: true,
};

const WEEK_DAYS_LV = [
  { key: 'lun', label: 'Lun' },
  { key: 'mar', label: 'Mar' },
  { key: 'mie', label: 'Mié' },
  { key: 'jue', label: 'Jue' },
  { key: 'vie', label: 'Vie' },
];

const WEEK_DAYS_FULL = [
  { key: 'lun', label: 'Lun' },
  { key: 'mar', label: 'Mar' },
  { key: 'mie', label: 'Mié' },
  { key: 'jue', label: 'Jue' },
  { key: 'vie', label: 'Vie' },
  { key: 'sab', label: 'Sáb' },
  { key: 'dom', label: 'Dom' },
];

export function getRequiredDaysForRule(rule, shiftType = '1er Turno') {
  const sLow = String(shiftType || '').toLowerCase();
  const isT1 = sLow.includes('1er') || sLow.includes('turno 1') || sLow.includes('t1');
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
  return WEEK_DAYS_LV; // Lun - Vie (Turno 2 / otros)
}

function makeEmptyDaysMap() {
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

function computeEmployeeCompliancePct(emp, wowCfg) {
  const cfg = { ...DEFAULT_WOW_CONFIG, ...(wowCfg || {}) };
  const shiftType = emp.turnoWow || '1er Turno';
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

export default function CumplimientoWowTab({ wowConfig = DEFAULT_WOW_CONFIG }) {
  const effectiveCfg = useMemo(
    () => ({ ...DEFAULT_WOW_CONFIG, ...(wowConfig || {}) }),
    [wowConfig]
  );
  const bbsGoal = Math.max(1, Number(effectiveCfg.bbsGoal) || 3);

  const [employees, setEmployees] = useState(() => {
    try {
      const saved = localStorage.getItem(WOW_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
      // Migrate from v2 if present
      const legacy = localStorage.getItem('portal_operaciones_cumplimiento_wow_v2');
      if (legacy) {
        const parsedLegacy = JSON.parse(legacy);
        if (Array.isArray(parsedLegacy)) {
          return parsedLegacy.map((item) => ({
            id: item.id || `emp-wow-${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            nombre: item.nombre || 'Empleado',
            turnoWow: '1er Turno',
            habitosDays: makeEmptyDaysMap(),
            agendaDays: makeEmptyDaysMap(),
            bbsCount: Number(item.bbsCount) || 0,
          }));
        }
      }
      return [];
    } catch {
      return [];
    }
  });

  const [search, setSearch] = useState('');
  const [empName, setEmpName] = useState('');
  const [empTurnoWow, setEmpTurnoWow] = useState('1er Turno');
  const [bbsCountInput, setBbsCountInput] = useState(String(bbsGoal));

  useEffect(() => {
    try {
      localStorage.setItem(WOW_STORAGE_KEY, JSON.stringify(employees));
    } catch {
      // Ignorar
    }
  }, [employees]);

  // Keep legacy key synced for Dashboard summary card
  useEffect(() => {
    try {
      const legacyMapped = employees.map((emp) => {
        const metrics = computeEmployeeCompliancePct(emp, effectiveCfg);
        return {
          id: emp.id,
          nombre: emp.nombre,
          habitosCsPct: metrics.pctHabitos,
          habitosCsOk: metrics.pctHabitos >= 100,
          agendaOperativaPct: metrics.pctAgenda,
          agendaOperativaOk: metrics.pctAgenda >= 100,
          bbsCount: Number(emp.bbsCount) || 0,
          bbsPct: metrics.pctBbs,
          bbsOk: metrics.bbsCumplido,
        };
      });
      localStorage.setItem('portal_operaciones_cumplimiento_wow_v2', JSON.stringify(legacyMapped));
    } catch {
      // Ignorar
    }
  }, [employees, effectiveCfg]);

  const enrichedEmployees = useMemo(() => {
    return employees.map((emp) => {
      const metrics = computeEmployeeCompliancePct(emp, effectiveCfg);
      const reqHabitos = getRequiredDaysForRule(effectiveCfg.habitosRule, emp.turnoWow || '1er Turno');
      const reqAgenda = getRequiredDaysForRule(effectiveCfg.agendaRule, emp.turnoWow || '1er Turno');
      return {
        ...emp,
        turnoWow: emp.turnoWow || '1er Turno',
        habitosDays: emp.habitosDays || makeEmptyDaysMap(),
        agendaDays: emp.agendaDays || makeEmptyDaysMap(),
        bbsCount: Math.max(0, Number(emp.bbsCount) || 0),
        reqHabitos,
        reqAgenda,
        ...metrics,
      };
    });
  }, [employees, effectiveCfg]);

  const filteredEmployees = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return enrichedEmployees;
    return enrichedEmployees.filter((emp) =>
      String(emp.nombre || '').toLowerCase().includes(q)
    );
  }, [enrichedEmployees, search]);

  const teamOverallPct = useMemo(() => {
    if (enrichedEmployees.length === 0) return '0.0';
    const sum = enrichedEmployees.reduce((acc, e) => acc + e.cumplimientoPct, 0);
    return (sum / enrichedEmployees.length).toFixed(1);
  }, [enrichedEmployees]);

  const totalBbsDone = useMemo(() => {
    return enrichedEmployees.reduce((acc, e) => acc + (Number(e.bbsCount) || 0), 0);
  }, [enrichedEmployees]);

  const handleAddEmployee = (e) => {
    e.preventDefault();
    const cleanName = empName.trim();
    if (!cleanName) return;
    const countNum = Math.max(0, parseInt(bbsCountInput, 10) || 0);

    setEmployees((prev) => [
      ...prev,
      {
        id: `emp-wow-${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        nombre: cleanName,
        turnoWow: empTurnoWow,
        habitosDays: makeEmptyDaysMap(),
        agendaDays: makeEmptyDaysMap(),
        bbsCount: countNum,
      },
    ]);
    setEmpName('');
    setBbsCountInput(String(bbsGoal));
  };

  const toggleDayCheck = (empId, fieldName, dayKey) => {
    setEmployees((prev) =>
      prev.map((item) => {
        if (item.id !== empId) return item;
        const curMap = item[fieldName] || makeEmptyDaysMap();
        return {
          ...item,
          [fieldName]: {
            ...curMap,
            [dayKey]: !curMap[dayKey],
          },
        };
      })
    );
  };

  const updateEmployeeField = (id, patch) => {
    setEmployees((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const handleResetWeekChecks = () => {
    setEmployees((prev) =>
      prev.map((item) => ({
        ...item,
        habitosDays: makeEmptyDaysMap(),
        agendaDays: makeEmptyDaysMap(),
        bbsCount: 0,
      }))
    );
  };

  const ruleDescription = (r) => {
    if (r === 'ld_all') return 'Lunes a Domingo (todos los turnos)';
    if (r === 'ls_all') return 'Lunes a Sábado (todos los turnos)';
    if (r === 'lv_all') return 'Lunes a Viernes (todos los turnos)';
    return 'Lunes a Viernes (Turno 1 y 2) · Lunes a Sábado (Turno 1)';
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Cumplimiento general del equipo
            </span>
            <div className="text-3xl font-black text-emerald-600 mt-1">
              {teamOverallPct}%
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {enrichedEmployees.length}{' '}
              {enrichedEmployees.length === 1 ? 'empleado evaluado' : 'empleados evaluados'} ·{' '}
              <strong className="font-mono">{totalBbsDone}</strong> BBS realizados
            </p>
          </div>
          <Award className="w-8 h-8 text-emerald-600" />
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm space-y-1.5 text-xs">
          <div className="font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-oxxoRed" />
            Reglas activas (Configuración → Cumplimiento WOW)
          </div>
          <div className="text-slate-600 dark:text-slate-300">
            • <strong>Hábitos CS:</strong> {ruleDescription(effectiveCfg.habitosRule)}
          </div>
          <div className="text-slate-600 dark:text-slate-300">
            • <strong>Agenda Operativa:</strong> {ruleDescription(effectiveCfg.agendaRule)}
          </div>
          <div className="text-slate-600 dark:text-slate-300">
            • <strong>BBS:</strong> cumplido al tener <strong>{bbsGoal}</strong> realizados
          </div>
        </div>
      </div>

      <div className="rounded-xl overflow-hidden shadow-sm border border-slate-200 dark:border-slate-800">
        <div className="bg-oxxoRed text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
            <Award className="w-4 h-4 text-oxxoYellow" />
            <span>Cumplimiento WOW · Seguimiento diario por empleado</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {employees.length > 0 && (
              <button
                type="button"
                onClick={handleResetWeekChecks}
                title="Reiniciar checks de la semana"
                className="inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 text-white text-xs font-bold px-3 py-1.5 rounded-lg transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reiniciar semana
              </button>
            )}

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar empleado..."
                className="w-full bg-white text-slate-800 rounded-md pl-8 pr-3 py-1 text-xs focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      <form
        onSubmit={handleAddEmployee}
        className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3"
      >
        <div className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-100">
          Agregar empleado a evaluación WOW
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
          <input
            type="text"
            value={empName}
            onChange={(e) => setEmpName(e.target.value)}
            placeholder="Nombre del empleado"
            className="px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 font-semibold focus:outline-none focus:border-oxxoRed"
          />

          <select
            value={empTurnoWow}
            onChange={(e) => setEmpTurnoWow(e.target.value)}
            aria-label="Turno del empleado"
            className="px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 font-bold focus:outline-none focus:border-oxxoRed"
          >
            <option value="1er Turno">1er Turno (Lun - Sáb)</option>
            <option value="2do Turno">2do Turno (Lun - Vie)</option>
          </select>

          <label className="flex items-center justify-between gap-2 px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950">
            <span className="truncate font-semibold"># BBS (meta {bbsGoal})</span>
            <input
              type="number"
              min="0"
              step="1"
              value={bbsCountInput}
              onChange={(e) => setBbsCountInput(e.target.value)}
              className="w-16 text-right font-mono font-bold bg-transparent focus:outline-none"
            />
          </label>

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Agregar
          </button>
        </div>
      </form>

      <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-oxxoDark text-white">
              <tr>
                <th className="py-2.5 px-3 font-bold">Empleado</th>
                <th className="py-2.5 px-3 font-bold">Turno</th>
                <th className="py-2.5 px-3 font-bold text-center">Hábitos CS (Check por día)</th>
                <th className="py-2.5 px-3 font-bold text-center">Agenda Operativa (Check por día)</th>
                <th className="py-2.5 px-3 font-bold text-center">BBS (Cumplido = {bbsGoal})</th>
                <th className="py-2.5 px-3 font-bold text-right">% Cumplimiento</th>
                <th className="py-2.5 px-3 font-bold text-center">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    Agrega empleados para marcar sus días realizados de Hábitos CS, Agenda Operativa y BBS.
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp) => {
                  const bbsCountVal = Number(emp.bbsCount) || 0;
                  const meetsGoal = bbsCountVal >= bbsGoal;

                  return (
                    <tr key={emp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="py-2.5 px-3 font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                        {emp.nombre}
                      </td>

                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <select
                          value={emp.turnoWow || '1er Turno'}
                          onChange={(e) =>
                            updateEmployeeField(emp.id, { turnoWow: e.target.value })
                          }
                          className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold"
                        >
                          <option value="1er Turno">1er Turno</option>
                          <option value="2do Turno">2do Turno</option>
                        </select>
                      </td>

                      {/* Hábitos CS daily checkboxes */}
                      <td className="py-2.5 px-3 text-center">
                        <div className="inline-flex flex-wrap items-center justify-center gap-1.5">
                          {emp.reqHabitos.map((dayObj) => {
                            const checked = Boolean(emp.habitosDays?.[dayObj.key]);
                            return (
                              <label
                                key={`hab-${emp.id}-${dayObj.key}`}
                                className={`cursor-pointer inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-bold transition ${
                                  checked
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:border-emerald-500'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    toggleDayCheck(emp.id, 'habitosDays', dayObj.key)
                                  }
                                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                                />
                                <span>{dayObj.label}</span>
                              </label>
                            );
                          })}
                          <span className="ml-1 font-mono text-[10px] font-extrabold text-slate-500 dark:text-slate-400">
                            ({emp.hDone}/{emp.hTotal})
                          </span>
                        </div>
                      </td>

                      {/* Agenda Operativa daily checkboxes */}
                      <td className="py-2.5 px-3 text-center">
                        <div className="inline-flex flex-wrap items-center justify-center gap-1.5">
                          {emp.reqAgenda.map((dayObj) => {
                            const checked = Boolean(emp.agendaDays?.[dayObj.key]);
                            return (
                              <label
                                key={`ag-${emp.id}-${dayObj.key}`}
                                className={`cursor-pointer inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-bold transition ${
                                  checked
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:border-emerald-500'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    toggleDayCheck(emp.id, 'agendaDays', dayObj.key)
                                  }
                                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                                />
                                <span>{dayObj.label}</span>
                              </label>
                            );
                          })}
                          <span className="ml-1 font-mono text-[10px] font-extrabold text-slate-500 dark:text-slate-400">
                            ({emp.aDone}/{emp.aTotal})
                          </span>
                        </div>
                      </td>

                      {/* BBS: cumplido al tener 3 */}
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <div className="inline-flex items-center justify-center gap-2">
                          <input
                            type="number"
                            min="0"
                            step="1"
                            aria-label={`Número de BBS realizados por ${emp.nombre}`}
                            value={bbsCountVal}
                            onChange={(e) => {
                              const nextCount = Math.max(0, parseInt(e.target.value, 10) || 0);
                              updateEmployeeField(emp.id, { bbsCount: nextCount });
                            }}
                            className="w-14 px-1.5 py-1 text-right font-mono font-bold border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-950"
                          />

                          {meetsGoal ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300">
                              Cumplido ({bbsCountVal}/{bbsGoal})
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-100 text-amber-800 border border-amber-300">
                              Pendiente ({bbsCountVal}/{bbsGoal})
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-2.5 px-3 text-right font-mono font-black text-emerald-600">
                        {emp.cumplimientoPct.toFixed(1)}%
                      </td>

                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            setEmployees((prev) => prev.filter((item) => item.id !== emp.id))
                          }
                          title="Eliminar empleado"
                          className="p-1 text-slate-400 hover:text-red-600 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
