import React, { useRef, useState } from 'react';
import { UploadCloud, FileSpreadsheet, AlertCircle, Clock } from 'lucide-react';
import { getShiftFromDate } from '../utils/shiftUtils';

export default function FileUploader({
  onFileLoaded,
  onPickWithHandle,
  error,
  historyCount,
  onOpenHistory,
  shiftsConfig,
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const currentShift = getShiftFromDate(new Date(), shiftsConfig);

  const handleFiles = (files) => {
    if (!files || files.length === 0) return;
    onFileLoaded(files[0]);
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 p-6 transition-colors">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-full uppercase tracking-wide">
          <Clock className="w-3.5 h-3.5 text-oxxoRed" />
          TURNO ACTUAL:{' '}
          <span className="text-slate-900 dark:text-oxxoYellow font-extrabold">
            {String(currentShift.label || '').toUpperCase()}
          </span>
        </div>

        {historyCount > 0 && (
          <button
            type="button"
            onClick={onOpenHistory}
            className="text-xs font-bold text-oxxoRed dark:text-oxxoYellow hover:underline"
          >
            Ver histórico guardado ({historyCount} {historyCount === 1 ? 'archivo' : 'archivos'}) →
          </button>
        )}
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => (onPickWithHandle ? onPickWithHandle() : inputRef.current?.click())}
        className={`cursor-pointer border-2 border-dashed rounded-xl p-10 text-center transition ${
          dragging
            ? 'border-oxxoRed bg-red-50/70 dark:bg-red-950/30'
            : 'border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950/70 hover:border-oxxoRed dark:hover:border-oxxoYellow hover:bg-slate-50 dark:hover:bg-slate-900'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls,.xlsm,.csv"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
        <div className="mx-auto w-14 h-14 rounded-full bg-red-50 dark:bg-red-950/70 text-oxxoRed dark:text-oxxoYellow flex items-center justify-center mb-4">
          <UploadCloud className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
          Sube tu archivo de Cancelación de Piezas
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
          Arrastra aquí tu archivo{' '}
          <span className="font-semibold text-slate-700 dark:text-slate-200">.xlsx / .xlsm</span>{' '}
          con la hoja{' '}
          <code className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 px-1.5 py-0.5 rounded text-xs">
            CancelacionPiezas
          </code>{' '}
          (y{' '}
          <code className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 px-1.5 py-0.5 rounded text-xs">
            Config
          </code>{' '}
          si la incluye).
        </p>
        <button
          type="button"
          className="mt-5 inline-flex items-center gap-2 bg-oxxoRed hover:bg-red-700 text-white font-semibold text-sm px-5 py-2.5 rounded-lg transition shadow-sm"
        >
          <FileSpreadsheet className="w-4 h-4" />
          Seleccionar archivo Excel
        </button>
      </div>

      {error && (
        <div className="mt-4 flex items-start gap-2.5 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 px-4 py-3 rounded-lg text-sm">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-oxxoRed" />
          <div>
            <p className="font-semibold">Error al procesar el archivo</p>
            <p>{error}</p>
          </div>
        </div>
      )}
    </div>
  );
}
