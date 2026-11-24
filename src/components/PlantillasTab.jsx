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
  Pencil,
  Check,
  X,
} from 'lucide-react';

export const WORK_AREAS = ['Cajas', 'Secos', 'Refri'];

export const DEFAULT_TEAMS_BY_AREA = {
  Cajas: ['Alimentacion', 'Surtido'],
  Secos: ['Alimentacion', 'Surtido', 'Consolidacion'],
  Refri: ['Alimentacion', 'Surtido'],
};

export const DEFAULT_STAFF = [
  {
    id: 'st-1',
    nombre: 'Carlos Mendoza',
    nomina: '10482',
    area: 'Secos',
    equipo: 'Surtido',
    asistencia: 'ASISTIO',
    flexibilidad: '',
  },
  {
    id: 'st-2',
    nombre: 'Ana Torres',
    nomina: '10519',
    area: 'Secos',
    equipo: 'Alimentacion',
    asistencia: 'ASISTIO',
    flexibilidad: 'Surtido',
  },
  {
    id: 'st-3',
    nombre: 'Luis Herrera',
    nomina: '10604',
    area: 'Cajas',
    equipo: 'Surtido',
    asistencia: 'FALTA',
    flexibilidad: '',
  },
];

const ATTENDANCE_OPTIONS = ['ASISTIO', 'FALTA', 'INCAPACIDAD', 'VACACIONES', 'DESCANSO'];

export default function PlantillasTab({
  activeArea = 'Secos',
  onSelectArea,
  teamsByArea = DEFAULT_TEAMS_BY_AREA,
  onUpdateTeamsByArea,
  staff = DEFAULT_STAFF,
  onAddStaff,
  onUpdateStaff,
  onDeleteStaff,
}) {
  const currentAreaTeams = useMemo(
    () => (Array.isArray(teamsByArea?.[activeArea]) ? teamsByArea[activeArea] : []),
    [teamsByArea, activeArea]
  );

  const [newTeamName, setNewTeamName] = useState('');
  const [editingTeamIdx, setEditingTeamIdx] = useState(null);
  const [editingTeamVal, setEditingTeamVal] = useState('');

  const [newName, setNewName] = useState('');
  const [newNomina, setNewNomina] = useState('');
  const [newEquipo, setNewEquipo] = useState(currentAreaTeams[0] || 'Surtido');
  const [newFlexArea, setNewFlexArea] = useState('');
  const [newFlexTeam, setNewFlexTeam] = useState('');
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
    if (!clean || !onUpdateTeamsByArea) return;
    if (!currentAreaTeams.includes(clean)) {
      const updatedAreaTeams = [...currentAreaTeams, clean];
      onUpdateTeamsByArea({
        ...teamsByArea,
        [activeArea]: updatedAreaTeams,
      });
      setNewEquipo(clean);
    }
    setNewTeamName('');
  };

  const handleSaveEditTeam = (idx) => {
    const clean = editingTeamVal.trim();
    if (!clean || !onUpdateTeamsByArea) return;
    const oldName = currentAreaTeams[idx];
    const updatedAreaTeams = currentAreaTeams.map((t, i) => (i === idx ? clean : t));
    onUpdateTeamsByArea({
      ...teamsByArea,
      [activeArea]: updatedAreaTeams,
    });
    if (onUpdateStaff) {
      staff.forEach((m) => {
        if ((m.area || 'Secos') === activeArea && m.equipo === oldName) {
          onUpdateStaff(m.id, { equipo: clean });
        }
      });
    }
    setEditingTeamIdx(null);
    setEditingTeamVal('');
  };

  const handleDeleteTeam = (idx) => {
    if (!onUpdateTeamsByArea) return;
    const updatedAreaTeams = currentAreaTeams.filter((_, i) => i !== idx);
    onUpdateTeamsByArea({
      ...teamsByArea,
      [activeArea]: updatedAreaTeams,
    });
    if (teamFilter === currentAreaTeams[idx]) {
      setTeamFilter('TODOS');
    }
  };

  const handleAddMember = (e) => {
    e.preventDefault();
    if (!newName.trim() && !newNomina.trim()) return;
    const flexLabel =
      newFlexArea && newFlexTeam ? `${newFlexArea} - ${newFlexTeam}` : newFlexTeam || '';
    if (onAddStaff) {
      onAddStaff({
        id: `st-${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        nombre: newName.trim() || 'Sin nombre',
        nomina: newNomina.trim() || '—',
        area: activeArea,
        equipo: newEquipo || currentAreaTeams[0] || 'Surtido',
        asistencia: 'ASISTIO',
        flexibilidad: flexLabel,
      });
    }
    setNewName('');
    setNewNomina('');
    setNewFlexArea('');
    setNewFlexTeam('');
  };

  const allFlexChoices = useMemo(() => {
    const list = [];
    WORK_AREAS.forEach((ar) => {
      const eqs = Array.isArray(teamsByArea?.[ar]) ? teamsByArea[ar] : [];
      eqs.forEach((eq) => {
        list.push(`${ar} - ${eq}`);
      });
    });
    return list;
  }, [teamsByArea]);

  const filteredStaff = useMemo(() => {
    if (teamFilter === 'TODOS') return areaStaff;
    return areaStaff.filter((m) => m.equipo === teamFilter);
  }, [areaStaff, teamFilter]);

  const summaryCounts = useMemo(() => {
    const total = areaStaff.length;
    const presentes = areaStaff.filter((m) => m.asistencia === 'ASISTIO').length;
    const faltas = areaStaff.filter((m) => m.asistencia === 'FALTA').length;
    const incapacidades = areaStaff.filter((m) => m.asistencia === 'INCAPACIDAD').length;
    const vacaciones = areaStaff.filter((m) => m.asistencia === 'VACACIONES').length;
    const descansos = areaStaff.filter((m) => m.asistencia === 'DESCANSO').length;
    const ausentes = areaStaff.filter((m) => m.asistencia !== 'ASISTIO').length;
    const flexCount = areaStaff.filter((m) => Boolean(m.flexibilidad)).length;
    const pctAsistencia = total > 0 ? ((presentes / total) * 100).toFixed(0) : '0';
    return {
      total,
      presentes,
      faltas,
      incapacidades,
      vacaciones,
      descansos,
      ausentes,
      flexCount,
      pctAsistencia,
    };
  }, [areaStaff]);

  const flexTeamOptions = useMemo(() => {
    const targetArea = newFlexArea || activeArea;
    return Array.isArray(teamsByArea?.[targetArea]) ? teamsByArea[targetArea] : [];
  }, [teamsByArea, newFlexArea, activeArea]);

  return (
    <div className="space-y-5">
      {/* Subcarpetas por área de trabajo: Cajas, Secos, Refri */}
      <div className="flex flex-wrap items-center gap-2">
        {WORK_AREAS.map((ar) => {
          const isAct = activeArea === ar;
          return (
            <button
              key={ar}
              type="button"
              onClick={() => {
                onSelectArea && onSelectArea(ar);
                const nextTeams = teamsByArea?.[ar] || [];
                setNewEquipo(nextTeams[0] || '');
                setTeamFilter('TODOS');
              }}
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

      {/* Agregar, editar o borrar equipos de trabajo del área */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">
            <Briefcase className="w-4 h-4 text-oxxoRed" />
            Agregar equipo de trabajo · {activeArea}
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
          <div className="space-y-3">
            <form onSubmit={handleCreateTeam} className="flex flex-wrap items-center gap-2">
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
            </form>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
              {currentAreaTeams.length === 0 ? (
                <div className="p-3 text-xs text-slate-400">
                  Sin equipos agregados en {activeArea}.
                </div>
              ) : (
                currentAreaTeams.map((t, idx) => (
                  <div
                    key={`${activeArea}-eq-${idx}`}
                    className="flex items-center justify-between gap-2 px-3 py-2 text-xs bg-white dark:bg-slate-950"
                  >
                    {editingTeamIdx === idx ? (
                      <div className="flex items-center gap-2 flex-1">
                        <input
                          type="text"
                          value={editingTeamVal}
                          onChange={(e) => setEditingTeamVal(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSaveEditTeam(idx);
                            }
                          }}
                          autoFocus
                          className="flex-1 px-2 py-1 text-xs border border-oxxoRed rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveEditTeam(idx)}
                          title="Guardar"
                          className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingTeamIdx(null)}
                          title="Cancelar"
                          className="p-1 text-slate-400 hover:bg-slate-100 rounded"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <span className="font-bold text-slate-800 dark:text-slate-100">
                          {t}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTeamIdx(idx);
                              setEditingTeamVal(t);
                            }}
                            title="Editar equipo"
                            className="p-1.5 text-slate-500 hover:text-amber-600 rounded transition"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTeam(idx)}
                            title="Borrar equipo"
                            className="p-1.5 text-slate-500 hover:text-red-600 rounded transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Agregar personal (minimizables) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Agregar personal · {activeArea}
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
              value={newEquipo}
              onChange={(e) => setNewEquipo(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-semibold focus:outline-none focus:border-oxxoRed"
            >
              {currentAreaTeams.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <select
              value={newFlexArea}
              onChange={(e) => {
                setNewFlexArea(e.target.value);
                setNewFlexTeam('');
              }}
              className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-oxxoRed"
            >
              <option value="">Flexibilidad: Área</option>
              {WORK_AREAS.map((ar) => (
                <option key={`fl-ar-${ar}`} value={ar}>
                  {ar}
                </option>
              ))}
            </select>
            <select
              value={newFlexTeam}
              onChange={(e) => setNewFlexTeam(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-oxxoRed"
            >
              <option value="">Flexibilidad: Equipo</option>
              {flexTeamOptions.map((ft) => (
                <option key={`fl-tm-${ft}`} value={ft}>
                  {ft}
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

      {/* Pase de lista interactivo + Resumen lateral derecho */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="bg-oxxoRed text-white px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-extrabold uppercase tracking-wider">
            Pase de lista · {activeArea} ({filteredStaff.length} integrantes)
          </span>
          <select
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            className="bg-white text-slate-900 rounded-lg px-3 py-1.5 text-xs font-bold focus:outline-none"
          >
            <option value="TODOS">Todos los equipos de {activeArea}</option>
            {currentAreaTeams.map((t) => (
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
                <th className="py-2.5 px-3 font-bold">Flexibilidad</th>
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
                        {currentAreaTeams.map((t) => (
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
                        {allFlexChoices.map((opt) => (
                          <option key={`row-fl-${member.id}-${opt}`} value={opt}>
                            {opt}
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

      {/* Resumen a la derecha: asistencia, flexibilidades, ausentismos, vacaciones, etc. */}
      <aside className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="bg-oxxoDark text-white px-4 py-3 flex items-center justify-between">
          <span className="text-xs font-extrabold uppercase tracking-wider">
            Resumen · {activeArea}
          </span>
          <span className="text-[11px] font-bold text-oxxoYellow">
            {summaryCounts.pctAsistencia}% Asist.
          </span>
        </div>

        <div className="p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Asistencia (Asistió)</span>
            <span className="font-black text-emerald-600">
              {summaryCounts.presentes} / {summaryCounts.total} ({summaryCounts.pctAsistencia}%)
            </span>
          </div>

          <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Flexibilidades</span>
            <span className="font-black text-amber-600">{summaryCounts.flexCount}</span>
          </div>

          <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Ausentismos totales</span>
            <span className="font-black text-red-600">{summaryCounts.ausentes}</span>
          </div>

          <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
            <span className="text-slate-600 dark:text-slate-300">· Faltas</span>
            <span className="font-bold text-red-600">{summaryCounts.faltas}</span>
          </div>

          <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
            <span className="text-slate-600 dark:text-slate-300">· Vacaciones</span>
            <span className="font-bold text-slate-800 dark:text-slate-100">{summaryCounts.vacaciones}</span>
          </div>

          <div className="flex items-center justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
            <span className="text-slate-600 dark:text-slate-300">· Incapacidades</span>
            <span className="font-bold text-slate-800 dark:text-slate-100">{summaryCounts.incapacidades}</span>
          </div>

          <div className="flex items-center justify-between py-1.5">
            <span className="text-slate-600 dark:text-slate-300">· Descansos</span>
            <span className="font-bold text-slate-800 dark:text-slate-100">{summaryCounts.descansos}</span>
          </div>
        </div>
      </aside>
      </div>
    </div>
  );
}
