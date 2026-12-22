import React, { useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Package,
  RefreshCw,
  UploadCloud,
  FileSpreadsheet,
  AlertCircle,
  Download,
  XCircle,
  Sparkles,
  Droplets,
  Save,
} from 'lucide-react';

export default function CanastillasTab({
  canastillasData = { azul: { limpias: 0, sucias: 0 }, amarilla: { limpias: 0, sucias: 0 }, rows: [], sourceFile: '', updatedAt: '' },
  onUpdateCanastillas,
  onFileLoaded,
  onPickWithHandle,
  onRefreshFromDisk,
  onClearExcel,
  error = '',
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const azul = canastillasData?.azul || { limpias: 0, sucias: 0 };
  const amarilla = canastillasData?.amarilla || { limpias: 0, sucias: 0 };
  const rows = Array.isArray(canastillasData?.rows) ? canastillasData.rows : [];

  const totalAzul = (Number(azul.limpias) || 0) + (Number(azul.sucias) || 0);
  const totalAmarilla = (Number(amarilla.limpias) || 0) + (Number(amarilla.sucias) || 0);
  const totalLimpias = (Number(azul.limpias) || 0) + (Number(amarilla.limpias) || 0);
  const totalSucias = (Number(azul.sucias) || 0) + (Number(amarilla.sucias) || 0);
  const granTotal = totalAzul + totalAmarilla;

  const handleManualAdjust = (tipo, campo, val) => {
    const num = Math.max(0, Number(val) || 0);
    if (!onUpdateCanastillas) return;
    onUpdateCanastillas((prev) => ({
      ...prev,
      [tipo]: {
        ...(prev?.[tipo] || { limpias: 0, sucias: 0 }),
        [campo]: num,
      },
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleExportTemplate = () => {
    const wb = XLSX.utils.book_new();
    const sheetData = [
      { TIPO: 'Azul', LIMPIAS: Number(azul.limpias) || 0, SUCIAS: Number(azul.sucias) || 0, AREA: 'General', NOTA: '' },
      { TIPO: 'Amarilla', LIMPIAS: Number(amarilla.limpias) || 0, SUCIAS: Number(amarilla.sucias) || 0, AREA: 'General', NOTA: '' },
    ];
    const ws = XLSX.utils.json_to_sheet(sheetData);
    XLSX.utils.book_append_sheet(wb, ws, 'CANASTILLAS');
    const today = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `Inventario_Canastillas_${today}.xlsx`);
  };

  return (
    <div className="space-y-5">
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,.xlsm,.csv"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.[0] && onFileLoaded) {
            onFileLoaded(e.target.files[0]);
            e.target.value = '';
          }
        }}
      />

      {/* Encabezado */}
      <div className="rounded-xl overflow-hidden shadow-sm border border-slate-200 dark:border-slate-800">
        <div className="bg-oxxoRed text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
            <Package className="w-4 h-4 text-oxxoYellow" />
            <span>Inventario de Canastillas · Azul y Amarilla</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onRefreshFromDisk && (
              <button
                type="button"
                onClick={() => onRefreshFromDisk(inputRef)}
                title="Actualizar Excel de canastillas desde su ubicación"
                aria-label="Actualizar Excel"
                className="group hidden md:inline-flex items-center gap-0 hover:gap-1.5 bg-oxxoYellow text-slate-900 hover:opacity-90 text-xs font-extrabold px-2.5 py-2 rounded-lg transition-all shadow-sm"
              >
                <RefreshCw className="w-4 h-4 shrink-0" />
                <span className="max-w-0 overflow-hidden opacity-0 group-hover:max-w-xs group-hover:opacity-100 transition-all duration-200 whitespace-nowrap">Actualizar</span>
              </button>
            )}

            {onClearExcel && (canastillasData?.sourceFile || granTotal > 0) && (
              <button
                type="button"
                onClick={onClearExcel}
                title="Quitar Excel y reiniciar inventario"
                aria-label="Quitar Excel"
                className="group hidden md:inline-flex items-center gap-0 hover:gap-1.5 bg-black/25 hover:bg-black/40 text-white text-xs font-bold px-2.5 py-2 rounded-lg transition-all"
              >
                <XCircle className="w-4 h-4 shrink-0" />
                <span className="max-w-0 overflow-hidden opacity-0 group-hover:max-w-xs group-hover:opacity-100 transition-all duration-200 whitespace-nowrap">Quitar Excel</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleExportTemplate}
              title="Exportar / Plantilla Excel"
              aria-label="Exportar Excel"
              className="group hidden md:inline-flex items-center gap-0 hover:gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-2.5 py-2 rounded-lg transition-all shadow-sm"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span className="max-w-0 overflow-hidden opacity-0 group-hover:max-w-xs group-hover:opacity-100 transition-all duration-200 whitespace-nowrap">Exportar Excel</span>
            </button>
          </div>
        </div>

        <div className="bg-oxxoDark text-white px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span>
            Archivo vinculado:{' '}
            <strong className="text-oxxoYellow">
              {canastillasData?.sourceFile || 'Ninguno (puedes vincular tu Excel o capturar directo)'}
            </strong>
          </span>
          <span>
            Total general: <strong className="text-oxxoYellow">{granTotal.toLocaleString('es-MX')}</strong> · Limpias:{' '}
            <strong className="text-emerald-400">{totalLimpias.toLocaleString('es-MX')}</strong> · Sucias:{' '}
            <strong className="text-amber-300">{totalSucias.toLocaleString('es-MX')}</strong>
          </span>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 px-4 py-3 rounded-lg text-xs font-semibold">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-oxxoRed" />
          <span>{error}</span>
        </div>
      )}

      {/* Tarjetas principales: Canastilla Azul y Canastilla Amarilla */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Canastilla Azul */}
        <div className="rounded-2xl border-2 border-sky-500/40 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-sm">
                <Package className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black uppercase tracking-wider text-sky-700 dark:text-sky-400">
                  Canastilla Azul
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Disponibilidad limpias vs sucias
                </p>
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-extrabold uppercase text-slate-400">Total Azul</div>
              <div className="text-2xl font-black text-sky-600 dark:text-sky-400">
                {totalAzul.toLocaleString('es-MX')}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  Limpias
                </span>
                <span>{totalAzul > 0 ? `${((azul.limpias / totalAzul) * 100).toFixed(0)}%` : '0%'}</span>
              </div>
              <input
                type="number"
                min="0"
                value={azul.limpias}
                onChange={(e) => handleManualAdjust('azul', 'limpias', e.target.value)}
                className="w-full text-2xl font-black font-mono bg-white dark:bg-slate-950 border border-emerald-300 dark:border-emerald-700 rounded-lg px-3 py-1.5 text-emerald-700 dark:text-emerald-300 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-extrabold text-amber-700 dark:text-amber-300">
                <span className="inline-flex items-center gap-1">
                  <Droplets className="w-3.5 h-3.5" />
                  Sucias
                </span>
                <span>{totalAzul > 0 ? `${((azul.sucias / totalAzul) * 100).toFixed(0)}%` : '0%'}</span>
              </div>
              <input
                type="number"
                min="0"
                value={azul.sucias}
                onChange={(e) => handleManualAdjust('azul', 'sucias', e.target.value)}
                className="w-full text-2xl font-black font-mono bg-white dark:bg-slate-950 border border-amber-300 dark:border-amber-700 rounded-lg px-3 py-1.5 text-amber-700 dark:text-amber-300 focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div className="h-2.5 w-full rounded-full bg-amber-200 dark:bg-amber-950 overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${totalAzul > 0 ? (azul.limpias / totalAzul) * 100 : 0}%` }}
            />
          </div>
        </div>

        {/* Canastilla Amarilla */}
        <div className="rounded-2xl border-2 border-amber-400/50 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-900 flex items-center justify-center shadow-sm">
                <Package className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Canastilla Amarilla
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Disponibilidad limpias vs sucias
                </p>
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-extrabold uppercase text-slate-400">Total Amarilla</div>
              <div className="text-2xl font-black text-amber-500">
                {totalAmarilla.toLocaleString('es-MX')}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  Limpias
                </span>
                <span>{totalAmarilla > 0 ? `${((amarilla.limpias / totalAmarilla) * 100).toFixed(0)}%` : '0%'}</span>
              </div>
              <input
                type="number"
                min="0"
                value={amarilla.limpias}
                onChange={(e) => handleManualAdjust('amarilla', 'limpias', e.target.value)}
                className="w-full text-2xl font-black font-mono bg-white dark:bg-slate-950 border border-emerald-300 dark:border-emerald-700 rounded-lg px-3 py-1.5 text-emerald-700 dark:text-emerald-300 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-extrabold text-amber-700 dark:text-amber-300">
                <span className="inline-flex items-center gap-1">
                  <Droplets className="w-3.5 h-3.5" />
                  Sucias
                </span>
                <span>{totalAmarilla > 0 ? `${((amarilla.sucias / totalAmarilla) * 100).toFixed(0)}%` : '0%'}</span>
              </div>
              <input
                type="number"
                min="0"
                value={amarilla.sucias}
                onChange={(e) => handleManualAdjust('amarilla', 'sucias', e.target.value)}
                className="w-full text-2xl font-black font-mono bg-white dark:bg-slate-950 border border-amber-300 dark:border-amber-700 rounded-lg px-3 py-1.5 text-amber-700 dark:text-amber-300 focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div className="h-2.5 w-full rounded-full bg-amber-200 dark:bg-amber-950 overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${totalAmarilla > 0 ? (amarilla.limpias / totalAmarilla) * 100 : 0}%` }}
            />
          </div>
        </div>
      </div>

      {/* Zona de carga rápida / desglose por archivo Excel */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-4">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (e.dataTransfer.files?.[0] && onFileLoaded) onFileLoaded(e.dataTransfer.files[0]);
          }}
          onClick={() => (onPickWithHandle ? onPickWithHandle(inputRef) : inputRef.current?.click())}
          className={`hidden md:block cursor-pointer border-2 border-dashed rounded-xl p-6 text-center transition ${
            dragging
              ? 'border-oxxoRed bg-red-50/70 dark:bg-red-950/30'
              : 'border-slate-300 dark:border-slate-700 hover:border-oxxoRed'
          }`}
        >
          <UploadCloud className="w-7 h-7 mx-auto text-oxxoRed mb-2" />
          <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
            Arrastra aquí tu Excel de inventario de canastillas o haz clic para vincularlo
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Columnas soportadas: <strong>TIPO</strong> (Azul / Amarilla), <strong>LIMPIAS</strong>, <strong>SUCIAS</strong> (o <strong>ESTADO</strong> + <strong>CANTIDAD</strong>). Al modificar tu Excel, presiona <strong>Refresh</strong>.
          </p>
        </div>

        {rows.length > 0 && (
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-oxxoDark text-white">
                <tr>
                  <th className="py-2 px-3 font-bold">Tipo</th>
                  <th className="py-2 px-3 font-bold">Estado</th>
                  <th className="py-2 px-3 font-bold text-right">Cantidad</th>
                  <th className="py-2 px-3 font-bold">Área / Ubicación</th>
                  <th className="py-2 px-3 font-bold">Nota</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-2 px-3 font-extrabold">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[11px] ${
                          r.tipo === 'Azul'
                            ? 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}
                      >
                        {r.tipo}
                      </span>
                    </td>
                    <td className="py-2 px-3 font-bold">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[11px] ${
                          r.estado === 'Limpia'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-orange-100 text-orange-800'
                        }`}
                      >
                        {r.estado}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-extrabold">
                      {Number(r.cantidad || 0).toLocaleString('es-MX')}
                    </td>
                    <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{r.area || '—'}</td>
                    <td className="py-2 px-3 text-slate-500 dark:text-slate-400">{r.nota || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
