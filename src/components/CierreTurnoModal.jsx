import React, { useMemo, useState } from 'react';
import { ClipboardCheck, Copy, Check, X, Download } from 'lucide-react';
import { SHIFT_CLOSE_MODULES } from '../config/defaults';
import { summarizeShifts, matchesShiftKey } from '../utils/shiftReports';
import { calcElapsedFromDate } from '../utils/reintegrosProcessor';

export default function CierreTurnoModal({
  open = false,
  onClose,
  activeShift,
  shiftsConfig,
  config,
  history,
  activeHistoryId,
  lneUpdatedAt,
  productionData,
  relevantesList,
  storesData,
  reintegroData,
  canastillasData,
  staffList,
  productivityUploads,
  cedisName = 'Saltillo',
}) {
  const [selectedIds, setSelectedIds] = useState(() =>
    new Set(SHIFT_CLOSE_MODULES.map((m) => m.id))
  );
  const [copied, setCopied] = useState(false);

  const toggleMod = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const summarySections = useMemo(() => {
    const isGeneral = Boolean(activeShift?.isGeneral);
    const shiftLabel = activeShift?.label || activeShift?.id || 'Turno';

    const { byShiftSummary, accumulated3Shifts, totalAreaBreakdown } = summarizeShifts(
      history,
      shiftsConfig,
      config,
      activeHistoryId
    );
    const matchedFaltante = byShiftSummary.find((item) =>
      matchesShiftKey(activeShift, item.id, item.label)
    );
    const faltanteBd = isGeneral
      ? totalAreaBreakdown
      : matchedFaltante?.areaBreakdown || { cajas: 0, piezas: 0, refri: 0 };
    const faltanteLines = isGeneral ? accumulated3Shifts : matchedFaltante?.lines || 0;

    const shiftKey = activeShift?.id || '1er Turno';
    const prodAreas = ['cajas', 'piezas', 'refri'].map((k) => {
      const val = isGeneral
        ? (Number(productionData?.shiftTotals?.['1er Turno']?.[k]) || 0) +
          (Number(productionData?.shiftTotals?.['2do Turno']?.[k]) || 0) +
          (Number(productionData?.shiftTotals?.['3er Turno']?.[k]) || 0)
        : Number(productionData?.shiftTotals?.[shiftKey]?.[k]) || 0;
      const dem = Number(productionData?.demand?.[k]) || 0;
      return `${k.toUpperCase()}: ${val.toLocaleString('es-MX')} / ${dem.toLocaleString('es-MX')}`;
    });

    const activosRel = (relevantesList || []).filter((r) => r.activo !== false);
    const cerradasCount = (storesData?.closedStores || []).length;
    const aperturasPend = (storesData?.openingsStores || []).filter(
      (o) => String(o.estatus || '').trim().toUpperCase() === 'PENDIENTE'
    ).length;

    const reintegrosList = (reintegroData?.rows || [])
      .filter((r) => String(r.estatus || 'PENDIENTE').toUpperCase() !== 'REINTEGRADA')
      .map((r) => ({ ...r, elapsed: calcElapsedFromDate(r.fechaPendiente, r.horaPendiente) }));

    const az = canastillasData?.azul || { limpias: 0, sucias: 0 };
    const am = canastillasData?.amarilla || { limpias: 0, sucias: 0 };

    const totalStaff = (staffList || []).length;
    const presentStaff = (staffList || []).filter((s) => s.asistencia === 'ASISTIO').length;

    const latestDay =
      Array.isArray(productivityUploads) && productivityUploads.length > 0
        ? productivityUploads[0]
        : null;

    const map = {
      produccion: {
        title: 'Avance de producción',
        lines: prodAreas.length > 0 ? prodAreas : ['Sin datos de producción cargados.'],
      },
      faltante: {
        title: 'Faltante operativo',
        lines: [
          `Líneas eliminadas (${isGeneral ? '3 turnos' : shiftLabel}): ${faltanteLines.toLocaleString(
            'es-MX'
          )} (Cajas: ${faltanteBd.cajas}, Piezas: ${faltanteBd.piezas}, Refri: ${faltanteBd.refri})`,
        ],
      },
      relevantes: {
        title: 'Temas relevantes',
        lines:
          activosRel.length > 0
            ? activosRel.map(
                (r) =>
                  `[${String(r.prioridad || 'media').toUpperCase()}] ${r.titulo}${
                    r.detalle ? ` — ${r.detalle}` : ''
                  }`
              )
            : ['Sin temas relevantes activos.'],
      },
      tiendas: {
        title: 'Tiendas cerradas y aperturas',
        lines: [`Tiendas cerradas: ${cerradasCount} · Aperturas pendientes: ${aperturasPend}`],
      },
      reintegros: {
        title: 'Pendientes por reintegrar',
        lines:
          reintegrosList.length > 0
            ? reintegrosList
                .slice(0, 6)
                .map((rt) => `${rt.retek || '—'} ${rt.tienda || ''} (${rt.elapsed.label})`)
            : ['Sin tiendas pendientes por reintegrar.'],
      },
      canastillas: {
        title: 'Inventario de canastillas',
        lines: [
          `Azul: ${Number(az.limpias || 0).toLocaleString('es-MX')} limpias / ${Number(
            az.sucias || 0
          ).toLocaleString('es-MX')} sucias`,
          `Amarilla: ${Number(am.limpias || 0).toLocaleString('es-MX')} limpias / ${Number(
            am.sucias || 0
          ).toLocaleString('es-MX')} sucias`,
        ],
      },
      asistencia: {
        title: 'Asistencia y surtidores',
        lines: [`Asistencia registrada: ${presentStaff} / ${totalStaff} colaboradores`],
      },
      productividad: {
        title: 'Tendencia de productividad',
        lines: latestDay
          ? [
              `Último corte (${latestDay.date}): ${Number(
                latestDay.totalGeneral || 0
              ).toLocaleString('es-MX')} surtidos · Prom. ${latestDay.promedioGeneral}`,
            ]
          : ['Sin reporte de productividad cargado.'],
      },
    };

    return SHIFT_CLOSE_MODULES.filter((m) => selectedIds.has(m.id)).map((m) => ({
      id: m.id,
      ...(map[m.id] || { title: m.label, lines: [] }),
    }));
  }, [
    activeShift,
    shiftsConfig,
    config,
    history,
    activeHistoryId,
    lneUpdatedAt,
    productionData,
    relevantesList,
    storesData,
    reintegroData,
    canastillasData,
    staffList,
    productivityUploads,
    selectedIds,
  ]);

  const plainTextReport = useMemo(() => {
    const header = [
      `CIERRE DE TURNO · PORTAL OPERATIVO ${String(cedisName || 'Saltillo').toUpperCase()}`,
      `Turno: ${activeShift?.label || 'General'}`,
      `Fecha: ${new Date().toLocaleString('es-MX')}`,
      '----------------------------------------',
    ].join('\n');

    const body = summarySections
      .map((sec) => {
        const secLines = sec.lines.map((l) => `  • ${l}`).join('\n');
        return `\n■ ${sec.title.toUpperCase()}\n${secLines}`;
      })
      .join('\n');

    return `${header}\n${body}`;
  }, [cedisName, activeShift, summarySections]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(plainTextReport);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignorar
    }
  };

  const handleDownloadTxt = () => {
    const blob = new Blob([plainTextReport], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Cierre_Turno_${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-3xl w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="bg-oxxoRed text-white px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
            <ClipboardCheck className="w-4 h-4 text-oxxoYellow" />
            <span>Cierre de turno · {activeShift?.shortLabel || 'General'}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar resumen de cierre de turno"
            className="p-1 rounded-lg hover:bg-white/20 text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Elige qué módulos incluir en el cierre:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SHIFT_CLOSE_MODULES.map((m) => {
              const active = selectedIds.has(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => toggleMod(m.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                    active
                      ? 'bg-oxxoRed text-white border-oxxoRed'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-3 flex-1 text-xs">
          {summarySections.length === 0 ? (
            <div className="py-8 text-center text-slate-400">
              Selecciona al menos un módulo arriba para armar el cierre de turno.
            </div>
          ) : (
            summarySections.map((sec) => (
              <div
                key={sec.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-3 space-y-1"
              >
                <div className="font-black uppercase tracking-wider text-oxxoRed text-[11px]">
                  {sec.title}
                </div>
                {sec.lines.map((ln, idx) => (
                  <div key={idx} className="text-slate-700 dark:text-slate-200 font-medium">
                    • {ln}
                  </div>
                ))}
              </div>
            ))
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white transition"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copiado' : 'Copiar resumen'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadTxt}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 text-white transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Descargar TXT</span>
          </button>
        </div>
      </div>
    </div>
  );
}
