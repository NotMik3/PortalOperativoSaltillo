import React, { useEffect, useMemo, useState } from 'react';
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
export const TRIPULACION_SHIFTS = ['Tripulacion A', 'Tripulacion B', 'Tripulacion C'];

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
    turno: 'Tripulacion A',
    area: 'Secos',
    equipo: 'Surtido',
    asistencia: 'ASISTIO',
    flexibilidad: '',
  },
  {
    id: 'st-2',
    nombre: 'Ana Torres',
    nomina: '10519',
    turno: 'Tripulacion A',
    area: 'Secos',
    equipo: 'Alimentacion',
    asistencia: 'ASISTIO',
    flexibilidad: 'Surtido',
  },
  {
    id: 'st-3',
    nombre: 'Luis Herrera',
    nomina: '10604',
    turno: 'Tripulacion B',
    area: 'Cajas',
    equipo: 'Surtido',
    asistencia: 'FALTA',
    flexibilidad: '',
  },
];

const ATTENDANCE_OPTIONS = ['ASISTIO', 'FALTA', 'INCAPACIDAD', 'VACACIONES', 'DESCANSO'];

const SHARED_CALENDAR_STORAGE_KEY = 'portal_operaciones_shared_leave_calendar_v1';
const LEAVE_TOPICS = ['Vacaciones', 'Permiso', 'Incapacidad', 'Falta', 'Descanso', 'Comisión'];
const MONTH_NAMES_ES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];


export default function PlantillasTab({
  activeArea = 'Secos',
  onSelectArea,
  activeTurno = '1er Turno',
  onSelectTurno,
  teamsByArea = DEFAULT_TEAMS_BY_AREA,
  onUpdateTeamsByArea,
  staff = DEFAULT_STAFF,
  onAddStaff,
  onUpdateStaff,
  onDeleteStaff,
}) {
  const currentTurno = TRIPULACION_SHIFTS.includes(activeTurno) ? activeTurno : 'Tripulacion A';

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

  const turnoStaff = useMemo(
    () => staff.filter((m) => (m.turno || 'Tripulacion A') === currentTurno),
    [staff, currentTurno]
  );

  const areaStaff = useMemo(
    () => turnoStaff.filter((m) => (m.area || 'Secos') === activeArea),
    [turnoStaff, activeArea]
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
        if (
          (m.turno || 'Tripulacion A') === currentTurno &&
          (m.area || 'Secos') === activeArea &&
          m.equipo === oldName
        ) {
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
        turno: currentTurno,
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

  const dashboardLikeSummaryByArea = useMemo(() => {
    const activeMembers = turnoStaff.filter((m) => m.asistencia === 'ASISTIO');
    const getEffectiveTeam = (m) => {
      const flex = String(m.flexibilidad || '').trim();
      if (flex.includes(' - ')) return flex.split(' - ').slice(1).join(' - ').trim();
      return flex || String(m.equipo || '').trim();
    };

    return WORK_AREAS.map((ar) => {
      const eqs = Array.isArray(teamsByArea?.[ar]) ? teamsByArea[ar] : [];
      const surtName = eqs.find((t) => String(t).toLowerCase().includes('surtido')) || 'Surtido';
      const surtidores = activeMembers.filter(
        (m) => (m.area || 'Secos') === ar && getEffectiveTeam(m) === surtName
      ).length;
      const miembrosArea = turnoStaff.filter((m) => (m.area || 'Secos') === ar);
      const presentes = miembrosArea.filter((m) => m.asistencia === 'ASISTIO').length;
      const pct = miembrosArea.length > 0 ? ((presentes / miembrosArea.length) * 100).toFixed(0) : '0';
      const completo = miembrosArea.length > 0 && presentes === miembrosArea.length;
      const ausentesList = miembrosArea.filter((m) => m.asistencia !== 'ASISTIO');
      const otrosEquipos = eqs
        .filter((t) => t !== surtName)
        .map((t) => ({
          equipo: t,
          count: activeMembers.filter(
            (m) => (m.area || 'Secos') === ar && getEffectiveTeam(m) === t
          ).length,
        }));
      return {
        area: ar,
        surtidores,
        pct,
        completo,
        ausentesList,
        otrosEquipos,
      };
    });
  }, [turnoStaff, teamsByArea]);

  const flexTeamOptions = useMemo(() => {
    const targetArea = newFlexArea || activeArea;
    return Array.isArray(teamsByArea?.[targetArea]) ? teamsByArea[targetArea] : [];
  }, [teamsByArea, newFlexArea, activeArea]);

  const [calendarYear, setCalendarYear] = useState(() => new Date().getFullYear());
  const [calendarMonth, setCalendarMonth] = useState(() => new Date().getMonth());
  const [selectedPersonId, setSelectedPersonId] = useState(() => (staff[0]?.id || ''));
  const [selectedTopic, setSelectedTopic] = useState('Vacaciones');
  const [customTopic, setCustomTopic] = useState('');
  const [calendarNotes, setCalendarNotes] = useState('');
  const [overlapWarning, setOverlapWarning] = useState('');
  const [leaveAssignments, setLeaveAssignments] = useState(() => {
    try {
      const saved = localStorage.getItem(SHARED_CALENDAR_STORAGE_KEY);
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(SHARED_CALENDAR_STORAGE_KEY, JSON.stringify(leaveAssignments));
    } catch {
      // Ignorar
    }
  }, [leaveAssignments]);

  const activeTopicLabel = (customTopic.trim() || selectedTopic || 'Vacaciones').trim();

  const staffById = useMemo(() => {
    const m = new Map();
    (staff || []).forEach((s) => m.set(s.id, s));
    return m;
  }, [staff]);

  const formatIsoDate = (yr, mo, dy) =>
    `${yr}-${String(mo + 1).padStart(2, '0')}-${String(dy).padStart(2, '0')}`;

  const todayIso = useMemo(() => {
    const now = new Date();
    return formatIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const upcomingOrActiveAlerts = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

    return (leaveAssignments || [])
      .filter((item) => {
        const person = staffById.get(item.personId);
        const crew = person?.turno || item.turno || 'Tripulacion A';
        if (crew !== currentTurno) return false;
        const [y, m, d] = String(item.date || '').split('-').map(Number);
        if (!y || !m || !d) return false;
        const targetTime = new Date(y, m - 1, d).getTime();
        return targetTime >= todayStart && targetTime <= todayStart + sevenDaysMs;
      })
      .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  }, [leaveAssignments, staffById, currentTurno]);

  const assignmentsByDate = useMemo(() => {
    const map = new Map();
    for (const item of leaveAssignments || []) {
      if (!item.date) continue;
      if (!map.has(item.date)) map.set(item.date, []);
      map.get(item.date).push(item);
    }
    return map;
  }, [leaveAssignments]);

  const handleAssignDay = (dateIso) => {
    const targetPerson =
      staffById.get(selectedPersonId) ||
      turnoStaff[0] ||
      staff[0] || {
        id: 'manual-st',
        nombre: 'Sin asignar',
        equipo: currentAreaTeams[0] || 'Surtido',
        area: activeArea,
        turno: currentTurno,
      };

    const existingOnDay = assignmentsByDate.get(dateIso) || [];
    const samePersonSameDay = existingOnDay.find((x) => x.personId === targetPerson.id);

    if (samePersonSameDay || existingOnDay.length > 0) {
      setOverlapWarning(
        `Aviso: En la fecha ${dateIso} ya existen ${existingOnDay.length} registro(s) asignados (${existingOnDay
          .map((x) => `${x.posicion} · ${x.nombre} [${x.tema}]`)
          .join(', ')}). Verifica para evitar empalmes entre tripulaciones.`
      );
    } else {
      setOverlapWarning('');
    }

    if (samePersonSameDay) return;

    const posicion = `${targetPerson.turno || currentTurno} · ${targetPerson.area || activeArea} · ${
      targetPerson.equipo || 'Surtido'
    }`;

    setLeaveAssignments((prev) => [
      ...prev,
      {
        id: `lv-${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        date: dateIso,
        personId: targetPerson.id,
        nombre: targetPerson.nombre,
        posicion,
        turno: targetPerson.turno || currentTurno,
        tema: activeTopicLabel,
        nota: calendarNotes.trim(),
      },
    ]);
  };

  const monthDaysGrid = useMemo(() => {
    const firstDayOfMonth = new Date(calendarYear, calendarMonth, 1).getDay(); // 0=Sun
    const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDayOfMonth; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = formatIsoDate(calendarYear, calendarMonth, d);
      cells.push({ day: d, iso, items: assignmentsByDate.get(iso) || [] });
    }
    return cells;
  }, [calendarYear, calendarMonth, assignmentsByDate]);

  return (
    <div className="space-y-5">
      {/* Alertas superiores de personal próximo o activo en vacaciones / permisos de la tripulación seleccionada */}
      {upcomingOrActiveAlerts.length > 0 && (
        <div className="rounded-xl border-2 border-oxxoYellow bg-amber-50 dark:bg-amber-950/40 p-4 space-y-2 shadow-sm">
          <div className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-oxxoYellow">
            Aviso · Próximos / Activos en {currentTurno} (próximos 7 días)
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
            {upcomingOrActiveAlerts.map((al) => {
              const isToday = al.date === todayIso;
              return (
                <div
                  key={`al-${al.id}`}
                  className="flex items-center justify-between gap-2 rounded-lg bg-white dark:bg-slate-900 px-3 py-2 border border-amber-300 dark:border-amber-800"
                >
                  <div className="truncate">
                    <span className="font-extrabold text-slate-900 dark:text-white">
                      {al.nombre}
                    </span>
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {al.posicion} · <strong>{al.tema}</strong>
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded font-mono text-[10px] font-extrabold shrink-0 ${
                      isToday
                        ? 'bg-red-600 text-white animate-pulse'
                        : 'bg-oxxoYellow text-slate-900'
                    }`}
                  >
                    {isToday ? 'HOY' : al.date}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {/* Selector de 3 tripulaciones (3 turnos) + Subcarpetas por área (Cajas, Secos, Refri) */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          {TRIPULACION_SHIFTS.map((tr) => {
            const isTrAct = currentTurno === tr;
            return (
              <button
                key={`trip-${tr}`}
                type="button"
                onClick={() => onSelectTurno && onSelectTurno(tr)}
                className={`px-3.5 py-2 rounded-lg text-xs font-extrabold uppercase tracking-wide transition ${
                  isTrAct
                    ? 'bg-oxxoYellow text-slate-900 shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {tr}
              </button>
            );
          })}
        </div>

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
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-oxxoRed'
                }`}
              >
                {ar}
              </button>
            );
          })}
        </div>
      </div>

      {/* Resumen superior de pase de lista de la tripulación y área */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
            <span>{currentTurno} · {activeArea}</span>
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
            Equipos de trabajo · {activeArea} ({currentTurno})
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

      {/* Agregar personal a la tripulación activa (minimizables) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Agregar personal · {currentTurno} · {activeArea}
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


      {/* Calendario anual compartido entre las 3 tripulaciones para evitar empalmes */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-white">
              Calendario de Vacaciones, Permisos y Temas (Compartido 3 Tripulaciones)
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Visible para Tripulación A, B y C para coordinar y evitar empalmes entre supervisores.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={calendarMonth}
              onChange={(e) => setCalendarMonth(Number(e.target.value))}
              aria-label="Seleccionar mes"
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-bold"
            >
              {MONTH_NAMES_ES.map((mName, mIdx) => (
                <option key={mName} value={mIdx}>
                  {mName}
                </option>
              ))}
            </select>

            <input
              type="number"
              min="2024"
              max="2035"
              value={calendarYear}
              onChange={(e) => setCalendarYear(Number(e.target.value) || new Date().getFullYear())}
              className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-bold text-center"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
          <select
            value={selectedPersonId}
            onChange={(e) => {
              setSelectedPersonId(e.target.value);
              setOverlapWarning('');
            }}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold"
          >
            {(staff || []).map((st) => (
              <option key={`cal-st-${st.id}`} value={st.id}>
                {st.nombre} ({st.turno || 'Tripulacion A'} · {st.area || 'Secos'})
              </option>
            ))}
          </select>

          <select
            value={selectedTopic}
            onChange={(e) => setSelectedTopic(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold"
          >
            {LEAVE_TOPICS.map((tp) => (
              <option key={tp} value={tp}>
                {tp}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={customTopic}
            onChange={(e) => setCustomTopic(e.target.value)}
            placeholder="Otro tema (opcional)..."
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />

          <input
            type="text"
            value={calendarNotes}
            onChange={(e) => setCalendarNotes(e.target.value)}
            placeholder="Nota o motivo..."
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>

        {overlapWarning && (
          <div className="rounded-lg border border-red-300 bg-red-50 dark:bg-red-950/50 text-red-800 dark:text-red-200 px-3.5 py-2.5 text-xs font-bold">
            {overlapWarning}
          </div>
        )}

        <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400">
          {['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map((dName) => (
            <div key={dName} className="py-1">
              {dName}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-xs">
          {monthDaysGrid.map((cell, idx) => {
            if (!cell) {
              return (
                <div
                  key={`empty-${idx}`}
                  className="min-h-[84px] rounded-lg bg-slate-50/40 dark:bg-slate-950/30 border border-transparent"
                />
              );
            }
            const countAssigned = cell.items.length;
            const hasConflict = countAssigned > 1;
            const isToday = cell.iso === todayIso;

            return (
              <div
                key={cell.iso}
                onClick={() => handleAssignDay(cell.iso)}
                className={`cursor-pointer min-h-[84px] rounded-lg border p-1.5 flex flex-col justify-between transition ${
                  hasConflict
                    ? 'border-red-400 bg-red-50/70 dark:bg-red-950/30'
                    : isToday
                    ? 'border-oxxoYellow bg-amber-50/60 dark:bg-amber-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 hover:border-slate-400'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono font-extrabold text-slate-800 dark:text-slate-100">
                    {cell.day}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-extrabold ${
                      countAssigned > 0
                        ? hasConflict
                          ? 'bg-red-600 text-white'
                          : 'bg-oxxoYellow text-slate-900'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    {countAssigned}
                  </span>
                </div>

                <div className="space-y-1 mt-1 overflow-y-auto max-h-14">
                  {cell.items.map((asg) => (
                    <div
                      key={asg.id}
                      onClick={(e) => e.stopPropagation()}
                      className="flex items-center justify-between gap-1 rounded bg-slate-100 dark:bg-slate-900 px-1.5 py-0.5 text-[10px] leading-tight"
                    >
                      <div className="truncate">
                        <span className="font-bold text-slate-800 dark:text-slate-100">
                          {asg.nombre}
                        </span>
                        <span className="block text-[9px] text-slate-500 dark:text-slate-400 truncate">
                          {asg.posicion} · {asg.tema}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setLeaveAssignments((prev) => prev.filter((x) => x.id !== asg.id))
                        }
                        title="Quitar asignación"
                        className="text-slate-400 hover:text-red-600 shrink-0"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Pase de lista interactivo + Resumen lateral derecho estilo Dashboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="bg-oxxoRed text-white px-5 py-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-extrabold uppercase tracking-wider">
              Pase de lista · {currentTurno} · {activeArea} ({filteredStaff.length} integrantes)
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
                      Sin personal registrado en {currentTurno} · {activeArea}.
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

        {/* Resumen lateral derecho con estilo de Dashboard */}
        <aside className="lg:col-span-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="bg-oxxoDark text-white px-4 py-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider">
              <Users className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              Surtidores por área · {currentTurno}
            </span>
            <span className="text-[11px] font-bold text-oxxoYellow">
              {summaryCounts.pctAsistencia}% Asist.
            </span>
          </div>

          <div className="p-4 space-y-3 text-xs">
            {dashboardLikeSummaryByArea.map((arInfo) => (
              <div
                key={`dash-sum-${arInfo.area}`}
                className="py-2 border-b border-slate-200/70 dark:border-slate-800/70 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-extrabold text-slate-800 dark:text-slate-100">
                      {arInfo.area}
                    </div>
                    <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                      {arInfo.pct}% asist. ·{' '}
                      <span className={arInfo.completo ? 'text-emerald-600' : 'text-red-600'}>
                        {arInfo.completo ? 'Completo' : 'Incompleto'}
                      </span>
                    </div>
                  </div>
                  <div className="text-3xl font-black text-emerald-600">
                    {arInfo.surtidores}
                  </div>
                </div>

                {arInfo.otrosEquipos.map((eq) => (
                  <div
                    key={`${arInfo.area}-${eq.equipo}`}
                    className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300 pl-2"
                  >
                    <span>· {eq.equipo}</span>
                    <span className="font-bold">{eq.count}</span>
                  </div>
                ))}

                {arInfo.ausentesList.length > 0 && (
                  <div className="space-y-0.5 pl-2 border-l border-red-300">
                    {arInfo.ausentesList.map((a) => (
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

            <div className="pt-1 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-300 font-semibold">Flexibilidades</span>
                <span className="font-extrabold text-amber-600">{summaryCounts.flexCount}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-300 font-semibold">Ausentismos</span>
                <span className="font-extrabold text-red-600">{summaryCounts.ausentes}</span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>Faltas / Vacaciones</span>
                <span className="font-bold">
                  {summaryCounts.faltas} / {summaryCounts.vacaciones}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>Incapacidades / Descansos</span>
                <span className="font-bold">
                  {summaryCounts.incapacidades} / {summaryCounts.descansos}
                </span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
