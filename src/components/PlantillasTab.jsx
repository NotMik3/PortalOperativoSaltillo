import React, { useMemo, useState } from 'react';
import {
  Users,
  Plus,
  Trash2,
  ArrowLeftRight,
  CheckCircle2,
  UserX,
  UserCheck,
  Briefcase,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

export const WORK_AREAS = ['Cajas', 'Secos', 'Refri'];

export const DEFAULT_TEAMS = [
  'Secos - Alimentacion',
  'Secos - Surtido',
  'Secos - Consolidacion',
  'Cajas - Surtido',
  'Refri - Surtido',
];

export const DEFAULT_STAFF = [
  {
    id: 'st-1',
    nombre: 'Carlos Mendoza',
    nomina: '10482',
    area: 'Secos',
    equipo: 'Secos - Surtido',
    asistencia: 'ASISTIO',
    flexibilidad: '',
  },
  {
    id: 'st-2',
    nombre: 'Ana Torres',
    nomina: '10519',
    area: 'Secos',
    equipo: 'Secos - Alimentacion',
    asistencia: 'ASISTIO',
    flexibilidad: 'Secos - Surtido',
  },
  {
    id: 'st-3',
    nombre: 'Luis Herrera',
    nomina: '10604',
    area: 'Cajas',
    equipo: 'Cajas - Surtido',
    asistencia: 'FALTA',
    flexibilidad: '',
  },
];

const ATTENDANCE_OPTIONS = ['ASISTIO', 'FALTA', 'INCAPACIDAD', 'VACACIONES', 'DESCANSO'];

export default function PlantillasTab({
  activeArea = 'Secos',
  onSelectArea,
  teams = DEFAULT_TEAMS,
  onUpdateTeams,
  staff = DEFAULT_STAFF,
  onAddStaff,
  onUpdateStaff,
  onDeleteStaff,
}) {
  const [newTeamName, setNewTeamName] = useState('');
  const [newName, setNewName] = useState('');
  const [newNomina, setNewNomina] = useState('');
  const [newArea, setNewArea] = useState(activeArea || 'Secos');
  const [newEquipo, setNewEquipo] = useState(teams[0] || 'Secos - Surtido');
  const [newFlex, setNewFlex] = useState('');
  const [teamFilter, setTeamFilter] = useState('TODOS');
  const [minimizedTeamBox, setMinimizedTeamBox] = useState(false);
  const [minimizedStaffBox, setMinimizedStaffBox] = useState(false);

  const areaStaff = useMemo(
    () => staff.filter((m) => (m.area || 'Secos') === activeArea),
    [staff, activeArea]
  );

  const handleCreateTeam = (e) => {
    e.preventDefault();
    const clean = newTeamName.trim();
    if (!clean) return;
    if (!teams.some((t) => t.toLowerCase() === clean.toLowerCase()) && onUpdateTeams) {
      onUpdateTeams([...teams, clean]);
    }
    setNewEquipo(clean);
    setNewTeamName('');
  };

  const handleAddMember = (e) => {
    e.preventDefault();
    if (!newName.trim() && !newNomina.trim()) return;
    if (onAddStaff) {
      onAddStaff({
        id: `st-${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        nombre: newName.trim() || 'Sin nombre',
        nomina: newNomina.trim() || '—',
        area: newArea || activeArea || 'Secos',
        equipo: newEquipo || teams[0] || 'Secos - Surtido',
        asistencia: 'ASISTIO',
        flexibilidad: newFlex,
      });
    }
    setNewName('');
    setNewNomina('');
    setNewFlex('');
  };

  const filteredStaff = useMemo(() => {
    if (teamFilter === 'TODOS') return areaStaff;
    return areaStaff.filter((m) => m.equipo === teamFilter);
  }, [areaStaff, teamFilter]);

  const summaryCounts = useMemo(() => {
    const total = areaStaff.length;
    const presentes = areaStaff.filter((m) => m.asistencia === 'ASISTIO').length;
    const ausentes = areaStaff.filter((m) => m.asistencia !== 'ASISTIO').length;
    const flexCount = areaStaff.filter((m) => Boolean(m.flexibilidad)).length;
    const pctAsistencia = total > 0 ? ((presentes / total) * 100).toFixed(0) : '0';
    return { total, presentes, ausentes, flexCount, pctAsistencia };
  }, [areaStaff]);

  return (
    <div className="space-y-5">
      {/* Selector de subcarpeta por área de trabajo: Cajas, Secos, Refri */}
      <div className="flex flex-wrap items-center gap-2">
        {WORK_AREAS.map((ar) => {
          const isAct = activeArea === ar;
          return (
            <button
              key={ar}
              type="button"
              onClick={() => onSelectArea && onSelectArea(ar)}
              className={`px-4 py-2 rounded-lg text-xs font-extrabold uppercase tracking-wide transition ${
                isAct
                  ? 'bg-oxxoRed text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-800 hover:border-oxxoRed'
              }`}
            >
              {ar}
            </button>
          );
        })}
      </div>

      {/* Resumen de pase de lista del área */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
            <span>Plantilla {activeArea}</span>
            <Users className="w-4 h-4 text-oxxoRed" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
            {summaryCounts.total}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
            <span>Asistieron</span>
            <UserCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-emerald-600 mt-1">
            {summaryCounts.presentes}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
            <span>% Asistencia</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
            {summaryCounts.pctAsistencia}%
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
            <span>Ausentismos</span>
            <UserX className="w-4 h-4 text-red-600" />
          </div>
          <div className="text-2xl font-black text-red-600 mt-1">
            {summaryCounts.ausentes}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
            <span>Con Flexibilidad</span>
            <ArrowLeftRight className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-600 mt-1">
            {summaryCounts.flexCount}
          </div>
        </div>
      </div>

      {/* Agregar equipo de trabajo (minimizables, sin paréntesis en el título) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">
            <Briefcase className="w-4 h-4 text-oxxoRed" />
            Agregar equipo de trabajo
          </div>
          <button
            type="button"
            onClick={() => setMinimizedTeamBox((prev) => !prev)}
            className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
          >
            {minimizedTeamBox ? (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Expandir</span>
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Minimizar</span>
              </>
            )}
          </button>
        </div>

        {!minimizedTeamBox && (
          <form onSubmit={handleCreateTeam} className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={newTeamName}
                onChange={(e) => setNewTeamName(e.target.value)}
                placeholder="Nombre del equipo..."
                className="flex-1 min-w-[220px] px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-oxxoRed"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-oxxoRed hover:bg-red-700 text-white transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Agregar equipo
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {teams.map((t) => (
                <span
                  key={t}
                  className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                >
                  {t}
                </span>
              ))}
            </div>
          </form>
        )}
      </div>

      {/* Agregar personal (minimizables) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Agregar personal
          </div>
          <button
            type="button"
            onClick={() => setMinimizedStaffBox((prev) => !prev)}
            className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
          >
            {minimizedStaffBox ? (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Expandir</span>
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Minimizar</span>
              </>
            )}
          </button>
        </div>

        {!minimizedStaffBox && (
          <form
            onSubmit={handleAddMember}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5"
          >
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nombre del personal"
              className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-oxxoRed"
            />
            <input
              type="text"
              value={newNomina}
              onChange={(e) => setNewNomina(e.target.value)}
              placeholder="Número de nómina"
              className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-oxxoRed"
            />
            <select
              value={newArea}
              onChange={(e) => setNewArea(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-semibold focus:outline-none focus:border-oxxoRed"
            >
              {WORK_AREAS.map((ar) => (
                <option key={ar} value={ar}>
                  {ar}
                </option>
              ))}
            </select>
            <select
              value={newEquipo}
              onChange={(e) => setNewEquipo(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-semibold focus:outline-none focus:border-oxxoRed"
            >
              {teams.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <select
              value={newFlex}
              onChange={(e) => setNewFlex(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-oxxoRed"
            >
              <option value="">Flexibilidad: Sin cambio</option>
              {teams.map((t) => (
                <option key={`flex-${t}`} value={t}>
                  Flexibilidad → {t}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Agregar a lista
            </button>
          </form>
        )}
      </div>

      {/* Pase de lista interactivo por área y equipo */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="bg-oxxoRed text-white px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-extrabold uppercase tracking-wider">
            Pase de lista · {activeArea} ({filteredStaff.length} integrantes)
          </span>
          <select
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            className="bg-white text-slate-900 rounded-lg px-3 py-1.5 text-xs font-bold focus:outline-none"
          >
            <option value="TODOS">Todos los equipos</option>
            {teams.map((t) => (
              <option key={`flt-${t}`} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
              <tr>
                <th className="py-2.5 px-3 font-bold">Nómina</th>
                <th className="py-2.5 px-3 font-bold">Nombre</th>
                <th className="py-2.5 px-3 font-bold">Equipo</th>
                <th className="py-2.5 px-3 font-bold">Asistencia</th>
                <th className="py-2.5 px-3 font-bold">Flexibilidad a otro equipo</th>
                <th className="py-2.5 px-3 font-bold text-center">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredStaff.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    Sin personal registrado en {activeArea}.
                  </td>
                </tr>
              ) : (
                filteredStaff.map((member) => (
                  <tr
                    key={member.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition"
                  >
                    <td className="py-2 px-3 font-mono font-bold text-slate-800 dark:text-slate-100">
                      {member.nomina}
                    </td>
                    <td className="py-2 px-3 font-semibold text-slate-800 dark:text-slate-100">
                      {member.nombre}
                    </td>
                    <td className="py-2 px-3">
                      <select
                        value={member.equipo}
                        onChange={(e) =>
                          onUpdateStaff &&
                          onUpdateStaff(member.id, { equipo: e.target.value })
                        }
                        className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold"
                      >
                        {teams.map((t) => (
                          <option key={`m-eq-${t}`} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2 px-3">
                      <select
                        value={member.asistencia || 'ASISTIO'}
                        onChange={(e) =>
                          onUpdateStaff &&
                          onUpdateStaff(member.id, { asistencia: e.target.value })
                        }
                        className={`px-2.5 py-1 rounded border text-xs font-extrabold ${
                          member.asistencia === 'ASISTIO'
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                            : 'border-red-300 bg-red-50 text-red-800'
                        }`}
                      >
                        {ATTENDANCE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2 px-3">
                      <select
                        value={member.flexibilidad || ''}
                        onChange={(e) =>
                          onUpdateStaff &&
                          onUpdateStaff(member.id, { flexibilidad: e.target.value })
                        }
                        className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                      >
                        <option value="">Sin flexibilidad</option>
                        {teams.map((t) => (
                          <option key={`m-fl-${t}`} value={t}>
                            Apoya a: {t}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => onDeleteStaff && onDeleteStaff(member.id)}
                        title="Eliminar integrante"
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded transition"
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
