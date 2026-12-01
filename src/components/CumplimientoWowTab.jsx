import React, { useState, useMemo, useEffect } from 'react';
import {
  Award,
  Plus,
  Trash2,
  CheckCircle2,
  Search,
  XCircle,
} from 'lucide-react';

const WOW_STORAGE_KEY = 'portal_operaciones_cumplimiento_wow_v2';

function computeEmployeeCompliancePct(emp) {
  const c1 = emp.habitosCsOk ? 100 : Math.max(0, Math.min(100, Number(emp.habitosCsPct) || 0));
  const c2 = emp.agendaOperativaOk
    ? 100
    : Math.max(0, Math.min(100, Number(emp.agendaOperativaPct) || 0));
  const c3 = emp.bbsOk ? 100 : Math.max(0, Math.min(100, Number(emp.bbsPct) || 0));
  return Number(((c1 + c2 + c3) / 3).toFixed(1));
}

export default function CumplimientoWowTab() {
  const [employees, setEmployees] = useState(() => {
    try {
      const saved = localStorage.getItem(WOW_STORAGE_KEY);
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [search, setSearch] = useState('');
  const [empName, setEmpName] = useState('');
  const [habitosCsPct, setHabitosCsPct] = useState('100');
  const [agendaOperativaPct, setAgendaOperativaPct] = useState('100');
  const [bbsPct, setBbsPct] = useState('100');

  useEffect(() => {
    try {
      localStorage.setItem(WOW_STORAGE_KEY, JSON.stringify(employees));
    } catch {
      // Ignorar
    }
  }, [employees]);

  const enrichedEmployees = useMemo(() => {
    return employees.map((emp) => ({
      ...emp,
      cumplimientoPct: computeEmployeeCompliancePct(emp),
    }));
  }, [employees]);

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

  const handleAddEmployee = (e) => {
    e.preventDefault();
    const cleanName = empName.trim();
    if (!cleanName) return;
    const p1 = Math.max(0, Math.min(100, Number(habitosCsPct) || 0));
    const p2 = Math.max(0, Math.min(100, Number(agendaOperativaPct) || 0));
    const p3 = Math.max(0, Math.min(100, Number(bbsPct) || 0));

    setEmployees((prev) => [
      ...prev,
      {
        id: `emp-wow-${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        nombre: cleanName,
        habitosCsPct: p1,
        habitosCsOk: p1 >= 100,
        agendaOperativaPct: p2,
        agendaOperativaOk: p2 >= 100,
        bbsPct: p3,
        bbsOk: p3 >= 100,
      },
    ]);
    setEmpName('');
    setHabitosCsPct('100');
    setAgendaOperativaPct('100');
    setBbsPct('100');
  };

  const updateEmployeeField = (id, patch) => {
    setEmployees((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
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
              {enrichedEmployees.length} {enrichedEmployees.length === 1 ? 'empleado evaluado' : 'empleados evaluados'}
            </p>
          </div>
          <Award className="w-8 h-8 text-emerald-600" />
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm space-y-1.5 text-xs">
          <div className="font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-oxxoRed" />
            Check lists evaluados
          </div>
          <div className="text-slate-600 dark:text-slate-300">• Habitos CS llenado diario</div>
          <div className="text-slate-600 dark:text-slate-300">• Agenda Operativa llenado diario</div>
          <div className="text-slate-600 dark:text-slate-300">• BBS 3 que se realizan por semana</div>
        </div>
      </div>

      <div className="rounded-xl overflow-hidden shadow-sm border border-slate-200 dark:border-slate-800">
        <div className="bg-oxxoRed text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
            <Award className="w-4 h-4 text-oxxoYellow" />
            <span>Cumplimiento WOW · Check lists por empleado</span>
          </div>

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

      <form
        onSubmit={handleAddEmployee}
        className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3"
      >
        <div className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-100">
          Agregar empleado a evaluación WOW
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
          <input
            type="text"
            value={empName}
            onChange={(e) => setEmpName(e.target.value)}
            placeholder="Nombre del empleado"
            className="px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 font-semibold focus:outline-none focus:border-oxxoRed"
          />

          <label className="flex items-center justify-between gap-2 px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950">
            <span className="truncate font-semibold">Habitos CS (%)</span>
            <input
              type="number"
              min="0"
              max="100"
              step="1"
              value={habitosCsPct}
              onChange={(e) => setHabitosCsPct(e.target.value)}
              className="w-16 text-right font-mono font-bold bg-transparent focus:outline-none"
            />
          </label>

          <label className="flex items-center justify-between gap-2 px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950">
            <span className="truncate font-semibold">Agenda Op. (%)</span>
            <input
              type="number"
              min="0"
              max="100"
              step="1"
              value={agendaOperativaPct}
              onChange={(e) => setAgendaOperativaPct(e.target.value)}
              className="w-16 text-right font-mono font-bold bg-transparent focus:outline-none"
            />
          </label>

          <label className="flex items-center justify-between gap-2 px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950">
            <span className="truncate font-semibold">BBS 3/sem (%)</span>
            <input
              type="number"
              min="0"
              max="100"
              step="1"
              value={bbsPct}
              onChange={(e) => setBbsPct(e.target.value)}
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
                <th className="py-2.5 px-3 font-bold text-center">Habitos CS (diario)</th>
                <th className="py-2.5 px-3 font-bold text-center">Agenda Operativa (diario)</th>
                <th className="py-2.5 px-3 font-bold text-center">BBS (3 por semana)</th>
                <th className="py-2.5 px-3 font-bold text-right">% Cumplimiento</th>
                <th className="py-2.5 px-3 font-bold text-center">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    Agrega empleados para calcular su porcentaje de cumplimiento WOW.
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-2 px-3 font-bold text-slate-800 dark:text-slate-100">
                      {emp.nombre}
                    </td>
                    <td className="py-2 px-3 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={Boolean(emp.habitosCsOk)}
                          onChange={(e) =>
                            updateEmployeeField(emp.id, {
                              habitosCsOk: e.target.checked,
                              habitosCsPct: e.target.checked ? 100 : 0,
                            })
                          }
                          className="rounded border-slate-300 text-emerald-600"
                        />
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={emp.habitosCsPct ?? 0}
                          onChange={(e) => {
                            const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                            updateEmployeeField(emp.id, {
                              habitosCsPct: val,
                              habitosCsOk: val >= 100,
                            });
                          }}
                          className="w-14 px-1.5 py-0.5 text-right font-mono border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-950"
                        />
                        <span>%</span>
                      </div>
                    </td>
                    <td className="py-2 px-3 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={Boolean(emp.agendaOperativaOk)}
                          onChange={(e) =>
                            updateEmployeeField(emp.id, {
                              agendaOperativaOk: e.target.checked,
                              agendaOperativaPct: e.target.checked ? 100 : 0,
                            })
                          }
                          className="rounded border-slate-300 text-emerald-600"
                        />
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={emp.agendaOperativaPct ?? 0}
                          onChange={(e) => {
                            const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                            updateEmployeeField(emp.id, {
                              agendaOperativaPct: val,
                              agendaOperativaOk: val >= 100,
                            });
                          }}
                          className="w-14 px-1.5 py-0.5 text-right font-mono border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-950"
                        />
                        <span>%</span>
                      </div>
                    </td>
                    <td className="py-2 px-3 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={Boolean(emp.bbsOk)}
                          onChange={(e) =>
                            updateEmployeeField(emp.id, {
                              bbsOk: e.target.checked,
                              bbsPct: e.target.checked ? 100 : 0,
                            })
                          }
                          className="rounded border-slate-300 text-emerald-600"
                        />
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={emp.bbsPct ?? 0}
                          onChange={(e) => {
                            const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                            updateEmployeeField(emp.id, {
                              bbsPct: val,
                              bbsOk: val >= 100,
                            });
                          }}
                          className="w-14 px-1.5 py-0.5 text-right font-mono border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-950"
                        />
                        <span>%</span>
                      </div>
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-black text-emerald-600">
                      {emp.cumplimientoPct.toFixed(1)}%
                    </td>
                    <td className="py-2 px-3 text-center">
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
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
