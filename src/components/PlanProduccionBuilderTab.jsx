import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Factory,
  UploadCloud,
  FileSpreadsheet,
  Search,
  Filter,
  Download,
  RefreshCw,
  XCircle,
  AlertCircle,
  Trash2,
  GripVertical,
  ArrowUp,
  ArrowDown,
  RotateCcw,
} from 'lucide-react';

const ROUTE_CODE_RE = /^[A-Z]{2,6}[A-Z0-9]{2,6}$/;
const DATE_STR_RE = /^\d{1,2}-[A-Z]{3}-\d{2}$/i;
const DISTRO_RE = /^\d{8,12}$/;

function findHeaderAndCols(rows) {
  let headerRowIdx = -1;
  let colRouteIdx = -1;

  for (let r = 0; r < Math.min(rows.length, 25); r++) {
    const row = rows[r] || [];
    for (let c = 0; c < row.length; c++) {
      if (String(row[c] ?? '').trim().toUpperCase() === 'ROUTE') {
        headerRowIdx = r;
        colRouteIdx = c;
        break;
      }
    }
    if (headerRowIdx !== -1) break;
  }

  if (headerRowIdx === -1 || colRouteIdx === -1) {
    throw new Error("No se encontró el encabezado 'Route'.");
  }

  const headerRow = rows[headerRowIdx] || [];
  const colIndexByName = {};
  for (let c = 0; c < headerRow.length; c++) {
    const key = String(headerRow[c] ?? '').trim().toUpperCase();
    if (key && colIndexByName[key] === undefined) {
      colIndexByName[key] = c;
    }
  }

  
  const required = ['CA', 'F1', 'F3', 'RE', 'CH'];
  const missing = required.filter((k) => colIndexByName[k] === undefined);
  if (missing.length > 0) {
    throw new Error(`Faltan columnas requeridas: ${missing.join(', ')}.`);
  }

  if (colIndexByName.F5 === undefined) {
    colIndexByName.F5 = colIndexByName.F3;
  }

  return { headerRowIdx, colRouteIdx, colIndexByName };
}

function parseZoneInquiryPdfRows(pagesText) {
  const columns = ['Route', 'CA', 'F1', 'F5', 'F3', 'CH', 'RE', 'FV'];
  const parsedRows = [];

  for (const tokens of pagesText) {
    const flatTokens = [];
    for (const rawTok of tokens || []) {
      const pieces = String(rawTok ?? '')
        .split(/[\s|,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      flatTokens.push(...pieces);
    }

    const clean = flatTokens.filter((t) => {
      const up = t.toUpperCase();
      if (
        up === 'ZONE' ||
        up === 'INQUIRY' ||
        up === 'FECHA' ||
        up === 'CONSULTA' ||
        /^\d{2}-[A-Z]{3}-\d{2}$/.test(up) ||
        /^\d{2}:\d{2}:\d{2}$/.test(up) ||
        up === 'FROM' ||
        up === 'TSP' ||
        up === 'TSF' ||
        up === 'LINEA' ||
        up === 'DE' ||
        up === 'SURTIDO' ||
        up === 'TOTAL:' ||
        up === 'TOTAL' ||
        up === '/D' ||
        up === 'T/D' ||
        up === 'ROUTE' ||
        up === 'CREATION' ||
        up === 'DATE' ||
        up === 'DEST' ||
        up === 'DISTROS' ||
        up === 'C9' ||
        up === 'CA' ||
        up === 'EC' ||
        up === 'CC' ||
        up === 'CE' ||
        up === 'F1' ||
        up === 'P1' ||
        up === 'F5' ||
        up === 'F3' ||
        up === 'RE' ||
        up === 'CH' ||
        up === 'FV' ||
        up === 'PV' ||
        up === 'CN' ||
        up === 'EV' ||
        up === 'PO' ||
        up === 'P' ||
        up === 'T'
      ) {
        return false;
      }
      return true;
    });

    let idx = 0;
    while (idx < clean.length) {
      const tok = clean[idx].toUpperCase();
      if (ROUTE_CODE_RE.test(tok) && !DATE_STR_RE.test(tok) && !DISTRO_RE.test(tok)) {
        const ruta = tok;
        idx += 1;

        const nums = [];
        while (idx < clean.length) {
          const cur = clean[idx];
          const curUp = cur.toUpperCase();
          if (ROUTE_CODE_RE.test(curUp) && !DATE_STR_RE.test(curUp) && !DISTRO_RE.test(curUp)) {
            break;
          }
          if (
            DATE_STR_RE.test(curUp) ||
            DISTRO_RE.test(curUp) ||
            curUp.includes('NOV-26') ||
            curUp.includes('3735') ||
            curUp.includes('3736') ||
            curUp === '004'
          ) {
            idx += 1;
            continue;
          }
          const n = parseFloat(cur.replace(/[^0-9.-]/g, ''));
          if (Number.isFinite(n)) {
            nums.push(n);
          }
          idx += 1;
          if (nums.length >= 8) break;
        }

        // En el reporte Zone Inquiry: [C9, CA, F1, F5, F3, RE, CH, FV]
        const ca = nums.length >= 2 ? nums[1] : 0;
        const f1 = nums.length >= 3 ? nums[2] : 0;
        const f5 = nums.length >= 4 ? nums[3] : 0;
        const f3 = nums.length >= 5 ? nums[4] : 0;
        const ch = nums.length >= 7 ? nums[6] : 0;
        const re = nums.length >= 6 ? nums[5] : 0;
        const fv = nums.length >= 8 ? nums[7] : 0;

        parsedRows.push([ruta, ca, f1, f5, f3, ch, re, fv]);
      } else {
        idx += 1;
      }
    }
  }

  if (parsedRows.length === 0) return [];
  return [columns, ...parsedRows];
}

function extractRawPdfStrings(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const rawStr = new TextDecoder('latin1').decode(bytes);
  const pagesTokens = [];

  const streamMatches = rawStr.match(/stream[\r\n]+([\s\S]*?)endstream/g) || [];
  for (const st of streamMatches) {
    const strMatches = st.match(/\(([^()\\]|\\.)*\)/g) || [];
    const tokens = strMatches
      .map((m) =>
        m
          .slice(1, -1)
          .replace(/\\([()\\])/g, '$1')
          .trim()
      )
      .filter(Boolean);
    if (tokens.length > 0) {
      pagesTokens.push(tokens);
    }
  }

  if (pagesTokens.length === 0) {
    const fallbackMatches = rawStr.match(/\(([^()\\]|\\.)*\)/g) || [];
    const tokens = fallbackMatches
      .map((m) =>
        m
          .slice(1, -1)
          .replace(/\\([()\\])/g, '$1')
          .trim()
      )
      .filter(Boolean);
    if (tokens.length > 0) pagesTokens.push(tokens);
  }

  return pagesTokens;
}

function buildAoaFromPdfItems(pagesItems) {
  const columns = ['Route', 'CA', 'F1', 'F5', 'F3', 'RE', 'CH'];
  const parsedRows = [];

  for (const pageItems of pagesItems) {
    // Agrupa por Y aproximado (tolerancia de 4 unidades)
    const linesMap = new Map();
    for (const it of pageItems) {
      const rawStr = String(it.str || '').trim();
      if (!rawStr) continue;
      // Si un item trae múltiples palabras separadas por espacios, sepáralas interpolando X
      const subTokens = rawStr.split(/\s+/).filter(Boolean);
      const stepX = subTokens.length > 1 ? (it.width || 20) / subTokens.length : 0;
      subTokens.forEach((tok, idx) => {
        const tokX = it.x + idx * stepX;
        const yKey = Math.round(it.y / 4) * 4;
        if (!linesMap.has(yKey)) linesMap.set(yKey, []);
        linesMap.get(yKey).push({ x: tokX, str: tok });
      });
    }

    const sortedYs = Array.from(linesMap.keys()).sort((a, b) => b - a);
    const lines = sortedYs.map((y) =>
      linesMap.get(y).sort((a, b) => a.x - b.x)
    );

    // Busca encabezado de columnas en la página para mapear por posición X si existe
    let headerX = null;
    for (const ln of lines) {
      const colPos = {};
      for (const t of ln) {
        const up = t.str.toUpperCase();
        if (up === 'ROUTE' && colPos.ROUTE === undefined) colPos.ROUTE = t.x;
        if (up === 'CA' && colPos.CA === undefined) colPos.CA = t.x;
        if (up === 'F1' && colPos.F1 === undefined) colPos.F1 = t.x;
        if (up === 'F5' && colPos.F5 === undefined) colPos.F5 = t.x;
        if (up === 'F3' && colPos.F3 === undefined) colPos.F3 = t.x;
        if (up === 'RE' && colPos.RE === undefined) colPos.RE = t.x;
        if (up === 'CH' && colPos.CH === undefined) colPos.CH = t.x;
      }
      if (colPos.ROUTE !== undefined && colPos.CA !== undefined && colPos.F1 !== undefined) {
        headerX = colPos;
        break;
      }
    }

    if (headerX) {
      const colEntries = Object.entries(headerX).filter(([, xVal]) => typeof xVal === 'number');
      for (const ln of lines) {
        const routeTok = ln.find(
          (t) =>
            ROUTE_CODE_RE.test(t.str.toUpperCase()) &&
            !DATE_STR_RE.test(t.str.toUpperCase()) &&
            !DISTRO_RE.test(t.str.toUpperCase())
        );
        if (!routeTok) continue;
        const ruta = routeTok.str.toUpperCase();
        const valsByCol = { CA: 0, F1: 0, F5: 0, F3: 0, RE: 0, CH: 0 };

        for (const t of ln) {
          if (t === routeTok) continue;
          const up = t.str.toUpperCase();
          if (DATE_STR_RE.test(up) || DISTRO_RE.test(up)) continue;
          const numMatch = t.str.replace(/[^0-9.-]/g, '');
          if (!numMatch || !/^[-+]?\d+(\.\d+)?$/.test(numMatch)) continue;
          const val = parseFloat(numMatch);
          if (!Number.isFinite(val)) continue;

          // Encuentra la columna de encabezado más cercana en X
          let bestCol = null;
          let bestDist = Infinity;
          for (const [cName, cX] of colEntries) {
            if (cName === 'ROUTE') continue;
            const dist = Math.abs(t.x - cX);
            if (dist < bestDist) {
              bestDist = dist;
              bestCol = cName;
            }
          }
          if (bestCol && bestDist <= 45) {
            valsByCol[bestCol] += val;
          }
        }

        parsedRows.push([
          ruta,
          valsByCol.CA,
          valsByCol.F1,
          valsByCol.F5,
          valsByCol.F3,
          valsByCol.RE,
          valsByCol.CH,
        ]);
      }
    }
  }

  if (parsedRows.length === 0) return null;
  return [columns, ...parsedRows];
}

async function extractTextFromPdfBuffer(arrayBuffer) {
  let pagesTokens = [];
  let pagesItems = [];
  try {
    const pdfjsLib = await import(/* @vite-ignore */ 'pdfjs-dist/legacy/build/pdf.mjs');
    if (pdfjsLib?.GlobalWorkerOptions && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = '';
    }
    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
    const pdf = await loadingTask.promise;
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      const items = (content.items || []).map((item) => ({
        x: item.transform?.[4] ?? 0,
        y: item.transform?.[5] ?? 0,
        width: item.width ?? 0,
        str: item.str || '',
      }));
      pagesItems.push(items);

      const rowMap = new Map();
      for (const item of items) {
        const yKey = Math.round(item.y / 4) * 4;
        if (!rowMap.has(yKey)) rowMap.set(yKey, []);
        rowMap.get(yKey).push({ x: item.x, str: item.str });
      }
      const sortedY = Array.from(rowMap.keys()).sort((a, b) => b - a);
      for (const y of sortedY) {
        const parts = rowMap
          .get(y)
          .sort((a, b) => a.x - b.x)
          .map((t) => t.str.trim())
          .filter(Boolean);
        if (parts.length > 0) pagesTokens.push(parts);
      }
    }
  } catch {
    pagesTokens = [];
    pagesItems = [];
  }

  if (pagesItems.length > 0) {
    const xAligned = buildAoaFromPdfItems(pagesItems);
    if (xAligned && xAligned.length > 1) {
      return xAligned;
    }
  }

  if (!pagesTokens || pagesTokens.length === 0) {
    pagesTokens = extractRawPdfStrings(arrayBuffer);
  }

  const structured = parseZoneInquiryPdfRows(pagesTokens);
  return structured.length > 0 ? structured : pagesTokens;
}

function numVal(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const cleaned = String(v ?? '').replace(/[^0-9.-]/g, '');
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
}

export default function PlanProduccionBuilderTab() {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [planRows, setPlanRows] = useState([]);
  const [dragRowId, setDragRowId] = useState(null);
  const [dragOverRowId, setDragOverRowId] = useState(null);
  const [customOrderActive, setCustomOrderActive] = useState(false);
  const [search, setSearch] = useState('');
  const [showFilters, setShowFilters] = useState(true);
  const [colFilters, setColFilters] = useState({
    ruta: '',
    cajas: '',
    secos: '',
    refri: '',
  });

  const handleFile = async (file) => {
    if (!file) return;
    setError('');
    try {
      const buffer = await file.arrayBuffer();
      const isPdf =
        file.type === 'application/pdf' || String(file.name || '').toLowerCase().endsWith('.pdf');

      let aoa = [];
      if (isPdf) {
        aoa = await extractTextFromPdfBuffer(buffer);
        if (!aoa || aoa.length === 0) {
          throw new Error(
            'No se pudo extraer texto tabular del PDF. Si el PDF es escaneado o una imagen, súbelo en Excel (.xlsx).'
          );
        }
      } else {
        const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
        const wsOrigen = wb.Sheets['PEGAR INFO'] || wb.Sheets[wb.SheetNames[0]];
        if (!wsOrigen) {
          throw new Error('No se encontró ninguna hoja válida en el archivo Excel.');
        }

        aoa = XLSX.utils.sheet_to_json(wsOrigen, { header: 1, defval: '' });
      }
      if (!aoa || aoa.length === 0) {
        throw new Error('La hoja no contiene datos.');
      }

      const { headerRowIdx, colRouteIdx, colIndexByName } = findHeaderAndCols(aoa);
      const cCA = colIndexByName.CA;
      const cF1 = colIndexByName.F1;
      const cF5 = colIndexByName.F5;
      const cF3 = colIndexByName.F3;
      const cCH = colIndexByName.CH;
      const cRE = colIndexByName.RE;
      const cFV = colIndexByName.FV;

      const mapRutas = new Map();

      for (let r = headerRowIdx + 1; r < aoa.length; r++) {
        const row = aoa[r] || [];
        const rutaRaw = String(row[colRouteIdx] ?? '').trim();
        const rutaUpper = rutaRaw.toUpperCase();

        if (
          rutaRaw !== '' &&
          rutaUpper !== 'ROUTE' &&
          rutaUpper !== 'NAN' &&
          rutaRaw !== '0'
        ) {
          const valCA = numVal(row[cCA]);
          const valSecos = numVal(row[cF1]) + numVal(row[cF5]) + numVal(row[cF3]);
          const valRefri = numVal(row[cRE]) + numVal(row[cCH]);

          if (!mapRutas.has(rutaUpper)) {
            mapRutas.set(rutaUpper, {
              ruta: rutaUpper,
              cajas: valCA,
              secos: valSecos,
              refri: valRefri,
            });
          } else {
            const cur = mapRutas.get(rutaUpper);
            cur.cajas += valCA;
            cur.secos += valSecos;
            cur.refri += valRefri;
          }
        }
      }

      const sortedRows = Array.from(mapRutas.values())
        .sort((a, b) => a.ruta.localeCompare(b.ruta, 'es', { numeric: true }))
        .map((item, idx) => ({
          id: `plan-${idx}-${item.ruta}`,
          ...item,
        }));

      if (sortedRows.length === 0) {
        throw new Error('No hay datos válidos debajo del encabezado de Route.');
      }

      setPlanRows(sortedRows);
      setColFilters({ ruta: '', cajas: '', secos: '', refri: '' });
      setFileName(file.name);
    } catch (err) {
      setError(err?.message || 'Error al procesar el archivo.');
    }
  };

  const handleClearAll = () => {
    setPlanRows([]);
    setFileName('');
    setError('');
    setCustomOrderActive(false);
    setDragRowId(null);
    setDragOverRowId(null);
    setSearch('');
    setColFilters({ ruta: '', cajas: '', secos: '', refri: '' });
  };

  const clearAllFilters = () => {
    setSearch('');
    setColFilters({ ruta: '', cajas: '', secos: '', refri: '' });
  };

  const moveRowBetween = (sourceId, targetId) => {
    if (!sourceId || !targetId || sourceId === targetId) return;
    setPlanRows((prev) => {
      const srcIdx = prev.findIndex((r) => r.id === sourceId);
      const tgtIdx = prev.findIndex((r) => r.id === targetId);
      if (srcIdx === -1 || tgtIdx === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(srcIdx, 1);
      next.splice(tgtIdx, 0, moved);
      return next;
    });
    setCustomOrderActive(true);
  };

  const nudgeRow = (rowId, delta) => {
    setPlanRows((prev) => {
      const idx = prev.findIndex((r) => r.id === rowId);
      if (idx === -1) return prev;
      const targetIdx = idx + delta;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
    setCustomOrderActive(true);
  };

  const handleResetAlphabeticalOrder = () => {
    setPlanRows((prev) =>
      [...prev].sort((a, b) => a.ruta.localeCompare(b.ruta, 'es', { numeric: true }))
    );
    setCustomOrderActive(false);
  };

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const baseList = customOrderActive
      ? planRows
      : [...planRows].sort((a, b) => a.ruta.localeCompare(b.ruta, 'es', { numeric: true }));
    return baseList.filter((row) => {
      if (q) {
        const matchGlobal =
          row.ruta.toLowerCase().includes(q) ||
          String(row.cajas).toLowerCase().includes(q) ||
          String(row.secos).toLowerCase().includes(q) ||
          String(row.refri).toLowerCase().includes(q);
        if (!matchGlobal) return false;
      }
      if (colFilters.ruta && !row.ruta.toLowerCase().includes(colFilters.ruta.toLowerCase())) {
        return false;
      }
      if (colFilters.cajas && !String(row.cajas).includes(colFilters.cajas)) {
        return false;
      }
      if (colFilters.secos && !String(row.secos).includes(colFilters.secos)) {
        return false;
      }
      if (colFilters.refri && !String(row.refri).includes(colFilters.refri)) {
        return false;
      }
      return true;
    });
  }, [planRows, search, colFilters, customOrderActive]);

  const totals = useMemo(() => {
    return filteredRows.reduce(
      (acc, r) => ({
        cajas: acc.cajas + (Number(r.cajas) || 0),
        secos: acc.secos + (Number(r.secos) || 0),
        refri: acc.refri + (Number(r.refri) || 0),
      }),
      { cajas: 0, secos: 0, refri: 0 }
    );
  }, [filteredRows]);

  const hasActiveFilters =
    search.trim() !== '' || Object.values(colFilters).some((v) => v.trim() !== '');

  const handleExportExcel = () => {
    if (filteredRows.length === 0) return;
    const rowsToExport = filteredRows.map((r) => ({
      RUTA: r.ruta,
      CAJAS: r.cajas,
      SECOS: r.secos,
      REFRI: r.refri,
    }));
    rowsToExport.push({
      RUTA: 'TOTAL GENERAL',
      CAJAS: totals.cajas,
      SECOS: totals.secos,
      REFRI: totals.refri,
    });
    const ws = XLSX.utils.json_to_sheet(rowsToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Avance de produccion');
    const today = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `Avance_de_produccion_${today}.xlsx`);
  };

  return (
    <div className="space-y-5">
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,.xlsm,.csv,.pdf"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.[0]) {
            handleFile(e.target.files[0]);
            e.target.value = '';
          }
        }}
      />

      <div className="rounded-xl overflow-hidden shadow-sm border border-slate-200 dark:border-slate-800">
        <div className="bg-oxxoRed text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
            <Factory className="w-4 h-4 text-oxxoYellow" />
            <span>PLAN DE PRODUCCION</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFilters((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-lg border transition ${
                showFilters
                  ? 'bg-oxxoYellow text-slate-900 border-oxxoYellow'
                  : 'bg-white/15 hover:bg-white/25 text-white border-white/40'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              Filtros
            </button>

            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 bg-white text-oxxoRed hover:bg-red-50 text-xs font-bold px-3 py-2 rounded-lg transition shadow-sm"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Cargar Excel / PDF
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={filteredRows.length === 0}
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold px-3 py-2 rounded-lg transition shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar Excel
            </button>

            {customOrderActive && (
              <button
                type="button"
                onClick={handleResetAlphabeticalOrder}
                title="Restaurar orden original por ruta"
                className="inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 text-white border border-white/40 text-xs font-bold px-3 py-2 rounded-lg transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Orden original
              </button>
            )}

            {planRows.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex items-center gap-1.5 bg-black/25 hover:bg-black/40 text-white text-xs font-bold px-3 py-2 rounded-lg transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Borrar
              </button>
            )}
          </div>
        </div>

        <div className="bg-oxxoDark text-white px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              Rutas: <strong className="text-oxxoYellow">{filteredRows.length}</strong> de{' '}
              {planRows.length}
            </span>
            {fileName && <span className="text-slate-300">{fileName}</span>}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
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
              placeholder="Buscar ruta..."
              className="w-full bg-white text-slate-800 rounded-md pl-8 pr-3 py-1 text-xs focus:outline-none"
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 px-4 py-3 rounded-lg text-sm">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-oxxoRed" />
          <div>
            <p className="font-semibold">Error</p>
            <p>{error}</p>
          </div>
        </div>
      )}

      {planRows.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 p-6">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (e.dataTransfer.files?.[0]) handleFile(e.dataTransfer.files[0]);
            }}
            onClick={() => inputRef.current?.click()}
            className={`cursor-pointer border-2 border-dashed rounded-xl p-10 text-center transition ${
              dragging
                ? 'border-oxxoRed bg-red-50/70 dark:bg-red-950/30'
                : 'border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950/70 hover:border-oxxoRed'
            }`}
          >
            <div className="mx-auto w-14 h-14 rounded-full bg-red-50 dark:bg-red-950/70 text-oxxoRed flex items-center justify-center mb-4">
              <UploadCloud className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">
              PLAN DE PRODUCCION
            </h2>
            <button
              type="button"
              className="mt-5 inline-flex items-center gap-2 bg-oxxoRed hover:bg-red-700 text-white font-semibold text-sm px-5 py-2.5 rounded-lg transition shadow-sm"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Seleccionar archivo (Excel o PDF)
            </button>
          </div>
        </div>
      ) : (
        <div className="flex justify-center">
          <div className="w-fit max-w-full bg-white dark:bg-slate-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto max-h-[68vh]">
              <table className="w-auto table-auto text-center border-collapse text-xs">
                <thead className="bg-oxxoDark text-white sticky top-0 z-10 select-none">
                  <tr>
                    <th className="py-2.5 px-2 font-bold whitespace-nowrap" title="Arrastra o mueve renglones">
                      ORDEN
                    </th>
                    <th className="py-2.5 px-4 font-bold whitespace-nowrap">RUTA</th>
                    <th className="py-2.5 px-4 font-bold whitespace-nowrap">CAJAS</th>
                    <th className="py-2.5 px-4 font-bold whitespace-nowrap">SECOS</th>
                    <th className="py-2.5 px-4 font-bold whitespace-nowrap">REFRI</th>
                  </tr>
                  {showFilters && (
                    <tr className="bg-slate-800 border-t border-slate-600">
                      <th className="p-1.5"></th>
                      <th className="p-1.5">
                        <input
                          type="text"
                          value={colFilters.ruta}
                          onChange={(e) =>
                            setColFilters((prev) => ({ ...prev, ruta: e.target.value }))
                          }
                          placeholder="Ruta..."
                          className="w-24 bg-white text-slate-800 rounded px-2 py-1 text-[11px] text-center font-normal focus:outline-none"
                        />
                      </th>
                      <th className="p-1.5">
                        <input
                          type="text"
                          value={colFilters.cajas}
                          onChange={(e) =>
                            setColFilters((prev) => ({ ...prev, cajas: e.target.value }))
                          }
                          placeholder="Cajas..."
                          className="w-20 bg-white text-slate-800 rounded px-2 py-1 text-[11px] text-center font-normal focus:outline-none"
                        />
                      </th>
                      <th className="p-1.5">
                        <input
                          type="text"
                          value={colFilters.secos}
                          onChange={(e) =>
                            setColFilters((prev) => ({ ...prev, secos: e.target.value }))
                          }
                          placeholder="Secos..."
                          className="w-20 bg-white text-slate-800 rounded px-2 py-1 text-[11px] text-center font-normal focus:outline-none"
                        />
                      </th>
                      <th className="p-1.5">
                        <input
                          type="text"
                          value={colFilters.refri}
                          onChange={(e) =>
                            setColFilters((prev) => ({ ...prev, refri: e.target.value }))
                          }
                          placeholder="Refri..."
                          className="w-20 bg-white text-slate-800 rounded px-2 py-1 text-[11px] text-center font-normal focus:outline-none"
                        />
                      </th>
                    </tr>
                  )}
                </thead>

                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 px-6 text-center text-slate-400">
                        Sin registros que coincidan con los filtros.
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((row, rIdx) => {
                      const isOver = dragOverRowId === row.id && dragRowId !== row.id;
                      return (
                        <tr
                          key={row.id}
                          draggable
                          onDragStart={(e) => {
                            setDragRowId(row.id);
                            setDragOverRowId(row.id);
                            if (e.dataTransfer) {
                              e.dataTransfer.effectAllowed = 'move';
                              e.dataTransfer.setData('text/plain', row.id);
                            }
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            if (dragOverRowId !== row.id) setDragOverRowId(row.id);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            const srcId =
                              dragRowId || (e.dataTransfer ? e.dataTransfer.getData('text/plain') : '');
                            moveRowBetween(srcId, row.id);
                            setDragRowId(null);
                            setDragOverRowId(null);
                          }}
                          onDragEnd={() => {
                            setDragRowId(null);
                            setDragOverRowId(null);
                          }}
                          className={`transition-colors ${
                            isOver
                              ? 'border-t-2 border-oxxoRed bg-amber-50/80 dark:bg-amber-950/30'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          <td className="py-1.5 px-2 whitespace-nowrap">
                            <div className="inline-flex items-center gap-0.5 text-slate-400">
                              <span
                                title="Arrastrar renglón"
                                className="cursor-grab active:cursor-grabbing p-0.5 hover:text-slate-700 dark:hover:text-slate-200"
                              >
                                <GripVertical className="w-3.5 h-3.5" />
                              </span>
                              <button
                                type="button"
                                onClick={() => nudgeRow(row.id, -1)}
                                disabled={rIdx === 0}
                                title="Subir renglón"
                                className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30 text-slate-600 dark:text-slate-300"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => nudgeRow(row.id, 1)}
                                disabled={rIdx === filteredRows.length - 1}
                                title="Bajar renglón"
                                className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30 text-slate-600 dark:text-slate-300"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                          <td className="py-2 px-4 font-mono font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                            {row.ruta}
                          </td>
                          <td className="py-2 px-4 font-mono text-slate-700 dark:text-slate-200 whitespace-nowrap">
                            {row.cajas.toLocaleString('es-MX')}
                          </td>
                          <td className="py-2 px-4 font-mono text-slate-700 dark:text-slate-200 whitespace-nowrap">
                            {row.secos.toLocaleString('es-MX')}
                          </td>
                          <td className="py-2 px-4 font-mono text-slate-700 dark:text-slate-200 whitespace-nowrap">
                            {row.refri.toLocaleString('es-MX')}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>

                {filteredRows.length > 0 && (
                  <tfoot className="bg-oxxoRed text-white font-extrabold border-t-2 border-slate-300 dark:border-slate-700">
                    <tr>
                      <td className="py-2.5 px-2 whitespace-nowrap"></td>
                      <td className="py-2.5 px-4 whitespace-nowrap">TOTAL GENERAL</td>
                      <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                        {totals.cajas.toLocaleString('es-MX')}
                      </td>
                      <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                        {totals.secos.toLocaleString('es-MX')}
                      </td>
                      <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                        {totals.refri.toLocaleString('es-MX')}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
