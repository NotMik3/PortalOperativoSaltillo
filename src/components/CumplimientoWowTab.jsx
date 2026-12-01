import React, { useState, useMemo, useEffect } from 'react';
import {
  Award,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Search,
  Filter,
  XCircle,
} from 'lucide-react';

const WOW_STORAGE_KEY = 'portal_operaciones_cumplimiento_wow_v1';

const DEFAULT_WOW_RECORDS = [
  {
    id: 'wow-1',
    turno: '1er Turno',
    area: 'Secos',
    indicador: 'Surtido en tiempo y forma',
    metaPct: 98,
    realPct: 99.1,
    responsable: 'Mesa de Control',
    estatus: 'Cumplido',
    observaciones: 'Operación dentro de objetivo WOW',
  },
  {
    id: 'wow-2',
    turno: '2do Turno',
    area: 'Refri',
    indicador: 'Cero incidencias de temperatura y UDA',
    metaPct: 100,
    realPct: 97.5,
    responsable: 'Analistas',
    estatus: 'En seguimiento',
    observaciones: 'Revisión de códigos UDA5',
  },
  {
    id: 'wow-3',
    turno: '3er Turno',
    area: 'Cajas',
    indicador: 'Cierre de embarques sin faltantes',
    metaPct: 99,
    realPct: 99.4,
    responsable: 'Coordinación',
    estatus: 'Cumplido',
    observaciones: 'Sin desviaciones',
  },
];

export default function CumplimientoWowTab({ activeShift = null }) {
  const [records, setRecords] = useState(() => {
    try {
      const saved = localStorage.getItem(WOW_STORAGE_KEY);
      if (!saved) return DEFAULT_WOW_RECORDS;
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_WOW_RECORDS;
    } catch {
      return DEFAULT_WOW_RECORDS;
    }
  });

  const [search, setSearch] = useState('');
  const [areaFilter, setAreaFilter] = useState('Todas');
  const [newTurno, setNewTurno] = useState(
    activeShift && !activeShift.isGeneral ? activeShift.id : '1er Turno'
  );
  const [newArea, setNewArea] = useState('Secos');
  const [newIndicador, setNewIndicador] = useState('');
  const [newMetaPct, setNewMetaPct] = useState('98');
  const [newRealPct, setNewRealPct] = useState('100');
  const [newResponsable, setNewResponsable] = useState('');
  const [newObservaciones, setNewObservaciones] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(WOW_STORAGE_KEY, JSON.stringify(records));
    } catch {
      // Ignorar
    }
  }, [records]);

  useEffect(() => {
    if (activeShift && !activeShift.isGeneral && activeShift.id) {
      setNewTurno(activeShift.id);
    }
  }, [activeShift]);

  const scopedRecords = useMemo(() => {
    const isGeneral = !activeShift || Boolean(activeShift.isGeneral);
    const shiftId = activeShift?.id || '1er Turno';
    const q = search.trim().toLowerCase();

    return records.filter((r) => {
      if (!isGeneral && r.turno !== shiftId) return false;
      if (areaFilter !== 'Todas' && r.area !== areaFilter) return false;
      if (q) {
        const match =
          String(r.indicador || '').toLowerCase().includes(q) ||
          String(r.responsable || '').toLowerCase().includes(q) ||
          String(r.observaciones || '').toLowerCase().includes(q) ||
          String(r.area || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [records, activeShift, areaFilter, search]);

  const stats = useMemo(() => {
    const total = scopedRecords.length;
    const cumplidos = scopedRecords.filter(
      (r) => Number(r.realPct) >= Number(r.metaPct)
    ).length;
    const promedioReal =
      total > 0
        ? (
            scopedRecords.reduce((acc, r) => acc + (Number(r.realPct) || 0), 0) /
            total
          ).toFixed(1)
        : '0.0';
    const cumplimientoGlobal =
      total > 0 ? ((cumplidos / total) * 100).toFixed(0) : '0';
    return { total, cumplidos, promedioReal, cumplimientoGlobal };
  }, [scopedRecords]);

  const handleAddRecord = (e) => {
    e.preventDefault();
    if (!newIndicador.trim()) return;
    const metaVal = Math.max(0, Math.min(100, Number(newMetaPct) || 0));
    const realVal = Math.max(0, Math.min(100, Number(newRealPct) || 0));
    const statusLabel = realVal >= metaVal ? 'Cumplido' : 'En seguimiento';

    setRecords((prev) => [
      {
        id: `wow-${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        turno: newTurno,
        area: newArea,
        indicador: newIndicador.trim(),
        metaPct: metaVal,
        realPct: realVal,
        responsable: newResponsable.trim() || 'Coordinación',
        estatus: statusLabel,
        observaciones: newObservaciones.trim(),
      },
      ...prev,
    ]);
    setNewIndicador('');
    setNewResponsable('');
    setNewObservaciones('');
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Cumplimiento WOW ({activeShift?.isGeneral ? 'General' : activeShift?.shortLabel || '1ER TURNO'})
            </span>
            <Award className="w-4 h-4 text-oxxoRed" />
          </div>
          <div className="text-3xl font-black text-emerald-600 mt-1">
            {stats.cumplimientoGlobal}%
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {stats.cumplidos} de {stats.total} indicadores en meta
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Promedio de ejecución real
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-3xl font-black text-slate-900 dark:text-white mt-1">
            {stats.promedioReal}%
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Calificación promedio del turno seleccionado
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Indicadores en seguimiento
            </span>
            <AlertCircle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-3xl font-black text-amber-600 mt-1">
            {Math.max(0, stats.total - stats.cumplidos)}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Requieren plan de acción inmediato
          </p>
        </div>
      </div>

      <div className="rounded-xl overflow-hidden shadow-sm border border-slate-200 dark:border-slate-800">
        <div className="bg-oxxoRed text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Award className="w-4 h-4 text-oxxoYellow" />
            <span>Cumplimiento WOW · Coordinación</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-oxxoYellow" />
            {['Todas', 'Cajas', 'Secos', 'Refri'].map((ar) => (
              <button
                key={ar}
                type="button"
                onClick={() => setAreaFilter(ar)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  areaFilter === ar
                    ? 'bg-oxxoRed text-white shadow-md ring-2 ring-oxxoRed/40'
                    : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                {ar}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-oxxoDark text-white px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <span>
              Mostrando: <strong className="text-oxxoYellow">{scopedRecords.length}</strong> indicadores
            </span>
            {(search.trim() !== '' || areaFilter !== 'Todas') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setAreaFilter('Todas');
                }}
                className="inline-flex items-center gap-1 text-amber-300 hover:text-white underline font-semibold"
              >
                <XCircle className="w-3.5 h-3.5" />
                Limpiar filtros
              </button>
            )}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar indicador o responsable..."
              className="w-full bg-white text-slate-800 rounded-md pl-8 pr-3 py-1 text-xs focus:outline-none"
            />
          </div>
        </div>
      </div>

      <form
        onSubmit={handleAddRecord}
        className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3"
      >
        <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
          Registrar indicador de Cumplimiento WOW
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
          <select
            value={newTurno}
            onChange={(e) => setNewTurno(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 font-semibold"
          >
            <option value="1er Turno">1ER TURNO</option>
            <option value="2do Turno">2DO TURNO</option>
            <option value="3er Turno">3ER TURNO</option>
          </select>

          <select
            value={newArea}
            onChange={(e) => setNewArea(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 font-semibold"
          >
            <option value="Cajas">Cajas</option>
            <option value="Secos">Secos</option>
            <option value="Refri">Refri</option>
          </select>

          <input
            type="text"
            value={newIndicador}
            onChange={(e) => setNewIndicador(e.target.value)}
            placeholder="Indicador WOW..."
            className="lg:col-span-2 px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
          />

          <input
            type="number"
            min="0"
            max="100"
            step="0.1"
            value={newMetaPct}
            onChange={(e) => setNewMetaPct(e.target.value)}
            placeholder="Meta %"
            className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-right font-mono"
          />

          <input
            type="number"
            min="0"
            max="100"
            step="0.1"
            value={newRealPct}
            onChange={(e) => setNewRealPct(e.target.value)}
            placeholder="Real %"
            className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-right font-mono"
          />

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Agregar
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            value={newResponsable}
            onChange={(e) => setNewResponsable(e.target.value)}
            placeholder="Área o responsable..."
            className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
          />
          <input
            type="text"
            value={newObservaciones}
            onChange={(e) => setNewObservaciones(e.target.value)}
            placeholder="Observaciones o plan de acción..."
            className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
          />
        </div>
      </form>

      <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-oxxoDark text-white">
              <tr>
                <th className="py-2.5 px-3 font-bold">Turno</th>
                <th className="py-2.5 px-3 font-bold">Área</th>
                <th className="py-2.5 px-3 font-bold">Indicador WOW</th>
                <th className="py-2.5 px-3 font-bold text-right">Meta %</th>
                <th className="py-2.5 px-3 font-bold text-right">Real %</th>
                <th className="py-2.5 px-3 font-bold">Responsable</th>
                <th className="py-2.5 px-3 font-bold">Estatus</th>
                <th className="py-2.5 px-3 font-bold">Observaciones</th>
                <th className="py-2.5 px-3 font-bold text-center">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {scopedRecords.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    Sin indicadores WOW registrados para este turno.
                  </td>
                </tr>
              ) : (
                scopedRecords.map((row) => {
                  const ok = Number(row.realPct) >= Number(row.metaPct);
                  return (
                    <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="py-2 px-3 font-bold uppercase whitespace-nowrap">
                        {row.turno}
                      </td>
                      <td className="py-2 px-3 font-semibold">{row.area}</td>
                      <td className="py-2 px-3 font-medium text-slate-800 dark:text-slate-100">
                        {row.indicador}
                      </td>
                      <td className="py-2 px-3 text-right font-mono">{row.metaPct}%</td>
                      <td className="py-2 px-3 text-right font-mono font-bold">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.1"
                          value={row.realPct}
                          onChange={(e) => {
                            const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                            setRecords((prev) =>
                              prev.map((item) =>
                                item.id === row.id
                                  ? {
                                      ...item,
                                      realPct: val,
                                      estatus:
                                        val >= Number(item.metaPct)
                                          ? 'Cumplido'
                                          : 'En seguimiento',
                                    }
                                  : item
                              )
                            );
                          }}
                          className="w-16 px-1.5 py-0.5 text-right border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-slate-950"
                        />
                      </td>
                      <td className="py-2 px-3">{row.responsable}</td>
                      <td className="py-2 px-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                            ok
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {ok ? 'Cumplido' : 'En seguimiento'}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-slate-600 dark:text-slate-300">
                        {row.observaciones || '—'}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <button
                          type="button"
                          onClick={() =>
                            setRecords((prev) => prev.filter((item) => item.id !== row.id))
                          }
                          title="Eliminar indicador"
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
